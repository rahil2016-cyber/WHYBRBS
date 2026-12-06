import crypto from 'node:crypto';
import { BookingStatus, Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { enumerateNights, isWeekendNight, todayIsoDate } from '../utils/dates.js';
import {
  applyBps,
  calculateBookingQuote,
  CommissionRates,
  DEFAULT_COMMISSION_RATES,
  PricingQuote,
} from '../utils/money.js';
import { createRazorpayOrder, createRazorpayRefund } from './razorpay.service.js';
import { onBookingConfirmed } from './notification.service.js';
import { isRazorpayConfigured } from '../config/env.js';

export class BookingError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export async function getActiveCommissionRates(): Promise<CommissionRates> {
  const setting = await prisma.commissionSetting.findUnique({
    where: { key: 'DEFAULT' },
  });
  if (!setting) return DEFAULT_COMMISSION_RATES;
  return {
    hostCommissionBps: setting.hostCommissionBps,
    guestServiceFeeBps: setting.guestServiceFeeBps,
    gstOnServiceFeeBps: setting.gstOnServiceFeeBps,
    accommodationGstLowBps: setting.accommodationGstLowBps,
    accommodationGstHighBps: setting.accommodationGstHighBps,
    tdsRateBps: setting.tdsRateBps,
  };
}

export async function computePropertyQuote(params: {
  propertyId: string;
  checkIn: string;
  checkOut: string;
  guestsCount: number;
  couponCode?: string;
}): Promise<{
  quote: PricingQuote;
  couponId: string | null;
  couponCode: string | null;
  instantBook: boolean;
}> {
  const today = todayIsoDate();
  if (params.checkIn < today) {
    throw new BookingError('Check-in date cannot be in the past');
  }

  const nights = enumerateNights(params.checkIn, params.checkOut);
  const property = await prisma.property.findUnique({
    where: { id: params.propertyId },
    include: {
      availabilityBlocks: {
        where: { date: { in: nights } },
      },
    },
  });

  if (!property || property.status !== 'APPROVED') {
    throw new BookingError('Property is not available for booking', 404);
  }
  if (params.guestsCount < 1 || params.guestsCount > property.maxGuests) {
    throw new BookingError(`Guests count must be between 1 and ${property.maxGuests}`);
  }
  if (nights.length < property.minNights || nights.length > property.maxNights) {
    throw new BookingError(
      `Stay must be between ${property.minNights} and ${property.maxNights} nights`
    );
  }

  const blockMap = new Map(property.availabilityBlocks.map((b) => [b.date, b]));
  for (const night of nights) {
    const block = blockMap.get(night);
    if (block && (block.status === 'BOOKED' || block.status === 'BLOCKED')) {
      throw new BookingError(`Date ${night} is unavailable`, 409);
    }
  }

  const nightlyRatesPaise = nights.map((night) => {
    const block = blockMap.get(night);
    if (block?.customPricePaise != null) {
      return block.customPricePaise;
    }
    if (property.weekendPricePaise != null && isWeekendNight(night)) {
      return property.weekendPricePaise;
    }
    return property.basePricePaise;
  });

  const rates = await getActiveCommissionRates();
  const baseQuote = calculateBookingQuote({
    nightlyRatesPaise,
    cleaningFeePaise: property.cleaningFeePaise,
    extraGuestFeePerNightPaise: property.extraGuestFeePaise,
    guestsCount: params.guestsCount,
    discountPaise: 0,
    rates,
  });

  let couponId: string | null = null;
  let couponCode: string | null = null;
  let discountPaise = 0;

  if (params.couponCode && params.couponCode.trim().length > 0) {
    const normalized = params.couponCode.trim().toUpperCase();
    const coupon = await prisma.coupon.findUnique({ where: { code: normalized } });
    const now = new Date();

    if (!coupon || !coupon.isActive) {
      throw new BookingError('Invalid or inactive coupon code');
    }
    if (now < coupon.validFrom || now > coupon.validUntil) {
      throw new BookingError('Coupon has expired or is not yet active');
    }
    if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit) {
      throw new BookingError('Coupon usage limit reached');
    }
    if (baseQuote.taxableAccommodationPaise < coupon.minBookingPaise) {
      throw new BookingError('Booking amount does not meet the minimum required for this coupon');
    }

    if (coupon.discountType === 'PERCENT') {
      discountPaise = applyBps(baseQuote.taxableAccommodationPaise, coupon.discountValue * 100);
    } else {
      discountPaise = coupon.discountValue;
    }

    if (coupon.maxDiscountPaise != null) {
      discountPaise = Math.min(discountPaise, coupon.maxDiscountPaise);
    }
    couponId = coupon.id;
    couponCode = coupon.code;
  }

  const quote = calculateBookingQuote({
    nightlyRatesPaise,
    cleaningFeePaise: property.cleaningFeePaise,
    extraGuestFeePerNightPaise: property.extraGuestFeePaise,
    guestsCount: params.guestsCount,
    discountPaise,
    rates,
  });

  return { quote, couponId, couponCode, instantBook: property.instantBook };
}

