import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { bookingLimiter } from '../middleware/rateLimit.js';
import { propertyPhotoUpload } from '../middleware/upload.js';
import {
  BookingError,
  computePropertyQuote,
  createAtomicBookingWithOrder,
  hostRespondToBooking,
  releaseBookingHold,
} from '../services/booking.service.js';
import { createRazorpayRefund } from '../services/razorpay.service.js';
import { isRazorpayConfigured } from '../config/env.js';
import { logAudit } from '../services/audit.service.js';

const router = Router();

const quoteSchema = z.object({
  propertyId: z.string().min(1),
  checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  guestsCount: z.coerce.number().int().min(1).max(30),
  couponCode: z.string().optional(),
});

router.post('/quote', async (req, res) => {
  try {
    const data = quoteSchema.parse(req.body);
    const result = await computePropertyQuote(data);
    res.json(result);
  } catch (err) {
    if (err instanceof BookingError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0]?.message ?? 'Invalid quote parameters' });
      return;
    }
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to compute quote' });
  }
});

const createBookingSchema = quoteSchema.extend({
  guestNotes: z.string().max(1000).optional(),
});

router.post('/', requireAuth, bookingLimiter, async (req, res) => {
  try {
    const data = createBookingSchema.parse(req.body);
    const result = await createAtomicBookingWithOrder({
      guestId: req.user!.id,
      ...data,
    });

    await logAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'BOOKING_CREATED',
      entityType: 'Booking',
      entityId: result.booking.id,
      metadata: {
        bookingCode: result.booking.bookingCode,
        totalPayablePaise: result.booking.totalPayablePaise,
      },
      req,
    });

    res.status(201).json({
      booking: result.booking,
      razorpayOrder: {
        id: result.razorpayOrder.id,
        amount: result.razorpayOrder.amount,
        currency: result.razorpayOrder.currency,
        keyId: process.env.RAZORPAY_KEY_ID,
      },
    });
  } catch (err) {
    if (err instanceof BookingError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0]?.message ?? 'Invalid booking request' });
      return;
    }
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to create booking',
    });
  }
});

router.get('/my-trips', requireAuth, async (req, res) => {
  const bookings = await prisma.booking.findMany({
    where: { guestId: req.user!.id },
    orderBy: { createdAt: 'desc' },
    include: {
      property: {
        select: {
          id: true,
          title: true,
          slug: true,
          city: true,
          state: true,
          photos: { where: { isCover: true }, take: 1 },
        },
      },
      payments: { orderBy: { createdAt: 'desc' }, take: 1 },
      review: { select: { id: true, rating: true } },
      guestCheckIn: true,
    },
  });
  res.json({ bookings });
});

// Digital Guest Pre-Check-In & Form C KYC submission
router.post(
  '/:id/checkin',
  requireAuth,
  propertyPhotoUpload.single('idDocument'),
  async (req, res) => {
    try {
      const bookingId = String(req.params.id);
      const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
      if (!booking || booking.guestId !== req.user!.id) {
        res.status(404).json({ error: 'Booking not found' });
        return;
      }

      const schema = z.object({
        guestType: z.enum(['INDIAN', 'FOREIGN_OCI']),
        idType: z.string().min(2).max(40),
        idNumber: z.string().min(4).max(60),
        nationality: z.string().min(2).max(80).default('India'),
        passportNumber: z.string().max(40).optional(),
        visaNumber: z.string().max(40).optional(),
        indiaArrivalDate: z.string().max(20).optional(),
      });
      const data = schema.parse(req.body);
      const idDocumentUrl = req.file ? `/uploads/${req.file.filename}` : undefined;
      // Mask Indian Aadhaar numbers except last 4 digits
      const maskedIdNumber =
        data.guestType === 'INDIAN' && data.idType === 'AADHAAR' && data.idNumber.length >= 4
          ? `XXXX-XXXX-${data.idNumber.replace(/\D/g, '').slice(-4)}`
          : data.idNumber;

      const checkInRecord = await prisma.guestCheckIn.upsert({
        where: { bookingId },
        create: {
          bookingId,
          guestType: data.guestType,
          idType: data.idType,
          idNumber: maskedIdNumber,
          idDocumentUrl: idDocumentUrl ?? null,
          nationality: data.nationality,
          passportNumber: data.passportNumber ?? null,
          visaNumber: data.visaNumber ?? null,
          indiaArrivalDate: data.indiaArrivalDate ?? null,
        },
        update: {
          guestType: data.guestType,
          idType: data.idType,
          idNumber: maskedIdNumber,
          ...(idDocumentUrl ? { idDocumentUrl } : {}),
          nationality: data.nationality,
          passportNumber: data.passportNumber ?? null,
          visaNumber: data.visaNumber ?? null,
          indiaArrivalDate: data.indiaArrivalDate ?? null,
        },
      });

      res.status(201).json({ guestCheckIn: checkInRecord });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to save check-in ID details',
      });
    }
  }
);

