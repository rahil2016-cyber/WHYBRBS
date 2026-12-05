import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { PropertyCard, PropertySummary } from '../components/PropertyCard';

export function WishlistPage() {
  const [items, setItems] = useState<Array<{ id: string; property: PropertySummary }>>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api<{ wishlists: Array<{ id: string; property: PropertySummary }> }>('/api/wishlists')
      .then((res) => setItems(res.wishlists))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleToggle = async (propertyId: string) => {
    await api('/api/wishlists/toggle', {
      method: 'POST',
      body: JSON.stringify({ propertyId }),
    });
    load();
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-[#2B2118]">Saved Stays</h1>
      <p className="mt-1 text-sm text-[#6E5D52]">Your curated wishlist for upcoming Indian getaways.</p>

      {loading ? (
        <p className="mt-8 text-sm text-[#6E5D52]">Loading wishlist...</p>
      ) : items.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-[#EADBC9] bg-white p-10 text-center text-sm text-[#6E5D52]">
          No saved stays yet. Tap the heart icon on any property to save it here.
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((w) => (
            <PropertyCard
              key={w.id}
              property={w.property}
              isSaved={true}
              onToggleSave={handleToggle}
            />
          ))}
        </div>
      )}
    </div>
  );
}
