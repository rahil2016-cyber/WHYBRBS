import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { logAudit } from '../services/audit.service.js';
import { createRazorpayRefund } from '../services/razorpay.service.js';
import { isRazorpayConfigured } from '../config/env.js';
import { releaseBookingHold } from '../services/booking.service.js';

const router = Router();

// All /api/parkerdays routes require ADMIN or SUPER_ADMIN
router.use(requireAuth, requireRole('ADMIN', 'SUPER_ADMIN'));

// 1. Analytics Overview
router.get('/analytics', async (_req, res) => {
  const [
    totalUsers,
    totalHosts,
    pendingHosts,
    totalProperties,
    pendingProperties,
    bookingsAgg,
    confirmedAgg,
    refundsAgg,
    payoutsPendingAgg,
    openTickets,
    recentBookings,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.hostProfile.count(),
    prisma.hostProfile.count({ where: { kycStatus: { in: ['PENDING', 'UNDER_REVIEW'] } } }),
    prisma.property.count(),
    prisma.property.count({ where: { status: 'PENDING_APPROVAL' } }),
    prisma.booking.count(),
    prisma.booking.aggregate({
      where: { status: { in: ['CONFIRMED', 'COMPLETED'] } },
      _sum: {
        totalPayablePaise: true,
        hostCommissionPaise: true,
        guestServiceFeePaise: true,
        hostPayoutPaise: true,
      },
      _count: { id: true },
    }),
    prisma.refund.aggregate({
      where: { status: 'PROCESSED' },
      _sum: { amountPaise: true },
    }),
    prisma.payout.aggregate({
      where: { status: 'PENDING' },
      _sum: { netPayoutPaise: true },
      _count: { id: true },
    }),
    prisma.supportTicket.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
    prisma.booking.findMany({
      take: 8,
      orderBy: { createdAt: 'desc' },
      include: {
        property: { select: { title: true, city: true } },
        guest: { select: { fullName: true } },
      },
    }),
  ]);

  const gmvPaise = confirmedAgg._sum.totalPayablePaise ?? 0;
  const platformRevenuePaise =
    (confirmedAgg._sum.hostCommissionPaise ?? 0) + (confirmedAgg._sum.guestServiceFeePaise ?? 0);

  res.json({
    kpis: {
      totalUsers,
      totalHosts,
      pendingHosts,
      totalProperties,
      pendingProperties,
      totalBookings: bookingsAgg,
      confirmedBookings: confirmedAgg._count.id,
      gmvPaise,
      platformRevenuePaise,
      refundedPaise: refundsAgg._sum.amountPaise ?? 0,
      pendingPayoutsPaise: payoutsPendingAgg._sum.netPayoutPaise ?? 0,
      pendingPayoutsCount: payoutsPendingAgg._count.id,
      openTickets,
    },
    recentBookings,
  });
});

// 2. Hosts Management
router.get('/hosts', async (_req, res) => {
  const hosts = await prisma.hostProfile.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      user: { select: { id: true, email: true, fullName: true, phone: true, isActive: true } },
    },
  });
  res.json({ hosts });
});

router.patch('/hosts/:id/status', async (req, res) => {
  const { kycStatus, kycNotes } = z
    .object({
      kycStatus: z.enum(['PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'SUSPENDED']),
      kycNotes: z.string().max(1000).optional(),
    })
    .parse(req.body);

  const host = await prisma.hostProfile.update({
    where: { id: req.params.id },
    data: {
      kycStatus,
      kycNotes: kycNotes ?? null,
      verifiedAt: kycStatus === 'APPROVED' ? new Date() : null,
    },
  });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: `HOST_KYC_${kycStatus}`,
    entityType: 'HostProfile',
    entityId: host.id,
    metadata: { kycNotes },
    req,
  });

  res.json({ host });
});

// 3. Properties Moderation
router.get('/properties', async (_req, res) => {
  const properties = await prisma.property.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      photos: { where: { isCover: true }, take: 1 },
      host: { select: { id: true, fullName: true, email: true } },
    },
  });
  res.json({ properties });
});

router.patch('/properties/:id/status', async (req, res) => {
  const { status, rejectionReason, isFeatured } = z
    .object({
      status: z.enum(['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'SUSPENDED']).optional(),
      rejectionReason: z.string().max(1000).nullable().optional(),
      isFeatured: z.boolean().optional(),
    })
    .parse(req.body);

  const property = await prisma.property.update({
    where: { id: req.params.id },
    data: {
      ...(status ? { status } : {}),
      ...(rejectionReason !== undefined ? { rejectionReason } : {}),
      ...(isFeatured !== undefined ? { isFeatured } : {}),
    },
  });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: `PROPERTY_MODERATED`,
    entityType: 'Property',
    entityId: property.id,
    metadata: { status, isFeatured, rejectionReason },
    req,
  });

  res.json({ property });
});

