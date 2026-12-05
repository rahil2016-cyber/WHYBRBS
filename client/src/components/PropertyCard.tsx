import { Link } from 'react-router-dom';
import { Heart, MapPin, Star, Zap } from 'lucide-react';
import { formatINR } from '../utils/format';

export interface PropertySummary {
  id: string;
  slug: string;
  title: string;
  propertyType: string;
  city: string;
  state: string;
  maxGuests: number;
  bedrooms: number;
  basePricePaise: number;
  instantBook: boolean;
  averageRating: number;
  reviewCount: number;
  photos: Array<{ url: string; isCover?: boolean }>;
}

export function PropertyCard({
  property,
  isSaved,
  onToggleSave,
}: {
  property: PropertySummary;
  isSaved?: boolean;
  onToggleSave?: (propertyId: string) => void;
}) {
  const coverUrl =
    property.photos?.[0]?.url ||
    'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=900&q=80';

  return (
    <div className="group overflow-hidden rounded-3xl border border-[#F2E5D7] bg-white shadow-xs transition duration-300 hover:-translate-y-1 hover:shadow-md">
      <div className="relative aspect-[4/3] overflow-hidden bg-[#FDF2E4]">
        <Link to={`/properties/${property.slug}`}>
          <img
            src={coverUrl}
            alt={property.title}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        </Link>
        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          <span className="rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-[#2B2118] shadow-xs">
            {property.propertyType}
          </span>
          {property.instantBook && (
            <span className="flex items-center gap-1 rounded-full bg-[#FFEFE6]/95 px-2.5 py-1 text-xs font-semibold text-[#C85A32] shadow-xs">
              <Zap className="h-3 w-3" /> Instant
            </span>
          )}
        </div>
        {onToggleSave && (
          <button
            type="button"
            onClick={() => onToggleSave(property.id)}
            aria-label="Toggle wishlist"
            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#2B2118] shadow-xs transition hover:scale-105"
          >
            <Heart
              className={`h-4 w-4 ${
                isSaved ? 'fill-[#F4845F] text-[#F4845F]' : 'text-[#6E5D52]'
              }`}
            />
          </button>
        )}
      </div>

      <Link to={`/properties/${property.slug}`} className="block p-4">
        <div className="flex items-start justify-between gap-2">
          <p className="flex items-center gap-1 text-xs font-medium text-[#6E5D52]">
            <MapPin className="h-3.5 w-3.5 text-[#8B72BE]" />
            {property.city}, {property.state}
          </p>
          <p className="flex items-center gap-1 text-xs font-semibold text-[#2B2118]">
            <Star className="h-3.5 w-3.5 fill-[#F4845F] text-[#F4845F]" />
            {property.averageRating > 0 ? property.averageRating.toFixed(2) : 'New'}
            {property.reviewCount > 0 && (
              <span className="font-normal text-[#6E5D52]">({property.reviewCount})</span>
            )}
          </p>
        </div>

        <h3 className="mt-1.5 line-clamp-1 font-display text-lg font-semibold text-[#2B2118]">
          {property.title}
        </h3>

        <p className="mt-1 text-xs text-[#6E5D52]">
          Up to {property.maxGuests} guests · {property.bedrooms} bedroom
          {property.bedrooms !== 1 ? 's' : ''}
        </p>

        <div className="mt-3 flex items-baseline justify-between border-t border-[#F8EFE5] pt-3">
          <div>
            <span className="text-lg font-bold text-[#2B2118]">
              {formatINR(property.basePricePaise)}
            </span>
            <span className="text-xs text-[#6E5D52]"> / night</span>
          </div>
          <span className="text-xs font-semibold text-[#8B72BE]">
            {property.instantBook ? 'Instant book' : 'Host approval'}
          </span>
        </div>
      </Link>
    </div>
  );
}