function generateBookingCode(): string {
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  return `JBRB-${datePart}-${rand}`;
}

/**
 * Atomically creates a booking and locks all nights in AvailabilityBlock
 * inside a Serializable transaction so concurrent requests cannot double-book.
 */
export async function createAtomicBookingWithOrder(params: {
  guestId: string;
  propertyId: string;
  checkIn: string;
  checkOut: string;
  guestsCount: number;
  couponCode?: string;
  guestNotes?: string;
}) {
  const nights = enumerateNights(params.checkIn, params.checkOut);
  const { quote, couponId } = await computePropertyQuote(params);

  // Release any expired unpaid holds first
  await releaseExpiredPendingBookings(params.propertyId);

  const expiresAt = new Date(Date.now() + 20 * 60 * 1000); // 20-min checkout window
  const bookingCode = generateBookingCode();

  const booking = await prisma.$transaction(
    async (tx) => {
      const property = await tx.property.findUnique({
        where: { id: params.propertyId },
        select: { id: true, hostId: true, status: true, instantBook: true, title: true },
      });
      if (!property || property.status !== 'APPROVED') {
        throw new BookingError('Property is not available for booking', 404);
      }
      if (property.hostId === params.guestId) {
        throw new BookingError('Hosts cannot book their own property', 400);
      }

      // Check existing blocks for any requested night
      const existingBlocks = await tx.availabilityBlock.findMany({
        where: {
          propertyId: params.propertyId,
          date: { in: nights },
        },
      });

      const conflict = existingBlocks.find(
        (b) => b.status === 'BOOKED' || b.status === 'BLOCKED'
      );
      if (conflict) {
        throw new BookingError(
          `Selected dates are no longer available (conflict on ${conflict.date})`,
          409
        );
      }

      // Also verify no overlapping active booking exists
      const activeOverlap = await tx.booking.findFirst({
        where: {
          propertyId: params.propertyId,
          status: {
            in: ['PENDING_PAYMENT', 'AWAITING_HOST_APPROVAL', 'CONFIRMED'],
          },
          checkIn: { lt: params.checkOut },
          checkOut: { gt: params.checkIn },
        },
      });
      if (activeOverlap) {
        throw new BookingError('Selected dates overlap with an existing reservation', 409);
      }

      const created = await tx.booking.create({
        data: {
          bookingCode,
          propertyId: params.propertyId,
          guestId: params.guestId,
          hostId: property.hostId,
          checkIn: params.checkIn,
          checkOut: params.checkOut,
          nights: quote.nights,
          guestsCount: params.guestsCount,
          status: 'PENDING_PAYMENT',
          bookingType: property.instantBook ? 'INSTANT' : 'REQUEST',
          currency: 'INR',
          nightlySubtotalPaise: quote.nightlySubtotalPaise,
          cleaningFeePaise: quote.cleaningFeePaise,
          extraGuestFeePaise: quote.extraGuestFeePaise,
          discountPaise: quote.discountPaise,
          couponId,
          guestServiceFeePaise: quote.guestServiceFeePaise,
          gstOnServiceFeePaise: quote.gstOnServiceFeePaise,
          accommodationGstPaise: quote.accommodationGstPaise,
          totalPayablePaise: quote.totalPayablePaise,
          hostCommissionPaise: quote.hostCommissionPaise,
          hostPayoutPaise: quote.hostPayoutPaise,
          guestNotes: params.guestNotes ?? null,
          expiresAt,
        },
      });

      for (const night of nights) {
        const existing = existingBlocks.find((b) => b.date === night);
        if (existing) {
          await tx.availabilityBlock.update({
            where: { id: existing.id },
            data: {
              status: 'BOOKED',
              bookingId: created.id,
              source: 'BOOKING',
            },
          });
        } else {
          await tx.availabilityBlock.create({
            data: {
              propertyId: params.propertyId,
              date: night,
              status: 'BOOKED',
              bookingId: created.id,
              source: 'BOOKING',
            },
          });
        }
      }

      if (couponId) {
        await tx.coupon.update({
          where: { id: couponId },
          data: { usedCount: { increment: 1 } },
        });
      }

      return created;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
  );

  // Create Razorpay order server-side
  try {
    const rzpOrder = await createRazorpayOrder({
      amountPaise: booking.totalPayablePaise,
      receipt: booking.bookingCode,
      notes: {
        bookingId: booking.id,
        bookingCode: booking.bookingCode,
        propertyId: booking.propertyId,
      },
    });

    const payment = await prisma.payment.create({
      data: {
        bookingId: booking.id,
        razorpayOrderId: rzpOrder.id,
        amountPaise: booking.totalPayablePaise,
        currency: 'INR',
        status: 'CREATED',
      },
    });

    return { booking, payment, razorpayOrder: rzpOrder };
  } catch (err) {
    // Roll back availability hold if Razorpay order creation fails (e.g. missing credentials)
    await releaseBookingHold(booking.id, 'EXPIRED');
    throw err;
  }
}

export async function releaseBookingHold(
  bookingId: string,
  newStatus: BookingStatus
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.booking.update({
      where: { id: bookingId },
      data: { status: newStatus, cancelledAt: new Date() },
    });
    await tx.availabilityBlock.deleteMany({
      where: { bookingId, source: 'BOOKING' },
    });
  });
}

