import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { api } from '../api/client';

export function GuestCheckInPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [guestType, setGuestType] = useState<'INDIAN' | 'FOREIGN_OCI'>('INDIAN');
  const [idType, setIdType] = useState('AADHAAR');
  const [idNumber, setIdNumber] = useState('');
  const [nationality, setNationality] = useState('India');
  const [passportNumber, setPassportNumber] = useState('');
  const [visaNumber, setVisaNumber] = useState('');
  const [indiaArrivalDate, setIndiaArrivalDate] = useState('');
  const [idFile, setIdFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setBusy(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('guestType', guestType);
      fd.append('idType', idType);
      fd.append('idNumber', idNumber);
      fd.append('nationality', guestType === 'INDIAN' ? 'India' : nationality);
      if (passportNumber) fd.append('passportNumber', passportNumber);
      if (visaNumber) fd.append('visaNumber', visaNumber);
      if (indiaArrivalDate) fd.append('indiaArrivalDate', indiaArrivalDate);
      if (idFile) fd.append('idDocument', idFile);

      await api(`/api/bookings/${id}/checkin`, { method: 'POST', body: fd });
      navigate('/trips');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check-in submission failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-10 sm:px-6">
      <div className="rounded-3xl border border-[#EADBC9] bg-white p-6 shadow-xs sm:p-8">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFE3D6] px-3 py-1 text-xs font-bold text-[#1F1916]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#C97353]" /> Pre-Check-In ID &amp; Form C
        </span>
        <h1 className="mt-3 font-display text-2xl font-bold text-[#1F1916]">
          Complete Digital Check-In
        </h1>
        <p className="mt-1 text-xs text-[#6E5D52]">
          Submit your ID 48 hours before arrival for seamless key handover.
        </p>

        {error && (
          <div className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ['INDIAN', 'Indian Citizen'],
                ['FOREIGN_OCI', 'Foreign / OCI (Form C)'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setGuestType(val);
                  setIdType(val === 'INDIAN' ? 'AADHAAR' : 'PASSPORT');
                }}
                className={`min-h-[44px] rounded-xl border text-xs font-bold ${
                  guestType === val
                    ? 'border-[#C97353] bg-[#EFE3D6] text-[#1F1916]'
                    : 'border-[#EADBC9] bg-[#FAF5EE]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {guestType === 'INDIAN' && (
            <div className="rounded-2xl bg-[#FAF5EE] p-3 text-[11px] text-[#6E5D52]">
              <strong>UIDAI Security Notice:</strong> Aadhaar numbers are automatically masked — only the last 4 digits are retained for check-in verification.
            </div>
          )}

          <select
            value={idType}
            onChange={(e) => setIdType(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-[#EADBC9] bg-[#FAF5EE] px-3 text-sm"
          >
            {guestType === 'INDIAN' ? (
              <>
                <option value="AADHAAR">Aadhaar Card (Masked)</option>
                <option value="PASSPORT">Indian Passport</option>
                <option value="DRIVING_LICENCE">Driving Licence</option>
              </>
            ) : (
              <>
                <option value="PASSPORT">Foreign Passport</option>
                <option value="OCI">OCI Card</option>
              </>
            )}
          </select>

          <input
            required
            placeholder="ID Number"
            value={idNumber}
            onChange={(e) => setIdNumber(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-[#EADBC9] bg-[#FAF5EE] px-3.5 text-sm"
          />

          {guestType === 'FOREIGN_OCI' && (
            <>
              <input
                required
                placeholder="Nationality"
                value={nationality}
                onChange={(e) => setNationality(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#EADBC9] bg-[#FAF5EE] px-3.5 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="Passport No."
                  value={passportNumber}
                  onChange={(e) => setPassportNumber(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-[#EADBC9] bg-[#FAF5EE] px-3 text-sm"
                />
                <input
                  placeholder="Visa No."
                  value={visaNumber}
                  onChange={(e) => setVisaNumber(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-[#EADBC9] bg-[#FAF5EE] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#6E5D52]">
                  India Arrival Date (Form C)
                </label>
                <input
                  type="date"
                  required
                  value={indiaArrivalDate}
                  onChange={(e) => setIndiaArrivalDate(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#EADBC9] bg-[#FAF5EE] px-3 text-sm"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#6E5D52]">
              Upload ID Image (JPG/PNG)
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setIdFile(e.target.files?.[0] ?? null)}
              className="mt-1 text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="min-h-[48px] w-full rounded-2xl bg-[#C97353] text-sm font-bold text-white"
          >
            {busy ? 'Submitting...' : 'Submit Pre-Check-In ID'}
          </button>
        </form>
      </div>
    </div>
  );
}
