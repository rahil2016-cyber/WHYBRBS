import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Check,
  CheckCircle2,
  ImagePlus,
  Minus,
  Plus,
  Save,
  ShieldAlert,
  Star,
  Trash2,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatINR } from '../utils/format';
import { PropertyCard } from '../components/PropertyCard';

const PROPERTY_TYPES = [
  'Villa',
  'Apartment',
  'Independent House',
  'Hillside Cottage',
  'Heritage Haveli',
  'Farm Stay',
  'Workation Home',
] as const;

const SPACE_TYPES = ['Entire Home', 'Private Room', 'Shared Room'] as const;

const AMENITIES_LIST = [
  'Inverter / Power Backup',
  'RO Drinking Water',
  '24/7 Geyser Hot Water',
  'High-speed Wi-Fi',
  'Dedicated Work Desk',
  'Air Conditioning',
  'Full Kitchen',
  'Washing Machine',
  'Free Parking',
  'Pool',
  'Balcony',
] as const;

const SAFETY_ITEMS = [
  'First Aid Kit',
  'Fire Extinguisher',
  'Smoke Alarm',
  'Carbon Monoxide Alarm',
] as const;

const HIGHLIGHT_OPTIONS = [
  'Peaceful',
  'Sunlit',
  'Workcation-ready',
  'Family-friendly',
  'Heritage charm',
  'Scenic views',
  'Central location',
  'Pet-friendly',
] as const;

const DRAFT_STORAGE_KEY = 'justbrb_host_wizard_draft_v1';

interface UploadedPhoto {
  id?: string;
  url: string;
  isCover: boolean;
}

interface WizardState {
  propertyId: string | null;
  propertyType: string;
  roomType: string;
  addressLine: string;
  landmark: string;
  locality: string;
  city: string;
  state: string;
  pincode: string;
  latitude: string;
  longitude: string;
  maxGuests: number;
  bedrooms: number;
  beds: number;
  bathrooms: number;
  bathroomType: 'Private' | 'Shared';
  amenities: string[];
  safetyItems: string[];
  title: string;
  highlightTags: string[];
  theSpace: string;
  guestAccess: string;
  houseRules: string;
  instantBook: boolean;
  checkInTime: string;
  checkOutTime: string;
  smokingAllowed: boolean;
  petsAllowed: boolean;
  partiesAllowed: boolean;
  baseRupees: string;
  cleaningRupees: string;
  securityDepositRupees: string;
  checkInMethod: 'SELF_CHECKIN_SMART_LOCK' | 'LOCKBOX' | 'HOST_GREETING' | 'CARETAKER_HANDOVER';
  wifiSpeedMbps: string;
  wifiNetworkName: string;
  wifiPassword: string;
  caretakerName: string;
  caretakerPhone: string;
  societyGateInstructions: string;
  accessPinOrInstructions: string;
  newListingPromo: boolean;
  weeklyDiscountPct: number;
  monthlyDiscountPct: number;
  exteriorCameras: boolean;
  noiseMonitors: boolean;
  weaponsOnProperty: boolean;
  legalName: string;
  govIdUrl: string;
  panNumber: string;
  bankAccountNumber: string;
  bankIfsc: string;
  gstNumber: string;
  complianceAccepted: boolean;
}

const INITIAL_STATE: WizardState = {
  propertyId: null,
  propertyType: 'Villa',
  roomType: 'Entire Home',
  addressLine: '',
  landmark: '',
  locality: '',
  city: '',
  state: '',
  pincode: '',
  latitude: '',
  longitude: '',
  maxGuests: 4,
  bedrooms: 2,
  beds: 2,
  bathrooms: 2,
  bathroomType: 'Private',
  amenities: ['Inverter / Power Backup', 'RO Drinking Water', '24/7 Geyser Hot Water'],
  safetyItems: ['First Aid Kit'],
  title: '',
  highlightTags: ['Sunlit', 'Peaceful'],
  theSpace: '',
  guestAccess: '',
  houseRules: '',
  instantBook: true,
  checkInTime: '14:00',
  checkOutTime: '11:00',
  smokingAllowed: false,
  petsAllowed: false,
  partiesAllowed: false,
  baseRupees: '4500',
  cleaningRupees: '500',
  securityDepositRupees: '0',
  checkInMethod: 'HOST_GREETING',
  wifiSpeedMbps: '100',
  wifiNetworkName: '',
  wifiPassword: '',
  caretakerName: '',
  caretakerPhone: '',
  societyGateInstructions: '',
  accessPinOrInstructions: '',
  newListingPromo: true,
  weeklyDiscountPct: 10,
  monthlyDiscountPct: 20,
  exteriorCameras: false,
  noiseMonitors: false,
  weaponsOnProperty: false,
  legalName: '',
  govIdUrl: '',
  panNumber: '',
  bankAccountNumber: '',
  bankIfsc: '',
  gstNumber: '',
  complianceAccepted: false,
};

