import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BadgeCheck,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Grid,
  MapPin,
  MessageSquare,
  Minus,
  Plus,
  Shield,
  Star,
  Tag,
  Users,
  X,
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
  securityDepositPaise?: number;
  weeklyDiscountPct?: number | null;
  monthlyDiscountPct?: number | null;
  caretakerName?: string | null;
  checkInMethod?: string | null;
  wifiSpeedMbps?: number | null;
  societyGateInstructions?: string | null;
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
    hostProfile?: {
      displayName: string;
      bio?: string;
      kycStatus: string;
      responseRatePct?: number;
    } | null;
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

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function toIso(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function PropertyDetailPage() {
  const { idOrSlug, id } = useParams();
  const lookupKey = idOrSlug || id;
  const navigate = useNavigate();
  const { user } = useAuth();

  const [property, setProperty] = useState<PropertyDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [adults, setAdults] = useState(2);
  const [childrenCount, setChildrenCount] = useState(0);
  const [pets, setPets] = useState(0);
  const [guestPopoverOpen, setGuestPopoverOpen] = useState(false);

  const [couponCode, setCouponCode] = useState('');
  const [guestNotes, setGuestNotes] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [quoteData, setQuoteData] = useState<QuoteData | null>(null);
  const [quoteError, setQuoteError] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState(0);
  const [mobileSlide, setMobileSlide] = useState(0);
  const [mobileReserveOpen, setMobileReserveOpen] = useState(false);
  const [amenitiesModalOpen, setAmenitiesModalOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  useEffect(() => {
    if (!lookupKey) return;
    setLoading(true);
    api<{ property: PropertyDetail }>(`/api/properties/${lookupKey}`)
      .then((res) => setProperty(res.property))
      .catch(() => setProperty(null))
      .finally(() => setLoading(false));
  }, [lookupKey]);

  const unavailableSet = useMemo(
    () => new Set((property?.availabilityBlocks ?? []).map((b) => b.date)),
    [property]
  );

  const guestsCount = adults + childrenCount;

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

  const handleDayClick = (iso: string) => {
    const todayIso = new Date().toISOString().slice(0, 10);
    if (iso < todayIso || unavailableSet.has(iso)) return;
    if (!checkIn || (checkIn && checkOut)) {
      setCheckIn(iso);
      setCheckOut('');
    } else if (iso <= checkIn) {
      setCheckIn(iso);
      setCheckOut('');
    } else {
      setCheckOut(iso);
    }
  };

  const handleMessageHost = async () => {
    if (!user) {
      navigate(`/login?redirect=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    if (!property) return;
    try {
      await api('/api/messages/threads', {
        method: 'POST',
        body: JSON.stringify({
          propertyId: property.id,
          initialMessage: `Hi ${property.host.fullName.split(' ')[0]}, I'm interested in ${property.title}.`,
        }),
      });
      navigate('/messages');
    } catch (err) {
      setQuoteError(err instanceof Error ? err.message : 'Could not start conversation');
    }
  };

  const handleBookNow = async () => {
    if (!user) {
      navigate(`/login?redirect=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    if (!property || !checkIn || !checkOut) {
      setQuoteError('Please select check-in and check-out dates on the calendar');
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
        setQuoteError('Payment Checkout SDK failed to load. Please refresh and try again.');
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

  const galleryPhotos =
    property.photos.length > 0
      ? property.photos
      : [
          {
            id: 'fallback',
            url: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80',
          },
        ];

  const todayIso = new Date().toISOString().slice(0, 10);
  const daysInMonth = new Date(viewMonth.year, viewMonth.month + 1, 0).getDate();
  const firstDay = new Date(viewMonth.year, viewMonth.month, 1).getDay();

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

      {/* Mobile Swipeable Touch Carousel (< 768px) */}
      <div className="relative mt-5 overflow-hidden rounded-3xl md:hidden">
        <div
          onScroll={(e) => {
            const el = e.currentTarget;
            const idx = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
            setMobileSlide(idx);
          }}
          className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto"
        >
          {galleryPhotos.map((p, idx) => (
            <button
              key={p.id || idx}
              type="button"
              onClick={() => {
                setLightboxIdx(idx);
                setLightboxOpen(true);
              }}
              className="w-full shrink-0 snap-center"
            >
              <img
                src={p.url}
                alt={`${property.title} ${idx + 1}`}
                className="h-72 w-full object-cover"
              />
            </button>
          ))}
        </div>
        <span className="absolute bottom-3 right-3 rounded-full bg-[#2B2118]/80 px-3 py-1 text-xs font-bold text-white backdrop-blur-xs">
          {mobileSlide + 1} / {galleryPhotos.length}
        </span>
      </div>

      {/* Desktop 5-Photo Bento Grid */}
      <div className="relative mt-6 hidden grid-cols-4 grid-rows-2 gap-3 overflow-hidden rounded-3xl md:grid">
        <button
          type="button"
          onClick={() => {
            setLightboxIdx(0);
            setLightboxOpen(true);
          }}
          className="overflow-hidden md:col-span-2 md:row-span-2"
        >
          <img
            src={galleryPhotos[0]?.url}
            alt={property.title}
            className="h-72 w-full object-cover transition hover:scale-105 md:h-[420px]"
          />
        </button>
        {[1, 2, 3, 4].map((slot) => {
          const photo = galleryPhotos[slot] ?? galleryPhotos[0];
          return (
            <button
              key={slot}
              type="button"
              onClick={() => {
                setLightboxIdx(Math.min(slot, galleryPhotos.length - 1));
                setLightboxOpen(true);
              }}
              className="hidden overflow-hidden md:block"
            >
              <img
                src={photo.url}
                alt={`${property.title} view ${slot + 1}`}
                className="h-[204px] w-full object-cover transition hover:scale-105"
              />
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => {
            setLightboxIdx(0);
            setLightboxOpen(true);
          }}
          className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full border border-[#EADBC9] bg-white/95 px-4 py-2 text-xs font-bold text-[#2B2118] shadow-md hover:bg-white"
        >
          <Grid className="h-3.5 w-3.5" /> Show all photos ({galleryPhotos.length})
        </button>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Left Details */}
        <div className="space-y-8 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#EADBC9] bg-white p-6">
            <div>
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#F3EAE0] px-2.5 py-0.5 text-xs font-semibold text-[#1F1916]">
                  {property.roomType || 'Entire Home'}
                </span>
                {property.checkInMethod && (
                  <span className="rounded-full bg-[#EAE4F7] px-2.5 py-0.5 text-xs font-semibold text-[#5C4491]">
                    {property.checkInMethod === 'SELF_CHECKIN_SMART_LOCK'
                      ? 'Self Check-In · Smart Lock'
                      : property.checkInMethod === 'LOCKBOX'
                        ? 'Self Check-In · Lockbox'
                        : property.checkInMethod === 'CARETAKER_HANDOVER'
                          ? 'Caretaker Key Handover'
                          : 'Host Greeting'}
                  </span>
                )}
                {property.wifiSpeedMbps && (
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    Verified {property.wifiSpeedMbps} Mbps Wi-Fi
                  </span>
                )}
              </div>
              <h2 className="font-display text-xl font-semibold">
                Hosted by {property.host.hostProfile?.displayName || property.host.fullName}
              </h2>
              <p className="mt-1 text-sm text-[#6E5D52]">
                {property.maxGuests} guests · {property.bedrooms} bedrooms · {property.beds} beds ·{' '}
                {property.bathrooms} baths · Response rate{' '}
                {property.host.hostProfile?.responseRatePct ?? 100}%
              </p>
              {property.caretakerName && (
                <p className="mt-1 text-xs font-medium text-[#6E5D52]">
                  On-site Caretaker: <span className="text-[#1F1916]">{property.caretakerName}</span> (contact unlocks 24h before check-in)
                </p>
              )}
              <p className="mt-1 text-[11px] text-[#8E7D70]">
                Exact street pin, society gate pass &amp; Wi-Fi credentials unlock automatically 24 hours before check-in.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {property.host.hostProfile?.kycStatus === 'APPROVED' && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAE4F7] px-3 py-1.5 text-xs font-semibold text-[#5C4491]">
                  <BadgeCheck className="h-4 w-4" /> Verified Host
                </span>
              )}
              <button
                type="button"
                onClick={handleMessageHost}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-1.5 text-xs font-semibold text-[#2B2118] hover:border-[#F4845F]"
              >
                <MessageSquare className="h-3.5 w-3.5 text-[#F4845F]" /> Message Host
              </button>
            </div>
          </div>

          <div>
            <h3 className="font-display text-xl font-semibold">About this space</h3>
            <p className="mt-3 whitespace-pre-line leading-relaxed text-[#6E5D52]">
              {property.description}
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold">Amenities</h3>
              {Array.isArray(property.amenities) && property.amenities.length > 0 && (
                <button
                  type="button"
                  onClick={() => setAmenitiesModalOpen(true)}
                  className="text-xs font-semibold text-[#8B72BE] hover:underline"
                >
                  Show all {property.amenities.length} amenities
                </button>
              )}
            </div>
            <div className="mt-3 flex flex-wrap gap-2.5">
              {(Array.isArray(property.amenities) ? property.amenities.slice(0, 6) : []).map((a) => (
                <span
                  key={a}
                  className="inline-flex items-center gap-1.5 rounded-2xl border border-[#EADBC9] bg-white px-3.5 py-2 text-sm font-medium text-[#2B2118]"
                >
                  <CheckCircle2 className="h-4 w-4 text-[#F4845F]" /> {a}
                </span>
              ))}
            </div>
          </div>

          {/* Interactive Availability Calendar */}
          <div className="rounded-3xl border border-[#EADBC9] bg-white p-6">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-display text-lg font-semibold">
                <CalendarIcon className="h-5 w-5 text-[#8B72BE]" /> Select Check-in & Check-out
              </h3>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setViewMonth((p) => {
                      const d = new Date(p.year, p.month - 1, 1);
                      return { year: d.getFullYear(), month: d.getMonth() };
                    })
                  }
                  className="rounded-full p-1.5 hover:bg-[#FFF9F2]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="text-xs font-bold text-[#2B2118]">
                  {MONTH_NAMES[viewMonth.month]} {viewMonth.year}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setViewMonth((p) => {
                      const d = new Date(p.year, p.month + 1, 1);
                      return { year: d.getFullYear(), month: d.getMonth() };
                    })
                  }
                  className="rounded-full p-1.5 hover:bg-[#FFF9F2]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#6E5D52]">
              {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>
            <div className="mt-2 grid grid-cols-7 gap-1 text-center text-xs">
              {Array.from({ length: firstDay }).map((_, idx) => (
                <span key={`e-${idx}`} />
              ))}
              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const day = idx + 1;
                const iso = toIso(viewMonth.year, viewMonth.month, day);
                const disabled = iso < todayIso || unavailableSet.has(iso);
                const isStart = iso === checkIn;
                const isEnd = iso === checkOut;
                const inRange = checkIn && checkOut && iso > checkIn && iso < checkOut;

                return (
                  <button
                    key={iso}
                    type="button"
                    disabled={disabled}
                    onClick={() => handleDayClick(iso)}
                    className={`h-9 rounded-xl font-semibold transition ${
                      disabled
                        ? 'cursor-not-allowed bg-[#F8EFE5]/50 text-[#C8B8AC] line-through'
                        : isStart || isEnd
                        ? 'bg-[#F4845F] text-white'
                        : inRange
                        ? 'bg-[#FFEFE6] text-[#B84E29]'
                        : 'text-[#2B2118] hover:bg-[#FFF9F2]'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-xs text-[#6E5D52]">
              Check-in: {property.checkInTime} · Check-out: {property.checkOutTime} · Cancellation:{' '}
              <span className="font-semibold text-[#2B2118]">{property.cancellationPolicy}</span>
            </p>
            {property.houseRules && (
              <p className="mt-1 text-xs text-[#6E5D52]">{property.houseRules}</p>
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

        {/* Right Sticky Booking Engine (Desktop) */}
        <div id="booking-widget" className="hidden lg:col-span-5 lg:block">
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

            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2.5">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#6E5D52]">
                  Check-in
                </span>
                <span className="text-sm font-semibold text-[#2B2118]">
                  {checkIn || 'Select on calendar'}
                </span>
              </div>
              <div className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2.5">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#6E5D52]">
                  Check-out
                </span>
                <span className="text-sm font-semibold text-[#2B2118]">
                  {checkOut || 'Select on calendar'}
                </span>
              </div>
            </div>

            {/* Guest Stepper Trigger */}
            <div className="relative mt-3">
              <button
                type="button"
                onClick={() => setGuestPopoverOpen((o) => !o)}
                className="flex w-full items-center justify-between rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-left text-sm"
              >
                <span className="flex items-center gap-2 font-semibold text-[#2B2118]">
                  <Users className="h-4 w-4 text-[#8B72BE]" />
                  {guestsCount} guest{guestsCount !== 1 ? 's' : ''}
                  {pets > 0 ? ` · ${pets} pet${pets !== 1 ? 's' : ''}` : ''}
                </span>
                <span className="text-xs font-semibold text-[#6E5D52]">Edit</span>
              </button>

              {guestPopoverOpen && (
                <div className="mt-2 rounded-2xl border border-[#EADBC9] bg-white p-4 shadow-lg">
                  {(
                    [
                      ['Adults', adults, setAdults, 1, property.maxGuests],
                      ['Children', childrenCount, setChildrenCount, 0, Math.max(0, property.maxGuests - adults)],
                      ['Pets', pets, setPets, 0, 5],
                    ] as const
                  ).map(([label, val, setter, min, max]) => (
                    <div key={label} className="flex items-center justify-between py-2">
                      <span className="text-xs font-semibold">{label}</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={val <= min}
                          onClick={() => setter(Math.max(min, val - 1))}
                          className="rounded-full border border-[#EADBC9] p-1 disabled:opacity-40"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-4 text-center text-xs font-bold">{val}</span>
                        <button
                          type="button"
                          disabled={val >= max}
                          onClick={() => setter(Math.min(max, val + 1))}
                          className="rounded-full border border-[#EADBC9] p-1 disabled:opacity-40"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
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
                  <span>
                    {formatINR(property.basePricePaise)} × {quoteData.quote.nights} nights
                  </span>
                  <span>{formatINR(quoteData.quote.nightlySubtotalPaise, true)}</span>
                </div>
                {quoteData.quote.cleaningFeePaise > 0 && (
                  <div className="flex justify-between text-[#6E5D52]">
                    <span>Cleaning fee</span>
                    <span>{formatINR(quoteData.quote.cleaningFeePaise, true)}</span>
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
                  <span>GST (12% / 18% slab + Fee GST)</span>
                  <span>
                    {formatINR(
                      quoteData.quote.accommodationGstPaise +
                        quoteData.quote.gstOnServiceFeePaise,
                      true
                    )}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[#F2E5D7] pt-3 text-base font-bold text-[#2B2118]">
                  <span>Total Payable (₹)</span>
                  <span>{formatINR(quoteData.quote.totalPayablePaise, true)}</span>
                </div>
                {(property.securityDepositPaise ?? 0) > 0 && (
                  <div className="mt-2 rounded-xl border border-[#EADBC9] bg-[#FAF5EE] px-3 py-2 text-xs text-[#6E5D52]">
                    <span className="font-semibold text-[#1F1916]">
                      Refundable Security Deposit: {formatINR(property.securityDepositPaise!, true)}
                    </span>{' '}
                    — Not charged upfront; auto-released 48h after checkout if no damage is reported.
                  </div>
                )}
              </div>
            )}

            <label className="mt-4 flex items-start gap-2 text-xs text-[#6E5D52]">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-0.5 accent-[#C97353]"
              />
              <span>
                I agree to the{' '}
                <a href="/terms" target="_blank" className="font-semibold text-[#1F1916] underline">
                  Terms of Service
                </a>
                ,{' '}
                <a href="/privacy" target="_blank" className="font-semibold text-[#1F1916] underline">
                  Privacy Policy
                </a>
                , and{' '}
                <a
                  href="/cancellation-policy"
                  target="_blank"
                  className="font-semibold text-[#1F1916] underline"
                >
                  Cancellation Policy
                </a>
                .
              </span>
            </label>

            <button
              type="button"
              disabled={bookingBusy || !quoteData || !termsAccepted}
              onClick={handleBookNow}
              className="mt-4 w-full rounded-2xl bg-[#F4845F] py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#E56B45] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {bookingBusy
                ? 'Preparing Secure Checkout...'
                : property.instantBook
                ? 'Reserve & Pay'
                : 'Request to Book'}
            </button>

            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-[#6E5D52]">
              <Shield className="h-3.5 w-3.5 text-[#8B72BE]" />
              256-bit Encrypted INR Checkout · Atomic availability lock
            </p>
          </div>
        </div>
      </div>

      {/* Full-Screen Photo Lightbox Modal */}
      {lightboxOpen && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/95 p-4 text-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">
              {lightboxIdx + 1} / {galleryPhotos.length}
            </span>
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              className="rounded-full bg-white/15 p-2 hover:bg-white/25"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="relative flex flex-1 items-center justify-center overflow-hidden">
            <button
              type="button"
              onClick={() =>
                setLightboxIdx((i) => (i - 1 + galleryPhotos.length) % galleryPhotos.length)
              }
              className="absolute left-3 rounded-full bg-white/20 p-3 hover:bg-white/30"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <img
              src={galleryPhotos[lightboxIdx]?.url}
              alt={property.title}
              className="max-h-[80vh] max-w-full rounded-2xl object-contain"
            />
            <button
              type="button"
              onClick={() => setLightboxIdx((i) => (i + 1) % galleryPhotos.length)}
              className="absolute right-3 rounded-full bg-white/20 p-3 hover:bg-white/30"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </div>
        </div>
      )}

      {/* Full Amenities Modal */}
      {amenitiesModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="max-h-[80vh] w-full max-w-md overflow-y-auto rounded-3xl border border-[#EADBC9] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#F2E5D7] pb-3">
              <h3 className="font-display text-xl font-bold">All Amenities</h3>
              <button
                type="button"
                onClick={() => setAmenitiesModalOpen(false)}
                className="rounded-full p-1 text-[#6E5D52]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-2.5">
              {(Array.isArray(property.amenities) ? property.amenities : []).map((a) => (
                <div key={a} className="flex items-center gap-2.5 text-sm text-[#2B2118]">
                  <CheckCircle2 className="h-4 w-4 text-[#F4845F]" /> {a}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Sheet Booking Modal */}
      {mobileReserveOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/40 backdrop-blur-xs lg:hidden">
          <div className="flex max-h-[90vh] w-full flex-col rounded-t-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#F2E5D7] px-5 py-4">
              <div>
                <span className="font-display text-lg font-bold text-[#2B2118]">
                  {formatINR(property.basePricePaise)}
                </span>
                <span className="text-xs text-[#6E5D52]"> / night</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileReserveOpen(false)}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[#EADBC9]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2.5">
                  <span className="block text-[10px] font-bold uppercase text-[#6E5D52]">Check-in</span>
                  <span className="text-xs font-semibold">{checkIn || 'Select on calendar'}</span>
                </div>
                <div className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2.5">
                  <span className="block text-[10px] font-bold uppercase text-[#6E5D52]">Check-out</span>
                  <span className="text-xs font-semibold">{checkOut || 'Select on calendar'}</span>
                </div>
              </div>
              <div className="rounded-2xl border border-[#EADBC9] bg-[#FFF9F2] p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Guests: {guestsCount}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAdults(Math.max(1, adults - 1))}
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-[#EADBC9] bg-white"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-4 text-center font-bold">{adults}</span>
                    <button
                      type="button"
                      onClick={() => setAdults(Math.min(property.maxGuests, adults + 1))}
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-[#EADBC9] bg-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
              {quoteError && (
                <div className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {quoteError}
                </div>
              )}
              {quoteData && (
                <div className="space-y-1.5 border-t border-[#F2E5D7] pt-3 text-xs">
                  <div className="flex justify-between text-[#6E5D52]">
                    <span>
                      {formatINR(property.basePricePaise)} × {quoteData.quote.nights} nights
                    </span>
                    <span>{formatINR(quoteData.quote.nightlySubtotalPaise, true)}</span>
                  </div>
                  <div className="flex justify-between text-[#6E5D52]">
                    <span>Cleaning + Service + GST</span>
                    <span>
                      {formatINR(
                        quoteData.quote.cleaningFeePaise +
                          quoteData.quote.guestServiceFeePaise +
                          quoteData.quote.accommodationGstPaise +
                          quoteData.quote.gstOnServiceFeePaise,
                        true
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[#F2E5D7] pt-2 text-sm font-bold text-[#2B2118]">
                    <span>Total Payable (INR)</span>
                    <span>{formatINR(quoteData.quote.totalPayablePaise, true)}</span>
                  </div>
                </div>
              )}
            </div>
            <div className="pb-safe space-y-3 border-t border-[#F2E5D7] p-4">
              <label className="flex items-start gap-2 text-xs text-[#6E5D52]">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  className="mt-0.5 accent-[#C97353]"
                />
                <span>I agree to JUSTBRB Terms, Privacy &amp; Cancellation Policy.</span>
              </label>
              <button
                type="button"
                disabled={bookingBusy || !quoteData || !termsAccepted}
                onClick={handleBookNow}
                className="min-h-[48px] w-full rounded-2xl bg-[#F4845F] text-sm font-bold text-white disabled:opacity-50"
              >
                {bookingBusy ? 'Preparing Secure Checkout...' : 'Reserve & Pay'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile sticky bottom reserve bar */}
      <div className="pb-safe fixed inset-x-0 bottom-0 z-30 flex items-center justify-between border-t border-[#EADBC9] bg-[#FFFDF9]/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <div>
          <span className="font-display text-lg font-bold text-[#2B2118]">
            {formatINR(property.basePricePaise)}
          </span>
          <span className="text-xs text-[#6E5D52]"> / night</span>
          {checkIn && (
            <p className="text-[11px] font-semibold text-[#8B72BE]">
              {checkIn} {checkOut ? `→ ${checkOut}` : ''}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => setMobileReserveOpen(true)}
          className="min-h-[44px] rounded-2xl bg-[#F4845F] px-6 py-2.5 text-sm font-bold text-white shadow-sm"
        >
          Reserve
        </button>
      </div>
    </div>
  );
}
