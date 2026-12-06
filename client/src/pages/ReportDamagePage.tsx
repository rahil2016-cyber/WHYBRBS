import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Camera, CheckCircle2 } from 'lucide-react';
import { api } from '../api/client';

export function ReportDamagePage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [description, setDescription] = useState('');
  const [amountRupees, setAmountRupees] = useState('1500');
  const [photos, setPhotos] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!id) return;
    setError('');
    setSubmitting(true);

    try {
      const amountPaise = Math.round(Number(amountRupees) * 100);
      if (!Number.isFinite(amountPaise) || amountPaise < 10_000) {
        throw new Error('Minimum itemized repair claim is ₹100.');
      }

      const form = new FormData();
      form.append('description', description.trim());
      form.append('amountPaise', String(amountPaise));
      photos.slice(0, 5).forEach((file) => form.append('photos', file));

      await api(`/api/bookings/${id}/report-damage`, {
        method: 'POST',
        body: form,
      });

      setSubmitted(true);
      setTimeout(() => navigate('/host/dashboard'), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to file damage claim');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-10">
      <Link
        to="/host/dashboard"
        className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#6E5D52] hover:text-[#1F1916]"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Host Dashboard
      </Link>

      <div className="mt-4 rounded-3xl border border-[#EADBC9] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F3EAE0] text-[#C97353]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-[#1F1916]">
              Report Property Damage
            </h1>
            <p className="text-xs text-[#6E5D52]">
              Host Protection Claim · File within 24 hours of guest checkout
            </p>
          </div>
        </div>

        {submitted ? (
          <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
            <h2 className="mt-2 font-display text-lg font-semibold text-emerald-900">
              Damage Claim Logged
            </h2>
            <p className="mt-1 text-sm text-emerald-800">
              Our Trust &amp; Safety team has paused the security deposit release and notified the guest.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-[#6E5D52]">
                Itemized Repair / Replacement Cost (₹ INR)
              </label>
              <input
                type="number"
                min={100}
                step={50}
                required
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-2xl border border-[#EADBC9] bg-[#FAF5EE] px-4 py-2.5 text-sm font-semibold text-[#1F1916]"
              />
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-[#6E5D52]">
                Damage Description &amp; Affected Items
              </label>
              <textarea
                rows={4}
                required
                minLength={10}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what was damaged (e.g., living room glass coffee table cracked, stained linen, broken smart-lock keypad) and attach supporting repair quotes or photos."
                className="mt-1.5 w-full rounded-2xl border border-[#EADBC9] bg-[#FAF5EE] px-4 py-3 text-sm text-[#1F1916]"
              />
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-[#6E5D52]">
                Evidence Photos (up to 5)
              </label>
              <label className="mt-1.5 flex min-h-[88px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[#D6C3B3] bg-[#FAF5EE] p-4 text-center hover:border-[#C97353]">
                <Camera className="h-5 w-5 text-[#C97353]" />
                <span className="mt-1 text-xs font-semibold text-[#1F1916]">
                  {photos.length > 0
                    ? `${photos.length} photo(s) selected`
                    : 'Tap to upload timestamped damage photos'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => setPhotos(Array.from(e.target.files ?? []).slice(0, 5))}
                />
              </label>
            </div>

            {error && (
              <div className="rounded-2xl bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="min-h-[48px] w-full rounded-full bg-[#1F1916] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#3A2F29] disabled:opacity-50"
            >
              {submitting ? 'Submitting Claim...' : 'Submit Damage Protection Claim'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
