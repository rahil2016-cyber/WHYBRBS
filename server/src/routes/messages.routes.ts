import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { chatAttachmentUpload } from '../middleware/upload.js';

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
          addressLine: true,
          latitude: true,
          longitude: true,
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
          guestsCount: true,
          status: true,
          totalPayablePaise: true,
          guestCheckIn: { select: { id: true, guestType: true, idType: true } },
        },
      },
      guest: { select: { id: true, fullName: true, email: true, phone: true } },
      host: { select: { id: true, fullName: true, email: true, phone: true } },
      messages: { orderBy: { createdAt: 'asc' } },
    },
  });

  const enriched = threads.map((t) => ({
    ...t,
    unreadCount: t.messages.filter(
      (m) => !m.isSystem && m.senderId !== userId && m.readAt === null
    ).length,
  }));

  res.json({ threads: enriched });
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

// Mark counterpart messages as read
router.post('/threads/:id/read', requireAuth, async (req, res) => {
  const threadId = String(req.params.id);
  const thread = await prisma.conversation.findUnique({ where: { id: threadId } });
  if (!thread || (thread.guestId !== req.user!.id && thread.hostId !== req.user!.id)) {
    res.status(404).json({ error: 'Conversation not found' });
    return;
  }

  await prisma.message.updateMany({
    where: {
      conversationId: threadId,
      senderId: { not: req.user!.id },
      readAt: null,
    },
    data: { readAt: new Date() },
  });

  res.json({ ok: true });
});

// Send a message (with optional image/PDF attachment)
router.post(
  '/threads/:id/send',
  requireAuth,
  chatAttachmentUpload.single('attachment'),
  async (req, res) => {
    try {
      const threadId = String(req.params.id);
      const thread = await prisma.conversation.findUnique({ where: { id: threadId } });
      if (!thread) {
        res.status(404).json({ error: 'Conversation not found' });
        return;
      }
      if (thread.guestId !== req.user!.id && thread.hostId !== req.user!.id) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }

      const bodyText = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
      const attachmentUrl = req.file ? `/uploads/${req.file.filename}` : null;

      if (!bodyText && !attachmentUrl) {
        res.status(400).json({ error: 'Message text or attachment is required' });
        return;
      }

      const message = await prisma.$transaction(async (tx) => {
        const m = await tx.message.create({
          data: {
            conversationId: thread.id,
            senderId: req.user!.id,
            body: bodyText || 'Shared an attachment',
            attachmentUrl,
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
  }
);

export default router;
