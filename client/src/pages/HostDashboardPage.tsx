import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Check, Copy, Plus, RefreshCw, Upload, X } from 'lucide-react';
import { api } from '../api/client';
import { formatDateRange, formatINR } from '../utils/format';

interface HostDashboardData {
  hostProfile: {
    displayName: string;
    kycStatus: string;
    payouts: Array<{
      id: string;
      grossAmountPaise: number;
      netPayoutPaise: number;
      commissionPaise: number;
      tdsPaise: number;
      tcsPaise?: number;
      releaseAt?: string | null;
      status: string;
      referenceNumber?: string | null;
      createdAt: string;
    }>;
  } | null;
  stats: {
    propertiesCount: number;
    activeListingsCount?: number;
    confirmedBookingsCount: number;
    upcomingCheckinsCount?: number;
    awaitingApprovalCount: number;
    totalEarningsPaise: number;
    averageRating?: number;
  };
  properties: Array<{
    id: string;
    title: string;
    slug: string;
    city: string;
    state: string;
    status: string;
    basePricePaise: number;
    icalExportToken: string;
    icalFeeds: Array<{
      id: string;
      name: string;
      url: string;
      lastSyncedAt?: string;
      lastSyncStatus?: string;
      lastSyncError?: string;
    }>;
  }>;
  bookings: Array<{
    id: string;
    bookingCode: string;
    checkIn: string;
    checkOut: string;
    nights: number;
    status: string;
    hostPayoutPaise: number;
    property: { title: string };
    guest: { fullName: string; email: string };
    guestCheckIn?: { id: string; guestType: string; indiaArrivalDate?: string | null } | null;
  }>;
}

