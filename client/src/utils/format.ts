const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const inrWholeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatINR(paise: number, includeDecimals = false): string {
  const rupees = paise / 100;
  if (!includeDecimals && paise % 100 === 0) {
    return inrWholeFormatter.format(rupees);
  }
  return inrFormatter.format(rupees);
}

export function formatDateRange(checkIn: string, checkOut: string): string {
  const fmt = new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return `${fmt.format(new Date(`${checkIn}T00:00:00`))} – ${fmt.format(
    new Date(`${checkOut}T00:00:00`)
  )}`;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}