export async function releaseExpiredPendingBookings(propertyId?: string): Promise<number> {
  const expired = await prisma.booking.findMany({
    where: {
      ...(propertyId ? { propertyId } : {}),
      status: 'PENDING_PAYMENT',
      expiresAt: { lt: new Date() },
    },
    select: { id: true },
  });

  for (const b of expired) {
    await releaseBookingHold(b.id, 'EXPIRED');
  }
  return expired.length;
}

export async function finalizeSuccessfulPayment(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature?: string;
  method?: string;
  rawPayload?: unknown;
}) {
  const result = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { razorpayOrderId: params.razorpayOrderId },
      include: {
        booking: {
          include: {
            host: { include: { hostProfile: true } },
          },
        },
      },
    });

    if (!payment) {
      throw new BookingError('Payment order not found', 404);
    }

    if (payment.status === 'CAPTURED') {
      return { payment, booking: payment.booking };
    }

    const updatedPayment = await tx.payment.update({
      where: { id: payment.id },
      data: {
        razorpayPaymentId: params.razorpayPaymentId,
        razorpaySignature: params.razorpaySignature ?? payment.razorpaySignature,
        status: 'CAPTURED',
        method: params.method ?? payment.method,
        rawPayload: (params.rawPayload ?? payment.rawPayload ?? {}) as object,
        capturedAt: new Date(),
      },
    });

    const nextBookingStatus: BookingStatus =
      payment.booking.bookingType === 'INSTANT' ? 'CONFIRMED' : 'AWAITING_HOST_APPROVAL';

    const updatedBooking = await tx.booking.update({
      where: { id: payment.bookingId },
      data: {
        status: nextBookingStatus,
        confirmedAt: nextBookingStatus === 'CONFIRMED' ? new Date() : null,
      },
    });

    // If instant confirmed, create pending Escrow Payout record for host (released 24h post check-in)
    if (nextBookingStatus === 'CONFIRMED' && payment.booking.host.hostProfile) {
      const hp = payment.booking.host.hostProfile;
      const taxable =
        payment.booking.nightlySubtotalPaise +
        payment.booking.cleaningFeePaise +
        payment.booking.extraGuestFeePaise -
        payment.booking.discountPaise;
      const tdsBps = hp.panNumber ? 10 : 500; // 0.1% with PAN, 5% without PAN
      const tcsBps = hp.gstNumber ? 50 : 0;   // 0.5% TCS if GSTIN registered
      const tdsPaise = applyBps(taxable, tdsBps);
      const tcsPaise = applyBps(taxable, tcsBps);
      const netPayoutPaise = Math.max(
        0,
        taxable - payment.booking.hostCommissionPaise - tdsPaise - tcsPaise
      );
      const releaseAt = new Date(
        new Date(`${payment.booking.checkIn}T14:00:00.000Z`).getTime() + 24 * 60 * 60 * 1000
      );

      await tx.payout.upsert({
        where: { bookingId: payment.bookingId },
        create: {
          hostProfileId: hp.id,
          bookingId: payment.bookingId,
          grossAmountPaise: taxable,
          commissionPaise: payment.booking.hostCommissionPaise,
          tdsPaise,
          tcsPaise,
          netPayoutPaise,
          releaseAt,
          currency: 'INR',
          status: 'PENDING',
        },
        update: {},
      });
    }

    return { payment: updatedPayment, booking: updatedBooking };
  });

  if (result.booking.status === 'CONFIRMED') {
    void onBookingConfirmed(result.booking.id);
  }
  return result;
}

