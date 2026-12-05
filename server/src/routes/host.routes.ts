import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { isValidIsoDate } from '../utils/dates.js';
import { logAudit } from '../services/audit.service.js';

const router = Router();

// Guest submits host onboarding & KYC
router.post('/onboarding', requireAuth, async (req, res) => {
  try {
    const schema = z.object({
      displayName: z.string().min(2).max(100),
      bio: z.string().max(1500).optional(),
      city: z.string().min(2).max(80),
      state: z.string().min(2).max(80),
      panNumber: z.string().min(10).max(10).optional(),
      gstNumber: z.string().max(15).optional(),
      bankAccountName: z.string().min(2).max(120),
      bankAccountNumber: z.string().min(6).max(24),
      bankIfsc: z.string().min(11).max(11),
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

      if (req.user!.role === 'GUEST') {
        await tx.user.update({
          where: { id: req.user!.id },
          data: { role: 'HOST' },
        });
      }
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

router.get('/dashboard', requireAuth, requireRole('HOST', 'ADMIN', 'SUPER_ADMIN'), async (req, res) => {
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

  res.json({
    hostProfile,
    stats: {
      propertiesCount: properties.length,
      confirmedBookingsCount: confirmedBookings.length,
      awaitingApprovalCount,
      totalEarningsPaise,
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