router.get('/:id', requireAuth, async (req, res) => {
  const bookingId = String(req.params.id);
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      property: { include: { photos: { take: 3 } } },
      guest: { select: { id: true, fullName: true, email: true, phone: true } },
      host: { select: { id: true, fullName: true, email: true } },
      payments: true,
      refunds: true,
    },
  });

  if (!booking) {
    res.status(404).json({ error: 'Booking not found' });
    return;
  }

  const isAuthorized =
    booking.guestId === req.user!.id ||
    booking.hostId === req.user!.id ||
    req.user!.role === 'ADMIN' ||
    req.user!.role === 'SUPER_ADMIN';

  if (!isAuthorized) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  res.json({ booking });
});

router.post('/:id/host-respond', requireAuth, async (req, res) => {
  try {
    const schema = z.object({
      action: z.enum(['APPROVE', 'REJECT']),
      reason: z.string().max(500).optional(),
    });
    const { action, reason } = schema.parse(req.body);

    const bookingId = String(req.params.id);
    const updated = await hostRespondToBooking({
      bookingId,
      hostId: req.user!.id,
      action,
      reason,
    });

    await logAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: action === 'APPROVE' ? 'BOOKING_HOST_APPROVED' : 'BOOKING_HOST_REJECTED',
      entityType: 'Booking',
      entityId: bookingId,
      req,
    });

    res.json({ booking: updated });
  } catch (err) {
    if (err instanceof BookingError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    res.status(400).json({ error: 'Invalid host response' });
  }
});

router.post('/:id/cancel', requireAuth, async (req, res) => {
  try {
    const schema = z.object({ reason: z.string().max(500).optional() });
    const { reason } = schema.parse(req.body);

    const bookingId = String(req.params.id);
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        property: { select: { cancellationPolicy: true } },
        payments: { where: { status: 'CAPTURED' }, take: 1 },
      },
    });

    if (!booking) {
      res.status(404).json({ error: 'Booking not found' });
      return;
    }

    const isGuest = booking.guestId === req.user!.id;
    const isHost = booking.hostId === req.user!.id;
    if (!isGuest && !isHost) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    if (!['PENDING_PAYMENT', 'AWAITING_HOST_APPROVAL', 'CONFIRMED'].includes(booking.status)) {
      res.status(400).json({ error: 'Booking cannot be cancelled in its current status' });
      return;
    }

    const nextStatus = isHost ? 'CANCELLED_BY_HOST' : 'CANCELLED_BY_GUEST';
    await releaseBookingHold(booking.id, nextStatus);

    await prisma.booking.update({
      where: { id: booking.id },
      data: { cancellationReason: reason ?? null },
    });

    // Refund calculation based on policy if payment was captured
    const captured = booking.payments[0];
    let refund = null;
    if (captured && captured.razorpayPaymentId) {
      const daysUntilCheckIn = Math.ceil(
        (new Date(`${booking.checkIn}T00:00:00.000Z`).getTime() - Date.now()) / 86_400_000
      );

      let refundPct = 100;
      if (isGuest) {
        if (booking.property.cancellationPolicy === 'STRICT') {
          refundPct = daysUntilCheckIn >= 7 ? 50 : 0;
        } else if (booking.property.cancellationPolicy === 'MODERATE') {
          refundPct = daysUntilCheckIn >= 5 ? 100 : daysUntilCheckIn >= 1 ? 50 : 0;
        } else {
          refundPct = daysUntilCheckIn >= 1 ? 100 : 0;
        }
      }

      const refundAmountPaise = Math.round((captured.amountPaise * refundPct) / 100);
      if (refundAmountPaise > 0) {
        let razorpayRefundId: string | null = null;
        let refundStatus: 'PENDING' | 'PROCESSED' = 'PENDING';
        if (isRazorpayConfigured()) {
          const r = await createRazorpayRefund({
            razorpayPaymentId: captured.razorpayPaymentId,
            amountPaise: refundAmountPaise,
            notes: { bookingId: booking.id, reason: reason ?? 'Cancellation' },
          });
          razorpayRefundId = r.id;
          refundStatus = 'PROCESSED';
        }
        refund = await prisma.refund.create({
          data: {
            bookingId: booking.id,
            paymentId: captured.id,
            razorpayRefundId,
            amountPaise: refundAmountPaise,
            currency: 'INR',
            reason: reason || `Cancelled by ${isHost ? 'host' : 'guest'} (${refundPct}% refund)`,
            status: refundStatus,
            initiatedById: req.user!.id,
            processedAt: refundStatus === 'PROCESSED' ? new Date() : null,
          },
        });
      }
    }

    await logAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'BOOKING_CANCELLED',
      entityType: 'Booking',
      entityId: booking.id,
      metadata: { nextStatus, reason },
      req,
    });

    res.json({ ok: true, status: nextStatus, refund });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Cancellation failed' });
  }
});

