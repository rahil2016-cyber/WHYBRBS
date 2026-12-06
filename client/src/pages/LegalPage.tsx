import { Link } from 'react-router-dom';

type LegalType = 'terms' | 'privacy' | 'payments' | 'cancellation';

export function LegalPage({ type }: { type: LegalType }) {
  const titles: Record<LegalType, string> = {
    terms: 'Terms of Service (Marketplace Intermediary)',
    privacy: 'Privacy Policy (DPDP Act 2023)',
    payments: 'Payments, Escrow & Indian Tax Terms',
    cancellation: 'Cancellation & Refund Policy',
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-10">
      <div className="rounded-3xl border border-[#EADBC9] bg-white p-6 shadow-xs sm:p-10">
        <span className="rounded-full bg-[#EFE3D6] px-3 py-1 text-xs font-bold text-[#1F1916]">
          JUSTBRB Legal &amp; Compliance
        </span>
        <h1 className="mt-3 font-display text-3xl font-bold text-[#1F1916]">{titles[type]}</h1>

        <div className="mt-6 space-y-5 text-sm leading-relaxed text-[#6E5D52]">
          {type === 'terms' && (
            <>
              <p>
                <strong className="text-[#1F1916]">1. Marketplace Intermediary (Safe Harbor):</strong>{' '}
                JUSTBRB operates solely as an online accommodation marketplace intermediary under Section 79 of the Information Technology Act, 2000. JUSTBRB does not own, manage, or operate listed properties; Hosts are independent accommodation providers.
              </p>
              <p>
                <strong className="text-[#1F1916]">2. Anti-Circumvention:</strong> All booking inquiries, reservations, and INR payments must be completed exclusively through JUSTBRB. Soliciting or accepting off-platform cash/UPI payments to bypass platform fees or escrow protections is strictly prohibited and may result in account suspension.
              </p>
              <p>
                <strong className="text-[#1F1916]">3. Residential Homestay, RWA &amp; State Tourism Compliance:</strong>{' '}
                JUSTBRB is a marketplace exclusively for private stays, homestays, villas, apartments, and cottages. Hosts are solely responsible for obtaining RWA / Housing Society No-Objection Certificates (NOC) and visitor gate-pass approvals, maintaining valid State Homestay Tourism Registrations (e.g., Karnataka, Goa, Kerala, Himachal Pradesh), and submitting FRRO Form C for foreign guests within 24 hours of arrival.
              </p>
              <p>
                <strong className="text-[#1F1916]">4. Strict No Unauthorized Parties &amp; No Commercial Liquor Policy:</strong>{' '}
                Guests must respect residential quiet hours (10:00 PM – 7:00 AM), society bylaws, and maximum occupancy limits. Unauthorized commercial events, loud parties, and unlicensed commercial liquor service on residential premises are strictly prohibited and may result in immediate stay termination and forfeiture of security deposit.
              </p>
            </>
          )}

          {type === 'privacy' && (
            <>
              <p>
                <strong className="text-[#1F1916]">1. Digital Personal Data Protection (DPDP) Act, 2023:</strong>{' '}
                JUSTBRB processes personal data (name, email, phone, masked KYC/ID records) strictly for facilitating stay bookings, statutory tax compliance, and guest safety with explicit user consent.
              </p>
              <p>
                <strong className="text-[#1F1916]">2. Aadhaar &amp; ID Masking:</strong> Aadhaar numbers submitted during Digital Pre-Check-In are automatically masked to retain only the last 4 digits in accordance with UIDAI security guidelines.
              </p>
              <p>
                <strong className="text-[#1F1916]">3. Data Rights:</strong> Users may request access, correction, or erasure of non-statutory personal data via <Link to="/support" className="font-semibold text-[#C97353] underline">JUSTBRB Support</Link>.
              </p>
            </>
          )}

          {type === 'payments' && (
            <>
              <p>
                <strong className="text-[#1F1916]">1. INR-Only Pricing &amp; GST Slabs:</strong> All transactions are denominated in Indian Rupees (INR ₹) using exact paise arithmetic. Accommodation GST is applied per Indian GST Council slabs (0% up to ₹1,000/night, 12% for ₹1,001–₹7,500/night, and 18% above ₹7,500/night), plus 18% GST on the platform service fee.
              </p>
              <p>
                <strong className="text-[#1F1916]">2. Host Escrow (24h Post Check-In):</strong> Guest payments are held in escrow and released to the Host 24 hours after scheduled check-in to protect against check-in discrepancies.
              </p>
              <p>
                <strong className="text-[#1F1916]">3. Section 194-O TDS &amp; GST TCS:</strong> JUSTBRB deducts 0.1% TDS for Hosts with a verified PAN (or 5% without PAN), and 0.5% TCS where GSTIN is applicable.
              </p>
            </>
          )}

          {type === 'cancellation' && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#EADBC9] text-[#1F1916]">
                    <th className="py-2.5">Policy Tier</th>
                    <th className="py-2.5">Full Refund Window</th>
                    <th className="py-2.5">Partial Refund</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-[#F8EFE5]">
                    <td className="py-3 font-bold text-[#1F1916]">Flexible</td>
                    <td className="py-3">100% up to 24 hours before check-in</td>
                    <td className="py-3">Non-refundable within 24 hours</td>
                  </tr>
                  <tr className="border-b border-[#F8EFE5]">
                    <td className="py-3 font-bold text-[#1F1916]">Moderate</td>
                    <td className="py-3">100% up to 5 days before check-in</td>
                    <td className="py-3">50% between 1–5 days before check-in</td>
                  </tr>
                  <tr>
                    <td className="py-3 font-bold text-[#1F1916]">Strict</td>
                    <td className="py-3">50% up to 7 days before check-in</td>
                    <td className="py-3">Non-refundable within 7 days</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
