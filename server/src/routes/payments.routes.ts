import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { webhookLimiter } from '../middleware/rateLimit.js';
import {
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../services/razorpay.service.js';
import { finalizeSuccessfulPayment } from '../services/booking.service.js';
import { logAudit } from '../services/audit.service.js';

const router = Router();

const verifySchema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

router.post('/verify', requireAuth, async (req, res) => {
  try {
    const data = verifySchema.parse(req.body);
    const isValid = verifyRazorpayPaymentSignature({
      razorpayOrderId: data.razorpay_order_id,
      razorpayPaymentId: data.razorpay_payment_id,
      razorpaySignature: data.razorpay_signature,
    });

    if (!isValid) {
      await logAudit({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'PAYMENT_SIGNATURE_INVALID',
        entityType: 'Payment',
        entityId: data.razorpay_order_id,
        req,
      });
      res.status(400).json({ error: 'Invalid Razorpay payment signature' });
      return;
    }

    const result = await finalizeSuccessfulPayment({
      razorpayOrderId: data.razorpay_order_id,
      razorpayPaymentId: data.razorpay_payment_id,
      razorpaySignature: data.razorpay_signature,
    });

    await logAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'PAYMENT_VERIFIED_CAPTURED',
      entityType: 'Booking',
      entityId: result.booking.id,
      metadata: {
        razorpayOrderId: data.razorpay_order_id,
        razorpayPaymentId: data.razorpay_payment_id,
      },
      req,
    });

    res.json({ ok: true, booking: result.booking, payment: result.payment });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: 'Missing payment verification fields' });
      return;
    }
    res.status(500).json({ error: err instanceof Error ? err.message : 'Verification failed' });
  }
});

/**
 * Signed Razorpay Webhook endpoint (expects raw Buffer body mounted in index.ts)
 */
router.post('/webhook', webhookLimiter, async (req, res) => {
  try {
    const signature = req.headers['x-razorpay-signature'];
    if (typeof signature !== 'string' || !Buffer.isBuffer(req.body)) {
      res.status(400).json({ error: 'Invalid webhook payload or missing signature' });
      return;
    }

    const valid = verifyRazorpayWebhookSignature({
      rawBody: req.body,
      signature,
    });

    if (!valid) {
      res.status(401).json({ error: 'Invalid webhook signature' });
      return;
    }

    const event = JSON.parse(req.body.toString('utf8')) as {
      event: string;
      payload?: {
        payment?: {
          entity?: {
            id: string;
            order_id: string;
            method?: string;
          };
        };
        refund?: {
          entity?: {
            id: string;
            payment_id: string;
          };
        };
      };
    };

    if (event.event === 'payment.captured' && event.payload?.payment?.entity) {
      const entity = event.payload.payment.entity;
      await finalizeSuccessfulPayment({
        razorpayOrderId: entity.order_id,
        razorpayPaymentId: entity.id,
        method: entity.method,
        rawPayload: event,
      });
    } else if (event.event === 'payment.failed' && event.payload?.payment?.entity) {
      const entity = event.payload.payment.entity;
      await prisma.payment.updateMany({
        where: { razorpayOrderId: entity.order_id, status: 'CREATED' },
        data: { status: 'FAILED', rawPayload: event as object },
      });
    } else if (event.event === 'refund.processed' && event.payload?.refund?.entity) {
      const refundEntity = event.payload.refund.entity;
      await prisma.refund.updateMany({
        where: { razorpayRefundId: refundEntity.id },
        data: { status: 'PROCESSED', processedAt: new Date() },
      });
    }

    res.json({ received: true });
  } catch (err) {
    console.error('[Razorpay Webhook] Error:', err);
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});

export default router;