const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export function BecomeAHostWizardPage() {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [form, setForm] = useState<WizardState>(() => {
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) return { ...INITIAL_STATE, ...JSON.parse(saved) };
    } catch {
      // ignore
    }
    return INITIAL_STATE;
  });

  // Photos: either already uploaded on server (`id` present) or pending File objects
  const [serverPhotos, setServerPhotos] = useState<UploadedPhoto[]>([]);
  const [pendingFiles, setPendingFiles] = useState<Array<{ file: File; previewUrl: string; isCover: boolean }>>([]);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user && !form.legalName) {
      setForm((prev) => ({ ...prev, legalName: user.fullName }));
    }
  }, [user]);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(form));
    } catch {
      // ignore
    }
  }, [form]);

  const totalPhotosCount = serverPhotos.length + pendingFiles.length;

  const basePaise = Math.max(0, Math.round((Number(form.baseRupees) || 0) * 100));
  const cleaningPaise = Math.max(0, Math.round((Number(form.cleaningRupees) || 0) * 100));
  const pricingPreview = useMemo(() => {
    const guestServiceFee = Math.round((basePaise * 800) / 10_000);
    const gstOnFee = Math.round((guestServiceFee * 1800) / 10_000);
    const accommGstRate = basePaise > 750_000 ? 1800 : 1200;
    const accommGst = Math.round((basePaise * accommGstRate) / 10_000);
    const guestNightlyTotal = basePaise + guestServiceFee + gstOnFee + accommGst;
    const platformCommission = Math.round((basePaise * 1200) / 10_000);
    const tds = Math.round((basePaise * 100) / 10_000);
    const hostPayout = Math.max(0, basePaise - platformCommission - tds);
    return { guestNightlyTotal, platformCommission, tds, hostPayout };
  }, [basePaise]);

  const toggleItem = (field: 'amenities' | 'safetyItems', value: string) => {
    setForm((prev) => {
      const exists = prev[field].includes(value);
      return {
        ...prev,
        [field]: exists ? prev[field].filter((x) => x !== value) : [...prev[field], value],
      };
    });
  };

  const toggleHighlight = (tag: string) => {
    setForm((prev) => {
      if (prev.highlightTags.includes(tag)) {
        return { ...prev, highlightTags: prev.highlightTags.filter((t) => t !== tag) };
      }
      if (prev.highlightTags.length >= 3) return prev;
      return { ...prev, highlightTags: [...prev.highlightTags, tag] };
    });
  };

  const buildPropertyPayload = () => {
    const combinedDescription = [
      form.theSpace.trim(),
      form.guestAccess.trim() ? `Guest Access:\n${form.guestAccess.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    return {
      title: form.title.trim() || `${form.propertyType} in ${form.city || 'India'}`,
      description:
        combinedDescription.length >= 20
          ? combinedDescription
          : 'Warm, curated accommodation on JUSTBRB with transparent INR pricing and verified host.',
      propertyType: form.propertyType,
      roomType: form.roomType,
      city: form.city.trim() || 'Goa',
      state: form.state.trim() || 'Goa',
      addressLine: form.addressLine.trim() || 'Main Street',
      landmark: form.landmark.trim() || undefined,
      locality: form.locality.trim() || undefined,
      pincode: form.pincode.trim() || undefined,
      latitude: form.latitude ? Number(form.latitude) : null,
      longitude: form.longitude ? Number(form.longitude) : null,
      maxGuests: form.maxGuests,
      bedrooms: form.bedrooms,
      beds: form.beds,
      bathrooms: form.bathrooms,
      bathroomType: form.bathroomType,
      basePricePaise: Math.max(50_000, basePaise),
      cleaningFeePaise: cleaningPaise,
      securityDepositPaise: Math.max(0, Math.round((Number(form.securityDepositRupees) || 0) * 100)),
      checkInMethod: form.checkInMethod,
      wifiSpeedMbps: form.wifiSpeedMbps ? Number(form.wifiSpeedMbps) : null,
      wifiNetworkName: form.wifiNetworkName.trim() || undefined,
      wifiPassword: form.wifiPassword.trim() || undefined,
      caretakerName: form.caretakerName.trim() || undefined,
      caretakerPhone: form.caretakerPhone.trim() || undefined,
      societyGateInstructions: form.societyGateInstructions.trim() || undefined,
      accessPinOrInstructions: form.accessPinOrInstructions.trim() || undefined,
      instantBook: form.instantBook,
      amenities: form.amenities,
      safetyItems: form.safetyItems,
      highlightTags: form.highlightTags,
      guestAccess: form.guestAccess.trim() || undefined,
      houseRules: form.houseRules.trim() || undefined,
      smokingAllowed: form.smokingAllowed,
      petsAllowed: form.petsAllowed,
      partiesAllowed: form.partiesAllowed,
      newListingPromo: form.newListingPromo,
      weeklyDiscountPct: form.weeklyDiscountPct,
      monthlyDiscountPct: form.monthlyDiscountPct,
      safetyDisclosures: {
        exteriorCameras: form.exteriorCameras,
        noiseMonitors: form.noiseMonitors,
        weaponsOnProperty: form.weaponsOnProperty,
      },
      checkInTime: form.checkInTime,
      checkOutTime: form.checkOutTime,
    };
  };

  const syncDraftToBackend = async (): Promise<string> => {
    const payload = buildPropertyPayload();
    let propId = form.propertyId;
    if (!propId) {
      const res = await api<{ property: { id: string } }>('/api/properties', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      propId = res.property.id;
      setForm((prev) => ({ ...prev, propertyId: propId }));
    } else {
      await api(`/api/properties/${propId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    }

    if (pendingFiles.length > 0 && propId) {
      const fd = new FormData();
      pendingFiles.forEach((p) => fd.append('photos', p.file));
      const uploadRes = await api<{ photos: UploadedPhoto[] }>(`/api/properties/${propId}/photos`, {
        method: 'POST',
        body: fd,
      });
      setServerPhotos((prev) => [...prev, ...uploadRes.photos]);
      setPendingFiles([]);
    }
    return propId!;
  };

  const handleSaveDraft = async () => {
    setError('');
    setBusy(true);
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(form));
      await syncDraftToBackend();
      setToast('Draft saved to your account and browser.');
      setTimeout(() => setToast(''), 3000);
    } catch (err) {
      setToast('Draft saved locally (complete required basics to sync to server).');
      setTimeout(() => setToast(''), 3000);
      if (err instanceof Error && err.message.includes('401')) {
        setError('Session expired — please sign in again.');
      }
    } finally {
      setBusy(false);
    }
  };

  const validateStep = (s: number): string | null => {
    if (s === 1) {
      if (!form.addressLine.trim() || !form.city.trim() || !form.state.trim()) {
        return 'Please enter Street address, City, and State.';
      }
      if (!/^\d{6}$/.test(form.pincode.trim())) {
        return 'Please enter a valid 6-digit Indian PIN code.';
      }
    }
    if (s === 2) {
      if (form.amenities.length === 0) {
        return 'Please select at least 1 amenity.';
      }
    }
    if (s === 3) {
      if (totalPhotosCount < 5) {
        return `Please upload at least 5 photos (${totalPhotosCount}/5 uploaded).`;
      }
      if (form.title.trim().length < 5 || form.title.trim().length > 50) {
        return 'Listing title must be between 5 and 50 characters.';
      }
      if (form.theSpace.trim().length < 20) {
        return 'Please describe "The Space" in at least 20 characters.';
      }
    }
    if (s === 4) {
      if (basePaise < 50_000) {
        return 'Minimum nightly base price is ₹500.';
      }
    }
    if (s === 5) {
      if (!form.legalName.trim()) {
        return 'Please enter your Legal Name for KYC.';
      }
      if (!form.govIdUrl) {
        return 'Please upload your Government ID.';
      }
      if (!PAN_REGEX.test(form.panNumber.trim().toUpperCase())) {
        return 'PAN Number must match 10-character format (e.g. ABCDE1234F).';
      }
      if (form.bankAccountNumber.trim().length < 6) {
        return 'Please enter a valid Bank Account Number.';
      }
      if (!IFSC_REGEX.test(form.bankIfsc.trim().toUpperCase())) {
        return 'IFSC Code must match 11-character format (e.g. HDFC0001234).';
      }
      if (!form.complianceAccepted) {
        return 'Please confirm RWA / State Tourism compliance before continuing.';
      }
    }
    return null;
  };

  const handleNext = () => {
    const err = validateStep(step);
    if (err) {
      setError(err);
      return;
    }
    setError('');
    setStep((s) => Math.min(6, s + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBack = () => {
    setError('');
    setStep((s) => Math.max(1, s - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGovIdUpload = async (file: File | null) => {
    if (!file) return;
    setError('');
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('govId', file);
      const res = await api<{ url: string }>('/api/host/gov-id', {
        method: 'POST',
        body: fd,
      });
      setForm((prev) => ({ ...prev, govIdUrl: res.url }));
      setToast('Government ID uploaded securely.');
      setTimeout(() => setToast(''), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload Government ID');
    } finally {
      setBusy(false);
    }
  };

  const handleAddPhotos = (files: FileList | null) => {
    if (!files) return;
    const added = Array.from(files).map((file, idx) => ({
      file,
      previewUrl: URL.createObjectURL(file),
      isCover: serverPhotos.length === 0 && pendingFiles.length === 0 && idx === 0,
    }));
    setPendingFiles((prev) => [...prev, ...added]);
  };

  const handlePublish = async () => {
    for (let s = 1; s <= 5; s++) {
      const err = validateStep(s);
      if (err) {
        setStep(s);
        setError(err);
        return;
      }
    }

    setError('');
    setBusy(true);
    try {
      // 1. Save India KYC & Payout details
      await api('/api/host/onboarding', {
        method: 'POST',
        body: JSON.stringify({
          displayName: form.legalName.trim(),
          legalName: form.legalName.trim(),
          govIdUrl: form.govIdUrl,
          city: form.city.trim(),
          state: form.state.trim(),
          panNumber: form.panNumber.trim().toUpperCase(),
          gstNumber: form.gstNumber.trim().toUpperCase() || undefined,
          bankAccountName: form.legalName.trim(),
          bankAccountNumber: form.bankAccountNumber.trim(),
          bankIfsc: form.bankIfsc.trim().toUpperCase(),
        }),
      });

      // 2. Create/Update property & upload pending photos
      const propId = await syncDraftToBackend();

      // 3. Submit/Publish property (sets user.isHost = true & PENDING_APPROVAL)
      await api(`/api/properties/${propId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ requireFivePhotos: true }),
      });

      await refreshUser();
      localStorage.removeItem(DRAFT_STORAGE_KEY);
      navigate('/host/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish property');
    } finally {
      setBusy(false);
    }
  };

  const allPreviewPhotos = [
    ...serverPhotos.map((p) => ({ url: p.url, isCover: p.isCover })),
    ...pendingFiles.map((p) => ({ url: p.previewUrl, isCover: p.isCover })),
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      {/* Header & Progress Bar */}
      <div className="rounded-3xl border border-[#EADBC9] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#8B72BE]">
              Step {step} of 6
            </span>
            <h1 className="font-display text-2xl font-bold text-[#2B2118] sm:text-3xl">
              List Your Property on JUSTBRB
            </h1>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleSaveDraft}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#EADBC9] bg-[#FFF9F2] px-4 py-2 text-xs font-semibold text-[#2B2118] hover:border-[#F4845F]"
          >
            <Save className="h-3.5 w-3.5 text-[#F4845F]" /> Save Draft
          </button>
        </div>

        <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#F8EFE5]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#F4845F] to-[#8B72BE] transition-all duration-300"
            style={{ width: `${(step / 6) * 100}%` }}
          />
        </div>
      </div>

      {toast && (
        <div className="mt-4 rounded-2xl bg-[#EAE4F7] px-4 py-3 text-xs font-semibold text-[#5C4491]">
          {toast}
        </div>
      )}
      {error && (
        <div className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {/* Step Body */}
      <div className="mt-6 rounded-3xl border border-[#EADBC9] bg-white p-5 shadow-xs sm:p-8">
        {step === 1 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-xl font-bold">Property Basics</h2>
              <p className="text-xs text-[#6E5D52]">Tell guests what kind of space you are hosting.</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#6E5D52]">Property Type</label>
              <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {PROPERTY_TYPES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setForm({ ...form, propertyType: t })}
                    className={`rounded-2xl border px-3.5 py-3 text-left text-sm font-semibold transition ${
                      form.propertyType === t
                        ? 'border-[#F4845F] bg-[#FFEFE6] text-[#B84E29]'
                        : 'border-[#EADBC9] bg-[#FFF9F2] text-[#2B2118]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#6E5D52]">Space Type</label>
              <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {SPACE_TYPES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setForm({ ...form, roomType: s })}
                    className={`rounded-2xl border px-3.5 py-3 text-left text-sm font-semibold transition ${
                      form.roomType === s
                        ? 'border-[#8B72BE] bg-[#EAE4F7] text-[#5C4491]'
                        : 'border-[#EADBC9] bg-[#FFF9F2] text-[#2B2118]'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                placeholder="Street Address *"
                value={form.addressLine}
                onChange={(e) => setForm({ ...form, addressLine: e.target.value })}
                className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm sm:col-span-2"
              />
              <input
                placeholder="Landmark (optional)"
                value={form.landmark}
                onChange={(e) => setForm({ ...form, landmark: e.target.value })}
                className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
              />
              <input
                placeholder="Locality / Neighbourhood"
                value={form.locality}
                onChange={(e) => setForm({ ...form, locality: e.target.value })}
                className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
              />
              <input
                placeholder="City *"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
              />
              <input
                placeholder="State *"
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
              />
              <input
                placeholder="6-digit PIN Code *"
                maxLength={6}
                value={form.pincode}
                onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="Latitude (opt)"
                  value={form.latitude}
                  onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                  className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2.5 text-sm"
                />
                <input
                  placeholder="Longitude (opt)"
                  value={form.longitude}
                  onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                  className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(
                [
                  ['maxGuests', 'Max Guests', 1],
                  ['bedrooms', 'Bedrooms', 0],
                  ['beds', 'Beds', 1],
                  ['bathrooms', 'Bathrooms', 1],
                ] as const
              ).map(([key, label, min]) => (
                <div
                  key={key}
                  className="flex items-center justify-between rounded-2xl border border-[#EADBC9] bg-[#FFF9F2] px-4 py-3"
                >
                  <span className="text-sm font-semibold">{label}</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setForm((p) => ({ ...p, [key]: Math.max(min, p[key] - 1) }))
                      }
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EADBC9] bg-white"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-5 text-center text-sm font-bold">{form[key]}</span>
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, [key]: p[key] + 1 }))}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EADBC9] bg-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-[#6E5D52]">Bathroom Type:</span>
              {(['Private', 'Shared'] as const).map((bt) => (
                <button
                  key={bt}
                  type="button"
                  onClick={() => setForm({ ...form, bathroomType: bt })}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
                    form.bathroomType === bt
                      ? 'bg-[#2B2118] text-white'
                      : 'border border-[#EADBC9] bg-[#FFF9F2]'
                  }`}
                >
                  {bt}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-xl font-bold">Amenities & Safety</h2>
              <p className="text-xs text-[#6E5D52]">Select everything available at your property.</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#6E5D52]">Amenities</label>
              <div className="mt-2 flex flex-wrap gap-2">
                {AMENITIES_LIST.map((a) => {
                  const active = form.amenities.includes(a);
                  return (
                    <button
                      key={a}
                      type="button"
                      onClick={() => toggleItem('amenities', a)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition ${
                        active
                          ? 'border-[#F4845F] bg-[#FFEFE6] text-[#B84E29]'
                          : 'border-[#EADBC9] bg-[#FFF9F2] text-[#2B2118]'
                      }`}
                    >
                      {active && <Check className="h-3.5 w-3.5" />} {a}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#6E5D52]">Safety Items</label>
              <div className="mt-2 flex flex-wrap gap-2">
                {SAFETY_ITEMS.map((s) => {
                  const active = form.safetyItems.includes(s);
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => toggleItem('safetyItems', s)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition ${
                        active
                          ? 'border-[#8B72BE] bg-[#EAE4F7] text-[#5C4491]'
                          : 'border-[#EADBC9] bg-[#FFF9F2] text-[#2B2118]'
                      }`}
                    >
                      {active && <Check className="h-3.5 w-3.5" />} {s}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-xl font-bold">Photos, Title & Description</h2>
              <p className="text-xs text-[#6E5D52]">
                Upload at least 5 high-quality photos and choose your Cover Photo.
              </p>
            </div>

            <label className="flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-[#EADBC9] bg-[#FFF9F2] p-6 text-center hover:border-[#F4845F]">
              <ImagePlus className="h-7 w-7 text-[#F4845F]" />
              <span className="mt-2 text-sm font-semibold text-[#2B2118]">
                Click to upload photos ({totalPhotosCount}/5 minimum)
              </span>
              <span className="mt-0.5 text-xs text-[#6E5D52]">JPG, PNG, WebP, or AVIF up to 8 MB</span>
              <input
                type="file"
                multiple
                accept="image/*"
                className="hidden"
                onChange={(e) => handleAddPhotos(e.target.files)}
              />
            </label>

            {pendingFiles.length > 0 && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {pendingFiles.map((p, idx) => (
                  <div
                    key={p.previewUrl}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#EADBC9] bg-[#FFF9F2] p-2.5"
                  >
                    <img
                      src={p.previewUrl}
                      alt={`Upload ${idx + 1}`}
                      className="h-16 w-20 rounded-xl object-cover"
                    />
                    <div className="flex flex-1 flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setPendingFiles((prev) =>
                            prev.map((item, i) => ({ ...item, isCover: i === idx }))
                          )
                        }
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                          p.isCover ? 'bg-[#F4845F] text-white' : 'bg-white text-[#6E5D52]'
                        }`}
                      >
                        <Star className="h-3 w-3" /> {p.isCover ? 'Cover' : 'Set Cover'}
                      </button>
                      {idx > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setPendingFiles((prev) => {
                              const next = [...prev];
                              [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                              return next;
                            })
                          }
                          className="rounded-lg bg-white p-1 text-[#6E5D52]"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {idx < pendingFiles.length - 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setPendingFiles((prev) => {
                              const next = [...prev];
                              [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                              return next;
                            })
                          }
                          className="rounded-lg bg-white p-1 text-[#6E5D52]"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setPendingFiles((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="rounded-lg bg-white p-1 text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div>
              <div className="flex justify-between text-xs font-semibold text-[#6E5D52]">
                <span>Listing Title *</span>
                <span>{form.title.length}/50</span>
              </div>
              <input
                maxLength={50}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Sunlit Pastel Villa in Assagao"
                className="mt-1 w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#6E5D52]">
                Highlight Tags (up to 3)
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
                {HIGHLIGHT_OPTIONS.map((tag) => {
                  const active = form.highlightTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleHighlight(tag)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                        active
                          ? 'bg-[#2B2118] text-white'
                          : 'border border-[#EADBC9] bg-[#FFF9F2] text-[#6E5D52]'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3">
              <textarea
                rows={3}
                value={form.theSpace}
                onChange={(e) => setForm({ ...form, theSpace: e.target.value })}
                placeholder="The Space (describe rooms, vibe, and light — min 20 chars) *"
                className="w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
              />
              <textarea
                rows={2}
                value={form.guestAccess}
                onChange={(e) => setForm({ ...form, guestAccess: e.target.value })}
                placeholder="Guest Access (what areas guests can use)"
                className="w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
              />
              <textarea
                rows={2}
                value={form.houseRules}
                onChange={(e) => setForm({ ...form, houseRules: e.target.value })}
                placeholder="House Rules / Notes"
                className="w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-xl font-bold">Booking & Pricing (INR ₹)</h2>
              <p className="text-xs text-[#6E5D52]">Set your booking style, rules, and transparent INR pricing.</p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setForm({ ...form, instantBook: true })}
                className={`rounded-2xl border p-4 text-left ${
                  form.instantBook
                    ? 'border-[#F4845F] bg-[#FFEFE6]'
                    : 'border-[#EADBC9] bg-[#FFF9F2]'
                }`}
              >
                <p className="font-semibold text-[#2B2118]">Instant Book</p>
                <p className="mt-1 text-xs text-[#6E5D52]">Guests book immediately after online payment.</p>
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, instantBook: false })}
                className={`rounded-2xl border p-4 text-left ${
                  !form.instantBook
                    ? 'border-[#8B72BE] bg-[#EAE4F7]'
                    : 'border-[#EADBC9] bg-[#FFF9F2]'
                }`}
              >
                <p className="font-semibold text-[#2B2118]">Request to Book</p>
                <p className="mt-1 text-xs text-[#6E5D52]">You approve or decline each request in Host Studio.</p>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#6E5D52]">Check-in Time</label>
                <input
                  type="time"
                  value={form.checkInTime}
                  onChange={(e) => setForm({ ...form, checkInTime: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#6E5D52]">Check-out Time</label>
                <input
                  type="time"
                  value={form.checkOutTime}
                  onChange={(e) => setForm({ ...form, checkOutTime: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              {(
                [
                  ['smokingAllowed', 'Smoking Allowed'],
                  ['petsAllowed', 'Pets Allowed'],
                  ['partiesAllowed', 'Parties / Events Allowed'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center gap-2 rounded-2xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2 text-xs font-semibold"
                >
                  <input
                    type="checkbox"
                    checked={form[key]}
                    onChange={(e) => setForm({ ...form, [key]: e.target.checked })}
                    className="accent-[#F4845F]"
                  />
                  {label}
                </label>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#6E5D52]">
                  Nightly Base Price (₹) *
                </label>
                <input
                  type="number"
                  min={500}
                  value={form.baseRupees}
                  onChange={(e) => setForm({ ...form, baseRupees: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#6E5D52]">
                  Cleaning Fee (₹, optional)
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.cleaningRupees}
                  onChange={(e) => setForm({ ...form, cleaningRupees: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#6E5D52]">
                  Refundable Security Deposit (₹, optional)
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.securityDepositRupees}
                  onChange={(e) => setForm({ ...form, securityDepositRupees: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#6E5D52]">
                  Check-In Method
                </label>
                <select
                  value={form.checkInMethod}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      checkInMethod: e.target.value as WizardState['checkInMethod'],
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
                >
                  <option value="HOST_GREETING">Host Greeting</option>
                  <option value="CARETAKER_HANDOVER">Caretaker Handover</option>
                  <option value="SELF_CHECKIN_SMART_LOCK">Self Check-In (Smart Lock)</option>
                  <option value="LOCKBOX">Lockbox</option>
                </select>
              </div>
              <input
                placeholder="Wi-Fi Speed (Mbps, e.g. 150)"
                type="number"
                value={form.wifiSpeedMbps}
                onChange={(e) => setForm({ ...form, wifiSpeedMbps: e.target.value })}
                className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
              />
              <input
                placeholder="Caretaker Name (optional)"
                value={form.caretakerName}
                onChange={(e) => setForm({ ...form, caretakerName: e.target.value })}
                className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
              />
              <input
                placeholder="Caretaker Phone (+91...)"
                value={form.caretakerPhone}
                onChange={(e) => setForm({ ...form, caretakerPhone: e.target.value })}
                className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
              />
              <input
                placeholder="Wi-Fi Network Name (hidden until 24h before check-in)"
                value={form.wifiNetworkName}
                onChange={(e) => setForm({ ...form, wifiNetworkName: e.target.value })}
                className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
              />
              <input
                placeholder="Wi-Fi Password (hidden until 24h before check-in)"
                value={form.wifiPassword}
                onChange={(e) => setForm({ ...form, wifiPassword: e.target.value })}
                className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
              />
              <input
                placeholder="Society Gate / MyGate / NoBrokerHood Instructions"
                value={form.societyGateInstructions}
                onChange={(e) => setForm({ ...form, societyGateInstructions: e.target.value })}
                className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm sm:col-span-2"
              />
              <input
                placeholder="Smart Lock / Lockbox PIN & Arrival Instructions (hidden until 24h prior)"
                value={form.accessPinOrInstructions}
                onChange={(e) => setForm({ ...form, accessPinOrInstructions: e.target.value })}
                className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm sm:col-span-2"
              />
            </div>

            <div className="rounded-2xl border border-[#EADBC9] bg-[#FFF9F2] p-4 text-sm">
              <div className="flex justify-between text-[#6E5D52]">
                <span>Estimated Guest Nightly Price (incl. fee & GST)</span>
                <span className="font-semibold text-[#2B2118]">
                  {formatINR(pricingPreview.guestNightlyTotal, true)}
                </span>
              </div>
              <div className="mt-1.5 flex justify-between text-[#6E5D52]">
                <span>Platform Fee (12%) + TDS (1% u/s 194-O)</span>
                <span>
                  -{formatINR(pricingPreview.platformCommission + pricingPreview.tds, true)}
                </span>
              </div>
              <div className="mt-2 flex justify-between border-t border-[#EADBC9] pt-2 font-bold text-[#2B2118]">
                <span>Your Host Payout / night</span>
                <span className="text-emerald-700">{formatINR(pricingPreview.hostPayout, true)}</span>
              </div>
            </div>

            <div className="space-y-3">
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={form.newListingPromo}
                  onChange={(e) => setForm({ ...form, newListingPromo: e.target.checked })}
                  className="accent-[#F4845F]"
                />
                Apply 20% New Listing Promo (first 3 bookings)
              </label>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#6E5D52]">Weekly Discount (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={70}
                    value={form.weeklyDiscountPct}
                    onChange={(e) =>
                      setForm({ ...form, weeklyDiscountPct: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#6E5D52]">Monthly Discount (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={80}
                    value={form.monthlyDiscountPct}
                    onChange={(e) =>
                      setForm({ ...form, monthlyDiscountPct: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-xl font-bold">Disclosures, India KYC & Payouts</h2>
              <p className="text-xs text-[#6E5D52]">
                Required for guest safety and INR bank payouts under Indian tax rules.
              </p>
            </div>

            <div className="space-y-3 rounded-2xl border border-[#EADBC9] bg-[#FFF9F2] p-4">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#B84E29]">
                <ShieldAlert className="h-4 w-4" /> Mandatory Safety Disclosures
              </p>
              {(
                [
                  ['exteriorCameras', 'Exterior security cameras present?'],
                  ['noiseMonitors', 'Noise decibel monitors present?'],
                  ['weaponsOnProperty', 'Weapons stored on property?'],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span>{label}</span>
                  <div className="flex gap-2">
                    {[true, false].map((val) => (
                      <button
                        key={String(val)}
                        type="button"
                        onClick={() => setForm({ ...form, [key]: val })}
                        className={`rounded-full px-3.5 py-1 text-xs font-semibold ${
                          form[key] === val
                            ? 'bg-[#2B2118] text-white'
                            : 'border border-[#EADBC9] bg-white'
                        }`}
                      >
                        {val ? 'Yes' : 'No'}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <input
                placeholder="Legal Full Name (as per PAN/Bank) *"
                value={form.legalName}
                onChange={(e) => setForm({ ...form, legalName: e.target.value })}
                className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm sm:col-span-2"
              />
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#6E5D52]">
                  Government ID Upload (Aadhaar / Passport / Driving Licence) *
                </label>
                <div className="mt-1 flex flex-wrap items-center gap-3">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleGovIdUpload(e.target.files?.[0] ?? null)}
                    className="text-xs"
                  />
                  {form.govIdUrl && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Uploaded
                    </span>
                  )}
                </div>
              </div>
              <input
                placeholder="PAN Number (e.g. ABCDE1234F) *"
                maxLength={10}
                value={form.panNumber}
                onChange={(e) => setForm({ ...form, panNumber: e.target.value.toUpperCase() })}
                className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
              />
              <input
                placeholder="GSTIN (optional)"
                maxLength={15}
                value={form.gstNumber}
                onChange={(e) => setForm({ ...form, gstNumber: e.target.value.toUpperCase() })}
                className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
              />
              <input
                placeholder="Bank Account Number *"
                value={form.bankAccountNumber}
                onChange={(e) => setForm({ ...form, bankAccountNumber: e.target.value })}
                className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
              />
              <input
                placeholder="IFSC Code (e.g. HDFC0001234) *"
                maxLength={11}
                value={form.bankIfsc}
                onChange={(e) => setForm({ ...form, bankIfsc: e.target.value.toUpperCase() })}
                className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
              />
              <label className="flex items-start gap-2.5 rounded-2xl border border-[#EADBC9] bg-[#FFF9F2] p-3.5 text-xs text-[#6E5D52] sm:col-span-2">
                <input
                  type="checkbox"
                  checked={form.complianceAccepted}
                  onChange={(e) => setForm({ ...form, complianceAccepted: e.target.checked })}
                  className="mt-0.5 accent-[#C97353]"
                />
                <span>
                  I confirm this private residential homestay complies with RWA / Housing Society NOC &amp; visitor gate-pass rules, State Homestay Tourism Registration (e.g. Karnataka, Goa, Kerala, Himachal), FRRO Form C reporting, and enforces a strict <strong>No Unauthorized Parties / No Commercial Liquor Service</strong> policy.
                </span>
              </label>
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-xl font-bold">Review & Publish</h2>
              <p className="text-xs text-[#6E5D52]">
                Verify your listing details and live guest card preview before publishing.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
              <div className="space-y-3 text-sm md:col-span-7">
                <div className="rounded-2xl border border-[#EADBC9] bg-[#FFF9F2] p-4">
                  <p className="font-semibold text-[#2B2118]">{form.title}</p>
                  <p className="text-xs text-[#6E5D52]">
                    {form.propertyType} · {form.roomType} · {form.city}, {form.state} ({form.pincode})
                  </p>
                  <p className="mt-2 text-xs text-[#6E5D52]">
                    {form.maxGuests} guests · {form.bedrooms} bedrooms · {form.beds} beds ·{' '}
                    {form.bathrooms} {form.bathroomType.toLowerCase()} baths
                  </p>
                </div>
                <div className="rounded-2xl border border-[#EADBC9] bg-[#FFF9F2] p-4 text-xs text-[#6E5D52]">
                  <p className="font-semibold text-[#2B2118]">Pricing & Booking</p>
                  <p className="mt-1">
                    {formatINR(basePaise)} / night · Cleaning: {formatINR(cleaningPaise)} ·{' '}
                    {form.instantBook ? 'Instant Book' : 'Request to Book'}
                  </p>
                  <p className="mt-1">
                    Host Payout / night: <strong className="text-emerald-700">{formatINR(pricingPreview.hostPayout, true)}</strong>
                  </p>
                </div>
                <div className="rounded-2xl border border-[#EADBC9] bg-[#FFF9F2] p-4 text-xs text-[#6E5D52]">
                  <p className="font-semibold text-[#2B2118]">KYC & Payout Account</p>
                  <p className="mt-1">
                    {form.legalName} · PAN: {form.panNumber} · A/C ****{form.bankAccountNumber.slice(-4)} ({form.bankIfsc})
                  </p>
                </div>
              </div>

              <div className="md:col-span-5">
                <PropertyCard
                  property={{
                    id: 'preview',
                    slug: '#',
                    title: form.title || 'Your Listing Title',
                    propertyType: form.propertyType,
                    city: form.city || 'City',
                    state: form.state || 'State',
                    maxGuests: form.maxGuests,
                    bedrooms: form.bedrooms,
                    basePricePaise: basePaise,
                    instantBook: form.instantBook,
                    averageRating: 5,
                    reviewCount: 0,
                    photos: allPreviewPhotos.length > 0 ? allPreviewPhotos : [{ url: '' }],
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Navigation Controls */}
        <div className="mt-8 flex items-center justify-between border-t border-[#F2E5D7] pt-5">
          <button
            type="button"
            disabled={step === 1 || busy}
            onClick={handleBack}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#EADBC9] px-5 py-2.5 text-sm font-semibold text-[#2B2118] disabled:opacity-40"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>

          {step < 6 ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#2B2118] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#3f3124]"
            >
              Next <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={handlePublish}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#F4845F] px-7 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#E56B45] disabled:opacity-50"
            >
              {busy ? 'Publishing...' : 'Publish Property'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
