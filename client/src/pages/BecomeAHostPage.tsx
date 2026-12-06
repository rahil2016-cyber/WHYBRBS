import { Link } from 'react-router-dom';
import { ArrowRight, CalendarCheck, IndianRupee, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function BecomeAHostPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-[80vh]">
      {/* Hero */}
      <section className="bg-gradient-to-br from-[#FFF9F2] via-[#FFEFE6] to-[#EAE4F7] px-4 py-14 sm:px-6 lg:py-20">
        <div className="mx-auto max-w-5xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-4 py-1.5 text-xs font-semibold text-[#8B72BE] shadow-xs">
            <Sparkles className="h-3.5 w-3.5 text-[#F4845F]" />
            Host on JUSTBRB
          </span>
          <h1 className="mt-4 font-display text-4xl font-bold leading-tight text-[#2B2118] sm:text-5xl">
            Turn your space into a warm, sunlit Indian stay.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-[#6E5D52] sm:text-lg">
            List your apartment, villa, guesthouse, or farm stay in minutes. Accept Instant Book or Request-to-Book stays, sync iCal calendars, and receive transparent INR payouts directly to your bank account.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to={
                user
                  ? '/become-a-host/create'
                  : `/login?redirect=${encodeURIComponent('/become-a-host/create')}`
              }
              className="inline-flex items-center gap-2 rounded-full bg-[#F4845F] px-7 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-[#E56B45]"
            >
              Get Started <ArrowRight className="h-4 w-4" />
            </Link>
            {(user?.isHost || user?.role === 'HOST') && (
              <Link
                to="/host/dashboard"
                className="rounded-full border border-[#EADBC9] bg-white px-6 py-3.5 text-sm font-bold text-[#2B2118] hover:border-[#8B72BE]"
              >
                Go to Host Studio
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Benefits */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-3xl border border-[#EADBC9] bg-white p-6 shadow-xs">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFEFE6] text-[#B84E29]">
              <IndianRupee className="h-5 w-5" />
            </span>
            <h2 className="mt-4 font-display text-xl font-semibold text-[#2B2118]">
              Clear INR Payouts
            </h2>
            <p className="mt-2 text-sm text-[#6E5D52]">
              See your exact host payout after the 12% platform fee and 1% TDS before you publish. No currency surprises.
            </p>
          </div>

          <div className="rounded-3xl border border-[#EADBC9] bg-white p-6 shadow-xs">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EAE4F7] text-[#5C4491]">
              <CalendarCheck className="h-5 w-5" />
            </span>
            <h2 className="mt-4 font-display text-xl font-semibold text-[#2B2118]">
              Double-Booking Protection
            </h2>
            <p className="mt-2 text-sm text-[#6E5D52]">
              Atomic database date locks plus two-way iCal sync keep your calendar accurate across JUSTBRB and other platforms.
            </p>
          </div>

          <div className="rounded-3xl border border-[#EADBC9] bg-white p-6 shadow-xs">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FDF2E4] text-[#2B2118]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <h2 className="mt-4 font-display text-xl font-semibold text-[#2B2118]">
              Verified Trust & Support
            </h2>
            <p className="mt-2 text-sm text-[#6E5D52]">
              PAN & bank KYC verification builds guest confidence, while our dedicated support desk backs every reservation.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