// Auto-Unlocked Arrival & House Guide (24h prior to check-in)
router.get('/:id/guide', requireAuth, async (req, res) => {
  const bookingId = String(req.params.id);
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      property: true,
      host: { select: { fullName: true, phone: true } },
    },
  });

  if (!booking) {
    res.status(404).json({ error: 'Booking not found' });
    return;
  }

  const isGuest = booking.guestId === req.user!.id;
  const isHostOrAdmin =
    booking.hostId === req.user!.id ||
    req.user!.role === 'ADMIN' ||
    req.user!.role === 'SUPER_ADMIN';

  if (!isGuest && !isHostOrAdmin) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  const checkInDateTime = new Date(`${booking.checkIn}T14:00:00+05:30`);
  const unlocksAt = new Date(checkInDateTime.getTime() - 24 * 60 * 60 * 1000);
  const unlocked = isHostOrAdmin || (booking.status === 'CONFIRMED' && new Date() >= unlocksAt);

  if (!unlocked) {
    res.json({
      unlocked: false,
      unlocksAt: unlocksAt.toISOString(),
      bookingCode: booking.bookingCode,
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      propertyTitle: booking.property.title,
      city: booking.property.city,
    });
    return;
  }

  const fullAddress = `${booking.property.addressLine}, ${booking.property.city}, ${booking.property.state}`;
  const mapsUrl =
    booking.property.latitude && booking.property.longitude
      ? `https://maps.google.com/?q=${booking.property.latitude},${booking.property.longitude}`
      : `https://maps.google.com/?q=${encodeURIComponent(fullAddress)}`;

  res.json({
    unlocked: true,
    bookingCode: booking.bookingCode,
    checkIn: booking.checkIn,
    checkOut: booking.checkOut,
    checkInTime: booking.property.checkInTime,
    checkOutTime: booking.property.checkOutTime,
    propertyTitle: booking.property.title,
    fullAddress,
    mapsUrl,
    checkInMethod: booking.property.checkInMethod,
    societyGateInstructions: booking.property.societyGateInstructions,
    accessPinOrInstructions: booking.property.accessPinOrInstructions,
    wifiNetworkName: booking.property.wifiNetworkName,
    wifiPassword: booking.property.wifiPassword,
    wifiSpeedMbps: booking.property.wifiSpeedMbps,
    caretakerName: booking.property.caretakerName,
    caretakerPhone: booking.property.caretakerPhone,
    hostName: booking.host.fullName,
    hostPhone: booking.host.phone,
    applianceTips: booking.property.applianceTips,
  });
});

// Host Post-Stay Damage Protection Claim (within 24h of checkout)
router.post(
  '/:id/report-damage',
  requireAuth,
  propertyPhotoUpload.array('photos', 5),
  async (req, res) => {
    try {
      const bookingId = String(req.params.id);
      const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
      if (!booking || booking.hostId !== req.user!.id) {
        res.status(404).json({ error: 'Booking not found' });
        return;
      }

      const schema = z.object({
        description: z.string().min(10).max(2000),
        amountPaise: z.coerce.number().int().min(10_000),
      });
      const data = schema.parse(req.body);
      const files = (req.files as Express.Multer.File[]) ?? [];
      const photoUrls = files.map((f) => `/uploads/${f.filename}`);

      const claim = await prisma.damageClaim.create({
        data: {
          bookingId,
          hostId: req.user!.id,
          description: data.description,
          amountPaise: data.amountPaise,
          photoUrls,
          status: 'OPEN',
        },
      });

      await logAudit({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'DAMAGE_CLAIM_FILED',
        entityType: 'DamageClaim',
        entityId: claim.id,
        metadata: { bookingId, amountPaise: data.amountPaise },
        req,
      });

      res.status(201).json({ claim });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to file damage claim',
      });
    }
  }
);

export default router;
