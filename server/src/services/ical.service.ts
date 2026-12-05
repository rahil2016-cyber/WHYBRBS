import ical from 'ical';
import { prisma } from '../lib/prisma.js';
import { enumerateNights } from '../utils/dates.js';

function formatIcsDate(isoDate: string): string {
  return isoDate.replace(/-/g, '');
}

function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function escapeIcsText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

/**
 * Generates an RFC 5545 iCalendar feed for a property's BOOKED and BLOCKED dates.
 */
export async function generatePropertyIcs(propertyId: string, token: string): Promise<string | null> {
  const property = await prisma.property.findFirst({
    where: { id: propertyId, icalExportToken: token },
    select: {
      id: true,
      title: true,
      city: true,
      availabilityBlocks: {
        where: { status: { in: ['BOOKED', 'BLOCKED'] } },
        orderBy: { date: 'asc' },
        select: { date: true, status: true, source: true, bookingId: true },
      },
    },
  });

  if (!property) return null;

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//JUSTBRB//Availability Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(`JUSTBRB - ${property.title}`)}`,
  ];

  // Group contiguous dates with the same status/bookingId into single VEVENT spans
  type Span = { start: string; end: string; status: string; key: string };
  const spans: Span[] = [];

  for (const block of property.availabilityBlocks) {
    const key = `${block.status}:${block.bookingId ?? block.source}`;
    const last = spans[spans.length - 1];
    if (last && last.key === key && addDaysIso(last.end, 0) === block.date) {
      last.end = addDaysIso(block.date, 1);
    } else {
      spans.push({
        start: block.date,
        end: addDaysIso(block.date, 1),
        status: block.status,
        key,
      });
    }
  }

  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  for (const span of spans) {
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:justbrb-${property.id}-${span.start}-${span.end}@justbrb.in`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART;VALUE=DATE:${formatIcsDate(span.start)}`);
    lines.push(`DTEND;VALUE=DATE:${formatIcsDate(span.end)}`);
    lines.push(
      `SUMMARY:${span.status === 'BOOKED' ? 'Reserved on JUSTBRB' : 'Blocked on JUSTBRB'}`
    );
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

/**
 * Fetches and parses an external .ics URL and blocks matching nights as source=ICAL.
 * Never overwrites existing JUSTBRB BOOKED dates; reports conflicts if any.
 */
export async function syncExternalIcalFeed(feedId: string): Promise<{
  eventsImported: number;
  nightsBlocked: number;
  conflictsSkipped: number;
}> {
  const feed = await prisma.iCalFeed.findUnique({
    where: { id: feedId },
    select: { id: true, propertyId: true, url: true },
  });
  if (!feed) {
    throw new Error('iCal feed not found');
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    const response = await fetch(feed.url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} fetching iCal URL`);
    }

    const rawIcs = await response.text();
    const parsed = ical.parseICS(rawIcs);

    let eventsImported = 0;
    let nightsBlocked = 0;
    let conflictsSkipped = 0;

    const nightsToBlock: Array<{ date: string; uid: string }> = [];

    for (const key of Object.keys(parsed)) {
      const ev = parsed[key];
      if (!ev || ev.type !== 'VEVENT' || !ev.start) continue;

      const startIso = new Date(ev.start).toISOString().slice(0, 10);
      const endDate = ev.end ? new Date(ev.end) : new Date(ev.start.getTime() + 86_400_000);
      const endIso = endDate.toISOString().slice(0, 10);
      if (endIso <= startIso) continue;

      eventsImported += 1;
      const nights = enumerateNights(startIso, endIso);
      const uid = typeof ev.uid === 'string' ? ev.uid : key;
      for (const n of nights) {
        nightsToBlock.push({ date: n, uid });
      }
    }

    await prisma.$transaction(async (tx) => {
      for (const item of nightsToBlock) {
        const existing = await tx.availabilityBlock.findUnique({
          where: { propertyId_date: { propertyId: feed.propertyId, date: item.date } },
        });

        if (existing?.status === 'BOOKED') {
          conflictsSkipped += 1;
          continue;
        }

        if (existing) {
          await tx.availabilityBlock.update({
            where: { id: existing.id },
            data: { status: 'BLOCKED', source: 'ICAL', icalUid: item.uid },
          });
        } else {
          await tx.availabilityBlock.create({
            data: {
              propertyId: feed.propertyId,
              date: item.date,
              status: 'BLOCKED',
              source: 'ICAL',
              icalUid: item.uid,
            },
          });
        }
        nightsBlocked += 1;
      }

      await tx.iCalFeed.update({
        where: { id: feed.id },
        data: {
          lastSyncedAt: new Date(),
          lastSyncStatus: 'SUCCESS',
          lastSyncError: null,
          eventsImported,
        },
      });
    });

    return { eventsImported, nightsBlocked, conflictsSkipped };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown iCal sync error';
    await prisma.iCalFeed.update({
      where: { id: feed.id },
      data: {
        lastSyncedAt: new Date(),
        lastSyncStatus: 'ERROR',
        lastSyncError: message,
      },
    });
    throw err;
  }
}
