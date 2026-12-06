import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  KeyRound,
  Lock,
  MapPin,
  Phone,
  ShieldCheck,
  Wifi,
  Wrench,
} from 'lucide-react';
import { api } from '../api/client';

interface GuideLocked {
  unlocked: false;
  unlocksAt: string;
  bookingCode: string;
  checkIn: string;
  checkOut: string;
  propertyTitle: string;
  city: string;
}

interface GuideUnlocked {
  unlocked: true;
  bookingCode: string;
  checkIn: string;
  checkOut: string;
  checkInTime: string;
  checkOutTime: string;
  propertyTitle: string;
  fullAddress: string;
  mapsUrl: string;
  checkInMethod?: string | null;
  societyGateInstructions?: string | null;
  accessPinOrInstructions?: string | null;
  wifiNetworkName?: string | null;
  wifiPassword?: string | null;
  wifiSpeedMbps?: number | null;
  caretakerName?: string | null;
  caretakerPhone?: string | null;
  hostName: string;
  hostPhone?: string | null;
  applianceTips?: string | null;
}

type GuideResponse = GuideLocked | GuideUnlocked;

export function TripGuidePage() {
  const { id } = useParams();
  const [guide, setGuide] = useState<GuideResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    api<GuideResponse>(`/api/bookings/${id}/guide`)
      .then((res) => setGuide(res))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load arrival guide'))
      .finally(() => setLoading(false));
  }, [id]);

  function copyText(key: string, value: string) {
    navigator.clipboard?.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="h-64 animate-pulse rounded-3xl bg-[#F3EAE0]" />
      </div>
    );
  }

  if (error || !guide) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <Link
          to="/trips"
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#1F1916] hover:text-[#C97353]"
        >
          <ArrowLeft className="h-4 w-4" /> Back to My Trips
        </Link>
        <div className="mt-4 rounded-3xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          {error || 'Arrival guide unavailable.'}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <Link
        to="/trips"
        className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#6E5D52] hover:text-[#1F1916]"
      >
        <ArrowLeft className="h-4 w-4" /> Back to My Trips
      </Link>

      <div className="mt-4 rounded-3xl border border-[#EADBC9] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-[#F3EAE0] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#1F1916]">
            {guide.bookingCode}
          </span>
          <span className="text-xs font-medium text-[#6E5D52]">
            {guide.checkIn} → {guide.checkOut}
          </span>
        </div>

        <h1 className="mt-3 font-display text-2xl font-bold text-[#1F1916] sm:text-3xl">
          Arrival &amp; House Guide
        </h1>
        <p className="mt-1 text-sm text-[#6E5D52]">{guide.propertyTitle}</p>

        {!guide.unlocked ? (
          <div className="mt-8 rounded-3xl border border-[#EADBC9] bg-[#FAF5EE] p-6 text-center sm:p-8">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F3EAE0] text-[#C97353]">
              <Lock className="h-7 w-7" />
            </div>
            <h2 className="mt-4 font-display text-xl font-semibold text-[#1F1916]">
              Private Access Details Locked Until 24h Before Check-In
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#6E5D52]">
              To protect our private homeowners and residential societies in {guide.city}, the exact
              street pin, gate PIN, Wi-Fi password, and caretaker phone unlock automatically 24 hours
              before check-in.
            </p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-[#EADBC9] bg-white px-4 py-2 text-xs font-semibold text-[#1F1916]">
              <Clock className="h-4 w-4 text-[#C97353]" />
              Unlocks on {new Date(guide.unlocksAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
            </div>
          </div>
        ) : (
          <div className="mt-6 space-y-5">
            {/* Location & Maps Pin */}
            <div className="rounded-2xl border border-[#EADBC9] bg-[#FAF5EE] p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#C97353]">
                    <MapPin className="h-3.5 w-3.5" /> Exact Stay Address
                  </p>
                  <p className="mt-1.5 text-sm font-semibold text-[#1F1916]">{guide.fullAddress}</p>
                  <p className="mt-1 text-xs text-[#6E5D52]">
                    Check-in after {guide.checkInTime} · Check-out by {guide.checkOutTime}
                  </p>
                </div>
                <a
                  href={guide.mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#1F1916] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3A2F29]"
                >
                  Open in Google Maps
                </a>
              </div>
            </div>

            {/* Society Gate & Smart Lock / Lockbox */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#EADBC9] bg-white p-5">
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#6E5D52]">
                  <KeyRound className="h-3.5 w-3.5 text-[#C97353]" /> Entry &amp; Access Code
                </p>
                <p className="mt-1 text-xs font-medium text-[#8E7D70]">
                  {guide.checkInMethod === 'SELF_CHECKIN_SMART_LOCK'
                    ? 'Self Check-In · Smart Lock'
                    : guide.checkInMethod === 'LOCKBOX'
                      ? 'Self Check-In · Lockbox'
                      : guide.checkInMethod === 'CARETAKER_HANDOVER'
                        ? 'Caretaker Key Handover'
                        : 'Host Greeting'}
                </p>
                <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-[#FAF5EE] px-3.5 py-2.5">
                  <span className="font-mono text-sm font-bold text-[#1F1916]">
                    {guide.accessPinOrInstructions || 'Confirmed with caretaker on arrival'}
                  </span>
                  {guide.accessPinOrInstructions && (
                    <button
                      type="button"
                      onClick={() => copyText('pin', guide.accessPinOrInstructions!)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-[#1F1916] shadow-xs hover:bg-[#F3EAE0]"
                    >
                      {copiedKey === 'pin' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedKey === 'pin' ? 'Copied' : 'Copy'}
                    </button>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-[#EADBC9] bg-white p-5">
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#6E5D52]">
                  <Wifi className="h-3.5 w-3.5 text-[#C97353]" /> Home Wi-Fi
                  {guide.wifiSpeedMbps ? ` (${guide.wifiSpeedMbps} Mbps)` : ''}
                </p>
                <p className="mt-1 text-xs text-[#6E5D52]">
                  Network: <span className="font-semibold text-[#1F1916]">{guide.wifiNetworkName || 'Ask caretaker'}</span>
                </p>
                <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-[#FAF5EE] px-3.5 py-2.5">
                  <span className="font-mono text-sm font-bold text-[#1F1916]">
                    {guide.wifiPassword || 'Not provided'}
                  </span>
                  {guide.wifiPassword && (
                    <button
                      type="button"
                      onClick={() => copyText('wifi', guide.wifiPassword!)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-[#1F1916] shadow-xs hover:bg-[#F3EAE0]"
                    >
                      {copiedKey === 'wifi' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedKey === 'wifi' ? 'Copied' : 'Copy'}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {guide.societyGateInstructions && (
              <div className="rounded-2xl border border-[#EADBC9] bg-white p-5">
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#6E5D52]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#C97353]" /> Society Gate &amp; Visitor Pass Instructions
                </p>
                <p className="mt-2 whitespace-pre-line text-sm text-[#1F1916]">
                  {guide.societyGateInstructions}
                </p>
              </div>
            )}

            {/* Caretaker & Host Contact */}
            <div className="rounded-2xl border border-[#EADBC9] bg-white p-5">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#6E5D52]">
                <Phone className="h-3.5 w-3.5 text-[#C97353]" /> Caretaker &amp; Host Support
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                {guide.caretakerName && (
                  <a
                    href={guide.caretakerPhone ? `tel:${guide.caretakerPhone}` : undefined}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#EADBC9] bg-[#FAF5EE] px-4 py-2 text-xs font-semibold text-[#1F1916] hover:border-[#C97353]"
                  >
                    <Phone className="h-3.5 w-3.5 text-[#C97353]" />
                    Caretaker: {guide.caretakerName} {guide.caretakerPhone ? `(${guide.caretakerPhone})` : ''}
                  </a>
                )}
                <a
                  href={guide.hostPhone ? `tel:${guide.hostPhone}` : undefined}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#EADBC9] bg-[#FAF5EE] px-4 py-2 text-xs font-semibold text-[#1F1916] hover:border-[#C97353]"
                >
                  <Phone className="h-3.5 w-3.5 text-[#C97353]" />
                  Host: {guide.hostName} {guide.hostPhone ? `(${guide.hostPhone})` : ''}
                </a>
              </div>
            </div>

            {guide.applianceTips && (
              <div className="rounded-2xl border border-[#EADBC9] bg-white p-5">
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#6E5D52]">
                  <Wrench className="h-3.5 w-3.5 text-[#C97353]" /> Home Appliance &amp; Backup Tips
                </p>
                <p className="mt-2 whitespace-pre-line text-sm text-[#6E5D52]">{guide.applianceTips}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
