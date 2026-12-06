/**
 * Exact integer paise arithmetic and INR (en-IN) formatting utilities.
 * 1 INR = 100 paise. All monetary values stored & computed as integer paise.
 */

export const CURRENCY = 'INR' as const;
export const CURRENCY_SYMBOL = '₹' as const;

/** Threshold for 0% Indian accommodation GST: <= ₹1,000/night = 100,000 paise */
export const GST_ZERO_TARIFF_THRESHOLD_PAISE = 100_000;
/** Threshold for 12% vs 18% Indian accommodation GST: ₹7,500/night = 750,000 paise */
export const GST_HIGH_TARIFF_THRESHOLD_PAISE = 750_000;

export function assertIntegerPaise(value: number, label = 'amount'): number {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`Invalid integer paise for ${label}: ${value}`);
  }
  return value;
}

export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

export function paiseToRupees(paise: number): number {
  return paise / 100;
}

/**
 * Exact basis-points multiplication rounded to nearest integer paise.
 * e.g., 1200 bps = 12.00%
 */
export function applyBps(amountPaise: number, bps: number): number {
  assertIntegerPaise(amountPaise, 'applyBps amount');
  if (!Number.isInteger(bps) || bps < 0) {
    throw new Error(`Invalid basis points: ${bps}`);
  }
  return Math.round((amountPaise * bps) / 10_000);
}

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

export interface CommissionRates {
  hostCommissionBps: number;
  guestServiceFeeBps: number;
  gstOnServiceFeeBps: number;
  accommodationGstLowBps: number;
  accommodationGstHighBps: number;
  tdsRateBps: number;
}

export const DEFAULT_COMMISSION_RATES: CommissionRates = {
  hostCommissionBps: 1200, // 12%
  guestServiceFeeBps: 800, // 8%
  gstOnServiceFeeBps: 1800, // 18% GST on service fee
  accommodationGstLowBps: 1200, // 12% for <= ₹7,500/night
  accommodationGstHighBps: 1800, // 18% for > ₹7,500/night
  tdsRateBps: 100, // 1% TDS u/s 194-O
};

export interface PricingQuoteInput {
  nightlyRatesPaise: number[]; // one entry per night
  cleaningFeePaise: number;
  extraGuestFeePerNightPaise: number;
  guestsCount: number;
  baseGuestsIncluded?: number;
  discountPaise?: number;
  rates?: CommissionRates;
}

export interface PricingQuote {
  currency: 'INR';
  nights: number;
  nightlySubtotalPaise: number;
  cleaningFeePaise: number;
  extraGuestFeePaise: number;
  discountPaise: number;
  taxableAccommodationPaise: number;
  guestServiceFeePaise: number;
  gstOnServiceFeePaise: number;
  accommodationGstPaise: number;
  totalPayablePaise: number;
  hostCommissionPaise: number;
  tdsPaise: number;
  hostPayoutPaise: number;
}

export function calculateBookingQuote(input: PricingQuoteInput): PricingQuote {
  const rates = input.rates ?? DEFAULT_COMMISSION_RATES;
  const nights = input.nightlyRatesPaise.length;
  if (nights <= 0) {
    throw new Error('Stay must be at least 1 night');
  }

  const nightlySubtotalPaise = input.nightlyRatesPaise.reduce(
    (sum, p) => sum + assertIntegerPaise(p, 'nightlyRate'),
    0
  );
  const cleaningFeePaise = assertIntegerPaise(input.cleaningFeePaise, 'cleaningFee');
  const baseGuests = input.baseGuestsIncluded ?? 2;
  const extraGuests = Math.max(0, input.guestsCount - baseGuests);
  const extraGuestFeePaise =
    extraGuests * assertIntegerPaise(input.extraGuestFeePerNightPaise, 'extraGuestFee') * nights;

  const grossAccommodationPaise = nightlySubtotalPaise + cleaningFeePaise + extraGuestFeePaise;
  const rawDiscount = assertIntegerPaise(input.discountPaise ?? 0, 'discount');
  const discountPaise = Math.min(rawDiscount, grossAccommodationPaise);
  const taxableAccommodationPaise = grossAccommodationPaise - discountPaise;

  const avgNightlyPaise = Math.round(nightlySubtotalPaise / nights);
  const accommodationGstBps =
    avgNightlyPaise <= GST_ZERO_TARIFF_THRESHOLD_PAISE
      ? 0
      : avgNightlyPaise > GST_HIGH_TARIFF_THRESHOLD_PAISE
      ? rates.accommodationGstHighBps
      : rates.accommodationGstLowBps;

  const guestServiceFeePaise = applyBps(taxableAccommodationPaise, rates.guestServiceFeeBps);
  const gstOnServiceFeePaise = applyBps(guestServiceFeePaise, rates.gstOnServiceFeeBps);
  const accommodationGstPaise = applyBps(taxableAccommodationPaise, accommodationGstBps);

  const totalPayablePaise =
    taxableAccommodationPaise +
    guestServiceFeePaise +
    gstOnServiceFeePaise +
    accommodationGstPaise;

  const hostCommissionPaise = applyBps(taxableAccommodationPaise, rates.hostCommissionBps);
  const tdsPaise = applyBps(taxableAccommodationPaise, rates.tdsRateBps);
  const hostPayoutPaise = Math.max(0, taxableAccommodationPaise - hostCommissionPaise - tdsPaise);

  return {
    currency: CURRENCY,
    nights,
    nightlySubtotalPaise,
    cleaningFeePaise,
    extraGuestFeePaise,
    discountPaise,
    taxableAccommodationPaise,
    guestServiceFeePaise,
    gstOnServiceFeePaise,
    accommodationGstPaise,
    totalPayablePaise,
    hostCommissionPaise,
    tdsPaise,
    hostPayoutPaise,
  };
}
