import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BadgeCheck,
  Calendar as CalendarIcon,
  CheckCircle2,
  MapPin,
  Shield,
  Star,
  Tag,
  Users,
  Zap,
} from 'lucide-react';
import { api } from '../api/client';
import { formatINR } from '../utils/format';
import { useAuth } from '../context/AuthContext';

interface PropertyDetail {
  id: string;
  slug: string;
  title: string;
  description: string;
  propertyType: string;
  roomType: string;
  city: string;
  state: string;
  addressLine: string;
  maxGuests: number;
  bedrooms: number;
  beds: number;
  bathrooms: number;
  basePricePaise: number;
  weekendPricePaise: number | null;
  cleaningFeePaise: number;
  extraGuestFeePaise: number;
  instantBook: boolean;
  amenities: string[];
  houseRules: string | null;
  checkInTime: string;
  checkOutTime: string;
  minNights: number;
  maxNights: number;
  cancellationPolicy: string;
  averageRating: number;
  reviewCount: number;
  photos: Array<{ id: string; url: string; caption?: string }>;
  host: {
    id: string;
    fullName: string;
    hostProfile?: { displayName: string; bio?: string; kycStatus: string } | null;
  };
  availabilityBlocks: Array<{ date: string; status: string }>;
  reviews: Array<{
    id: string;
    rating: number;
    comment: string;
    createdAt: string;
    guest: { fullName: string };
  }>;
}

interface QuoteData {
  quote: {
    nights: number;
    nightlySubtotalPaise: number;
    cleaningFeePaise: number;
    extraGuestFeePaise: number;
    discountPaise: number;
    guestServiceFeePaise: number;
    gstOnServiceFeePaise: number;
    accommodationGstPaise: number;
    totalPayablePaise: number;
  };
  couponCode: string | null;
  instantBook: boolean;
}

