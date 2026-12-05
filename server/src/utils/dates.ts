const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(dateStr: string): boolean {
  if (!ISO_DATE_RE.test(dateStr)) return false;
  const parsed = new Date(`${dateStr}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === dateStr;
}

export function enumerateNights(checkIn: string, checkOut: string): string[] {
  if (!isValidIsoDate(checkIn) || !isValidIsoDate(checkOut)) {
    throw new Error('Invalid check-in or check-out date format (expected YYYY-MM-DD)');
  }
  const start = new Date(`${checkIn}T00:00:00.000Z`);
  const end = new Date(`${checkOut}T00:00:00.000Z`);
  if (end <= start) {
    throw new Error('Check-out date must be after check-in date');
  }

  const nights: string[] = [];
  const cursor = new Date(start);
  while (cursor < end) {
    nights.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (nights.length > 365) {
      throw new Error('Stay cannot exceed 365 nights');
    }
  }
  return nights;
}

export function isWeekendNight(dateStr: string): boolean {
  const day = new Date(`${dateStr}T00:00:00.000Z`).getUTCDay();
  // Friday (5) or Saturday (6)
  return day === 5 || day === 6;
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}