// 4. Bookings Management
router.get('/bookings', async (_req, res) => {
  const bookings = await prisma.booking.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: {
      property: { select: { id: true, title: true, city: true } },
      guest: { select: { id: true, fullName: true, email: true } },
      host: { select: { id: true, fullName: true, email: true } },
    },
  });
  res.json({ bookings });
});

router.post('/bookings/:id/force-cancel', async (req, res) => {
  const { reason } = z.object({ reason: z.string().min(3).max(500) }).parse(req.body);
  await releaseBookingHold(req.params.id, 'CANCELLED_BY_HOST');
  const booking = await prisma.booking.update({
    where: { id: req.params.id },
    data: { cancellationReason: `[ADMIN] ${reason}` },
  });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'BOOKING_FORCE_CANCELLED',
    entityType: 'Booking',
    entityId: booking.id,
    metadata: { reason },
    req,
  });

  res.json({ booking });
});

// 5. Payments Ledger
router.get('/payments', async (_req, res) => {
  const payments = await prisma.payment.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: {
      booking: {
        select: {
          bookingCode: true,
          guest: { select: { fullName: true, email: true } },
        },
      },
    },
  });
  res.json({ payments });
});

// 6. Refunds Management
router.get('/refunds', async (_req, res) => {
  const refunds = await prisma.refund.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      booking: { select: { bookingCode: true, totalPayablePaise: true } },
      payment: { select: { razorpayPaymentId: true } },
      initiatedBy: { select: { fullName: true, email: true } },
    },
  });
  res.json({ refunds });
});

router.post('/refunds', async (req, res) => {
  try {
    const schema = z.object({
      bookingId: z.string().min(1),
      amountPaise: z.coerce.number().int().min(100),
      reason: z.string().min(3).max(500),
    });
    const data = schema.parse(req.body);

    const payment = await prisma.payment.findFirst({
      where: { bookingId: data.bookingId, status: 'CAPTURED' },
    });
    if (!payment || !payment.razorpayPaymentId) {
      res.status(400).json({ error: 'No captured Razorpay payment found for this booking' });
      return;
    }

    let razorpayRefundId: string | null = null;
    let status: 'PENDING' | 'PROCESSED' = 'PENDING';
    if (isRazorpayConfigured()) {
      const r = await createRazorpayRefund({
        razorpayPaymentId: payment.razorpayPaymentId,
        amountPaise: data.amountPaise,
        notes: { bookingId: data.bookingId, reason: data.reason },
      });
      razorpayRefundId = r.id;
      status = 'PROCESSED';
    }

    const refund = await prisma.refund.create({
      data: {
        bookingId: data.bookingId,
        paymentId: payment.id,
        razorpayRefundId,
        amountPaise: data.amountPaise,
        currency: 'INR',
        reason: data.reason,
        status,
        initiatedById: req.user!.id,
        processedAt: status === 'PROCESSED' ? new Date() : null,
      },
    });

    await logAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'ADMIN_REFUND_INITIATED',
      entityType: 'Refund',
      entityId: refund.id,
      metadata: { amountPaise: data.amountPaise, reason: data.reason },
      req,
    });

    res.status(201).json({ refund });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Refund failed' });
  }
});

// 7. Commissions & Tax Settings
router.get('/commissions', async (_req, res) => {
  let setting = await prisma.commissionSetting.findUnique({ where: { key: 'DEFAULT' } });
  if (!setting) {
    setting = await prisma.commissionSetting.create({ data: { key: 'DEFAULT' } });
  }
  res.json({ setting });
});

router.patch('/commissions', async (req, res) => {
  const schema = z.object({
    hostCommissionBps: z.coerce.number().int().min(0).max(5000),
    guestServiceFeeBps: z.coerce.number().int().min(0).max(3000),
    gstOnServiceFeeBps: z.coerce.number().int().min(0).max(2800),
    accommodationGstLowBps: z.coerce.number().int().min(0).max(2800),
    accommodationGstHighBps: z.coerce.number().int().min(0).max(2800),
    tdsRateBps: z.coerce.number().int().min(0).max(1000),
  });
  const data = schema.parse(req.body);

  const setting = await prisma.commissionSetting.upsert({
    where: { key: 'DEFAULT' },
    create: { key: 'DEFAULT', ...data, updatedById: req.user!.id },
    update: { ...data, updatedById: req.user!.id },
  });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'COMMISSION_RATES_UPDATED',
    entityType: 'CommissionSetting',
    entityId: setting.id,
    metadata: data,
    req,
  });

  res.json({ setting });
});

// 8. Payouts Management
router.get('/payouts', async (_req, res) => {
  const payouts = await prisma.payout.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      hostProfile: {
        select: { displayName: true, bankAccountLast4: true, bankIfsc: true, upiId: true },
      },
      booking: { select: { bookingCode: true, checkIn: true, checkOut: true } },
    },
  });
  res.json({ payouts });
});

