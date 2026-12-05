import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

export function HostOnboardingPage() {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [bio, setBio] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankIfsc, setBankIfsc] = useState('');
  const [upiId, setUpiId] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">Sign in to become a JUSTBRB Host</h1>
        <button
          onClick={() => navigate('/login')}
          className="mt-4 rounded-full bg-[#F4845F] px-6 py-2.5 text-sm font-bold text-white"
        >
          Sign in
        </button>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api('/api/host/onboarding', {
        method: 'POST',
        body: JSON.stringify({
          displayName,
          city,
          state,
          bio,
          panNumber: panNumber || undefined,
          gstNumber: gstNumber || undefined,
          bankAccountName,
          bankAccountNumber,
          bankIfsc,
          upiId: upiId || undefined,
        }),
      });
      await refreshUser();
      navigate('/host/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Onboarding failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <div className="rounded-3xl border border-[#EADBC9] bg-white p-8 shadow-xs">
        <span className="rounded-full bg-[#FFEFE6] px-3 py-1 text-xs font-semibold text-[#C85A32]">
          Host Onboarding & KYC
        </span>
        <h1 className="mt-3 font-display text-3xl font-bold text-[#2B2118]">
          Host your home on JUSTBRB
        </h1>
        <p className="mt-1 text-sm text-[#6E5D52]">
          Submit your KYC and INR payout bank details. Our admin team reviews profiles before listings go live.
        </p>

        {error && (
          <div className="mt-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <input
              required
              placeholder="Host / Brand Display Name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm sm:col-span-2"
            />
            <input
              required
              placeholder="City"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
            />
            <input
              required
              placeholder="State"
              value={state}
              onChange={(e) => setState(e.target.value)}
              className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
            />
          </div>

          <textarea
            rows={3}
            placeholder="Tell guests about your hosting philosophy..."
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <input
              placeholder="PAN Number (e.g. ABCDE1234F)"
              maxLength={10}
              value={panNumber}
              onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
              className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
            />
            <input
              placeholder="GSTIN (optional)"
              maxLength={15}
              value={gstNumber}
              onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
              className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="border-t border-[#F2E5D7] pt-4">
            <h2 className="text-sm font-bold text-[#2B2118]">INR Payout Details</h2>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <input
                required
                placeholder="Account Holder Name"
                value={bankAccountName}
                onChange={(e) => setBankAccountName(e.target.value)}
                className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm sm:col-span-2"
              />
              <input
                required
                placeholder="Bank Account Number"
                value={bankAccountNumber}
                onChange={(e) => setBankAccountNumber(e.target.value)}
                className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
              />
              <input
                required
                placeholder="IFSC Code (11 chars)"
                maxLength={11}
                value={bankIfsc}
                onChange={(e) => setBankIfsc(e.target.value.toUpperCase())}
                className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
              />
              <input
                placeholder="UPI ID (optional)"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                className="rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm sm:col-span-2"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-2xl bg-[#F4845F] py-3 text-sm font-bold text-white hover:bg-[#E56B45]"
          >
            {busy ? 'Submitting KYC...' : 'Submit Onboarding & Open Host Studio'}
          </button>
        </form>
      </div>
    </div>
  );
}
