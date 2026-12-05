import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../src/services/razorpay.service.js';

describe('Razorpay HMAC-SHA256 Verification', () => {
  it('verifies valid checkout payment signature and rejects tampered ones', () => {
    const secret = 'rzp_test_secret_12345';
    const orderId = 'order_Test123';
    const paymentId = 'pay_Test456';
    const signature = crypto
      .createHmac('sha256', secret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    expect(
      verifyRazorpayPaymentSignature({
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: signature,
        secret,
      })
    ).toBe(true);

    expect(
      verifyRazorpayPaymentSignature({
        razorpayOrderId: orderId,
        razorpayPaymentId: 'pay_Tampered',
        razorpaySignature: signature,
        secret,
      })
    ).toBe(false);
  });

  it('verifies valid raw webhook signature and rejects tampered payload', () => {
    const webhookSecret = 'whsec_test_98765';
    const rawBody = Buffer.from(JSON.stringify({ event: 'payment.captured' }), 'utf8');
    const signature = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');

    expect(
      verifyRazorpayWebhookSignature({
        rawBody,
        signature,
        secret: webhookSecret,
      })
    ).toBe(true);

    expect(
      verifyRazorpayWebhookSignature({
        rawBody: Buffer.from('{"event":"tampered"}', 'utf8'),
        signature,
        secret: webhookSecret,
      })
    ).toBe(false);
  });
});
