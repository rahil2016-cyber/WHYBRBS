import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import { env, isRazorpayConfigured } from '../config/env.js';
import { assertIntegerPaise, CURRENCY } from '../utils/money.js';

let razorpayInstance: Razorpay | null = null;

function getRazorpayClient(): Razorpay {
  if (!isRazorpayConfigured()) {
    throw new Error(
      'Razorpay test credentials are not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server/.env.'
    );
  }
  if (!razorpayInstance) {
    razorpayInstance = new Razorpay({
      key_id: env.RAZORPAY_KEY_ID,
      key_secret: env.RAZORPAY_KEY_SECRET,
    });
  }
  return razorpayInstance;
}

export interface CreateRazorpayOrderParams {
  amountPaise: number;
  receipt: string;
  notes?: Record<string, string>;
}

export async function createRazorpayOrder(params: CreateRazorpayOrderParams) {
  assertIntegerPaise(params.amountPaise, 'Razorpay order amount');
  if (params.amountPaise < 100) {
    throw new Error('Minimum Razorpay order amount is 100 paise (₹1)');
  }

  const client = getRazorpayClient();
  const order = await client.orders.create({
    amount: params.amountPaise,
    currency: CURRENCY,
    receipt: params.receipt.slice(0, 40),
    notes: params.notes ?? {},
  });

  return order;
}

/**
 * Verifies Razorpay Checkout signature:
 * HMAC_SHA256(razorpay_order_id + "|" + razorpay_payment_id, RAZORPAY_KEY_SECRET)
 */
export function verifyRazorpayPaymentSignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  secret?: string;
}): boolean {
  const secret = params.secret ?? env.RAZORPAY_KEY_SECRET;
  if (!secret || secret.includes('REPLACE_ME')) {
    return false;
  }
  const body = `${params.razorpayOrderId}|${params.razorpayPaymentId}`;
  const expected = crypto.createHmac('sha256', secret).update(body).digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(params.razorpaySignature, 'utf8');
  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

/**
 * Verifies Razorpay Webhook signature on raw request body:
 * HMAC_SHA256(rawBody, RAZORPAY_WEBHOOK_SECRET)
 */
export function verifyRazorpayWebhookSignature(params: {
  rawBody: Buffer | string;
  signature: string;
  secret?: string;
}): boolean {
  const secret = params.secret ?? env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || secret.includes('REPLACE_ME')) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', secret)
    .update(params.rawBody)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(params.signature, 'utf8');
  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export async function createRazorpayRefund(params: {
  razorpayPaymentId: string;
  amountPaise: number;
  notes?: Record<string, string>;
}) {
  assertIntegerPaise(params.amountPaise, 'Razorpay refund amount');
  const client = getRazorpayClient();
  return client.payments.refund(params.razorpayPaymentId, {
    amount: params.amountPaise,
    notes: params.notes ?? {},
  });
}
