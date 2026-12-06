import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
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
}

export function TripsPage() {
  const [bookings, setBookings] = useState<TripBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [msg, setMsg] = useState('');

  const loadTrips = () => {
    setLoading(true);
    api<{ bookings: TripBooking[] }>('/api/bookings/my-trips')
      .then((res) => setBookings(res.bookings))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadTrips();
  }, []);

  const handleCancel = async (id: string) => {
    if (!confirm('Are you sure you want to cancel this booking?')) return;
    await api(`/api/bookings/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason: 'Cancelled by guest from Trips' }),
    });
    setMsg('Booking cancelled and eligible refund initiated.');
    loadTrips();
  };

  const handleSubmitReview = async (bookingId: string) => {
    await api('/api/reviews', {
      method: 'POST',
      body: JSON.stringify({ bookingId, rating, comment }),
    });
    setReviewingId(null);
    setComment('');
    setMsg('Thank you for reviewing your stay!');
    loadTrips();
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-[#2B2118]">Your Trips</h1>
      <p className="mt-1 text-sm text-[#6E5D52]">Manage reservations, cancellations, and stay reviews.</p>

      {msg && (
        <div className="mt-4 rounded-2xl bg-[#EAE4F7] px-4 py-3 text-sm font-medium text-[#5C4491]">
          {msg}
        </div>
      )}

      {loading ? (
        <p className="mt-8 text-sm text-[#6E5D52]">Loading trips...</p>
      ) : bookings.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-[#EADBC9] bg-white p-10 text-center">
          <p className="font-display text-xl font-semibold">No trips booked yet</p>
          <Link
            to="/search"
            className="mt-4 inline-block rounded-full bg-[#F4845F] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Explore stays
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {bookings.map((b) => (
            <div
              key={b.id}
              className="rounded-3xl border border-[#EADBC9] bg-white p-5 shadow-xs"
            >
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
                    <span className="rounded-full bg-[#FFEFE6] px-2.5 py-0.5 text-[11px] font-bold text-[#B84E29]">
                      {b.status}
                    </span>
                    <Link
                      to={`/properties/${b.property.slug}`}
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
                    {['PENDING_PAYMENT', 'AWAITING_HOST_APPROVAL', 'CONFIRMED'].includes(b.status) && (
                      <button
                        onClick={() => handleCancel(b.id)}
                        className="rounded-xl border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        Cancel
                      </button>
                    )}
                    {['CONFIRMED', 'COMPLETED'].includes(b.status) && !b.review && (
                      <button
                        onClick={() => setReviewingId(b.id)}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#EAE4F7] px-3 py-1.5 text-xs font-semibold text-[#5C4491]"
                      >
                        <Star className="h-3.5 w-3.5" /> Write Review
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {reviewingId === b.id && (
                <div className="mt-4 border-t border-[#F2E5D7] pt-4">
                  <div className="flex items-center gap-3">
                    <label className="text-xs font-semibold">Rating (1-5):</label>
                    <select
                      value={rating}
                      onChange={(e) => setRating(Number(e.target.value))}
                      className="rounded-lg border border-[#EADBC9] px-2 py-1 text-sm"
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>
                          {n} ★
                        </option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    rows={2}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Share what you loved about the home..."
                    className="mt-2 w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] p-3 text-sm"
                  />
                  <div className="mt-2 flex gap-2">
                    <button
                      onClick={() => handleSubmitReview(b.id)}
                      className="rounded-xl bg-[#F4845F] px-4 py-1.5 text-xs font-semibold text-white"
                    >
                      Submit Review
                    </button>
                    <button
                      onClick={() => setReviewingId(null)}
                      className="rounded-xl px-3 py-1.5 text-xs text-[#6E5D52]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
