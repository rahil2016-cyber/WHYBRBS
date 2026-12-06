import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, ChevronLeft, ChevronRight, Heart, Star, Zap } from 'lucide-react';
import { formatINR } from '../utils/format';

export interface PropertySummary {
  id: string;
  slug: string;
  title: string;
  propertyType: string;
  roomType?: string;
  wifiSpeedMbps?: number | null;
  weeklyDiscountPct?: number;
  monthlyDiscountPct?: number;
  city: string;
  state: string;
  latitude?: number | null;
  longitude?: number | null;
  maxGuests: number;
  bedrooms: number;
  basePricePaise: number;
  instantBook: boolean;
  averageRating: number;
  reviewCount: number;
  photos: Array<{ url: string; isCover?: boolean }>;
  host?: {
    hostProfile?: { kycStatus?: string } | null;
  };
}

export function PropertyCard({
  property,
  isSaved,
  isHighlighted,
  onHover,
  onToggleSave,
}: {
  property: PropertySummary;
  isSaved?: boolean;
  isHighlighted?: boolean;
  onHover?: (id: string | null) => void;
  onToggleSave?: (propertyId: string) => void;
}) {
  const photos =
    property.photos && property.photos.length > 0
      ? property.photos.map((p) => p.url)
      : ['https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=900&q=80'];
  const [idx, setIdx] = useState(0);

  const isVerified = property.host?.hostProfile?.kycStatus === 'APPROVED';

  return (
    <div
      onMouseEnter={() => onHover?.(property.id)}
      onMouseLeave={() => onHover?.(null)}
      className={`group overflow-hidden rounded-3xl border bg-white shadow-xs transition duration-300 hover:-translate-y-1 hover:shadow-md ${
        isHighlighted ? 'border-[#F4845F] ring-2 ring-[#FFD7C4]' : 'border-[#F2E5D7]'
      }`}
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-[#FDF2E4] sm:aspect-[4/3]">
        <Link to={`/stays/${property.slug}`}>
          <img
            src={photos[idx]}
            alt={property.title}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        </Link>

        {/* Badges */}
        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#1F1916] shadow-xs">
            {property.roomType || 'Entire Home'}
          </span>
          {isVerified && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#5C4491] shadow-xs">
              <BadgeCheck className="h-3 w-3 text-[#8B72BE]" /> Verified
            </span>
          )}
          {property.instantBook && (
            <span className="flex items-center gap-1 rounded-full bg-[#FFEFE6]/95 px-2.5 py-1 text-[11px] font-semibold text-[#C85A32] shadow-xs">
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

        {/* Carousel arrows & dots on hover */}
        {photos.length > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                setIdx((i) => (i - 1 + photos.length) % photos.length);
              }}
              aria-label="Previous photo"
              className="absolute left-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#2B2118] opacity-0 shadow-xs transition group-hover:opacity-100"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                setIdx((i) => (i + 1) % photos.length);
              }}
              aria-label="Next photo"
              className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#2B2118] opacity-0 shadow-xs transition group-hover:opacity-100"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <div className="absolute bottom-2.5 left-1/2 flex -translate-x-1/2 items-center gap-1.5">
              {photos.slice(0, 5).map((_, dIdx) => (
                <span
                  key={dIdx}
                  className={`h-1.5 rounded-full transition-all ${
                    dIdx === idx ? 'w-3 bg-white' : 'w-1.5 bg-white/60'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      <Link to={`/stays/${property.slug}`} className="block p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-stone-500">
              {isVerified ? 'Verified' : property.propertyType} · {property.city}
            </p>
            <h3 className="mt-0.5 line-clamp-1 font-display text-base font-bold text-[#1C1917] sm:text-lg">
              {property.title}
            </h3>
            <p className="mt-0.5 text-xs text-[#6E5D52]">
              {property.bedrooms} Bedroom{property.bedrooms !== 1 ? 's' : ''} · {property.maxGuests} Guests
              {property.wifiSpeedMbps ? ` · ${property.wifiSpeedMbps} Mbps Wi-Fi` : ''}
            </p>
            {(Boolean(property.weeklyDiscountPct) || Boolean(property.monthlyDiscountPct)) && (
              <p className="mt-1 inline-block rounded-full bg-[#EFE3D6] px-2 py-0.5 text-[10px] font-bold text-[#1F1916]">
                {property.monthlyDiscountPct ? `${property.monthlyDiscountPct}% Monthly` : `${property.weeklyDiscountPct}% Weekly`} Stay Discount
              </p>
            )}
          </div>
          <div className="shrink-0 text-right">
            <p className="inline-flex items-center gap-1 text-xs font-semibold text-[#1C1917]">
              <Star className="h-3.5 w-3.5 fill-[#D97757] text-[#D97757]" />
              {property.averageRating > 0 ? property.averageRating.toFixed(2) : 'New'}
            </p>
            <p className="mt-1 text-sm font-bold text-[#1C1917] sm:text-base">
              {formatINR(property.basePricePaise)}
              <span className="text-xs font-normal text-stone-500"> / night</span>
            </p>
          </div>
        </div>
      </Link>
    </div>
  );
}