export async function hostRespondToBooking(params: {
  bookingId: string;
  hostId: string;
  action: 'APPROVE' | 'REJECT';
  reason?: string;
}) {
  const booking = await prisma.booking.findUnique({
    where: { id: params.bookingId },
    include: {
      payments: { where: { status: 'CAPTURED' }, take: 1 },
      host: { include: { hostProfile: true } },
    },
  });

  if (!booking || booking.hostId !== params.hostId) {
    throw new BookingError('Booking not found', 404);
  }
  if (booking.status !== 'AWAITING_HOST_APPROVAL') {
    throw new BookingError('Booking is not awaiting host approval', 400);
  }

  if (params.action === 'APPROVE') {
    const updated = await prisma.$transaction(async (tx) => {
      const b = await tx.booking.update({
        where: { id: booking.id },
        data: { status: 'CONFIRMED', confirmedAt: new Date() },
      });

      if (booking.host.hostProfile) {
        const hp = booking.host.hostProfile;
        const taxable =
          booking.nightlySubtotalPaise +
          booking.cleaningFeePaise +
          booking.extraGuestFeePaise -
          booking.discountPaise;
        const tdsBps = hp.panNumber ? 10 : 500;
        const tcsBps = hp.gstNumber ? 50 : 0;
        const tdsPaise = applyBps(taxable, tdsBps);
        const tcsPaise = applyBps(taxable, tcsBps);
        const netPayoutPaise = Math.max(
          0,
          taxable - booking.hostCommissionPaise - tdsPaise - tcsPaise
        );
        const releaseAt = new Date(
          new Date(`${booking.checkIn}T14:00:00.000Z`).getTime() + 24 * 60 * 60 * 1000
        );

        await tx.payout.upsert({
          where: { bookingId: booking.id },
          create: {
            hostProfileId: hp.id,
            bookingId: booking.id,
            grossAmountPaise: taxable,
            commissionPaise: booking.hostCommissionPaise,
            tdsPaise,
            tcsPaise,
            netPayoutPaise,
            releaseAt,
            currency: 'INR',
            status: 'PENDING',
          },
          update: {},
        });
      }
      return b;
    });
    void onBookingConfirmed(updated.id);
    return updated;
  }

  // REJECT: release dates & refund 100% if captured payment exists
  await releaseBookingHold(booking.id, 'REJECTED');
  const captured = booking.payments[0];
  if (captured && captured.razorpayPaymentId) {
    let razorpayRefundId: string | null = null;
    let refundStatus: 'PENDING' | 'PROCESSED' = 'PENDING';
    if (isRazorpayConfigured()) {
      const r = await createRazorpayRefund({
        razorpayPaymentId: captured.razorpayPaymentId,
        amountPaise: captured.amountPaise,
        notes: { bookingId: booking.id, reason: 'Host rejected booking request' },
      });
      razorpayRefundId = r.id;
      refundStatus = 'PROCESSED';
    }
    await prisma.refund.create({
      data: {
        bookingId: booking.id,
        paymentId: captured.id,
        razorpayRefundId,
        amountPaise: captured.amountPaise,
        currency: 'INR',
        reason: params.reason || 'Host declined booking request',
        status: refundStatus,
        initiatedById: params.hostId,
        processedAt: refundStatus === 'PROCESSED' ? new Date() : null,
      },
    });
  }

  return prisma.booking.findUnique({ where: { id: booking.id } });
}
