import { useEffect, useState } from 'react';
import { api } from '../api/client';

interface Ticket {
  id: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
  messages: Array<{ id: string; body: string; isAdmin: boolean; createdAt: string }>;
}

export function SupportPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('BOOKING');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => {
    api<{ tickets: Ticket[] }>('/api/support/tickets').then((res) => setTickets(res.tickets));
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/api/support/tickets', {
        method: 'POST',
        body: JSON.stringify({ subject, category, message }),
      });
      setSubject('');
      setMessage('');
      load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-[#2B2118]">Guest & Host Support</h1>
      <p className="mt-1 text-sm text-[#6E5D52]">Need help with a booking, Razorpay payment, or refund?</p>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-3xl border border-[#EADBC9] bg-white p-6 lg:col-span-5"
        >
          <h2 className="font-display text-xl font-semibold">New Support Ticket</h2>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject"
            className="w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2 text-sm"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2 text-sm"
          >
            <option value="BOOKING">Booking</option>
            <option value="PAYMENT">Payment</option>
            <option value="REFUND">Refund</option>
            <option value="HOST_ISSUE">Host Issue</option>
            <option value="ACCOUNT">Account</option>
            <option value="OTHER">Other</option>
          </select>
          <textarea
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Describe your issue..."
            className="w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-2xl bg-[#F4845F] py-2.5 text-sm font-bold text-white"
          >
            {busy ? 'Submitting...' : 'Submit Ticket'}
          </button>
        </form>

        <div className="space-y-4 lg:col-span-7">
          {tickets.map((t) => (
            <div key={t.id} className="rounded-3xl border border-[#EADBC9] bg-white p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-[#2B2118]">{t.subject}</h3>
                <span className="rounded-full bg-[#EAE4F7] px-2.5 py-0.5 text-xs font-semibold text-[#5C4491]">
                  {t.status}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#6E5D52]">Category: {t.category}</p>
              <div className="mt-3 space-y-2">
                {t.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-2xl px-3.5 py-2 text-sm ${
                      m.isAdmin ? 'bg-[#EAE4F7]/60 text-[#2B2118]' : 'bg-[#FFF9F2] text-[#6E5D52]'
                    }`}
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wider">
                      {m.isAdmin ? 'JUSTBRB Support' : 'You'}:{' '}
                    </span>
                    {m.body}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
