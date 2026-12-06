import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, FileCheck2, Star, X } from 'lucide-react';
import { api } from '../api/client';
import { formatDateRange, formatINR } from '../utils/format';

interface TripBooking {
  id: string;
  bookingCode: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  guestsCount: number;
  status: string;
  totalPayablePaise: number;
  property: {
    id: string;
    title: string;
    slug: string;
    city: string;
    state: string;
    photos: Array<{ url: string }>;
  };
  review?: { id: string; rating: number } | null;
  guestCheckIn?: { id: string; guestType: string; idType: string } | null;
}

export function TripsPage() {
  const [bookings, setBookings] = useState<TripBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'upcoming' | 'completed' | 'cancelled'>('upcoming');
  const [msg, setMsg] = useState('');

  // Two-Way Review Modal
  const [reviewBookingId, setReviewBookingId] = useState<string | null>(null);
  const [reviewScores, setReviewScores] = useState({
    rating: 5,
    cleanliness: 5,
    accuracy: 5,
    communication: 5,
    locationRating: 5,
    valueRating: 5,
  });
  const [comment, setComment] = useState('');

  // Pre-Check-In KYC Modal
  const [checkInBookingId, setCheckInBookingId] = useState<string | null>(null);
  const [guestType, setGuestType] = useState<'INDIAN' | 'FOREIGN_OCI'>('INDIAN');
  const [idType, setIdType] = useState('AADHAAR');
  const [idNumber, setIdNumber] = useState('');
  const [nationality, setNationality] = useState('India');
  const [passportNumber, setPassportNumber] = useState('');
  const [visaNumber, setVisaNumber] = useState('');
  const [idFile, setIdFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const loadTrips = () => {
    setLoading(true);
    api<{ bookings: TripBooking[] }>('/api/bookings/my-trips')
      .then((res) => setBookings(res.bookings))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadTrips();
  }, []);

  const todayIso = new Date().toISOString().slice(0, 10);
  const filtered = bookings.filter((b) => {
    const isCancelled = ['CANCELLED_BY_GUEST', 'CANCELLED_BY_HOST', 'REJECTED', 'EXPIRED'].includes(
      b.status
    );
    const isCompleted = b.status === 'COMPLETED' || (b.status === 'CONFIRMED' && b.checkOut < todayIso);
    if (tab === 'cancelled') return isCancelled;
    if (tab === 'completed') return !isCancelled && isCompleted;
    return !isCancelled && !isCompleted;
  });

  const handleCancel = async (id: string) => {
    if (!confirm('Are you sure you want to cancel this booking?')) return;
    await api(`/api/bookings/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason: 'Cancelled by guest from Trips' }),
    });
    setMsg('Booking cancelled and eligible refund initiated.');
    loadTrips();
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewBookingId) return;
    setBusy(true);
    try {
      await api('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({
          bookingId: reviewBookingId,
          ...reviewScores,
          comment,
        }),
      });
      setReviewBookingId(null);
      setComment('');
      setMsg('Thank you for reviewing your stay!');
      loadTrips();
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkInBookingId) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('guestType', guestType);
      fd.append('idType', idType);
      fd.append('idNumber', idNumber);
      fd.append('nationality', guestType === 'INDIAN' ? 'India' : nationality);
      if (passportNumber) fd.append('passportNumber', passportNumber);
      if (visaNumber) fd.append('visaNumber', visaNumber);
      if (idFile) fd.append('idDocument', idFile);

      await api(`/api/bookings/${checkInBookingId}/checkin`, {
        method: 'POST',
        body: fd,
      });
      setCheckInBookingId(null);
      setIdNumber('');
      setIdFile(null);
      setMsg('Pre-check-in ID submitted securely.');
      loadTrips();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-[#2B2118]">Your Trips</h1>
      <p className="mt-1 text-sm text-[#6E5D52]">
        Manage reservations, pre-check-in IDs, and stay reviews.
      </p>

      {/* Tabs */}
      <div className="mt-6 flex gap-2 border-b border-[#EADBC9] pb-3">
        {(
          [
            ['upcoming', 'Upcoming'],
            ['completed', 'Completed'],
            ['cancelled', 'Cancelled'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`rounded-full px-4 py-2 text-xs font-bold transition ${
              tab === key
                ? 'bg-[#2B2118] text-white'
                : 'border border-[#EADBC9] bg-white text-[#6E5D52]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {msg && (
        <div className="mt-4 rounded-2xl bg-[#EAE4F7] px-4 py-3 text-sm font-medium text-[#5C4491]">
          {msg}
        </div>
      )}

      {loading ? (
        <p className="mt-8 text-sm text-[#6E5D52]">Loading trips...</p>
      ) : filtered.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-[#EADBC9] bg-white p-10 text-center">
          <p className="font-display text-xl font-semibold">No {tab} trips</p>
          <Link
            to="/explore"
            className="mt-4 inline-block rounded-full bg-[#F4845F] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Explore stays
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {filtered.map((b) => (
            <div key={b.id} className="rounded-3xl border border-[#EADBC9] bg-white p-5 shadow-xs">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
                  <img
                    src={
                      b.property.photos[0]?.url ||
                      'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=400&q=80'
                    }
                    alt={b.property.title}
                    className="h-44 w-full rounded-2xl object-cover sm:h-20 sm:w-24"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#FFEFE6] px-2.5 py-0.5 text-[11px] font-bold text-[#B84E29]">
                        {b.status}
                      </span>
                      {b.guestCheckIn && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" /> Check-In ID Verified
                        </span>
                      )}
                    </div>
                    <Link
                      to={`/stays/${b.property.slug}`}
                      className="mt-1 block font-display text-lg font-semibold text-[#2B2118] hover:underline"
                    >
                      {b.property.title}
                    </Link>
                    <p className="text-xs text-[#6E5D52]">
                      {formatDateRange(b.checkIn, b.checkOut)} · {b.nights} nights · Code:{' '}
                      <span className="font-mono font-semibold">{b.bookingCode}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-[#F8EFE5] pt-3 sm:block sm:border-t-0 sm:pt-0 sm:text-right">
                  <div className="text-lg font-bold text-[#2B2118]">
                    {formatINR(b.totalPayablePaise, true)}
                  </div>
                  <div className="flex flex-wrap justify-end gap-2 sm:mt-2">
                    {tab === 'upcoming' && b.status === 'CONFIRMED' && (
                      <Link
                        to={`/trips/${b.id}/guide`}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[#1F1916] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#3A2F29]"
                      >
                        Arrival &amp; House Guide
                      </Link>
                    )}
                    {tab === 'upcoming' && b.status === 'CONFIRMED' && !b.guestCheckIn && (
                      <button
                        onClick={() => setCheckInBookingId(b.id)}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#EAE4F7] px-3 py-1.5 text-xs font-semibold text-[#5C4491]"
                      >
                        <FileCheck2 className="h-3.5 w-3.5" /> Complete Check-In ID
                      </button>
                    )}
                    {['PENDING_PAYMENT', 'AWAITING_HOST_APPROVAL', 'CONFIRMED'].includes(b.status) &&
                      tab === 'upcoming' && (
                        <button
                          onClick={() => handleCancel(b.id)}
                          className="rounded-xl border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                        >
                          Cancel
                        </button>
                      )}
                    {['CONFIRMED', 'COMPLETED'].includes(b.status) && !b.review && (
                      <button
                        onClick={() => setReviewBookingId(b.id)}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#FFEFE6] px-3 py-1.5 text-xs font-semibold text-[#B84E29]"
                      >
                        <Star className="h-3.5 w-3.5" /> Write Review
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pre-Check-In KYC Modal */}
      {checkInBookingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSubmitCheckIn}
            className="w-full max-w-md space-y-4 rounded-3xl border border-[#EADBC9] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#F2E5D7] pb-3">
              <h2 className="font-display text-xl font-bold">Digital Guest Check-In ID</h2>
              <button type="button" onClick={() => setCheckInBookingId(null)}>
                <X className="h-5 w-5 text-[#6E5D52]" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ['INDIAN', 'Indian Guest'],
                  ['FOREIGN_OCI', 'Foreign / OCI (Form C)'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setGuestType(val);
                    setIdType(val === 'INDIAN' ? 'AADHAAR' : 'PASSPORT');
                  }}
                  className={`rounded-xl border py-2 text-xs font-bold ${
                    guestType === val
                      ? 'border-[#F4845F] bg-[#FFEFE6] text-[#B84E29]'
                      : 'border-[#EADBC9] bg-[#FFF9F2]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <select
              value={idType}
              onChange={(e) => setIdType(e.target.value)}
              className="w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2 text-sm"
            >
              {guestType === 'INDIAN' ? (
                <>
                  <option value="AADHAAR">Aadhaar Card</option>
                  <option value="PASSPORT">Indian Passport</option>
                  <option value="DRIVING_LICENCE">Driving Licence</option>
                </>
              ) : (
                <>
                  <option value="PASSPORT">Foreign Passport</option>
                  <option value="OCI">OCI Card</option>
                </>
              )}
            </select>

            <input
              required
              placeholder="ID Number"
              value={idNumber}
              onChange={(e) => setIdNumber(e.target.value)}
              className="w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2 text-sm"
            />

            {guestType === 'FOREIGN_OCI' && (
              <>
                <input
                  required
                  placeholder="Nationality"
                  value={nationality}
                  onChange={(e) => setNationality(e.target.value)}
                  className="w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    required
                    placeholder="Passport No."
                    value={passportNumber}
                    onChange={(e) => setPassportNumber(e.target.value)}
                    className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2 text-sm"
                  />
                  <input
                    placeholder="Indian Visa No."
                    value={visaNumber}
                    onChange={(e) => setVisaNumber(e.target.value)}
                    className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2 text-sm"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#6E5D52]">
                Upload ID Photo (JPG/PNG)
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setIdFile(e.target.files?.[0] ?? null)}
                className="mt-1 text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-2xl bg-[#F4845F] py-2.5 text-sm font-bold text-white"
            >
              {busy ? 'Saving...' : 'Submit Pre-Check-In ID'}
            </button>
          </form>
        </div>
      )}

      {/* Two-Way Review Modal */}
      {reviewBookingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSubmitReview}
            className="w-full max-w-md space-y-4 rounded-3xl border border-[#EADBC9] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#F2E5D7] pb-3">
              <h2 className="font-display text-xl font-bold">Rate Your Stay</h2>
              <button type="button" onClick={() => setReviewBookingId(null)}>
                <X className="h-5 w-5 text-[#6E5D52]" />
              </button>
            </div>

            <div className="space-y-2.5">
              {(
                [
                  ['rating', 'Overall Stay'],
                  ['cleanliness', 'Cleanliness'],
                  ['accuracy', 'Accuracy'],
                  ['communication', 'Communication'],
                  ['locationRating', 'Location'],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="flex items-center justify-between text-sm">
                  <span className="font-medium text-[#2B2118]">{label}</span>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setReviewScores((p) => ({ ...p, [key]: n }))}
                        className={`rounded-lg px-2 py-1 text-xs font-bold ${
                          reviewScores[key] >= n
                            ? 'bg-[#FFEFE6] text-[#F4845F]'
                            : 'bg-[#FFF9F2] text-[#C8B8AC]'
                        }`}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <textarea
              rows={3}
              required
              minLength={10}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share what you loved about the home..."
              className="w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] p-3 text-sm"
            />

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-2xl bg-[#F4845F] py-2.5 text-sm font-bold text-white"
            >
              {busy ? 'Submitting...' : 'Submit Review'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
