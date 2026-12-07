import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Mail, Smartphone } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  getFirebaseAuth,
  isFirebaseClientConfigured,
  normalizeIndianPhoneE164,
  RecaptchaVerifier,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  type ConfirmationResult,
} from '../lib/firebase';

export function LoginPage() {
  const { login, loginWithFirebaseIdToken } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const redirectTarget =
    searchParams.get('redirect') ||
    (location.state as { from?: string } | null)?.from ||
    '/';

  const [mode, setMode] = useState<'otp' | 'email'>(isFirebaseClientConfigured ? 'otp' : 'email');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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

  const redirectAfterAuth = (role: string) => {
    if (role === 'ADMIN' || role === 'SUPER_ADMIN') {
      navigate('/parkerdays');
    } else {
      navigate(redirectTarget);
    }
  };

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
        recaptchaRef.current = new RecaptchaVerifier(auth, 'firebase-recaptcha-login', {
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
      const user = await loginWithFirebaseIdToken(idToken);
      redirectAfterAuth(user.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid OTP. Please try again.');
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
        try {
          const auth = getFirebaseAuth();
          const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
          const idToken = await cred.user.getIdToken();
          const user = await loginWithFirebaseIdToken(idToken);
          redirectAfterAuth(user.role);
          return;
        } catch {
          // Fall back to JUSTBRB native credential login for existing DB-only accounts
        }
      }
      const user = await login(email.trim(), password);
      redirectAfterAuth(user.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    setError('');
    setInfo('');
    if (!email.trim()) {
      setError('Enter your email address first to receive a password reset link.');
      return;
    }
    if (!isFirebaseClientConfigured) {
      setError('Password reset emails require Firebase client configuration.');
      return;
    }
    setBusy(true);
    try {
      const auth = getFirebaseAuth();
      await sendPasswordResetEmail(auth, email.trim());
      setInfo(`Password reset link sent to ${email.trim()}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reset email');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md items-center px-4 py-12">
      <div className="w-full rounded-3xl border border-[#EADBC9] bg-white p-6 shadow-sm sm:p-8">
        <h1 className="font-display text-3xl font-bold text-[#1F1916]">Welcome back</h1>
        <p className="mt-1 text-sm text-[#6E5D52]">Sign in to your JUSTBRB account.</p>

        {/* Auth Mode Switcher */}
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
            <Mail className="h-3.5 w-3.5" /> Email Login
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
                <label className="block text-xs font-semibold text-[#6E5D52]">
                  Enter 6-Digit OTP
                </label>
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
                {busy ? 'Verifying...' : 'Verify & Sign in'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmation(null);
                  setOtp('');
                }}
                className="w-full text-center text-xs font-semibold text-[#6E5D52] hover:underline"
              >
                Change mobile number
              </button>
            </form>
          )
        ) : (
          <form onSubmit={handleEmailSubmit} className="mt-5 space-y-4">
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
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-[#6E5D52]">Password</label>
                {isFirebaseClientConfigured && (
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    className="text-xs font-semibold text-[#C97353] hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <input
                type="password"
                required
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
              {busy ? 'Signing in...' : 'Sign in'}
            </button>
          </form>
        )}

        <div id="firebase-recaptcha-login" />

        <p className="mt-6 text-center text-sm text-[#6E5D52]">
          New to JUSTBRB?{' '}
          <Link
            to={
              redirectTarget !== '/'
                ? `/register?redirect=${encodeURIComponent(redirectTarget)}`
                : '/register'
            }
            className="font-semibold text-[#C97353] hover:underline"
          >
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
