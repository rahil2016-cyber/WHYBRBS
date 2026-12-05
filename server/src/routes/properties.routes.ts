import { Router } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import { propertyPhotoUpload } from '../middleware/upload.js';
import { enumerateNights } from '../utils/dates.js';
import { logAudit } from '../services/audit.service.js';

const router = Router();

function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  return `${base}-${crypto.randomBytes(3).toString('hex')}`;
}

// Public search & discovery
router.get('/', optionalAuth, async (req, res) => {
  try {
    const {
      city,
      checkIn,
      checkOut,
      guests,
      minPricePaise,
      maxPricePaise,
      propertyType,
      instantBook,
      amenity,
      featured,
      sort = 'featured',
      page = '1',
      limit = '18',
    } = req.query as Record<string, string | undefined>;

    const where: Prisma.PropertyWhereInput = {
      status: 'APPROVED',
    };

    if (city && city.trim()) {
      where.OR = [
        { city: { contains: city.trim() } },
        { state: { contains: city.trim() } },
        { title: { contains: city.trim() } },
      ];
    }
    if (guests && Number(guests) > 0) {
      where.maxGuests = { gte: Number(guests) };
    }
    if (minPricePaise || maxPricePaise) {
      where.basePricePaise = {
        ...(minPricePaise ? { gte: Number(minPricePaise) } : {}),
        ...(maxPricePaise ? { lte: Number(maxPricePaise) } : {}),
      };
    }
    if (propertyType && propertyType !== 'ALL') {
      where.propertyType = propertyType;
    }
    if (instantBook === 'true') {
      where.instantBook = true;
    }
    if (featured === 'true') {
      where.isFeatured = true;
    }

    if (checkIn && checkOut) {
      const nights = enumerateNights(checkIn, checkOut);
      where.availabilityBlocks = {
        none: {
          date: { in: nights },
          status: { in: ['BOOKED', 'BLOCKED'] },
        },
      };
    }

    let orderBy: Prisma.PropertyOrderByWithRelationInput[] = [
      { isFeatured: 'desc' },
      { averageRating: 'desc' },
      { createdAt: 'desc' },
    ];
    if (sort === 'price_asc') orderBy = [{ basePricePaise: 'asc' }];
    if (sort === 'price_desc') orderBy = [{ basePricePaise: 'desc' }];
    if (sort === 'rating') orderBy = [{ averageRating: 'desc' }, { reviewCount: 'desc' }];

    const pageNum = Math.max(1, Number(page) || 1);
    const take = Math.min(40, Math.max(1, Number(limit) || 18));
    const skip = (pageNum - 1) * take;

    const [items, total] = await Promise.all([
      prisma.property.findMany({
        where,
        orderBy,
        skip,
        take,
        include: {
          photos: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }], take: 5 },
          host: {
            select: {
              id: true,
              fullName: true,
              avatarUrl: true,
              hostProfile: { select: { displayName: true, kycStatus: true } },
            },
          },
        },
      }),
      prisma.property.count({ where }),
    ]);

    // Optional amenity filter (JSON array)
    const filtered = amenity
      ? items.filter((p) => Array.isArray(p.amenities) && (p.amenities as string[]).includes(amenity))
      : items;

    res.json({
      properties: filtered,
      pagination: { page: pageNum, limit: take, total },
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to search properties',
    });
  }
});

// Public property detail by slug or id
router.get('/:idOrSlug', optionalAuth, async (req, res) => {
  const idOrSlug = String(req.params.idOrSlug);
  const property = await prisma.property.findFirst({
    where: {
      OR: [{ id: idOrSlug }, { slug: idOrSlug }],
    },
    include: {
      photos: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }] },
      host: {
        select: {
          id: true,
          fullName: true,
          avatarUrl: true,
          createdAt: true,
          hostProfile: {
            select: {
              displayName: true,
              bio: true,
              city: true,
              state: true,
              kycStatus: true,
              responseRatePct: true,
            },
          },
        },
      },
      reviews: {
        where: { isHidden: false },
        orderBy: { createdAt: 'desc' },
        take: 20,
        include: {
          guest: { select: { id: true, fullName: true, avatarUrl: true } },
        },
      },
      availabilityBlocks: {
        where: {
          date: { gte: new Date().toISOString().slice(0, 10) },
          status: { in: ['BOOKED', 'BLOCKED'] },
        },
        select: { date: true, status: true, customPricePaise: true },
        orderBy: { date: 'asc' },
      },
    },
  });

  if (!property) {
    res.status(404).json({ error: 'Property not found' });
    return;
  }

  const isOwnerOrAdmin =
    req.user &&
    (req.user.id === property.hostId ||
      req.user.role === 'ADMIN' ||
      req.user.role === 'SUPER_ADMIN');

  if (property.status !== 'APPROVED' && !isOwnerOrAdmin) {
    res.status(404).json({ error: 'Property not found' });
    return;
  }

  res.json({ property });
});

