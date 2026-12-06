import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { SlidersHorizontal } from 'lucide-react';
import { api } from '../api/client';
import { PropertyCard, PropertySummary } from '../components/PropertyCard';
import { useAuth } from '../context/AuthContext';

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [city, setCity] = useState(searchParams.get('city') || '');
  const [checkIn, setCheckIn] = useState(searchParams.get('checkIn') || '');
  const [checkOut, setCheckOut] = useState(searchParams.get('checkOut') || '');
  const [guests, setGuests] = useState(searchParams.get('guests') || '');
  const [propertyType, setPropertyType] = useState(searchParams.get('propertyType') || 'ALL');
  const [maxRupees, setMaxRupees] = useState(searchParams.get('maxRupees') || '');
  const [instantBook, setInstantBook] = useState(searchParams.get('instantBook') === 'true');
  const [sort, setSort] = useState(searchParams.get('sort') || 'featured');

  const [properties, setProperties] = useState<PropertySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [filtersOpen, setFiltersOpen] = useState(false);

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
      if (propertyType && propertyType !== 'ALL') q.set('propertyType', propertyType);
      if (maxRupees) q.set('maxPricePaise', String(Number(maxRupees) * 100));
      if (instantBook) q.set('instantBook', 'true');
      if (sort) q.set('sort', sort);

      const res = await api<{ properties: PropertySummary[] }>(`/api/properties?${q.toString()}`);
      setProperties(res.properties);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchResults();
  }, [searchParams]);

  useEffect(() => {
    if (!user) return;
    api<{ wishlists: Array<{ propertyId: string }> }>('/api/wishlists')
      .then((res) => setSavedIds(new Set(res.wishlists.map((w) => w.propertyId))))
      .catch(() => {});
  }, [user]);

  const applyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams();
    if (city.trim()) next.set('city', city.trim());
    if (checkIn) next.set('checkIn', checkIn);
    if (checkOut) next.set('checkOut', checkOut);
    if (guests) next.set('guests', guests);
    if (propertyType !== 'ALL') next.set('propertyType', propertyType);
    if (maxRupees) next.set('maxRupees', maxRupees);
    if (instantBook) next.set('instantBook', 'true');
    if (sort) next.set('sort', sort);
    setSearchParams(next);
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

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="rounded-3xl border border-[#EADBC9] bg-white p-4 shadow-xs sm:p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#2B2118]">
            <SlidersHorizontal className="h-4 w-4 text-[#F4845F]" />
            Filter Stays
          </div>
          <button
            type="button"
            onClick={() => setFiltersOpen((o) => !o)}
            className="rounded-full bg-[#FFF9F2] px-3 py-1 text-xs font-semibold text-[#2B2118] sm:hidden"
          >
            {filtersOpen ? 'Hide' : 'Show'}
          </button>
        </div>
        <form
          onSubmit={applyFilters}
          className={`${filtersOpen ? 'mt-3 grid' : 'hidden sm:mt-3 sm:grid'} grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7`}
        >
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="City or state"
            className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2 text-sm"
          />
          <input
            type="date"
            value={checkIn}
            onChange={(e) => setCheckIn(e.target.value)}
            className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2 text-sm"
          />
          <input
            type="date"
            value={checkOut}
            onChange={(e) => setCheckOut(e.target.value)}
            className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2 text-sm"
          />
          <select
            value={propertyType}
            onChange={(e) => setPropertyType(e.target.value)}
            className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2 text-sm"
          >
            <option value="ALL">All types</option>
            <option value="Villa">Villa</option>
            <option value="Cottage">Cottage</option>
            <option value="Heritage Home">Heritage Home</option>
            <option value="Cabin">Cabin</option>
            <option value="Apartment">Apartment</option>
          </select>
          <input
            type="number"
            value={maxRupees}
            onChange={(e) => setMaxRupees(e.target.value)}
            placeholder="Max ₹/night"
            className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2 text-sm"
          />
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2 text-sm"
          >
            <option value="featured">Featured</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Top Rated</option>
          </select>
          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-1.5 text-xs font-medium text-[#6E5D52]">
              <input
                type="checkbox"
                checked={instantBook}
                onChange={(e) => setInstantBook(e.target.checked)}
                className="accent-[#F4845F]"
              />
              Instant
            </label>
            <button
              type="submit"
              className="rounded-xl bg-[#F4845F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#E56B45]"
            >
              Apply
            </button>
          </div>
        </form>
      </div>

      <div className="mt-6 flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold text-[#2B2118]">
          {loading ? 'Searching stays...' : `${properties.length} stays available`}
        </h1>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {properties.map((p) => (
          <PropertyCard
            key={p.id}
            property={p}
            isSaved={savedIds.has(p.id)}
            onToggleSave={handleToggleSave}
          />
        ))}
      </div>
    </div>
  );
}
