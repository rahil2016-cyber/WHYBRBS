import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

export function isSmtpConfigured(): boolean {
  return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
}

export function createSmtpTransporter() {
  if (!isSmtpConfigured()) {
    return null;
  }
  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });
}

export async function sendSmtpEmail(params: {
  to: string;
  subject: string;
  html: string;
  text?: string;
}): Promise<{ sent: boolean; configured: boolean; messageId?: string }> {
  const transporter = createSmtpTransporter();
  if (!transporter) {
    console.info('[SMTP] Not configured — email skipped for:', params.to, params.subject);
    return { sent: false, configured: false };
  }

  const info = await transporter.sendMail({
    from: env.SMTP_FROM,
    to: params.to,
    subject: params.subject,
    html: params.html,
    text: params.text,
  });

  return { sent: true, configured: true, messageId: info.messageId };
}

export async function sendWelcomeEmail(params: {
  to: string;
  fullName: string;
  authMethod: 'email' | 'otp';
}): Promise<void> {
  if (!params.to || params.to.endsWith('@phone.justbrb.in')) return;

  const exploreUrl = `${env.CLIENT_URL}/explore`;
  const html = `<!doctype html>
<html>
<body style="margin:0;padding:0;background:#FAF5EE;font-family:'Plus Jakarta Sans',Arial,sans-serif;color:#1F1916;">
  <div style="max-width:580px;margin:24px auto;background:#FFFFFF;border-radius:24px;overflow:hidden;border:1px solid #EADBC9;">
    <div style="background:#FAF5EE;padding:24px 28px;border-bottom:1px solid #EADBC9;">
      <span style="font-family:Georgia,serif;font-size:24px;font-weight:700;letter-spacing:0.04em;color:#1F1916;">JUSTBRB</span>
      <p style="margin:6px 0 0;font-size:13px;color:#6E5D52;">Warm, sunlit private stays across India</p>
    </div>
    <div style="padding:28px;">
      <h1 style="margin:0;font-family:Georgia,serif;font-size:22px;color:#1F1916;">Namaste ${params.fullName}, welcome to JUSTBRB!</h1>
      <p style="margin:12px 0 18px;font-size:14px;line-height:1.6;color:#6E5D52;">
        Your JUSTBRB account is active via ${params.authMethod === 'otp' ? 'verified mobile OTP' : 'email login'}. You can now browse verified villas, apartments, hillside cottages, and heritage havelis with transparent ₹ INR pricing.
      </p>
      <div style="margin-top:22px;text-align:center;">
        <a href="${exploreUrl}" style="display:inline-block;background:#C97353;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:13px 26px;border-radius:999px;">
          Explore Private Stays
        </a>
      </div>
    </div>
  </div>
</body>
</html>`;

  try {
    await sendSmtpEmail({
      to: params.to,
      subject: 'Welcome to JUSTBRB — Your private stays account is ready',
      html,
      text: `Namaste ${params.fullName}, welcome to JUSTBRB! Explore private stays at ${exploreUrl}`,
    });
  } catch (err) {
    console.error('[SMTP] Failed to send welcome email:', err);
  }
}
