import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Calendar, MapPin, Search, ShieldCheck, Sparkles, Users, Wallet } from 'lucide-react';
import { api } from '../api/client';
import { PropertyCard, PropertySummary } from '../components/PropertyCard';
import { useAuth } from '../context/AuthContext';

const CATEGORIES = ['All', 'Villa', 'Cottage', 'Heritage Home', 'Cabin', 'Apartment'];

export function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [city, setCity] = useState('');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guests, setGuests] = useState(2);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [properties, setProperties] = useState<PropertySummary[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [heroCopy, setHeroCopy] = useState({
    eyebrow: 'Curated Indian Homes & Boutique Stays',
    headline: 'Warm, sunlit stays made for unhurried living.',
    subheadline:
      'Discover verified villas, heritage havelis, and hillside cottages across India — priced transparently in INR with instant Razorpay checkout.',
  });

  useEffect(() => {
    const params = new URLSearchParams();
    if (selectedCategory !== 'All') params.set('propertyType', selectedCategory);
    params.set('limit', '8');

    api<{ properties: PropertySummary[] }>(`/api/properties?${params.toString()}`)
      .then((res) => setProperties(res.properties))
      .catch(() => setProperties([]));
  }, [selectedCategory]);

  useEffect(() => {
    api<{ contents: Array<{ slug: string; content: typeof heroCopy }> }>('/api/cms')
      .then((res) => {
        const hero = res.contents.find((c) => c.slug === 'home-hero');
        if (hero?.content?.headline) setHeroCopy(hero.content);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    api<{ wishlists: Array<{ propertyId: string }> }>('/api/wishlists')
      .then((res) => setSavedIds(new Set(res.wishlists.map((w) => w.propertyId))))
      .catch(() => {});
  }, [user]);

  const handleToggleSave = async (propertyId: string) => {
    if (!user) {
      navigate('/login');
      return;
    }
    const res = await api<{ saved: boolean }>('/api/wishlists/toggle', {
      method: 'POST',
      body: JSON.stringify({ propertyId }),
    });
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (res.saved) next.add(propertyId);
      else next.delete(propertyId);
      return next;
    });
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (city.trim()) params.set('city', city.trim());
    if (checkIn) params.set('checkIn', checkIn);
    if (checkOut) params.set('checkOut', checkOut);
    if (guests) params.set('guests', String(guests));
    navigate(`/search?${params.toString()}`);
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#FFF9F2] via-[#FFEFE6] to-[#EAE4F7] px-4 py-14 sm:px-6 lg:py-20">
        <div className="mx-auto max-w-6xl">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-[#8B72BE] shadow-xs">
              <Sparkles className="h-3.5 w-3.5 text-[#F4845F]" />
              {heroCopy.eyebrow}
            </span>
            <h1 className="mt-4 font-display text-4xl font-bold leading-tight tracking-tight text-[#2B2118] sm:text-5xl lg:text-6xl">
              {heroCopy.headline}
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[#6E5D52] sm:text-lg">
              {heroCopy.subheadline}
            </p>
          </div>

          {/* Search Bar */}
          <form
            onSubmit={handleSearch}
            className="mt-8 grid grid-cols-1 gap-3 rounded-3xl border border-[#EADBC9] bg-white/95 p-3 shadow-lg backdrop-blur-sm md:grid-cols-12"
          >
            <div className="flex items-center gap-2.5 rounded-2xl bg-[#FFF9F2] px-3.5 py-2.5 md:col-span-4">
              <MapPin className="h-4 w-4 shrink-0 text-[#F4845F]" />
              <div className="w-full">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#6E5D52]">
                  Destination
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Goa, Coorg, Jaipur, Manali..."
                  className="w-full bg-transparent text-sm font-medium text-[#2B2118] placeholder:text-[#A59488] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex min-w-0 items-center gap-2.5 rounded-2xl bg-[#FFF9F2] px-3.5 py-2.5 md:col-span-3">
              <Calendar className="h-4 w-4 shrink-0 text-[#8B72BE]" />
              <div className="min-w-0 w-full">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#6E5D52]">
                  Check-in
                </label>
                <input
                  type="date"
                  value={checkIn}
                  onChange={(e) => setCheckIn(e.target.value)}
                  className="min-w-0 w-full bg-transparent text-sm font-medium text-[#2B2118] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex min-w-0 items-center gap-2.5 rounded-2xl bg-[#FFF9F2] px-3.5 py-2.5 md:col-span-3">
              <Calendar className="h-4 w-4 shrink-0 text-[#8B72BE]" />
              <div className="min-w-0 w-full">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#6E5D52]">
                  Check-out
                </label>
                <input
                  type="date"
                  value={checkOut}
                  onChange={(e) => setCheckOut(e.target.value)}
                  className="min-w-0 w-full bg-transparent text-sm font-medium text-[#2B2118] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#FFF9F2] px-3.5 py-2.5 md:col-span-2">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 shrink-0 text-[#F4845F]" />
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#6E5D52]">
                    Guests
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={guests}
                    onChange={(e) => setGuests(Number(e.target.value))}
                    className="w-12 bg-transparent text-sm font-semibold text-[#2B2118] focus:outline-none"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F4845F] text-white shadow-sm transition hover:bg-[#E56B45]"
                aria-label="Search stays"
              >
                <Search className="h-4 w-4" />
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Category Pills & Listings */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition ${
                  selectedCategory === cat
                    ? 'bg-[#2B2118] text-white shadow-xs'
                    : 'border border-[#EADBC9] bg-white text-[#6E5D52] hover:border-[#F4845F] hover:text-[#2B2118]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <Link
            to="/search"
            className="text-sm font-semibold text-[#8B72BE] hover:underline"
          >
            View all filters →
          </Link>
        </div>

        {properties.length === 0 ? (
          <div className="mt-10 rounded-3xl border border-dashed border-[#EADBC9] bg-white p-12 text-center">
            <p className="font-display text-xl font-semibold text-[#2B2118]">
              No stays found in this category yet
            </p>
            <p className="mt-2 text-sm text-[#6E5D52]">
              Try exploring all stays or seeding the database with sample properties.
            </p>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {properties.map((p) => (
              <PropertyCard
                key={p.id}
                property={p}
                isSaved={savedIds.has(p.id)}
                onToggleSave={handleToggleSave}
              />
            ))}
          </div>
        )}
      </section>

      {/* Trust & INR Strip */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <div className="grid grid-cols-1 gap-5 rounded-3xl border border-[#EADBC9] bg-gradient-to-r from-[#FFFDF9] via-[#FFEFE6]/60 to-[#F4F0FA]/70 p-8 md:grid-cols-3">
          <div className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFD7C4] text-[#2B2118]">
              <Wallet className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-display text-lg font-semibold">100% Transparent INR</h3>
              <p className="mt-1 text-sm text-[#6E5D52]">
                Every nightly rate, cleaning fee, GST slab, and platform fee is computed in exact ₹ INR paise with zero hidden FX markups.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#EAE4F7] text-[#5C4491]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-display text-lg font-semibold">Atomic Double-Book Guard</h3>
              <p className="mt-1 text-sm text-[#6E5D52]">
                Transactional night locks & iCal sync protect both guests and hosts from overlapping reservations.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FDF2E4] text-[#B84E29]">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-display text-lg font-semibold">KYC-Verified Hosts</h3>
              <p className="mt-1 text-sm text-[#6E5D52]">
                Every property and host profile goes through manual review before going live on JUSTBRB.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
