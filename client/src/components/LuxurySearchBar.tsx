import { useEffect, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, MapPin, Minus, Plus, Search, Users, X } from 'lucide-react';

interface LuxurySearchBarProps {
  city: string;
  setCity: (v: string) => void;
  checkIn: string;
  setCheckIn: (v: string) => void;
  checkOut: string;
  setCheckOut: (v: string) => void;
  adults: number;
  setAdults: (v: number) => void;
  childrenCount: number;
  setChildrenCount: (v: number) => void;
  pets: number;
  setPets: (v: number) => void;
  onSubmit: (e: React.FormEvent) => void;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function toIso(year: number, month: number, day: number): string {
  const m = String(month + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function formatShortDate(iso: string): string {
  if (!iso) return 'Add dates';
  const dt = new Date(`${iso}T00:00:00`);
  return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function LuxurySearchBar(props: LuxurySearchBarProps) {
  const {
    city,
    setCity,
    checkIn,
    setCheckIn,
    checkOut,
    setCheckOut,
    adults,
    setAdults,
    childrenCount,
    setChildrenCount,
    pets,
    setPets,
    onSubmit,
  } = props;

  const [openPopover, setOpenPopover] = useState<'dates' | 'guests' | null>(null);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [viewDate, setViewDate] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const containerRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenPopover(null);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const todayIso = new Date().toISOString().slice(0, 10);

  const handleDayClick = (iso: string) => {
    if (iso < todayIso) return;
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

  const shiftMonth = (delta: number) => {
    setViewDate((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const daysInMonth = new Date(viewDate.year, viewDate.month + 1, 0).getDate();
  const firstDayOfWeek = new Date(viewDate.year, viewDate.month, 1).getDay();

  const totalGuests = adults + childrenCount;
  const guestsLabel = `${totalGuests} guest${totalGuests !== 1 ? 's' : ''}${
    pets > 0 ? ` · ${pets} pet${pets !== 1 ? 's' : ''}` : ''
  }`;

  return (
    <>
      {/* Mobile Compact Pill Trigger (< 768px) */}
      <button
        type="button"
        onClick={() => setMobileSheetOpen(true)}
        className="mt-2 flex min-h-[52px] w-full items-center gap-3 rounded-full border border-stone-200/70 bg-white px-2.5 py-2 text-left shadow-sm md:hidden"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#D97757] text-white">
          <Search className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1 truncate text-xs">
          <span className="font-bold text-[#1C1917]">
            {city.trim() ? city.trim() : 'Where to?'}
          </span>
          <span className="mx-1.5 text-stone-400">·</span>
          <span className="font-medium text-stone-700">
            {checkIn ? `${formatShortDate(checkIn)} – ${formatShortDate(checkOut)}` : 'Any week'}
          </span>
          <span className="mx-1.5 text-stone-400">·</span>
          <span className="text-stone-500">{guestsLabel}</span>
        </div>
      </button>

      {/* Mobile Full-Screen Search Sheet */}
      {mobileSheetOpen && (
        <div className="fixed inset-0 z-50 flex flex-col bg-[#FFF9F2] md:hidden">
          <div className="flex items-center justify-between border-b border-[#EADBC9] bg-white px-4 py-3">
            <span className="font-display text-lg font-bold text-[#2B2118]">Search Stays</span>
            <button
              type="button"
              onClick={() => setMobileSheetOpen(false)}
              className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#EADBC9]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto p-4">
            <div className="rounded-3xl border border-[#EADBC9] bg-white p-4">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#6E5D52]">
                Destination
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Goa, Coorg, Jaipur, Manali..."
                className="mt-2 min-h-[44px] w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 text-sm font-medium"
              />
            </div>

            <div className="rounded-3xl border border-[#EADBC9] bg-white p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#6E5D52]">
                  {MONTH_NAMES[viewDate.month]} {viewDate.year}
                </span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => shiftMonth(-1)}
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-[#EADBC9]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => shiftMonth(1)}
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-[#EADBC9]"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#6E5D52]">
                {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </div>
              <div className="mt-1.5 grid grid-cols-7 gap-1 text-center text-xs">
                {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
                  <span key={`me-${idx}`} />
                ))}
                {Array.from({ length: daysInMonth }).map((_, idx) => {
                  const day = idx + 1;
                  const iso = toIso(viewDate.year, viewDate.month, day);
                  const disabled = iso < todayIso;
                  const isStart = iso === checkIn;
                  const isEnd = iso === checkOut;
                  const inRange = checkIn && checkOut && iso > checkIn && iso < checkOut;
                  return (
                    <button
                      key={iso}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleDayClick(iso)}
                      className={`h-10 rounded-xl font-semibold ${
                        disabled
                          ? 'text-[#C8B8AC]'
                          : isStart || isEnd
                          ? 'bg-[#F4845F] text-white'
                          : inRange
                          ? 'bg-[#FFEFE6] text-[#B84E29]'
                          : 'text-[#2B2118]'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-3xl border border-[#EADBC9] bg-white p-4">
              <span className="block text-xs font-bold uppercase tracking-wider text-[#6E5D52]">
                Guests
              </span>
              {(
                [
                  ['Adults', adults, setAdults, 1, 16],
                  ['Children', childrenCount, setChildrenCount, 0, 10],
                  ['Pets', pets, setPets, 0, 5],
                ] as const
              ).map(([label, val, setter, min, max]) => (
                <div key={label} className="flex items-center justify-between py-2.5">
                  <span className="text-sm font-semibold">{label}</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      disabled={val <= min}
                      onClick={() => setter(Math.max(min, val - 1))}
                      className="flex h-11 w-11 items-center justify-center rounded-full border border-[#EADBC9] disabled:opacity-40"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-5 text-center text-sm font-bold">{val}</span>
                    <button
                      type="button"
                      disabled={val >= max}
                      onClick={() => setter(Math.min(max, val + 1))}
                      className="flex h-11 w-11 items-center justify-center rounded-full border border-[#EADBC9] disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pb-safe border-t border-[#EADBC9] bg-white px-4 py-3">
            <button
              type="button"
              onClick={(e) => {
                setMobileSheetOpen(false);
                onSubmit(e as unknown as React.FormEvent);
              }}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F4845F] text-sm font-bold text-white"
            >
              <Search className="h-4 w-4" /> Search Stays
            </button>
          </div>
        </div>
      )}

      {/* Desktop Horizontal Search Bar */}
      <form
        ref={containerRef}
        onSubmit={(e) => {
          setOpenPopover(null);
          onSubmit(e);
        }}
        className="relative mt-8 hidden grid-cols-12 items-center gap-2.5 rounded-3xl border border-[#EADBC9] bg-white/95 p-3 shadow-xl backdrop-blur-md md:grid"
      >
      {/* Destination */}
      <div className="flex min-w-0 items-center gap-2.5 rounded-2xl bg-[#FFF9F2] px-4 py-3 md:col-span-4">
        <MapPin className="h-4 w-4 shrink-0 text-[#F4845F]" />
        <div className="min-w-0 w-full">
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

      {/* Unified Check-in / Check-out Trigger */}
      <button
        type="button"
        onClick={() => setOpenPopover((p) => (p === 'dates' ? null : 'dates'))}
        className="flex min-w-0 items-center gap-2.5 rounded-2xl bg-[#FFF9F2] px-4 py-3 text-left transition hover:bg-[#FFEFE6]/60 md:col-span-3"
      >
        <Calendar className="h-4 w-4 shrink-0 text-[#8B72BE]" />
        <div className="min-w-0 flex-1">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-[#6E5D52]">
            Check-in / Check-out
          </span>
          <span className="block truncate text-sm font-medium text-[#2B2118]">
            {checkIn
              ? `${formatShortDate(checkIn)} – ${checkOut ? formatShortDate(checkOut) : 'Check-out'}`
              : 'Add dates'}
          </span>
        </div>
      </button>

      {/* Guests Trigger */}
      <button
        type="button"
        onClick={() => setOpenPopover((p) => (p === 'guests' ? null : 'guests'))}
        className="flex min-w-0 items-center gap-2.5 rounded-2xl bg-[#FFF9F2] px-4 py-3 text-left transition hover:bg-[#FFEFE6]/60 md:col-span-3"
      >
        <Users className="h-4 w-4 shrink-0 text-[#F4845F]" />
        <div className="min-w-0 flex-1">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-[#6E5D52]">
            Guests
          </span>
          <span className="block truncate text-sm font-medium text-[#2B2118]">{guestsLabel}</span>
        </div>
      </button>

      {/* Search Button */}
      <div className="md:col-span-2">
        <button
          type="submit"
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#F4845F] px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#E56B45]"
        >
          <Search className="h-4 w-4 shrink-0" />
          <span>Search</span>
        </button>
      </div>

      {/* Unified Calendar Popover */}
      {openPopover === 'dates' && (
        <div className="absolute left-0 top-full z-50 mt-2 w-full max-w-sm rounded-3xl border border-[#EADBC9] bg-white p-5 shadow-2xl sm:left-auto sm:right-24">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="rounded-full p-1.5 text-[#6E5D52] hover:bg-[#FFF9F2]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-display text-sm font-bold text-[#2B2118]">
              {MONTH_NAMES[viewDate.month]} {viewDate.year}
            </span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="rounded-full p-1.5 text-[#6E5D52] hover:bg-[#FFF9F2]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#6E5D52]">
            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>

          <div className="mt-1.5 grid grid-cols-7 gap-1 text-center text-xs">
            {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
              <span key={`empty-${idx}`} />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const iso = toIso(viewDate.year, viewDate.month, day);
              const disabled = iso < todayIso;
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
                      ? 'cursor-not-allowed text-[#C8B8AC]'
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

          <div className="mt-4 flex items-center justify-between border-t border-[#F2E5D7] pt-3">
            <button
              type="button"
              onClick={() => {
                setCheckIn('');
                setCheckOut('');
              }}
              className="text-xs font-semibold text-[#6E5D52] hover:text-[#2B2118]"
            >
              Clear dates
            </button>
            <button
              type="button"
              onClick={() => setOpenPopover(null)}
              className="rounded-full bg-[#2B2118] px-4 py-1.5 text-xs font-bold text-white"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Guests Stepper Popover */}
      {openPopover === 'guests' && (
        <div className="absolute right-0 top-full z-50 mt-2 w-full max-w-xs rounded-3xl border border-[#EADBC9] bg-white p-5 shadow-2xl">
          {(
            [
              ['Adults', 'Ages 13 or above', adults, setAdults, 1, 16],
              ['Children', 'Ages 2–12', childrenCount, setChildrenCount, 0, 10],
              ['Pets', 'Service or companion pets', pets, setPets, 0, 5],
            ] as const
          ).map(([label, sub, value, setter, min, max]) => (
            <div
              key={label}
              className="flex items-center justify-between border-b border-[#F8EFE5] py-3 last:border-b-0"
            >
              <div>
                <p className="text-sm font-semibold text-[#2B2118]">{label}</p>
                <p className="text-xs text-[#6E5D52]">{sub}</p>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={value <= min}
                  onClick={() => setter(Math.max(min, value - 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EADBC9] bg-[#FFF9F2] text-[#2B2118] disabled:opacity-40"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-4 text-center text-sm font-bold">{value}</span>
                <button
                  type="button"
                  disabled={value >= max}
                  onClick={() => setter(Math.min(max, value + 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EADBC9] bg-[#FFF9F2] text-[#2B2118] disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={() => setOpenPopover(null)}
              className="rounded-full bg-[#2B2118] px-4 py-1.5 text-xs font-bold text-white"
            >
              Apply
            </button>
          </div>
        </div>
      )}
      </form>
    </>
  );
}
