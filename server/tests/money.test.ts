import { describe, expect, it } from 'vitest';
import {
  applyBps,
  calculateBookingQuote,
  formatINR,
  rupeesToPaise,
} from '../src/utils/money.js';

describe('INR Integer Paise & Pricing Engine', () => {
  it('formats Indian Rupees using en-IN grouping', () => {
    expect(formatINR(1250000)).toBe('₹12,500');
    expect(formatINR(1250050, true)).toBe('₹12,500.50');
    expect(formatINR(10000000)).toBe('₹1,00,000');
  });

  it('converts rupees to exact integer paise', () => {
    expect(rupeesToPaise(6200)).toBe(620000);
    expect(rupeesToPaise(199.99)).toBe(19999);
  });

  it('computes 12% accommodation GST for tariff <= ₹7,500/night', () => {
    const quote = calculateBookingQuote({
      nightlyRatesPaise: [600_000, 600_000], // ₹6,000/night x 2 = ₹12,000
      cleaningFeePaise: 100_000, // ₹1,000
      extraGuestFeePerNightPaise: 0,
      guestsCount: 2,
    });

    expect(quote.taxableAccommodationPaise).toBe(1_300_000);
    expect(quote.accommodationGstPaise).toBe(applyBps(1_300_000, 1200)); // 12%
    expect(quote.guestServiceFeePaise).toBe(applyBps(1_300_000, 800)); // 8%
    expect(quote.gstOnServiceFeePaise).toBe(applyBps(quote.guestServiceFeePaise, 1800)); // 18%
    expect(quote.hostCommissionPaise).toBe(applyBps(1_300_000, 1200)); // 12%
    expect(quote.tdsPaise).toBe(applyBps(1_300_000, 100)); // 1%
    expect(quote.hostPayoutPaise).toBe(
      1_300_000 - quote.hostCommissionPaise - quote.tdsPaise
    );
  });

  it('computes 18% accommodation GST for tariff > ₹7,500/night', () => {
    const quote = calculateBookingQuote({
      nightlyRatesPaise: [1_000_000], // ₹10,000/night
      cleaningFeePaise: 0,
      extraGuestFeePerNightPaise: 0,
      guestsCount: 2,
    });
    expect(quote.accommodationGstPaise).toBe(180_000); // 18% of 10,000
  });
});
