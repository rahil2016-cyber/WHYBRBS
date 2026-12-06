import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Building2,
  Castle,
  Compass,
  Laptop,
  Map as MapIcon,
  MapPin,
  Minus,
  Mountain,
  PawPrint,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Umbrella,
  X,
  Zap,
} from 'lucide-react';
import { api } from '../api/client';
import { PropertyCard, PropertySummary } from '../components/PropertyCard';
import { useAuth } from '../context/AuthContext';
import { formatINR } from '../utils/format';

const EXPLORE_CATEGORIES = [
  { id: 'All Stays', label: 'All Stays', icon: Sparkles },
  { id: 'Villas', label: 'Villas', icon: Building2 },
  { id: 'Hillside Cottages', label: 'Hillside Cottages', icon: Mountain },
  { id: 'Heritage Havelis', label: 'Heritage Havelis', icon: Castle },
  { id: 'Beachfront', label: 'Beachfront', icon: Umbrella },
  { id: 'Workations', label: 'Workations', icon: Laptop },
  { id: 'Pet-Friendly', label: 'Pet-Friendly', icon: PawPrint },
  { id: 'Instant Book', label: 'Instant Book', icon: Zap },
] as const;

const INDIA_AMENITIES = [
  'Power Backup/Inverter',
  'High-speed Wi-Fi',
  'Air Conditioning',
  'Free Parking',
  'Full Kitchen',
  'Couple-Friendly',
] as const;

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [city, setCity] = useState(searchParams.get('city') || '');
  const [checkIn, setCheckIn] = useState(searchParams.get('checkIn') || '');
  const [checkOut, setCheckOut] = useState(searchParams.get('checkOut') || '');
  const [guests, setGuests] = useState(searchParams.get('guests') || '');
  const [activeCategory, setActiveCategory] = useState('All Stays');
  const [maxRupees, setMaxRupees] = useState<number>(
    Number(searchParams.get('maxRupees')) || 50000
  );
  const [minBedrooms, setMinBedrooms] = useState(0);
  const [minBeds, setMinBeds] = useState(0);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [instantBook, setInstantBook] = useState(searchParams.get('instantBook') === 'true');
  const [sort, setSort] = useState(searchParams.get('sort') || 'featured');

  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [showMap, setShowMap] = useState(true);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const [properties, setProperties] = useState<PropertySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());

  const fetchResults = async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (city.trim()) q.set('city', city.trim());
      if (checkIn && checkOut) {
        q.set('checkIn', checkIn);
        q.set('checkOut', checkOut);
      }
      if (guests) q.set('guests', guests);
      if (maxRupees < 50000) q.set('maxPricePaise', String(maxRupees * 100));
      if (minBedrooms > 0) q.set('minBedrooms', String(minBedrooms));
      if (minBeds > 0) q.set('minBeds', String(minBeds));
      if (selectedAmenities.length > 0) q.set('amenities', selectedAmenities.join(','));
      if (instantBook || activeCategory === 'Instant Book') q.set('instantBook', 'true');
      if (activeCategory === 'Pet-Friendly') q.set('petsAllowed', 'true');
      if (activeCategory === 'Villas') q.set('propertyType', 'Villa');
      if (activeCategory === 'Hillside Cottages') q.set('propertyType', 'Cottage');
      if (activeCategory === 'Heritage Havelis') q.set('propertyType', 'Heritage Home');
      if (activeCategory === 'Beachfront' && !city.trim()) q.set('city', 'Goa');
      if (activeCategory === 'Workations') q.set('amenity', 'Dedicated Workspace');
      if (sort) q.set('sort', sort);

      const res = await api<{ properties: PropertySummary[] }>(`/api/properties?${q.toString()}`);
      setProperties(res.properties);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchResults();
  }, [searchParams, activeCategory, sort]);

  useEffect(() => {
    if (!user) return;
    api<{ wishlists: Array<{ propertyId: string }> }>('/api/wishlists')
      .then((res) => setSavedIds(new Set(res.wishlists.map((w) => w.propertyId))))
      .catch(() => {});
  }, [user]);

  const applyFilters = (e?: React.FormEvent) => {
    e?.preventDefault();
    const next = new URLSearchParams();
    if (city.trim()) next.set('city', city.trim());
    if (checkIn) next.set('checkIn', checkIn);
    if (checkOut) next.set('checkOut', checkOut);
    if (guests) next.set('guests', guests);
    if (maxRupees < 50000) next.set('maxRupees', String(maxRupees));
    if (instantBook) next.set('instantBook', 'true');
    if (sort) next.set('sort', sort);
    setSearchParams(next);
    setFilterModalOpen(false);
    void fetchResults();
  };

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

  const toggleAmenity = (item: string) => {
    setSelectedAmenities((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
      {/* Category Filter Strip */}
      <div className="flex items-center justify-between gap-4 border-b border-[#EADBC9] pb-4">
        <div className="flex flex-nowrap items-center gap-2 overflow-x-auto pb-1">
          {EXPLORE_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-[#2B2118] text-white shadow-xs'
                    : 'border border-[#EADBC9] bg-white text-[#6E5D52] hover:border-[#F4845F] hover:text-[#2B2118]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {cat.label}
              </button>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setFilterModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#EADBC9] bg-white px-4 py-2 text-xs font-semibold text-[#2B2118] hover:border-[#F4845F]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#F4845F]" />
            Filters
          </button>
          <button
            type="button"
            onClick={() => setShowMap((m) => !m)}
            className="hidden items-center gap-1.5 rounded-full bg-[#EAE4F7] px-4 py-2 text-xs font-semibold text-[#5C4491] lg:inline-flex"
          >
            <MapIcon className="h-3.5 w-3.5" />
            {showMap ? 'Hide Map' : 'Show Map'}
          </button>
        </div>
      </div>

      {/* Results Header */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold text-[#2B2118]">
          {loading ? 'Exploring stays...' : `${properties.length} curated stays across India`}
        </h1>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="rounded-full border border-[#EADBC9] bg-white px-4 py-2 text-xs font-semibold text-[#2B2118]"
        >
          <option value="featured">Sort: Featured</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
          <option value="rating">Top Rated</option>
        </select>
      </div>

      {/* Split Grid + Interactive Map */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className={showMap ? 'lg:col-span-7' : 'lg:col-span-12'}>
          {properties.length === 0 && !loading ? (
            <div className="rounded-3xl border border-dashed border-[#EADBC9] bg-white p-12 text-center">
              <p className="font-display text-xl font-semibold">No stays match these filters</p>
              <button
                type="button"
                onClick={() => {
                  setActiveCategory('All Stays');
                  setMaxRupees(50000);
                  setMinBedrooms(0);
                  setMinBeds(0);
                  setSelectedAmenities([]);
                  setCity('');
                  setSearchParams(new URLSearchParams());
                }}
                className="mt-4 rounded-full bg-[#F4845F] px-5 py-2 text-xs font-bold text-white"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div
              className={`grid grid-cols-1 gap-5 sm:grid-cols-2 ${
                showMap ? 'xl:grid-cols-2' : 'lg:grid-cols-3 xl:grid-cols-4'
              }`}
            >
              {properties.map((p) => (
                <PropertyCard
                  key={p.id}
                  property={p}
                  isSaved={savedIds.has(p.id)}
                  isHighlighted={hoveredId === p.id}
                  onHover={setHoveredId}
                  onToggleSave={handleToggleSave}
                />
              ))}
            </div>
          )}
        </div>

        {/* Interactive Map Panel */}
        {showMap && (
          <div className="lg:col-span-5">
            <div className="sticky top-24 overflow-hidden rounded-3xl border border-[#EADBC9] bg-gradient-to-br from-[#FDF2E4] via-[#FFF9F2] to-[#EAE4F7] p-5 shadow-sm lg:h-[calc(100vh-8rem)]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#5C4491]">
                  <Compass className="h-4 w-4 text-[#F4845F]" /> Interactive India Map
                </div>
                <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#6E5D52]">
                  Hover pins to highlight
                </span>
              </div>

              <div className="relative mt-4 h-[380px] overflow-hidden rounded-2xl border border-[#EADBC9] bg-[#FFFDF9] p-4 lg:h-[calc(100%-3rem)]">
                {/* Stylized subtle grid map canvas */}
                <div
                  className="absolute inset-0 opacity-30"
                  style={{
                    backgroundImage:
                      'radial-gradient(#D5C8F2 1px, transparent 1px), radial-gradient(#FFD7C4 1px, transparent 1px)',
                    backgroundSize: '28px 28px',
                    backgroundPosition: '0 0, 14px 14px',
                  }}
                />
                <div className="relative z-10 flex h-full flex-wrap content-start gap-3 overflow-y-auto p-2">
                  {properties.map((p) => {
                    const active = hoveredId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onMouseEnter={() => setHoveredId(p.id)}
                        onMouseLeave={() => setHoveredId(null)}
                        onClick={() => navigate(`/stays/${p.slug}`)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold shadow-sm transition ${
                          active
                            ? 'scale-105 border-[#2B2118] bg-[#2B2118] text-white'
                            : 'border-[#EADBC9] bg-white text-[#2B2118] hover:border-[#F4845F]'
                        }`}
                      >
                        <MapPin className="h-3.5 w-3.5 text-[#F4845F]" />
                        <span>{formatINR(p.basePricePaise)}</span>
                        <span className="font-normal opacity-75">· {p.city}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Floating "Show Map" Pill */}
      <button
        type="button"
        onClick={() => setShowMap((m) => !m)}
        className="fixed bottom-5 left-1/2 z-30 inline-flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#2B2118] px-5 py-3 text-xs font-bold text-white shadow-lg lg:hidden"
      >
        <MapIcon className="h-4 w-4 text-[#FFD7C4]" />
        {showMap ? 'Hide Map' : 'Show Map'}
      </button>

      {/* Advanced Filter Modal */}
      {filterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#EADBC9] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#F2E5D7] pb-3">
              <h2 className="font-display text-xl font-bold text-[#2B2118]">Filters</h2>
              <button
                type="button"
                onClick={() => setFilterModalOpen(false)}
                className="rounded-full p-1.5 text-[#6E5D52] hover:bg-[#FFF9F2]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={applyFilters} className="mt-5 space-y-6">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#6E5D52]">
                  Destination
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Goa, Coorg, Jaipur, Manali..."
                  className="mt-1.5 w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold uppercase tracking-wider text-[#6E5D52]">
                  <span>Max Nightly Price</span>
                  <span className="text-[#2B2118]">
                    {maxRupees >= 50000 ? '₹50,000+' : formatINR(maxRupees * 100)}
                  </span>
                </div>
                <input
                  type="range"
                  min={1000}
                  max={50000}
                  step={500}
                  value={maxRupees}
                  onChange={(e) => setMaxRupees(Number(e.target.value))}
                  className="mt-2 w-full accent-[#F4845F]"
                />
                <div className="flex justify-between text-[11px] text-[#6E5D52]">
                  <span>₹1,000</span>
                  <span>₹50,000+</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    ['Min Bedrooms', minBedrooms, setMinBedrooms],
                    ['Min Beds', minBeds, setMinBeds],
                  ] as const
                ).map(([label, val, setter]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between rounded-2xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5"
                  >
                    <span className="text-xs font-semibold">{label}</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setter(Math.max(0, val - 1))}
                        className="rounded-full border border-[#EADBC9] bg-white p-1"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-4 text-center text-xs font-bold">{val}</span>
                      <button
                        type="button"
                        onClick={() => setter(val + 1)}
                        className="rounded-full border border-[#EADBC9] bg-white p-1"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#6E5D52]">
                  India-Essential Amenities
                </label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {INDIA_AMENITIES.map((item) => {
                    const active = selectedAmenities.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleAmenity(item)}
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                          active
                            ? 'border-[#F4845F] bg-[#FFEFE6] text-[#B84E29]'
                            : 'border-[#EADBC9] bg-[#FFF9F2] text-[#2B2118]'
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={instantBook}
                  onChange={(e) => setInstantBook(e.target.checked)}
                  className="accent-[#F4845F]"
                />
                Instant Book Only
              </label>

              <div className="flex items-center justify-between border-t border-[#F2E5D7] pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setCity('');
                    setMaxRupees(50000);
                    setMinBedrooms(0);
                    setMinBeds(0);
                    setSelectedAmenities([]);
                    setInstantBook(false);
                  }}
                  className="text-xs font-semibold text-[#6E5D52] hover:text-[#2B2118]"
                >
                  Clear all
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-[#F4845F] px-6 py-2.5 text-sm font-bold text-white"
                >
                  Show Stays
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
