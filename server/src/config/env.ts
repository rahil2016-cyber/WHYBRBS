import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
for (const envPath of [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'server/.env'),
  path.resolve(currentDir, '../../.env'),
  path.resolve(currentDir, '../../../.env'),
]) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath, override: false });
  }
}

const emptyToUndefined = (val: unknown) =>
  typeof val === 'string' && val.trim() === '' ? undefined : val;

const envSchema = z.object({
  PORT: z.preprocess(emptyToUndefined, z.coerce.number().int().positive().default(4000)),
  NODE_ENV: z.preprocess(
    emptyToUndefined,
    z.enum(['development', 'test', 'production']).default('development')
  ),
  CLIENT_URL: z.preprocess(emptyToUndefined, z.string().default('http://localhost:5173')),
  DATABASE_URL: z.preprocess(
    emptyToUndefined,
    z.string().min(1).default('mysql://root:password@localhost:3306/justbrb')
  ),
  JWT_ACCESS_SECRET: z.preprocess(
    emptyToUndefined,
    z.string().min(16).default('dev_only_access_secret_replace_in_prod_123456')
  ),
  JWT_REFRESH_SECRET: z.preprocess(
    emptyToUndefined,
    z.string().min(16).default('dev_only_refresh_secret_replace_in_prod_654321')
  ),
  JWT_ACCESS_EXPIRES_IN: z.preprocess(emptyToUndefined, z.string().default('15m')),
  JWT_REFRESH_EXPIRES_IN: z.preprocess(emptyToUndefined, z.string().default('7d')),
  RAZORPAY_KEY_ID: z.string().optional().default(''),
  RAZORPAY_KEY_SECRET: z.string().optional().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional().default(''),
  UPLOAD_DIR: z.preprocess(emptyToUndefined, z.string().default('uploads')),
  MAX_UPLOAD_MB: z.preprocess(emptyToUndefined, z.coerce.number().int().positive().default(8)),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.preprocess(emptyToUndefined, z.coerce.number().int().positive().default(587)),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  SMTP_FROM: z.preprocess(emptyToUndefined, z.string().default('JUSTBRB <no-reply@justbrb.in>')),
  WHATSAPP_API_URL: z.string().optional().default(''),
  WHATSAPP_TOKEN: z.string().optional().default(''),
  WHATSAPP_PHONE_ID: z.string().optional().default(''),
  FIREBASE_PROJECT_ID: z.string().optional().default(''),
  FIREBASE_CLIENT_EMAIL: z.string().optional().default(''),
  FIREBASE_PRIVATE_KEY: z.string().optional().default(''),
  FIREBASE_SERVICE_ACCOUNT_JSON: z.string().optional().default(''),
});

export const env = envSchema.parse(process.env);

export const isRazorpayConfigured = (): boolean =>
  Boolean(
    env.RAZORPAY_KEY_ID &&
      env.RAZORPAY_KEY_SECRET &&
      !env.RAZORPAY_KEY_ID.includes('REPLACE_ME') &&
      !env.RAZORPAY_KEY_SECRET.includes('REPLACE_ME')
  );
