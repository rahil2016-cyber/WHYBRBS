import { useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [savedMsg, setSavedMsg] = useState('');

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await api('/api/auth/me', {
      method: 'PATCH',
      body: JSON.stringify({ fullName, phone }),
    });
    await refreshUser();
    setSavedMsg('Profile updated.');
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <div className="rounded-3xl border border-[#EADBC9] bg-white p-8 shadow-xs">
        <h1 className="font-display text-3xl font-bold text-[#2B2118]">Account Profile</h1>
        <p className="mt-1 text-sm text-[#6E5D52]">
          Role: <span className="font-semibold text-[#8B72BE]">{user.role}</span> · {user.email}
        </p>

        {savedMsg && (
          <div className="mt-4 rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-700">
            {savedMsg}
          </div>
        )}

        <form onSubmit={handleSave} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#6E5D52]">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#6E5D52]">Phone</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            className="rounded-2xl bg-[#F4845F] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#E56B45]"
          >
            Save Changes
          </button>
        </form>
      </div>
    </div>
  );
}
