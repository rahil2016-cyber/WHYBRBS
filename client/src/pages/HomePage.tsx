import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Building2,
  Castle,
  Headphones,
  IndianRupee,
  Laptop,
  Mountain,
  ShieldCheck,
  Sparkles,
  Star,
  Umbrella,
} from 'lucide-react';
import { api } from '../api/client';
import { PropertyCard, PropertySummary } from '../components/PropertyCard';
import { LuxurySearchBar } from '../components/LuxurySearchBar';
import { useAuth } from '../context/AuthContext';

const CATEGORIES = [
  { label: 'All Stays', icon: Sparkles, query: {} },
  { label: 'Villas', icon: Building2, query: { propertyType: 'Villa' } },
  { label: 'Apartments', icon: Building2, query: { propertyType: 'Apartment' } },
  { label: 'Private Homes', icon: Building2, query: { propertyType: 'Independent House' } },
  { label: 'Hillside Cottages', icon: Mountain, query: { propertyType: 'Cottage' } },
  { label: 'Heritage Havelis', icon: Castle, query: { propertyType: 'Heritage Haveli' } },
  { label: 'Workations', icon: Laptop, query: { amenity: 'Dedicated Workspace' } },
] as const;

export function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [city, setCity] = useState('');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [adults, setAdults] = useState(2);
  const [childrenCount, setChildrenCount] = useState(0);
  const [pets, setPets] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<string>('All Stays');
  const [properties, setProperties] = useState<PropertySummary[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [heroCopy, setHeroCopy] = useState({
    eyebrow: 'Curated Indian Homes & Boutique Stays',
    headline: 'Warm, sunlit stays made for unhurried living.',
    subheadline:
      'Discover verified villas, heritage havelis, and hillside cottages across India — priced transparently in INR with instant online checkout.',
  });

  useEffect(() => {
    const cat = CATEGORIES.find((c) => c.label === selectedCategory);
    const params = new URLSearchParams();
    if (cat) {
      Object.entries(cat.query).forEach(([k, v]) => params.set(k, v));
    }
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
    params.set('guests', String(adults + childrenCount));
    navigate(`/search?${params.toString()}`);
  };

  return (
    <div>
      {/* Split Flagship Luxury Hero */}
      <section className="relative bg-gradient-to-br from-[#FAF5EE] via-[#F7ECE1] to-[#EAE4F7]/50 px-4 py-6 sm:px-6 sm:py-12 lg:px-10 lg:py-16">
        <div className="mx-auto max-w-7xl">
          {/* Mobile Compact Search Pill at top (< 768px) */}
          <div className="mb-5 md:hidden">
            <LuxurySearchBar
              city={city}
              setCity={setCity}
              checkIn={checkIn}
              setCheckIn={setCheckIn}
              checkOut={checkOut}
              setCheckOut={setCheckOut}
              adults={adults}
              setAdults={setAdults}
              childrenCount={childrenCount}
              setChildrenCount={setChildrenCount}
              pets={pets}
              setPets={setPets}
              onSubmit={handleSearch}
            />
          </div>

          <div className="flex flex-col items-center gap-8 lg:flex-row lg:items-center lg:gap-12">
            {/* Left Column (55%) */}
            <div className="w-full lg:w-[55%]">
              <span className="hidden items-center gap-1.5 rounded-full bg-white/85 px-3.5 py-1.5 text-xs font-semibold text-[#8B72BE] shadow-xs md:inline-flex">
                <Sparkles className="h-3.5 w-3.5 text-[#F4845F]" />
                {heroCopy.eyebrow}
              </span>
              <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-[#1C1917] sm:text-5xl md:mt-4 lg:text-6xl">
                {heroCopy.headline}
              </h1>
              <p className="mt-3 hidden max-w-xl text-base leading-relaxed text-[#6E5D52] sm:text-lg md:block">
                {heroCopy.subheadline}
              </p>

              <div className="hidden md:block">
                <LuxurySearchBar
                  city={city}
                  setCity={setCity}
                  checkIn={checkIn}
                  setCheckIn={setCheckIn}
                  checkOut={checkOut}
                  setCheckOut={setCheckOut}
                  adults={adults}
                  setAdults={setAdults}
                  childrenCount={childrenCount}
                  setChildrenCount={setChildrenCount}
                  pets={pets}
                  setPets={setPets}
                  onSubmit={handleSearch}
                />
              </div>
            </div>

            {/* Right Column (45%) — Floating Featured Property Card */}
            <div className="w-full lg:w-[45%]">
              <Link
                to="/properties/misty-cardamom-cottage-coorg"
                className="group relative block overflow-hidden rounded-3xl border border-white/70 bg-white p-3 shadow-2xl transition duration-500 hover:-translate-y-1.5"
              >
                <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-[#FDF2E4]">
                  <img
                    src="https://images.unsplash.com/photo-1510798831971-661eb04b3739?auto=format&fit=crop&w=1200&q=80"
                    alt="Misty Cardamom Cottage in Coorg"
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#2B2118]/55 via-transparent to-transparent" />

                  <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-white/25 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md">
                    Featured • Coorg
                  </span>

                  <span className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full border border-white/40 bg-white/85 px-3 py-1 text-xs font-bold text-[#2B2118] backdrop-blur-md">
                    <Star className="h-3.5 w-3.5 fill-[#F4845F] text-[#F4845F]" /> 4.94
                  </span>

                  <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-2 text-white">
                    <div>
                      <p className="font-display text-xl font-bold leading-snug">
                        Misty Cardamom Estate Cottage
                      </p>
                      <p className="text-xs text-white/85">Madikeri, Karnataka</p>
                    </div>
                    <div className="shrink-0 rounded-2xl border border-white/30 bg-white/20 px-3.5 py-2 text-right backdrop-blur-md">
                      <span className="font-display text-lg font-bold">₹6,500</span>
                      <span className="text-xs text-white/90"> / night</span>
                    </div>
                  </div>
                </div>
              </Link>
            </div>
          </div>

          {/* Compact Trust Bar */}
          <div className="mt-10 grid grid-cols-1 gap-3 rounded-2xl border border-[#EADBC9]/80 bg-white/80 px-5 py-3.5 backdrop-blur-sm sm:grid-cols-3">
            <div className="flex items-center gap-2.5 text-xs font-semibold text-[#2B2118] sm:justify-center">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#8B72BE]" />
              <span>100% Verified Stays</span>
            </div>
            <div className="flex items-center gap-2.5 text-xs font-semibold text-[#2B2118] sm:justify-center">
              <IndianRupee className="h-4 w-4 shrink-0 text-[#F4845F]" />
              <span>Transparent INR Pricing</span>
            </div>
            <div className="flex items-center gap-2.5 text-xs font-semibold text-[#2B2118] sm:justify-center">
              <Headphones className="h-4 w-4 shrink-0 text-[#8B72BE]" />
              <span>24/7 Concierge Support</span>
            </div>
          </div>
        </div>
      </section>

      {/* Category Filter Bar & Listings */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-10">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="no-scrollbar flex flex-nowrap items-center gap-2.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const active = selectedCategory === cat.label;
              return (
                <button
                  key={cat.label}
                  onClick={() => setSelectedCategory(cat.label)}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                    active
                      ? 'border-[#D97757]/40 bg-[#EFE3D6] text-stone-900 shadow-xs'
                      : 'border-stone-300/70 bg-white/80 text-stone-700 hover:border-[#D97757]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {cat.label}
                </button>
              );
            })}
          </div>
          <Link to="/search" className="text-sm font-semibold text-[#8B72BE] hover:underline">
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
    </div>
  );
}
