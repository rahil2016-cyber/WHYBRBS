import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Mail, Smartphone } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  createUserWithEmailAndPassword,
  getFirebaseAuth,
  isFirebaseClientConfigured,
  normalizeIndianPhoneE164,
  RecaptchaVerifier,
  sendEmailVerification,
  signInWithPhoneNumber,
  updateProfile,
  type ConfirmationResult,
} from '../lib/firebase';

export function RegisterPage() {
  const { register, loginWithFirebaseIdToken } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = searchParams.get('redirect') || '/';

  const [mode, setMode] = useState<'otp' | 'email'>(isFirebaseClientConfigured ? 'otp' : 'email');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const [info, setInfo] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  useEffect(() => {
    return () => {
      recaptchaRef.current?.clear();
      recaptchaRef.current = null;
    };
  }, []);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!isFirebaseClientConfigured) {
      setError('Phone OTP requires Firebase client environment variables (VITE_FIREBASE_*).');
      return;
    }
    setBusy(true);
    try {
      const auth = getFirebaseAuth();
      if (!recaptchaRef.current) {
        recaptchaRef.current = new RecaptchaVerifier(auth, 'firebase-recaptcha-register', {
          size: 'invisible',
        });
      }
      const formattedPhone = normalizeIndianPhoneE164(phone);
      const result = await signInWithPhoneNumber(auth, formattedPhone, recaptchaRef.current);
      setConfirmation(result);
      setInfo(`6-digit OTP sent to ${formattedPhone}`);
    } catch (err) {
      recaptchaRef.current?.clear();
      recaptchaRef.current = null;
      setError(err instanceof Error ? err.message : 'Failed to send OTP');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmation) return;
    setError('');
    setBusy(true);
    try {
      const cred = await confirmation.confirm(otp.trim());
      const idToken = await cred.user.getIdToken();
      await loginWithFirebaseIdToken(idToken, fullName.trim() || undefined);
      navigate(redirectTarget);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed');
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      if (isFirebaseClientConfigured) {
        const auth = getFirebaseAuth();
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (fullName.trim()) {
          await updateProfile(cred.user, { displayName: fullName.trim() });
        }
        await sendEmailVerification(cred.user).catch(() => undefined);
        const idToken = await cred.user.getIdToken(true);
        await loginWithFirebaseIdToken(idToken, fullName.trim());
        navigate(redirectTarget);
        return;
      }

      await register({ fullName: fullName.trim(), email: email.trim(), phone: phone || undefined, password });
      navigate(redirectTarget);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md items-center px-4 py-12">
      <div className="w-full rounded-3xl border border-[#EADBC9] bg-white p-6 shadow-sm sm:p-8">
        <h1 className="font-display text-3xl font-bold text-[#1F1916]">Join JUSTBRB</h1>
        <p className="mt-1 text-sm text-[#6E5D52]">
          Book curated private stays across India in transparent ₹ INR.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-2 rounded-2xl bg-[#FAF5EE] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('otp');
              setError('');
              setInfo('');
            }}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition ${
              mode === 'otp' ? 'bg-[#1F1916] text-white shadow-xs' : 'text-[#6E5D52]'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" /> Phone OTP
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('email');
              setError('');
              setInfo('');
            }}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition ${
              mode === 'email' ? 'bg-[#1F1916] text-white shadow-xs' : 'text-[#6E5D52]'
            }`}
          >
            <Mail className="h-3.5 w-3.5" /> Email Sign Up
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {error}
          </div>
        )}
        {info && (
          <div className="mt-4 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
            {info}
          </div>
        )}

        {mode === 'otp' ? (
          !confirmation ? (
            <form onSubmit={handleSendOtp} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#6E5D52]">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#EADBC9] bg-[#FAF5EE] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#6E5D52]">
                  Mobile Number (India +91 default)
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9876543210 or +919876543210"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#EADBC9] bg-[#FAF5EE] px-3.5 py-2.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[46px] w-full rounded-2xl bg-[#C97353] py-3 text-sm font-bold text-white transition hover:bg-[#B56244] disabled:opacity-50"
              >
                {busy ? 'Sending OTP...' : 'Send OTP'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#6E5D52]">Enter 6-Digit OTP</label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="123456"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#EADBC9] bg-[#FAF5EE] px-3.5 py-2.5 text-center font-mono text-lg tracking-widest"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[46px] w-full rounded-2xl bg-[#1F1916] py-3 text-sm font-bold text-white transition hover:bg-[#3A2F29] disabled:opacity-50"
              >
                {busy ? 'Verifying...' : 'Verify & Create Account'}
              </button>
            </form>
          )
        ) : (
          <form onSubmit={handleEmailSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#6E5D52]">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[#EADBC9] bg-[#FAF5EE] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#6E5D52]">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[#EADBC9] bg-[#FAF5EE] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#6E5D52]">Phone (optional)</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98..."
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[#EADBC9] bg-[#FAF5EE] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#6E5D52]">
                Password (min 8 chars)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[#EADBC9] bg-[#FAF5EE] px-3.5 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[46px] w-full rounded-2xl bg-[#C97353] py-3 text-sm font-bold text-white transition hover:bg-[#B56244] disabled:opacity-50"
            >
              {busy ? 'Creating account...' : 'Create account'}
            </button>
          </form>
        )}

        <div id="firebase-recaptcha-register" />

        <p className="mt-6 text-center text-sm text-[#6E5D52]">
          Already have an account?{' '}
          <Link
            to={
              redirectTarget !== '/'
                ? `/login?redirect=${encodeURIComponent(redirectTarget)}`
                : '/login'
            }
            className="font-semibold text-[#C97353] hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
