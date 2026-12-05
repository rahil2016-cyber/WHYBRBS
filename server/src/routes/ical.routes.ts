import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { generatePropertyIcs, syncExternalIcalFeed } from '../services/ical.service.js';

const router = Router();

// Public RFC 5545 iCal export
router.get('/export/:propertyId/:token.ics', async (req, res) => {
  const propertyId = String(req.params.propertyId);
  const token = String(req.params.token);
  const ics = await generatePropertyIcs(propertyId, token);
  if (!ics) {
    res.status(404).send('Calendar not found');
    return;
  }
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="justbrb-${propertyId}.ics"`);
  res.send(ics);
});

// Host adds external iCal feed
router.post('/feeds', requireAuth, async (req, res) => {
  try {
    const schema = z.object({
      propertyId: z.string().min(1),
      name: z.string().min(2).max(80),
      url: z.string().url(),
    });
    const data = schema.parse(req.body);

    const prop = await prisma.property.findUnique({ where: { id: data.propertyId } });
    if (!prop || prop.hostId !== req.user!.id) {
      res.status(404).json({ error: 'Property not found' });
      return;
    }

    const feed = await prisma.iCalFeed.create({ data });
    res.status(201).json({ feed });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid iCal feed' });
  }
});

// Host triggers manual sync of an external iCal feed
router.post('/feeds/:feedId/sync', requireAuth, async (req, res) => {
  try {
    const feed = await prisma.iCalFeed.findUnique({
      where: { id: String(req.params.feedId) },
      include: { property: { select: { hostId: true } } },
    });
    if (!feed || feed.property.hostId !== req.user!.id) {
      res.status(404).json({ error: 'Feed not found' });
      return;
    }

    const result = await syncExternalIcalFeed(feed.id);
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to sync external iCal URL',
    });
  }
});

router.delete('/feeds/:feedId', requireAuth, async (req, res) => {
  const feed = await prisma.iCalFeed.findUnique({
    where: { id: String(req.params.feedId) },
    include: { property: { select: { hostId: true } } },
  });
  if (!feed || feed.property.hostId !== req.user!.id) {
    res.status(404).json({ error: 'Feed not found' });
    return;
  }
  await prisma.iCalFeed.delete({ where: { id: feed.id } });
  res.json({ ok: true });
});

export default router;
