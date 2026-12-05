import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// Wishlists
router.get('/wishlists', requireAuth, async (req, res) => {
  const items = await prisma.wishlist.findMany({
    where: { userId: req.user!.id },
    orderBy: { createdAt: 'desc' },
    include: {
      property: {
        include: {
          photos: { where: { isCover: true }, take: 1 },
        },
      },
    },
  });
  res.json({ wishlists: items });
});

router.post('/wishlists/toggle', requireAuth, async (req, res) => {
  const { propertyId } = z.object({ propertyId: z.string().min(1) }).parse(req.body);
  const existing = await prisma.wishlist.findUnique({
    where: { userId_propertyId: { userId: req.user!.id, propertyId } },
  });
  if (existing) {
    await prisma.wishlist.delete({ where: { id: existing.id } });
    res.json({ saved: false });
  } else {
    await prisma.wishlist.create({
      data: { userId: req.user!.id, propertyId },
    });
    res.json({ saved: true });
  }
});

// Reviews
router.post('/reviews', requireAuth, async (req, res) => {
  try {
    const schema = z.object({
      bookingId: z.string().min(1),
      rating: z.coerce.number().int().min(1).max(5),
      cleanliness: z.coerce.number().int().min(1).max(5).default(5),
      accuracy: z.coerce.number().int().min(1).max(5).default(5),
      communication: z.coerce.number().int().min(1).max(5).default(5),
      locationRating: z.coerce.number().int().min(1).max(5).default(5),
      valueRating: z.coerce.number().int().min(1).max(5).default(5),
      comment: z.string().min(10).max(2000),
    });
    const data = schema.parse(req.body);

    const booking = await prisma.booking.findUnique({
      where: { id: data.bookingId },
      include: { review: true },
    });
    if (!booking || booking.guestId !== req.user!.id) {
      res.status(404).json({ error: 'Booking not found' });
      return;
    }
    if (!['CONFIRMED', 'COMPLETED'].includes(booking.status)) {
      res.status(400).json({ error: 'Only confirmed or completed stays can be reviewed' });
      return;
    }
    if (booking.review) {
      res.status(409).json({ error: 'You have already reviewed this stay' });
      return;
    }

    const review = await prisma.$transaction(async (tx) => {
      const created = await tx.review.create({
        data: {
          bookingId: booking.id,
          propertyId: booking.propertyId,
          guestId: req.user!.id,
          rating: data.rating,
          cleanliness: data.cleanliness,
          accuracy: data.accuracy,
          communication: data.communication,
          locationRating: data.locationRating,
          valueRating: data.valueRating,
          comment: data.comment,
        },
      });

      const agg = await tx.review.aggregate({
        where: { propertyId: booking.propertyId, isHidden: false },
        _avg: { rating: true },
        _count: { id: true },
      });

      await tx.property.update({
        where: { id: booking.propertyId },
        data: {
          averageRating: Number((agg._avg.rating ?? 0).toFixed(2)),
          reviewCount: agg._count.id,
        },
      });

      return created;
    });

    res.status(201).json({ review });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0]?.message ?? 'Invalid review' });
      return;
    }
    res.status(500).json({ error: 'Failed to submit review' });
  }
});

// Support tickets
router.get('/support/tickets', requireAuth, async (req, res) => {
  const tickets = await prisma.supportTicket.findMany({
    where: { userId: req.user!.id },
    orderBy: { updatedAt: 'desc' },
    include: {
      messages: { orderBy: { createdAt: 'asc' } },
      booking: { select: { id: true, bookingCode: true } },
    },
  });
  res.json({ tickets });
});

router.post('/support/tickets', requireAuth, async (req, res) => {
  try {
    const schema = z.object({
      subject: z.string().min(4).max(160),
      category: z.enum(['BOOKING', 'PAYMENT', 'REFUND', 'HOST_ISSUE', 'ACCOUNT', 'OTHER']),
      priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM'),
      bookingId: z.string().optional(),
      message: z.string().min(10).max(2000),
    });
    const data = schema.parse(req.body);

    const ticket = await prisma.supportTicket.create({
      data: {
        userId: req.user!.id,
        bookingId: data.bookingId || null,
        subject: data.subject,
        category: data.category,
        priority: data.priority,
        messages: {
          create: {
            senderId: req.user!.id,
            body: data.message,
            isAdmin: false,
          },
        },
      },
      include: { messages: true },
    });

    res.status(201).json({ ticket });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid ticket' });
  }
});

router.post('/support/tickets/:id/messages', requireAuth, async (req, res) => {
  const { body } = z.object({ body: z.string().min(2).max(2000) }).parse(req.body);
  const ticket = await prisma.supportTicket.findUnique({ where: { id: String(req.params.id) } });
  if (!ticket || ticket.userId !== req.user!.id) {
    res.status(404).json({ error: 'Ticket not found' });
    return;
  }

  const msg = await prisma.supportMessage.create({
    data: { ticketId: ticket.id, senderId: req.user!.id, body, isAdmin: false },
  });
  res.status(201).json({ message: msg });
});

// Public CMS content
router.get('/cms', async (_req, res) => {
  const items = await prisma.cmsContent.findMany({
    where: { isPublished: true },
    orderBy: { section: 'asc' },
  });
  res.json({ contents: items });
});

export default router;
