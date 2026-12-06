import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { propertyPhotoUpload } from '../middleware/upload.js';
import { isValidIsoDate } from '../utils/dates.js';
import { logAudit } from '../services/audit.service.js';

const router = Router();

// Protected Government ID upload for Host KYC
router.post(
  '/gov-id',
  requireAuth,
  propertyPhotoUpload.single('govId'),
  async (req, res) => {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Please upload a valid Government ID image (JPG/PNG/WebP)' });
      return;
    }
    res.status(201).json({ url: `/uploads/${file.filename}` });
  }
);

// Guest submits host onboarding & KYC
router.post('/onboarding', requireAuth, async (req, res) => {
  try {
    const schema = z.object({
      displayName: z.string().min(2).max(100),
      legalName: z.string().min(2).max(120).optional(),
      govIdUrl: z.string().max(500).optional(),
      bio: z.string().max(1500).optional(),
      city: z.string().min(2).max(80),
      state: z.string().min(2).max(80),
      panNumber: z
        .string()
        .regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'PAN must be 10 characters (e.g. ABCDE1234F)')
        .optional(),
      gstNumber: z.string().max(15).optional(),
      bankAccountName: z.string().min(2).max(120),
      bankAccountNumber: z.string().min(6).max(24),
      bankIfsc: z
        .string()
        .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'IFSC must be 11 characters (e.g. HDFC0001234)'),
      upiId: z.string().max(100).optional(),
    });
    const data = schema.parse(req.body);
    const last4 = data.bankAccountNumber.slice(-4);

    const profile = await prisma.$transaction(async (tx) => {
      const upserted = await tx.hostProfile.upsert({
        where: { userId: req.user!.id },
        create: {
          userId: req.user!.id,
          displayName: data.displayName,
          legalName: data.legalName ?? data.displayName,
          govIdUrl: data.govIdUrl ?? null,
          bio: data.bio ?? null,
          city: data.city,
          state: data.state,
          panNumber: data.panNumber?.toUpperCase() ?? null,
          gstNumber: data.gstNumber?.toUpperCase() ?? null,
          bankAccountName: data.bankAccountName,
          bankAccountLast4: last4,
          bankIfsc: data.bankIfsc.toUpperCase(),
          upiId: data.upiId ?? null,
          kycStatus: 'UNDER_REVIEW',
        },
        update: {
          displayName: data.displayName,
          legalName: data.legalName ?? data.displayName,
          ...(data.govIdUrl ? { govIdUrl: data.govIdUrl } : {}),
          bio: data.bio ?? null,
          city: data.city,
          state: data.state,
          panNumber: data.panNumber?.toUpperCase() ?? null,
          gstNumber: data.gstNumber?.toUpperCase() ?? null,
          bankAccountName: data.bankAccountName,
          bankAccountLast4: last4,
          bankIfsc: data.bankIfsc.toUpperCase(),
          upiId: data.upiId ?? null,
          kycStatus: 'UNDER_REVIEW',
        },
      });

      await tx.user.update({
        where: { id: req.user!.id },
        data: {
          isHost: true,
          ...(req.user!.role === 'GUEST' ? { role: 'HOST' } : {}),
        },
      });
      return upserted;
    });

    await logAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'HOST_ONBOARDING_SUBMITTED',
      entityType: 'HostProfile',
      entityId: profile.id,
      req,
    });

    res.status(201).json({ hostProfile: profile });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0]?.message ?? 'Invalid onboarding details' });
      return;
    }
    res.status(500).json({ error: 'Failed to submit host onboarding' });
  }
});