router.patch('/payouts/:id', async (req, res) => {
  const { status, referenceNumber, notes } = z
    .object({
      status: z.enum(['PENDING', 'PROCESSING', 'PAID', 'ON_HOLD', 'FAILED']),
      referenceNumber: z.string().max(100).optional(),
      notes: z.string().max(500).optional(),
    })
    .parse(req.body);

  const payout = await prisma.payout.update({
    where: { id: req.params.id },
    data: {
      status,
      referenceNumber: referenceNumber ?? null,
      notes: notes ?? null,
      paidAt: status === 'PAID' ? new Date() : null,
    },
  });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: `PAYOUT_${status}`,
    entityType: 'Payout',
    entityId: payout.id,
    metadata: { referenceNumber },
    req,
  });

  res.json({ payout });
});

// 9. Coupons CRUD
router.get('/coupons', async (_req, res) => {
  const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } });
  res.json({ coupons });
});

router.post('/coupons', async (req, res) => {
  const schema = z.object({
    code: z.string().min(3).max(32),
    description: z.string().min(3).max(200),
    discountType: z.enum(['PERCENT', 'FLAT_PAISE']),
    discountValue: z.coerce.number().int().min(1),
    minBookingPaise: z.coerce.number().int().min(0).default(0),
    maxDiscountPaise: z.coerce.number().int().min(0).nullable().optional(),
    validFrom: z.coerce.date(),
    validUntil: z.coerce.date(),
    usageLimit: z.coerce.number().int().min(1).nullable().optional(),
    isActive: z.boolean().default(true),
  });
  const data = schema.parse(req.body);

  const coupon = await prisma.coupon.create({
    data: { ...data, code: data.code.toUpperCase().trim() },
  });
  res.status(201).json({ coupon });
});

router.patch('/coupons/:id', async (req, res) => {
  const { isActive } = z.object({ isActive: z.boolean() }).parse(req.body);
  const coupon = await prisma.coupon.update({
    where: { id: req.params.id },
    data: { isActive },
  });
  res.json({ coupon });
});

// 10. Reviews Moderation
router.get('/reviews', async (_req, res) => {
  const reviews = await prisma.review.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      property: { select: { title: true } },
      guest: { select: { fullName: true, email: true } },
    },
  });
  res.json({ reviews });
});

router.patch('/reviews/:id', async (req, res) => {
  const { isHidden, moderationNote } = z
    .object({
      isHidden: z.boolean(),
      moderationNote: z.string().max(300).optional(),
    })
    .parse(req.body);

  const review = await prisma.review.update({
    where: { id: req.params.id },
    data: { isHidden, moderationNote: moderationNote ?? null },
  });
  res.json({ review });
});

// 11. Support Desk
router.get('/support', async (_req, res) => {
  const tickets = await prisma.supportTicket.findMany({
    orderBy: { updatedAt: 'desc' },
    include: {
      user: { select: { fullName: true, email: true } },
      booking: { select: { bookingCode: true } },
      messages: { orderBy: { createdAt: 'asc' } },
    },
  });
  res.json({ tickets });
});

router.post('/support/:id/reply', async (req, res) => {
  const { body, status } = z
    .object({
      body: z.string().min(2).max(2000),
      status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']).optional(),
    })
    .parse(req.body);

  const msg = await prisma.supportMessage.create({
    data: {
      ticketId: req.params.id,
      senderId: req.user!.id,
      body,
      isAdmin: true,
    },
  });

  if (status) {
    await prisma.supportTicket.update({
      where: { id: req.params.id },
      data: { status },
    });
  }

  res.status(201).json({ message: msg });
});

// 12. CMS Management
router.get('/cms', async (_req, res) => {
  const contents = await prisma.cmsContent.findMany({ orderBy: { section: 'asc' } });
  res.json({ contents });
});

router.put('/cms/:slug', async (req, res) => {
  const schema = z.object({
    title: z.string().min(2).max(160),
    section: z.string().min(2).max(40),
    content: z.any(),
    isPublished: z.boolean().default(true),
  });
  const data = schema.parse(req.body);

  const item = await prisma.cmsContent.upsert({
    where: { slug: req.params.slug },
    create: {
      slug: req.params.slug,
      title: data.title,
      section: data.section,
      content: data.content as object,
      isPublished: data.isPublished,
      updatedById: req.user!.id,
    },
    update: {
      title: data.title,
      section: data.section,
      content: data.content as object,
      isPublished: data.isPublished,
      updatedById: req.user!.id,
    },
  });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'CMS_UPDATED',
    entityType: 'CmsContent',
    entityId: item.slug,
    req,
  });

  res.json({ content: item });
});

// 13. Audit Logs
router.get('/audit-logs', async (_req, res) => {
  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: 'desc' },
    take: 150,
    include: {
      actor: { select: { fullName: true, email: true, role: true } },
    },
  });
  res.json({ logs });
});

export default router;
