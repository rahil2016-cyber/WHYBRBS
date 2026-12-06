import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { formatINR } from '../utils/money.js';

function getSmtpTransporter() {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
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

function normalizeIndianPhone(phone?: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  if (phone.startsWith('+')) return phone;
  return digits ? `+${digits}` : null;
}

export function buildGuestEmailHtml(params: {
  bookingCode: string;
  guestName: string;
  propertyTitle: string;
  coverPhotoUrl: string;
  checkIn: string;
  checkOut: string;
  checkInTime: string;
  checkOutTime: string;
  fullAddress: string;
  mapsUrl: string;
  baseRatePaise: number;
  nights: number;
  nightlySubtotalPaise: number;
  cleaningFeePaise: number;
  gstPaise: number;
  totalPayablePaise: number;
  razorpayPaymentId: string;
  hostName: string;
  hostPhone: string;
  hostEmail: string;
  inboxUrl: string;
}): string {
  return `<!doctype html>
<html>
<body style="margin:0;padding:0;background:#FAF5EE;font-family:'Plus Jakarta Sans',Arial,sans-serif;color:#1C1917;">
  <div style="max-width:600px;margin:24px auto;background:#FFFFFF;border-radius:24px;overflow:hidden;border:1px solid #EADBC9;">
    <div style="background:#FAF5EE;padding:24px 28px;border-bottom:1px solid #EADBC9;">
      <span style="font-family:Georgia,serif;font-size:24px;font-weight:700;letter-spacing:0.04em;color:#1C1917;">JUSTBRB</span>
      <p style="margin:6px 0 0;font-size:13px;color:#6E5D52;">Booking Confirmed · #${params.bookingCode}</p>
    </div>
    <img src="${params.coverPhotoUrl}" alt="${params.propertyTitle}" style="width:100%;height:220px;object-fit:cover;display:block;" />
    <div style="padding:28px;">
      <h1 style="margin:0;font-family:Georgia,serif;font-size:22px;color:#1C1917;">Namaste ${params.guestName}, your stay is confirmed!</h1>
      <p style="margin:8px 0 18px;font-size:14px;color:#6E5D52;">${params.propertyTitle}</p>

      <table style="width:100%;background:#FAF5EE;border-radius:16px;padding:14px;font-size:13px;border-collapse:collapse;">
        <tr>
          <td style="padding:8px 12px;"><strong>Check-in</strong><br/>${params.checkIn} · ${params.checkInTime}</td>
          <td style="padding:8px 12px;"><strong>Check-out</strong><br/>${params.checkOut} · ${params.checkOutTime}</td>
        </tr>
        <tr>
          <td colspan="2" style="padding:8px 12px;border-top:1px solid #EADBC9;">
            <strong>Address:</strong> ${params.fullAddress} ·
            <a href="${params.mapsUrl}" style="color:#D97757;font-weight:600;">Open in Google Maps</a>
          </td>
        </tr>
      </table>

      <h3 style="margin:22px 0 10px;font-size:14px;text-transform:uppercase;letter-spacing:0.05em;color:#6E5D52;">INR Payment Receipt</h3>
      <table style="width:100%;font-size:13px;border-collapse:collapse;">
        <tr><td style="padding:5px 0;">${formatINR(params.baseRatePaise)} × ${params.nights} nights</td><td style="text-align:right;">${formatINR(params.nightlySubtotalPaise, true)}</td></tr>
        <tr><td style="padding:5px 0;">Cleaning Fee</td><td style="text-align:right;">${formatINR(params.cleaningFeePaise, true)}</td></tr>
        <tr><td style="padding:5px 0;">GST &amp; Platform Fee</td><td style="text-align:right;">${formatINR(params.gstPaise, true)}</td></tr>
        <tr style="border-top:1px solid #EADBC9;font-weight:700;font-size:15px;"><td style="padding:10px 0;">Total Paid (INR)</td><td style="text-align:right;">${formatINR(params.totalPayablePaise, true)}</td></tr>
      </table>
      <p style="margin:4px 0 18px;font-size:12px;color:#6E5D52;">Razorpay Transaction ID: <code>${params.razorpayPaymentId}</code></p>

      <div style="background:#F7ECE1;border-radius:14px;padding:14px;font-size:13px;">
        <strong>Host Contact:</strong> ${params.hostName} · ${params.hostPhone} · ${params.hostEmail}
      </div>

      <div style="margin-top:24px;text-align:center;">
        <a href="${params.inboxUrl}" style="display:inline-block;background:#D97757;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:14px 28px;border-radius:999px;">
          Message Host &amp; View Trip
        </a>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export function buildHostEmailHtml(params: {
  bookingCode: string;
  hostName: string;
  guestName: string;
  guestsCount: number;
  propertyTitle: string;
  checkIn: string;
  checkOut: string;
  netPayoutPaise: number;
  inboxUrl: string;
}): string {
  return `<!doctype html>
<html>
<body style="margin:0;padding:0;background:#FAF5EE;font-family:'Plus Jakarta Sans',Arial,sans-serif;color:#1C1917;">
  <div style="max-width:600px;margin:24px auto;background:#FFFFFF;border-radius:24px;overflow:hidden;border:1px solid #EADBC9;">
    <div style="background:#FAF5EE;padding:24px 28px;border-bottom:1px solid #EADBC9;">
      <span style="font-family:Georgia,serif;font-size:24px;font-weight:700;color:#1C1917;">JUSTBRB</span>
      <p style="margin:6px 0 0;font-size:13px;color:#D97757;font-weight:700;">New Confirmed Booking! · #${params.bookingCode}</p>
    </div>
    <div style="padding:28px;">
      <h1 style="margin:0;font-family:Georgia,serif;font-size:22px;">Hi ${params.hostName}, you have a new guest!</h1>
      <p style="margin:8px 0 18px;font-size:14px;color:#6E5D52;">${params.propertyTitle}</p>
      <table style="width:100%;background:#FAF5EE;border-radius:16px;padding:14px;font-size:13px;">
        <tr><td style="padding:6px 10px;"><strong>Guest:</strong> ${params.guestName} (${params.guestsCount} guests)</td></tr>
        <tr><td style="padding:6px 10px;"><strong>Dates:</strong> ${params.checkIn} → ${params.checkOut}</td></tr>
        <tr><td style="padding:6px 10px;"><strong>Net Host Payout (after 12% fee &amp; 1% TDS):</strong> <strong style="color:#15803d;">${formatINR(params.netPayoutPaise, true)}</strong></td></tr>
      </table>
      <div style="margin-top:24px;text-align:center;">
        <a href="${params.inboxUrl}" style="display:inline-block;background:#D97757;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:14px 28px;border-radius:999px;">
          Open Host Inbox
        </a>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export function buildWhatsAppPayload(params: {
  to: string;
  templateName: 'justbrb_guest_booking_confirmed' | 'justbrb_host_booking_confirmed';
  bookingCode: string;
  propertyTitle: string;
  checkIn: string;
  checkOut: string;
  amountPaise: number;
  deepLinkUrl: string;
}) {
  return {
    messaging_product: 'whatsapp',
    to: params.to,
    type: 'template',
    template: {
      name: params.templateName,
      language: { code: 'en' },
      components: [
        {
          type: 'body',
          parameters: [
            { type: 'text', text: params.bookingCode },
            { type: 'text', text: params.propertyTitle },
            { type: 'text', text: `${params.checkIn} to ${params.checkOut}` },
            { type: 'text', text: formatINR(params.amountPaise, true) },
            { type: 'text', text: params.deepLinkUrl },
          ],
        },
      ],
    },
  };
}

async function sendEmailWithLog(params: {
  bookingId: string;
  to: string;
  subject: string;
  html: string;
  templateName: string;
}) {
  const transporter = getSmtpTransporter();
  if (!transporter) {
    await prisma.notificationLog.create({
      data: {
        bookingId: params.bookingId,
        channel: 'EMAIL',
        recipient: params.to,
        templateName: params.templateName,
        status: 'RETRY_PENDING',
        errorMessage: 'SMTP credentials not configured in environment',
      },
    });
    return;
  }

  try {
    await transporter.sendMail({
      from: env.SMTP_FROM,
      to: params.to,
      subject: params.subject,
      html: params.html,
    });
    await prisma.notificationLog.create({
      data: {
        bookingId: params.bookingId,
        channel: 'EMAIL',
        recipient: params.to,
        templateName: params.templateName,
        status: 'SENT',
        sentAt: new Date(),
      },
    });
  } catch (err) {
    await prisma.notificationLog.create({
      data: {
        bookingId: params.bookingId,
        channel: 'EMAIL',
        recipient: params.to,
        templateName: params.templateName,
        status: 'FAILED',
        errorMessage: err instanceof Error ? err.message : 'SMTP send error',
      },
    });
  }
}

async function sendWhatsAppWithLog(params: {
  bookingId: string;
  to: string | null;
  templateName: 'justbrb_guest_booking_confirmed' | 'justbrb_host_booking_confirmed';
  payload: Record<string, unknown>;
}) {
  if (!params.to) {
    await prisma.notificationLog.create({
      data: {
        bookingId: params.bookingId,
        channel: 'WHATSAPP',
        recipient: 'missing_phone',
        templateName: params.templateName,
        status: 'FAILED',
        errorMessage: 'Recipient phone number not provided',
      },
    });
    return;
  }

  if (!env.WHATSAPP_API_URL || !env.WHATSAPP_TOKEN) {
    await prisma.notificationLog.create({
      data: {
        bookingId: params.bookingId,
        channel: 'WHATSAPP',
        recipient: params.to,
        templateName: params.templateName,
        status: 'RETRY_PENDING',
        errorMessage: 'WhatsApp API credentials not configured in environment',
        payload: params.payload as object,
      },
    });
    return;
  }

  try {
    const endpoint = env.WHATSAPP_PHONE_ID
      ? `${env.WHATSAPP_API_URL.replace(/\/$/, '')}/${env.WHATSAPP_PHONE_ID}/messages`
      : env.WHATSAPP_API_URL;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.WHATSAPP_TOKEN}`,
      },
      body: JSON.stringify(params.payload),
    });
    if (!res.ok) {
      throw new Error(`WhatsApp API HTTP ${res.status}`);
    }
    await prisma.notificationLog.create({
      data: {
        bookingId: params.bookingId,
        channel: 'WHATSAPP',
        recipient: params.to,
        templateName: params.templateName,
        status: 'SENT',
        payload: params.payload as object,
        sentAt: new Date(),
      },
    });
  } catch (err) {
    await prisma.notificationLog.create({
      data: {
        bookingId: params.bookingId,
        channel: 'WHATSAPP',
        recipient: params.to,
        templateName: params.templateName,
        status: 'FAILED',
        errorMessage: err instanceof Error ? err.message : 'WhatsApp send error',
        payload: params.payload as object,
      },
    });
  }
}

/**
 * Centralized event trigger called on booking confirmation or host approval.
 * Auto-creates conversation + system timeline bubble, and dispatches 4 notifications in parallel.
 */
export async function onBookingConfirmed(bookingId: string): Promise<void> {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        property: {
          include: { photos: { where: { isCover: true }, take: 1 } },
        },
        guest: true,
        host: true,
        payments: { where: { status: 'CAPTURED' }, take: 1 },
      },
    });

    if (!booking) return;

    // 1. Ensure Conversation thread exists & insert System Event Bubble
    const conversation = await prisma.conversation.upsert({
      where: {
        propertyId_guestId: {
          propertyId: booking.propertyId,
          guestId: booking.guestId,
        },
      },
      create: {
        propertyId: booking.propertyId,
        bookingId: booking.id,
        guestId: booking.guestId,
        hostId: booking.hostId,
      },
      update: { bookingId: booking.id },
    });

    await prisma.message.create({
      data: {
        conversationId: conversation.id,
        senderId: booking.guestId,
        isSystem: true,
        body: `Booking #${booking.bookingCode} confirmed · ${formatINR(
          booking.totalPayablePaise,
          true
        )} paid via Razorpay`,
      },
    });

    const baseUrl = env.CLIENT_URL.replace(/\/$/, '');
    const inboxUrl = `${baseUrl}/messages/${conversation.id}`;
    const coverPhotoUrl =
      booking.property.photos[0]?.url ||
      'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80';
    const fullAddress = `${booking.property.addressLine}, ${booking.property.city}, ${booking.property.state}`;
    const mapsUrl =
      booking.property.latitude && booking.property.longitude
        ? `https://maps.google.com/?q=${booking.property.latitude},${booking.property.longitude}`
        : `https://maps.google.com/?q=${encodeURIComponent(fullAddress)}`;

    const guestPhone = normalizeIndianPhone(booking.guest.phone);
    const hostPhone = normalizeIndianPhone(booking.host.phone);
    const razorpayPaymentId = booking.payments[0]?.razorpayPaymentId || 'RAZORPAY_CAPTURED';

    // 2. Parallel Dispatch (4 notifications; individual failures never block booking)
    await Promise.allSettled([
      sendEmailWithLog({
        bookingId: booking.id,
        to: booking.guest.email,
        subject: `JUSTBRB Booking Confirmed — #${booking.bookingCode}`,
        templateName: 'guest_booking_confirmed',
        html: buildGuestEmailHtml({
          bookingCode: booking.bookingCode,
          guestName: booking.guest.fullName,
          propertyTitle: booking.property.title,
          coverPhotoUrl,
          checkIn: booking.checkIn,
          checkOut: booking.checkOut,
          checkInTime: booking.property.checkInTime,
          checkOutTime: booking.property.checkOutTime,
          fullAddress,
          mapsUrl,
          baseRatePaise: booking.property.basePricePaise,
          nights: booking.nights,
          nightlySubtotalPaise: booking.nightlySubtotalPaise,
          cleaningFeePaise: booking.cleaningFeePaise,
          gstPaise:
            booking.accommodationGstPaise +
            booking.gstOnServiceFeePaise +
            booking.guestServiceFeePaise,
          totalPayablePaise: booking.totalPayablePaise,
          razorpayPaymentId,
          hostName: booking.host.fullName,
          hostPhone: booking.host.phone || 'Available in inbox',
          hostEmail: booking.host.email,
          inboxUrl,
        }),
      }),
      sendEmailWithLog({
        bookingId: booking.id,
        to: booking.host.email,
        subject: `New Confirmed Booking! #${booking.bookingCode}`,
        templateName: 'host_booking_confirmed',
        html: buildHostEmailHtml({
          bookingCode: booking.bookingCode,
          hostName: booking.host.fullName,
          guestName: booking.guest.fullName,
          guestsCount: booking.guestsCount,
          propertyTitle: booking.property.title,
          checkIn: booking.checkIn,
          checkOut: booking.checkOut,
          netPayoutPaise: booking.hostPayoutPaise,
          inboxUrl,
        }),
      }),
      sendWhatsAppWithLog({
        bookingId: booking.id,
        to: guestPhone,
        templateName: 'justbrb_guest_booking_confirmed',
        payload: buildWhatsAppPayload({
          to: guestPhone || '',
          templateName: 'justbrb_guest_booking_confirmed',
          bookingCode: booking.bookingCode,
          propertyTitle: booking.property.title,
          checkIn: booking.checkIn,
          checkOut: booking.checkOut,
          amountPaise: booking.totalPayablePaise,
          deepLinkUrl: inboxUrl,
        }),
      }),
      sendWhatsAppWithLog({
        bookingId: booking.id,
        to: hostPhone,
        templateName: 'justbrb_host_booking_confirmed',
        payload: buildWhatsAppPayload({
          to: hostPhone || '',
          templateName: 'justbrb_host_booking_confirmed',
          bookingCode: booking.bookingCode,
          propertyTitle: booking.property.title,
          checkIn: booking.checkIn,
          checkOut: booking.checkOut,
          amountPaise: booking.hostPayoutPaise,
          deepLinkUrl: inboxUrl,
        }),
      }),
    ]);
  } catch (err) {
    console.error('[onBookingConfirmed] Notification dispatch error:', err);
  }
}