export function HostDashboardPage({
  initialTab = 'listings',
}: {
  initialTab?: 'listings' | 'reservations' | 'calendar' | 'payouts';
}) {
  const [data, setData] = useState<HostDashboardData | null>(null);
  const [tab, setTab] = useState<'listings' | 'reservations' | 'calendar' | 'payouts'>(initialTab);
  const [msg, setMsg] = useState('');

  // Create listing form
  const [showNewForm, setShowNewForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [propertyType, setPropertyType] = useState('Villa');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [baseRupees, setBaseRupees] = useState('6500');
  const [maxGuests, setMaxGuests] = useState('4');
  const [instantBook, setInstantBook] = useState(true);

  // Calendar & iCal state
  const [selectedPropId, setSelectedPropId] = useState('');
  const [blockDate, setBlockDate] = useState('');
  const [blockStatus, setBlockStatus] = useState<'BLOCKED' | 'AVAILABLE'>('BLOCKED');
  const [customRupees, setCustomRupees] = useState('');
  const [icalName, setIcalName] = useState('');
  const [icalUrl, setIcalUrl] = useState('');

  const load = () => {
    api<HostDashboardData>('/api/host/dashboard').then((res) => {
      setData(res);
      if (!selectedPropId && res.properties[0]) {
        setSelectedPropId(res.properties[0].id);
      }
    });
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreateListing = async (e: React.FormEvent) => {
    e.preventDefault();
    await api('/api/properties', {
      method: 'POST',
      body: JSON.stringify({
        title,
        description,
        propertyType,
        city,
        state,
        addressLine,
        maxGuests: Number(maxGuests),
        bedrooms: 2,
        beds: 2,
        bathrooms: 2,
        basePricePaise: Math.round(Number(baseRupees) * 100),
        instantBook,
        amenities: ['Wi-Fi', 'Air Conditioning', 'Kitchen'],
      }),
    });
    setShowNewForm(false);
    setTitle('');
    setDescription('');
    setMsg('Draft listing created! Upload photos and submit for admin approval.');
    load();
  };

  const handlePhotoUpload = async (propertyId: string, files: FileList | null) => {
    if (!files || files.length === 0) return;
    const form = new FormData();
    Array.from(files).forEach((f) => form.append('photos', f));
    await api(`/api/properties/${propertyId}/photos`, {
      method: 'POST',
      body: form,
    });
    setMsg('Photos uploaded successfully.');
    load();
  };

  const handleSubmitForApproval = async (propertyId: string) => {
    try {
      await api(`/api/properties/${propertyId}/submit`, { method: 'POST' });
      setMsg('Submitted to JUSTBRB Admin for review.');
      load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to submit');
    }
  };

  const handleBookingRespond = async (bookingId: string, action: 'APPROVE' | 'REJECT') => {
    await api(`/api/bookings/${bookingId}/host-respond`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
    setMsg(`Booking ${action === 'APPROVE' ? 'approved' : 'declined & refunded'}.`);
    load();
  };

  const handleUpdateCalendar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPropId || !blockDate) return;
    await api(`/api/host/properties/${selectedPropId}/calendar`, {
      method: 'POST',
      body: JSON.stringify({
        dates: [blockDate],
        status: blockStatus,
        customPricePaise: customRupees ? Math.round(Number(customRupees) * 100) : null,
      }),
    });
    setMsg(`Updated ${blockDate} as ${blockStatus}.`);
  };

  const handleAddIcalFeed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPropId) return;
    await api('/api/ical/feeds', {
      method: 'POST',
      body: JSON.stringify({ propertyId: selectedPropId, name: icalName, url: icalUrl }),
    });
    setIcalName('');
    setIcalUrl('');
    setMsg('External iCal feed added.');
    load();
  };

  const handleSyncFeed = async (feedId: string) => {
    try {
      const res = await api<{ eventsImported: number; nightsBlocked: number }>(
        `/api/ical/feeds/${feedId}/sync`,
        { method: 'POST' }
      );
      setMsg(`Synced iCal: ${res.eventsImported} events, ${res.nightsBlocked} nights blocked.`);
      load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Sync failed');
    }
  };

  if (!data) {
    return <div className="mx-auto max-w-6xl px-4 py-12 text-sm text-[#6E5D52]">Loading Host Studio...</div>;
  }

  const selectedProp = data.properties.find((p) => p.id === selectedPropId);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#2B2118]">Host Studio</h1>
          <p className="text-sm text-[#6E5D52]">
            {data.hostProfile?.displayName || 'Host'} · KYC Status:{' '}
            <span className="font-semibold text-[#8B72BE]">
              {data.hostProfile?.kycStatus || 'PENDING'}
            </span>
          </p>
        </div>
        <button
          onClick={() => setShowNewForm((s) => !s)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#F4845F] px-5 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-[#E56B45]"
        >
          <Plus className="h-4 w-4" /> New Listing
        </button>
      </div>

      {/* Stats */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-3xl border border-[#EADBC9] bg-white p-5">
          <p className="text-xs font-semibold text-[#6E5D52]">Total Earnings (INR)</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#2B2118]">
            {formatINR(data.stats.totalEarningsPaise, true)}
          </p>
        </div>
        <div className="rounded-3xl border border-[#EADBC9] bg-white p-5">
          <p className="text-xs font-semibold text-[#6E5D52]">Upcoming Check-ins</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#2B2118]">
            {data.stats.upcomingCheckinsCount ?? data.stats.confirmedBookingsCount}
          </p>
        </div>
        <div className="rounded-3xl border border-[#EADBC9] bg-white p-5">
          <p className="text-xs font-semibold text-[#6E5D52]">Average Rating</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#2B2118]">
            ★ {(data.stats.averageRating ?? 4.9).toFixed(2)}
          </p>
        </div>
        <div className="rounded-3xl border border-[#EADBC9] bg-[#FFEFE6]/60 p-5">
          <p className="text-xs font-semibold text-[#B84E29]">Active Listings</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#B84E29]">
            {data.stats.activeListingsCount ?? data.stats.propertiesCount} / {data.stats.propertiesCount}
          </p>
        </div>
      </div>

      {msg && (
        <div className="mt-4 rounded-2xl bg-[#EAE4F7] px-4 py-3 text-sm font-medium text-[#5C4491]">
          {msg}
        </div>
      )}

      {showNewForm && (
        <form
          onSubmit={handleCreateListing}
          className="mt-6 grid grid-cols-1 gap-4 rounded-3xl border border-[#EADBC9] bg-white p-6 sm:grid-cols-2"
        >
          <h2 className="font-display text-xl font-semibold sm:col-span-2">Create Property</h2>
          <input
            required
            placeholder="Property Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2 text-sm sm:col-span-2"
          />
          <textarea
            required
            rows={3}
            placeholder="Description (min 20 chars)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2 text-sm sm:col-span-2"
          />
          <select
            value={propertyType}
            onChange={(e) => setPropertyType(e.target.value)}
            className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2 text-sm"
          >
            <option>Villa</option>
            <option>Cottage</option>
            <option>Heritage Home</option>
            <option>Cabin</option>
            <option>Apartment</option>
          </select>
          <input
            required
            type="number"
            placeholder="Base Nightly Price (₹)"
            value={baseRupees}
            onChange={(e) => setBaseRupees(e.target.value)}
            className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2 text-sm"
          />
          <input
            required
            placeholder="City"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2 text-sm"
          />
          <input
            required
            placeholder="State"
            value={state}
            onChange={(e) => setState(e.target.value)}
            className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2 text-sm"
          />
          <input
            required
            placeholder="Full Address"
            value={addressLine}
            onChange={(e) => setAddressLine(e.target.value)}
            className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2 text-sm"
          />
          <input
            required
            type="number"
            placeholder="Max Guests"
            value={maxGuests}
            onChange={(e) => setMaxGuests(e.target.value)}
            className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2 text-sm"
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={instantBook}
              onChange={(e) => setInstantBook(e.target.checked)}
              className="accent-[#F4845F]"
            />
            Enable Instant Book
          </label>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="rounded-2xl bg-[#F4845F] px-6 py-2.5 text-sm font-bold text-white"
            >
              Save Draft Listing
            </button>
          </div>
        </form>
      )}

      {/* Tabs */}
      <div className="mt-8 flex flex-nowrap gap-2 overflow-x-auto border-b border-[#EADBC9] pb-3 sm:flex-wrap">
        {(['listings', 'reservations', 'calendar', 'payouts'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold capitalize transition ${
              tab === t ? 'bg-[#2B2118] text-white' : 'bg-white text-[#6E5D52]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'listings' && (
        <div className="mt-6 space-y-4">
          {data.properties.map((p) => (
            <div
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#EADBC9] bg-white p-5"
            >
              <div>
                <span className="rounded-full bg-[#EAE4F7] px-2.5 py-0.5 text-xs font-semibold text-[#5C4491]">
                  {p.status}
                </span>
                <h3 className="mt-1 font-display text-lg font-semibold">{p.title}</h3>
                <p className="text-xs text-[#6E5D52]">
                  {p.city}, {p.state} · {formatINR(p.basePricePaise)} / night
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2 text-xs font-semibold">
                  <Upload className="h-3.5 w-3.5" /> Upload Photos
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handlePhotoUpload(p.id, e.target.files)}
                  />
                </label>
                {p.status === 'DRAFT' && (
                  <button
                    onClick={() => handleSubmitForApproval(p.id)}
                    className="rounded-xl bg-[#F4845F] px-3.5 py-2 text-xs font-bold text-white"
                  >
                    Submit for Approval
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'reservations' && (
        <div className="mt-6 space-y-3">
          {data.bookings.map((b) => (
            <div
              key={b.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#EADBC9] bg-white p-5"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#FFEFE6] px-2.5 py-0.5 text-xs font-semibold text-[#B84E29]">
                    {b.status}
                  </span>
                  {b.guestCheckIn?.guestType === 'FOREIGN_OCI' && (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                      Form C Mandatory (Submit within 24h)
                    </span>
                  )}
                </div>
                <h3 className="mt-1 font-semibold">{b.property.title}</h3>
                <p className="text-xs text-[#6E5D52]">
                  Guest: {b.guest.fullName} · {formatDateRange(b.checkIn, b.checkOut)} ·{' '}
                  {b.bookingCode}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-bold">{formatINR(b.hostPayoutPaise, true)}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(
                      `Welcome to ${b.property.title}! Booking: ${b.bookingCode} (${b.checkIn} to ${b.checkOut}). Check-in: 2:00 PM.`
                    );
                    setMsg('Guest check-in instructions copied.');
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-1.5 text-xs font-semibold text-[#2B2118]"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy Check-in Info
                </button>
                {['CONFIRMED', 'COMPLETED'].includes(b.status) && (
                  <Link
                    to={`/trips/${b.id}/report-damage`}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    Report Property Damage
                  </Link>
                )}
                {b.status === 'AWAITING_HOST_APPROVAL' && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleBookingRespond(b.id, 'APPROVE')}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                    >
                      <Check className="h-3.5 w-3.5" /> Approve
                    </button>
                    <button
                      onClick={() => handleBookingRespond(b.id, 'REJECT')}
                      className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3 py-1.5 text-xs font-bold text-white"
                    >
                      <X className="h-3.5 w-3.5" /> Decline
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'calendar' && (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleUpdateCalendar}
            className="space-y-4 rounded-3xl border border-[#EADBC9] bg-white p-6"
          >
            <h3 className="flex items-center gap-2 font-display text-lg font-semibold">
              <Calendar className="h-5 w-5 text-[#F4845F]" /> Block Dates & Custom Pricing
            </h3>
            <select
              value={selectedPropId}
              onChange={(e) => setSelectedPropId(e.target.value)}
              className="w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2 text-sm"
            >
              {data.properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="date"
                required
                value={blockDate}
                onChange={(e) => setBlockDate(e.target.value)}
                className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2 text-sm"
              />
              <select
                value={blockStatus}
                onChange={(e) => setBlockStatus(e.target.value as 'BLOCKED' | 'AVAILABLE')}
                className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2 text-sm"
              >
                <option value="BLOCKED">Block Date</option>
                <option value="AVAILABLE">Mark Available</option>
              </select>
            </div>
            <input
              type="number"
              placeholder="Optional custom nightly price (₹)"
              value={customRupees}
              onChange={(e) => setCustomRupees(e.target.value)}
              className="w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-2xl bg-[#2B2118] px-5 py-2.5 text-sm font-bold text-white"
            >
              Update Calendar
            </button>
          </form>

          <div className="space-y-4 rounded-3xl border border-[#EADBC9] bg-white p-6">
            <h3 className="font-display text-lg font-semibold">iCal Calendar Sync</h3>
            {selectedProp && (
              <div className="rounded-2xl bg-[#FFF9F2] p-3 text-xs">
                <p className="font-semibold text-[#6E5D52]">Export JUSTBRB Calendar (.ics):</p>
                <div className="mt-1 flex min-w-0 items-center justify-between gap-2">
                  <code className="min-w-0 flex-1 truncate text-[#2B2118]">
                    {`${window.location.origin}/api/ical/export/${selectedProp.id}/${selectedProp.icalExportToken}.ics`}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(
                        `${window.location.origin}/api/ical/export/${selectedProp.id}/${selectedProp.icalExportToken}.ics`
                      );
                      setMsg('iCal export URL copied.');
                    }}
                    className="shrink-0 rounded-lg bg-[#EAE4F7] p-1.5 text-[#5C4491]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleAddIcalFeed} className="space-y-2">
              <input
                required
                placeholder="External calendar name (e.g. Airbnb)"
                value={icalName}
                onChange={(e) => setIcalName(e.target.value)}
                className="w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2 text-sm"
              />
              <input
                required
                type="url"
                placeholder="https://.../calendar.ics"
                value={icalUrl}
                onChange={(e) => setIcalUrl(e.target.value)}
                className="w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#8B72BE] px-4 py-2 text-xs font-bold text-white"
              >
                Import External iCal
              </button>
            </form>

            {selectedProp?.icalFeeds.map((f) => (
              <div
                key={f.id}
                className="flex items-center justify-between rounded-xl border border-[#EADBC9] p-3 text-xs"
              >
                <div>
                  <p className="font-semibold">{f.name}</p>
                  <p className="text-[#6E5D52]">
                    Status: {f.lastSyncStatus || 'Never synced'}
                  </p>
                </div>
                <button
                  onClick={() => handleSyncFeed(f.id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#FFEFE6] px-2.5 py-1.5 font-semibold text-[#C85A32]"
                >
                  <RefreshCw className="h-3 w-3" /> Sync
                </button>
              </div>
            ))}
            <p className="text-[11px] text-[#6E5D52]">
              Note: iCal sync is polling-based and date-only (not real-time push). Existing JUSTBRB bookings are never overwritten by external feeds.
            </p>
          </div>
        </div>
      )}

      {tab === 'payouts' && (
        <div className="mt-6">
          {/* Mobile Card View */}
          <div className="space-y-3 md:hidden">
            {(data.hostProfile?.payouts ?? []).map((p) => (
              <div key={p.id} className="rounded-2xl border border-[#EADBC9] bg-white p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-[#EAE4F7] px-2.5 py-0.5 font-semibold text-[#5C4491]">
                    {p.status}
                  </span>
                  <span className="text-base font-bold text-[#2B2118]">
                    {formatINR(p.netPayoutPaise, true)}
                  </span>
                </div>
                <p className="mt-2 text-[#6E5D52]">
                  Gross: {formatINR(p.grossAmountPaise ?? p.netPayoutPaise + p.commissionPaise + p.tdsPaise, true)} · Fee: -{formatINR(p.commissionPaise, true)} · TDS: -{formatINR(p.tdsPaise, true)} · TCS: -{formatINR(p.tcsPaise ?? 0, true)}
                </p>
                <p className="mt-1 text-[#6E5D52]">
                  Escrow Release: {p.releaseAt ? new Date(p.releaseAt).toLocaleDateString('en-IN') : '24h post check-in'}
                </p>
                {p.referenceNumber && (
                  <p className="mt-1 font-mono text-[#6E5D52]">Ref: {p.referenceNumber}</p>
                )}
              </div>
            ))}
          </div>

          {/* Desktop Table View */}
          <div className="hidden overflow-x-auto rounded-3xl border border-[#EADBC9] bg-white p-4 md:block">
            <h3 className="mb-3 font-display text-lg font-semibold text-[#2B2118]">
              Escrow &amp; Tax Ledger (INR · Held until 24h post check-in)
            </h3>
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#F2E5D7] text-[#6E5D52]">
                  <th className="py-2.5">Gross Payout</th>
                  <th className="py-2.5">Platform Fee</th>
                  <th className="py-2.5">TDS (0.1%/5%)</th>
                  <th className="py-2.5">TCS (0.5%)</th>
                  <th className="py-2.5">Net Settled (₹)</th>
                  <th className="py-2.5">Escrow Release</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody>
                {(data.hostProfile?.payouts ?? []).map((p) => (
                  <tr key={p.id} className="border-b border-[#F8EFE5] last:border-b-0">
                    <td className="py-3 font-medium">
                      {formatINR(p.grossAmountPaise ?? p.netPayoutPaise + p.commissionPaise + p.tdsPaise, true)}
                    </td>
                    <td className="py-3 text-[#6E5D52]">-{formatINR(p.commissionPaise, true)}</td>
                    <td className="py-3 text-[#6E5D52]">-{formatINR(p.tdsPaise, true)}</td>
                    <td className="py-3 text-[#6E5D52]">-{formatINR(p.tcsPaise ?? 0, true)}</td>
                    <td className="py-3 font-bold text-[#2B2118]">{formatINR(p.netPayoutPaise, true)}</td>
                    <td className="py-3 text-[#6E5D52]">
                      {p.releaseAt ? new Date(p.releaseAt).toLocaleDateString('en-IN') : '24h post check-in'}
                    </td>
                    <td className="py-3">
                      <span className="rounded-full bg-[#EAE4F7] px-2.5 py-0.5 font-semibold text-[#5C4491]">
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
