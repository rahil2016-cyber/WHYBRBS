import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  CLIENT_URL: z.string().url().default('http://localhost:5173'),
  DATABASE_URL: z.string().min(1).default('mysql://root:password@localhost:3306/justbrb'),
  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default('dev_only_access_secret_replace_in_prod_123456'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16)
    .default('dev_only_refresh_secret_replace_in_prod_654321'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  RAZORPAY_KEY_ID: z.string().optional().default(''),
  RAZORPAY_KEY_SECRET: z.string().optional().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional().default(''),
  UPLOAD_DIR: z.string().default('uploads'),
  MAX_UPLOAD_MB: z.coerce.number().int().positive().default(8),
});

export const env = envSchema.parse(process.env);

export const isRazorpayConfigured = (): boolean =>
  Boolean(
    env.RAZORPAY_KEY_ID &&
      env.RAZORPAY_KEY_SECRET &&
      !env.RAZORPAY_KEY_ID.includes('REPLACE_ME') &&
      !env.RAZORPAY_KEY_SECRET.includes('REPLACE_ME')
  );