const propertyBodySchema = z.object({
  title: z.string().min(5).max(140),
  description: z.string().min(20).max(5000),
  propertyType: z.string().min(2).max(50),
  roomType: z.string().default('Entire place'),
  city: z.string().min(2).max(80),
  state: z.string().min(2).max(80),
  addressLine: z.string().min(5).max(240),
  pincode: z.string().max(12).optional(),
  maxGuests: z.coerce.number().int().min(1).max(30),
  bedrooms: z.coerce.number().int().min(0).max(20),
  beds: z.coerce.number().int().min(1).max(30),
  bathrooms: z.coerce.number().int().min(1).max(20),
  basePricePaise: z.coerce.number().int().min(50_000), // min ₹500
  weekendPricePaise: z.coerce.number().int().min(50_000).nullable().optional(),
  cleaningFeePaise: z.coerce.number().int().min(0).default(0),
  extraGuestFeePaise: z.coerce.number().int().min(0).default(0),
  securityDepositPaise: z.coerce.number().int().min(0).default(0),
  instantBook: z.boolean().default(true),
  amenities: z.array(z.string()).default([]),
  houseRules: z.string().max(2000).optional(),
  checkInTime: z.string().default('14:00'),
  checkOutTime: z.string().default('11:00'),
  minNights: z.coerce.number().int().min(1).max(30).default(1),
  maxNights: z.coerce.number().int().min(1).max(365).default(30),
  cancellationPolicy: z.enum(['FLEXIBLE', 'MODERATE', 'STRICT']).default('MODERATE'),
});

// Host creates a property listing
router.post('/', requireAuth, requireRole('HOST', 'ADMIN', 'SUPER_ADMIN'), async (req, res) => {
  try {
    const data = propertyBodySchema.parse(req.body);
    const property = await prisma.property.create({
      data: {
        ...data,
        hostId: req.user!.id,
        slug: slugify(data.title),
        status: 'DRAFT',
      },
      include: { photos: true },
    });

    await logAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'PROPERTY_CREATED',
      entityType: 'Property',
      entityId: property.id,
      req,
    });

    res.status(201).json({ property });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0]?.message ?? 'Invalid property data' });
      return;
    }
    res.status(500).json({ error: 'Failed to create property' });
  }
});

// Host updates property
router.patch('/:id', requireAuth, async (req, res) => {
  try {
    const existing = await prisma.property.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) {
      res.status(404).json({ error: 'Property not found' });
      return;
    }
    if (
      existing.hostId !== req.user!.id &&
      req.user!.role !== 'ADMIN' &&
      req.user!.role !== 'SUPER_ADMIN'
    ) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    const data = propertyBodySchema.partial().parse(req.body);
    const updated = await prisma.property.update({
      where: { id: existing.id },
      data,
      include: { photos: true },
    });

    res.json({ property: updated });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0]?.message ?? 'Invalid update' });
      return;
    }
    res.status(500).json({ error: 'Failed to update property' });
  }
});

// Host submits property for admin approval
router.post('/:id/submit', requireAuth, async (req, res) => {
  const existing = await prisma.property.findUnique({
    where: { id: String(req.params.id) },
    include: { photos: true },
  });
  if (!existing || existing.hostId !== req.user!.id) {
    res.status(404).json({ error: 'Property not found' });
    return;
  }
  if (existing.photos.length === 0) {
    res.status(400).json({ error: 'Please upload at least one photo before submitting for approval' });
    return;
  }

  const updated = await prisma.property.update({
    where: { id: existing.id },
    data: { status: 'PENDING_APPROVAL', rejectionReason: null },
  });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'PROPERTY_SUBMITTED_FOR_APPROVAL',
    entityType: 'Property',
    entityId: existing.id,
    req,
  });

  res.json({ property: updated });
});

// Protected photo upload for property
router.post(
  '/:id/photos',
  requireAuth,
  propertyPhotoUpload.array('photos', 10),
  async (req, res) => {
    const existing = await prisma.property.findUnique({
      where: { id: String(req.params.id) },
      include: { photos: true },
    });
    if (!existing) {
      res.status(404).json({ error: 'Property not found' });
      return;
    }
    if (
      existing.hostId !== req.user!.id &&
      req.user!.role !== 'ADMIN' &&
      req.user!.role !== 'SUPER_ADMIN'
    ) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    const files = (req.files as Express.Multer.File[]) ?? [];
    if (files.length === 0) {
      res.status(400).json({ error: 'No valid image files uploaded' });
      return;
    }

    const hasCover = existing.photos.some((p) => p.isCover);
    const startOrder = existing.photos.length;

    const created = await Promise.all(
      files.map((file, idx) =>
        prisma.propertyPhoto.create({
          data: {
            propertyId: existing.id,
            url: `/uploads/${file.filename}`,
            sortOrder: startOrder + idx,
            isCover: !hasCover && idx === 0,
          },
        })
      )
    );

    res.status(201).json({ photos: created });
  }
);

export default router;
