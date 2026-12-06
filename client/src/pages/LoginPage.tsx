import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const redirectTarget =
    searchParams.get('redirect') ||
    (location.state as { from?: string } | null)?.from ||
    '/';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user = await login(email, password);
      if (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN') {
        navigate('/parkerdays');
      } else {
        navigate(redirectTarget);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md items-center px-4 py-12">
      <div className="w-full rounded-3xl border border-[#EADBC9] bg-white p-8 shadow-sm">
        <h1 className="font-display text-3xl font-bold text-[#2B2118]">Welcome back</h1>
        <p className="mt-1 text-sm text-[#6E5D52]">Sign in to your JUSTBRB account.</p>

        {error && (
          <div className="mt-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#6E5D52]">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#6E5D52]">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-2xl bg-[#F4845F] py-3 text-sm font-bold text-white hover:bg-[#E56B45] disabled:opacity-50"
          >
            {busy ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#6E5D52]">
          New to JUSTBRB?{' '}
          <Link
            to={
              redirectTarget !== '/'
                ? `/register?redirect=${encodeURIComponent(redirectTarget)}`
                : '/register'
            }
            className="font-semibold text-[#8B72BE] hover:underline"
          >
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