router.get('/dashboard', requireAuth, async (req, res) => {
  const hostId = req.user!.id;

  const [properties, bookings, hostProfile] = await Promise.all([
    prisma.property.findMany({
      where: { hostId },
      include: {
        photos: { where: { isCover: true }, take: 1 },
        icalFeeds: true,
        _count: { select: { bookings: true, reviews: true } },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.booking.findMany({
      where: { hostId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        property: { select: { id: true, title: true, slug: true } },
        guest: { select: { id: true, fullName: true, email: true, phone: true } },
        guestCheckIn: { select: { id: true, guestType: true, idType: true, indiaArrivalDate: true } },
        payout: true,
      },
    }),
    prisma.hostProfile.findUnique({
      where: { userId: hostId },
      include: { payouts: { orderBy: { createdAt: 'desc' }, take: 30 } },
    }),
  ]);

  const confirmedBookings = bookings.filter((b) =>
    ['CONFIRMED', 'COMPLETED'].includes(b.status)
  );
  const totalEarningsPaise = confirmedBookings.reduce((s, b) => s + b.hostPayoutPaise, 0);
  const awaitingApprovalCount = bookings.filter(
    (b) => b.status === 'AWAITING_HOST_APPROVAL'
  ).length;
  const today = new Date().toISOString().slice(0, 10);
  const upcomingCheckinsCount = bookings.filter(
    (b) => b.status === 'CONFIRMED' && b.checkIn >= today
  ).length;
  const activeListingsCount = properties.filter((p) => p.status === 'APPROVED').length;
  const ratedProps = properties.filter((p) => p.reviewCount > 0);
  const averageRating =
    ratedProps.length > 0
      ? Number(
          (ratedProps.reduce((s, p) => s + p.averageRating, 0) / ratedProps.length).toFixed(2)
        )
      : 4.9;

  res.json({
    hostProfile,
    stats: {
      propertiesCount: properties.length,
      activeListingsCount,
      confirmedBookingsCount: confirmedBookings.length,
      upcomingCheckinsCount,
      awaitingApprovalCount,
      totalEarningsPaise,
      averageRating,
    },
    properties,
    bookings,
  });
});

// Host calendar management (block/unblock dates or set custom price in paise)
router.get('/properties/:id/calendar', requireAuth, async (req, res) => {
  const property = await prisma.property.findUnique({
    where: { id: String(req.params.id) },
    include: {
      availabilityBlocks: { orderBy: { date: 'asc' } },
      icalFeeds: true,
    },
  });
  if (!property || property.hostId !== req.user!.id) {
    res.status(404).json({ error: 'Property not found' });
    return;
  }
  res.json({
    property: {
      id: property.id,
      title: property.title,
      basePricePaise: property.basePricePaise,
      icalExportToken: property.icalExportToken,
    },
    blocks: property.availabilityBlocks,
    icalFeeds: property.icalFeeds,
  });
});

router.post('/properties/:id/calendar', requireAuth, async (req, res) => {
  try {
    const schema = z.object({
      dates: z.array(z.string()).min(1).max(90),
      status: z.enum(['AVAILABLE', 'BLOCKED']),
      customPricePaise: z.coerce.number().int().min(50_000).nullable().optional(),
      notes: z.string().max(200).optional(),
    });
    const data = schema.parse(req.body);

    const property = await prisma.property.findUnique({ where: { id: String(req.params.id) } });
    if (!property || property.hostId !== req.user!.id) {
      res.status(404).json({ error: 'Property not found' });
      return;
    }

    for (const d of data.dates) {
      if (!isValidIsoDate(d)) {
        res.status(400).json({ error: `Invalid date: ${d}` });
        return;
      }
    }

    const results = await prisma.$transaction(async (tx) => {
      const updated = [];
      for (const date of data.dates) {
        const existing = await tx.availabilityBlock.findUnique({
          where: { propertyId_date: { propertyId: property.id, date } },
        });
        if (existing?.status === 'BOOKED') {
          continue; // Never overwrite an active booking
        }
        if (existing) {
          updated.push(
            await tx.availabilityBlock.update({
              where: { id: existing.id },
              data: {
                status: data.status,
                customPricePaise: data.customPricePaise ?? existing.customPricePaise,
                source: 'HOST',
                notes: data.notes ?? null,
              },
            })
          );
        } else {
          updated.push(
            await tx.availabilityBlock.create({
              data: {
                propertyId: property.id,
                date,
                status: data.status,
                customPricePaise: data.customPricePaise ?? null,
                source: 'HOST',
                notes: data.notes ?? null,
              },
            })
          );
        }
      }
      return updated;
    });

    res.json({ updated: results });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Calendar update failed' });
  }
});

export default router;