export function PropertyDetailPage() {
  const { idOrSlug } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [property, setProperty] = useState<PropertyDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guestsCount, setGuestsCount] = useState(2);
  const [couponCode, setCouponCode] = useState('');
  const [guestNotes, setGuestNotes] = useState('');
  const [quoteData, setQuoteData] = useState<QuoteData | null>(null);
  const [quoteError, setQuoteError] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    if (!idOrSlug) return;
    setLoading(true);
    api<{ property: PropertyDetail }>(`/api/properties/${idOrSlug}`)
      .then((res) => setProperty(res.property))
      .catch(() => setProperty(null))
      .finally(() => setLoading(false));
  }, [idOrSlug]);

  const fetchQuote = async (codeOverride?: string) => {
    if (!property || !checkIn || !checkOut) return;
    setQuoteError('');
    try {
      const res = await api<QuoteData>('/api/bookings/quote', {
        method: 'POST',
        body: JSON.stringify({
          propertyId: property.id,
          checkIn,
          checkOut,
          guestsCount,
          couponCode: (codeOverride ?? couponCode) || undefined,
        }),
      });
      setQuoteData(res);
    } catch (err) {
      setQuoteData(null);
      setQuoteError(err instanceof Error ? err.message : 'Dates unavailable');
    }
  };

  useEffect(() => {
    if (checkIn && checkOut && property) {
      void fetchQuote();
    }
  }, [checkIn, checkOut, guestsCount, property?.id]);

  const handleBookNow = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (!property || !checkIn || !checkOut) {
      setQuoteError('Please select check-in and check-out dates');
      return;
    }

    setBookingBusy(true);
    setQuoteError('');
    setStatusMessage('');

    try {
      const res = await api<{
        booking: { id: string; bookingCode: string; status: string };
        razorpayOrder: { id: string; amount: number; currency: string; keyId: string };
      }>('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({
          propertyId: property.id,
          checkIn,
          checkOut,
          guestsCount,
          couponCode: couponCode || undefined,
          guestNotes: guestNotes || undefined,
        }),
      });

      if (!window.Razorpay) {
        setQuoteError('Razorpay Checkout SDK failed to load. Please refresh and try again.');
        setBookingBusy(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: res.razorpayOrder.keyId,
        amount: res.razorpayOrder.amount,
        currency: 'INR',
        name: 'JUSTBRB',
        description: `${property.title} (${res.booking.bookingCode})`,
        order_id: res.razorpayOrder.id,
        prefill: {
          name: user.fullName,
          email: user.email,
          contact: user.phone || '',
        },
        theme: { color: '#F4845F' },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            await api('/api/payments/verify', {
              method: 'POST',
              body: JSON.stringify(response),
            });
            setStatusMessage('Payment verified! Redirecting to your trips...');
            setTimeout(() => navigate('/trips'), 1200);
          } catch (verifyErr) {
            setQuoteError(
              verifyErr instanceof Error ? verifyErr.message : 'Payment verification failed'
            );
          }
        },
      });

      rzp.open();
    } catch (err) {
      setQuoteError(err instanceof Error ? err.message : 'Unable to initiate booking');
    } finally {
      setBookingBusy(false);
    }
  };

  if (loading) {
    return <div className="mx-auto max-w-6xl px-4 py-16 text-center text-[#6E5D52]">Loading stay...</div>;
  }
  if (!property) {
    return <div className="mx-auto max-w-6xl px-4 py-16 text-center">Property not found.</div>;
  }

  const unavailableDates = property.availabilityBlocks.map((b) => b.date);

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-6 sm:px-6 sm:pt-8 lg:pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#8B72BE]">
            <span>{property.propertyType}</span>
            <span>·</span>
            <span className="flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" /> {property.city}, {property.state}
            </span>
          </div>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#2B2118] sm:text-4xl">
            {property.title}
          </h1>
        </div>
        <div className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold shadow-xs">
          <Star className="h-4 w-4 fill-[#F4845F] text-[#F4845F]" />
          {property.averageRating > 0 ? property.averageRating.toFixed(2) : 'New'} ·{' '}
          {property.reviewCount} reviews
        </div>
      </div>

      {/* Photo Gallery */}
      <div className="mt-6 grid grid-cols-1 gap-3 overflow-hidden rounded-3xl md:grid-cols-2">
        <img
          src={
            property.photos[0]?.url ||
            'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80'
          }
          alt={property.title}
          className="h-80 w-full object-cover md:h-[420px]"
        />
        <div className="grid grid-cols-2 gap-3">
          {(property.photos.slice(1, 5).length > 0
            ? property.photos.slice(1, 5)
            : [property.photos[0]].filter(Boolean)
          ).map((photo, idx) => (
            <img
              key={photo?.id ?? idx}
              src={photo?.url}
              alt={`${property.title} view ${idx + 2}`}
              className="h-40 w-full object-cover md:h-[204px]"
            />
          ))}
        </div>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Left Details */}
        <div className="space-y-8 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#EADBC9] bg-white p-6">
            <div>
              <h2 className="font-display text-xl font-semibold">
                Hosted by {property.host.hostProfile?.displayName || property.host.fullName}
              </h2>
              <p className="mt-1 text-sm text-[#6E5D52]">
                {property.maxGuests} guests · {property.bedrooms} bedrooms · {property.beds} beds ·{' '}
                {property.bathrooms} baths
              </p>
            </div>
            {property.host.hostProfile?.kycStatus === 'APPROVED' && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAE4F7] px-3 py-1.5 text-xs font-semibold text-[#5C4491]">
                <BadgeCheck className="h-4 w-4" /> KYC Verified Host
              </span>
            )}
          </div>

          <div>
            <h3 className="font-display text-xl font-semibold">About this space</h3>
            <p className="mt-3 whitespace-pre-line leading-relaxed text-[#6E5D52]">
              {property.description}
            </p>
          </div>

          <div>
            <h3 className="font-display text-xl font-semibold">Amenities</h3>
            <div className="mt-3 flex flex-wrap gap-2.5">
              {(Array.isArray(property.amenities) ? property.amenities : []).map((a) => (
                <span
                  key={a}
                  className="inline-flex items-center gap-1.5 rounded-2xl border border-[#EADBC9] bg-white px-3.5 py-2 text-sm font-medium text-[#2B2118]"
                >
                  <CheckCircle2 className="h-4 w-4 text-[#F4845F]" /> {a}
                </span>
              ))}
            </div>
          </div>

          {/* Availability Calendar Notice */}
          <div className="rounded-3xl border border-[#EADBC9] bg-[#FFFDF9] p-6">
            <h3 className="flex items-center gap-2 font-display text-lg font-semibold">
              <CalendarIcon className="h-5 w-5 text-[#8B72BE]" /> Availability & House Rules
            </h3>
            <p className="mt-2 text-sm text-[#6E5D52]">
              Check-in: {property.checkInTime} · Check-out: {property.checkOutTime} · Cancellation:{' '}
              <span className="font-semibold text-[#2B2118]">{property.cancellationPolicy}</span>
            </p>
            {property.houseRules && (
              <p className="mt-2 text-sm text-[#6E5D52]">{property.houseRules}</p>
            )}
            {unavailableDates.length > 0 && (
              <div className="mt-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#6E5D52]">
                  Upcoming Unavailable Nights ({unavailableDates.length})
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {unavailableDates.slice(0, 14).map((d) => (
                    <span
                      key={d}
                      className="rounded-lg bg-[#FFEFE6] px-2.5 py-1 text-xs font-medium text-[#B84E29]"
                    >
                      {d}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Reviews */}
          <div>
            <h3 className="font-display text-xl font-semibold">
              Guest Reviews ({property.reviews.length})
            </h3>
            {property.reviews.length === 0 ? (
              <p className="mt-2 text-sm text-[#6E5D52]">No reviews yet for this stay.</p>
            ) : (
              <div className="mt-4 space-y-4">
                {property.reviews.map((r) => (
                  <div key={r.id} className="rounded-2xl border border-[#EADBC9] bg-white p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#2B2118]">{r.guest.fullName}</span>
                      <span className="flex items-center gap-1 text-xs font-semibold">
                        <Star className="h-3.5 w-3.5 fill-[#F4845F] text-[#F4845F]" /> {r.rating}/5
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-[#6E5D52]">{r.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Sticky Booking Engine */}
        <div id="booking-widget" className="lg:col-span-5">
          <div className="sticky top-24 rounded-3xl border border-[#EADBC9] bg-white p-6 shadow-md">
            <div className="flex items-baseline justify-between">
              <div>
                <span className="font-display text-2xl font-bold text-[#2B2118]">
                  {formatINR(property.basePricePaise)}
                </span>
                <span className="text-sm text-[#6E5D52]"> / night</span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFEFE6] px-3 py-1 text-xs font-semibold text-[#C85A32]">
                <Zap className="h-3.5 w-3.5" />
                {property.instantBook ? 'Instant Book' : 'Host Approval'}
              </span>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="min-w-0">
                <label className="block text-xs font-semibold text-[#6E5D52]">Check-in</label>
                <input
                  type="date"
                  value={checkIn}
                  onChange={(e) => setCheckIn(e.target.value)}
                  className="mt-1 min-w-0 w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2 text-sm"
                />
              </div>
              <div className="min-w-0">
                <label className="block text-xs font-semibold text-[#6E5D52]">Check-out</label>
                <input
                  type="date"
                  value={checkOut}
                  onChange={(e) => setCheckOut(e.target.value)}
                  className="mt-1 min-w-0 w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-3">
              <label className="flex items-center gap-1 text-xs font-semibold text-[#6E5D52]">
                <Users className="h-3.5 w-3.5" /> Guests (max {property.maxGuests})
              </label>
              <input
                type="number"
                min={1}
                max={property.maxGuests}
                value={guestsCount}
                onChange={(e) => setGuestsCount(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2 text-sm"
              />
            </div>

            <div className="mt-3 flex gap-2">
              <div className="relative flex-1">
                <Tag className="absolute left-3 top-2.5 h-4 w-4 text-[#8B72BE]" />
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="Coupon (e.g. PEACH10)"
                  className="w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] py-2 pl-9 pr-3 text-sm"
                />
              </div>
              <button
                type="button"
                onClick={() => fetchQuote(couponCode)}
                className="rounded-xl bg-[#EAE4F7] px-3.5 py-2 text-xs font-semibold text-[#5C4491] hover:bg-[#D5C8F2]"
              >
                Apply
              </button>
            </div>

            <div className="mt-3">
              <textarea
                rows={2}
                value={guestNotes}
                onChange={(e) => setGuestNotes(e.target.value)}
                placeholder="Note to host (arrival time, special requests)..."
                className="w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2 text-sm"
              />
            </div>

            {quoteError && (
              <div className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {quoteError}
              </div>
            )}
            {statusMessage && (
              <div className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
                {statusMessage}
              </div>
            )}

            {quoteData && (
              <div className="mt-5 space-y-2 border-t border-[#F2E5D7] pt-4 text-sm">
                <div className="flex justify-between text-[#6E5D52]">
                  <span>{quoteData.quote.nights} nights</span>
                  <span>{formatINR(quoteData.quote.nightlySubtotalPaise, true)}</span>
                </div>
                {quoteData.quote.cleaningFeePaise > 0 && (
                  <div className="flex justify-between text-[#6E5D52]">
                    <span>Cleaning fee</span>
                    <span>{formatINR(quoteData.quote.cleaningFeePaise, true)}</span>
                  </div>
                )}
                {quoteData.quote.extraGuestFeePaise > 0 && (
                  <div className="flex justify-between text-[#6E5D52]">
                    <span>Extra guest fee</span>
                    <span>{formatINR(quoteData.quote.extraGuestFeePaise, true)}</span>
                  </div>
                )}
                {quoteData.quote.discountPaise > 0 && (
                  <div className="flex justify-between font-medium text-emerald-700">
                    <span>Coupon discount ({quoteData.couponCode})</span>
                    <span>-{formatINR(quoteData.quote.discountPaise, true)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#6E5D52]">
                  <span>JUSTBRB service fee</span>
                  <span>{formatINR(quoteData.quote.guestServiceFeePaise, true)}</span>
                </div>
                <div className="flex justify-between text-[#6E5D52]">
                  <span>GST (Accommodation + Fee)</span>
                  <span>
                    {formatINR(
                      quoteData.quote.accommodationGstPaise +
                        quoteData.quote.gstOnServiceFeePaise,
                      true
                    )}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[#F2E5D7] pt-3 text-base font-bold text-[#2B2118]">
                  <span>Total Payable (INR)</span>
                  <span>{formatINR(quoteData.quote.totalPayablePaise, true)}</span>
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={bookingBusy || !quoteData}
              onClick={handleBookNow}
              className="mt-5 w-full rounded-2xl bg-[#F4845F] py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#E56B45] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {bookingBusy
                ? 'Creating Razorpay Order...'
                : property.instantBook
                ? 'Reserve & Pay with Razorpay'
                : 'Request Stay & Authorize Payment'}
            </button>

            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-[#6E5D52]">
              <Shield className="h-3.5 w-3.5 text-[#8B72BE]" />
              Secured by Razorpay INR Checkout · Atomic availability lock
            </p>
          </div>
        </div>
      </div>

      {/* Mobile sticky bottom reserve bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between border-t border-[#EADBC9] bg-[#FFFDF9]/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <div>
          <span className="font-display text-lg font-bold text-[#2B2118]">
            {formatINR(property.basePricePaise)}
          </span>
          <span className="text-xs text-[#6E5D52]"> / night</span>
        </div>
        <button
          type="button"
          onClick={() =>
            document.getElementById('booking-widget')?.scrollIntoView({ behavior: 'smooth' })
          }
          className="rounded-2xl bg-[#F4845F] px-5 py-2.5 text-xs font-bold text-white shadow-sm"
        >
          {property.instantBook ? 'Reserve Stay' : 'Check Dates'}
        </button>
      </div>
    </div>
  );
}
