import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function AdminLoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const user = await login(email, password);
      if (user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN') {
        setError('Access denied: Admin privileges required.');
        return;
      }
      navigate('/parkerdays');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#FFF9F2] via-[#EAE4F7] to-[#FFEFE6] px-4">
      <div className="w-full max-w-md rounded-3xl border border-[#EADBC9] bg-white p-8 shadow-lg">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#8B72BE]">
          <Lock className="h-4 w-4" /> Private Operations Console
        </div>
        <h1 className="mt-2 font-display text-3xl font-bold text-[#2B2118]">/parkerdays</h1>
        <p className="mt-1 text-sm text-[#6E5D52]">Restricted JUSTBRB administration portal.</p>

        {error && (
          <div className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <input
            type="email"
            required
            placeholder="Admin Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
          />
          <input
            type="password"
            required
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            className="w-full rounded-2xl bg-[#2B2118] py-3 text-sm font-bold text-white hover:bg-[#3f3124]"
          >
            Enter Admin Console
          </button>
        </form>
      </div>
    </div>
  );
}
