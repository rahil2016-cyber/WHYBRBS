import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// List all conversations where user is guest or host
router.get('/threads', requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const threads = await prisma.conversation.findMany({
    where: {
      OR: [{ guestId: userId }, { hostId: userId }],
    },
    orderBy: { updatedAt: 'desc' },
    include: {
      property: {
        select: {
          id: true,
          title: true,
          slug: true,
          city: true,
          state: true,
          checkInTime: true,
          checkOutTime: true,
          photos: { where: { isCover: true }, take: 1 },
        },
      },
      booking: {
        select: {
          id: true,
          bookingCode: true,
          checkIn: true,
          checkOut: true,
          status: true,
          totalPayablePaise: true,
        },
      },
      guest: { select: { id: true, fullName: true, email: true } },
      host: { select: { id: true, fullName: true, email: true } },
      messages: { orderBy: { createdAt: 'asc' } },
    },
  });

  res.json({ threads });
});

// Start or fetch a conversation for a property
router.post('/threads', requireAuth, async (req, res) => {
  try {
    const schema = z.object({
      propertyId: z.string().min(1),
      bookingId: z.string().optional(),
      initialMessage: z.string().min(1).max(2000).optional(),
    });
    const data = schema.parse(req.body);

    const property = await prisma.property.findUnique({
      where: { id: data.propertyId },
      select: { id: true, hostId: true },
    });
    if (!property) {
      res.status(404).json({ error: 'Property not found' });
      return;
    }
    if (property.hostId === req.user!.id) {
      res.status(400).json({ error: 'Cannot start a guest inquiry on your own property' });
      return;
    }

    const thread = await prisma.conversation.upsert({
      where: {
        propertyId_guestId: {
          propertyId: property.id,
          guestId: req.user!.id,
        },
      },
      create: {
        propertyId: property.id,
        guestId: req.user!.id,
        hostId: property.hostId,
        bookingId: data.bookingId ?? null,
      },
      update: {
        ...(data.bookingId ? { bookingId: data.bookingId } : {}),
      },
    });

    if (data.initialMessage) {
      await prisma.message.create({
        data: {
          conversationId: thread.id,
          senderId: req.user!.id,
          body: data.initialMessage,
        },
      });
    }

    res.status(201).json({ thread });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to start thread' });
  }
});

// Send a message in a conversation
router.post('/threads/:id/send', requireAuth, async (req, res) => {
  try {
    const { body } = z.object({ body: z.string().min(1).max(2000) }).parse(req.body);
    const thread = await prisma.conversation.findUnique({
      where: { id: String(req.params.id) },
    });
    if (!thread) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }
    if (thread.guestId !== req.user!.id && thread.hostId !== req.user!.id) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    const message = await prisma.$transaction(async (tx) => {
      const m = await tx.message.create({
        data: {
          conversationId: thread.id,
          senderId: req.user!.id,
          body,
        },
      });
      await tx.conversation.update({
        where: { id: thread.id },
        data: { updatedAt: new Date() },
      });
      return m;
    });

    res.status(201).json({ message });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to send message' });
  }
});

export default router;
