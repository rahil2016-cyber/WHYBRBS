import { useEffect, useState } from 'react';
import { Calendar, MessageSquare, Send } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatDateRange, formatINR } from '../utils/format';

interface Thread {
  id: string;
  property: {
    id: string;
    title: string;
    slug: string;
    city: string;
    state: string;
    checkInTime: string;
    checkOutTime: string;
    photos: Array<{ url: string }>;
  };
  booking?: {
    id: string;
    bookingCode: string;
    checkIn: string;
    checkOut: string;
    status: string;
    totalPayablePaise: number;
  } | null;
  guest: { id: string; fullName: string; email: string };
  host: { id: string; fullName: string; email: string };
  messages: Array<{ id: string; senderId: string; body: string; createdAt: string }>;
}

const HOST_QUICK_REPLIES = [
  'Share check-in guide: Self check-in starts at 2:00 PM. Caretaker contact will be shared 24h prior.',
  'Share Google Maps pin: https://maps.google.com/?q=India',
  'Wi-Fi details: Network "JUSTBRB_Guest" · Password shared upon arrival.',
];

export function MessagesPage() {
  const { user } = useAuth();
  const [threads, setThreads] = useState<Thread[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);

  const loadThreads = () => {
    api<{ threads: Thread[] }>('/api/messages/threads')
      .then((res) => {
        setThreads(res.threads);
        if (!activeId && res.threads[0]) {
          setActiveId(res.threads[0].id);
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadThreads();
    const timer = setInterval(loadThreads, 8000);
    return () => clearInterval(timer);
  }, []);

  const activeThread = threads.find((t) => t.id === activeId) ?? threads[0] ?? null;
  const isHost = activeThread && user?.id === activeThread.host.id;

  const handleSend = async (textOverride?: string) => {
    const body = (textOverride ?? draft).trim();
    if (!body || !activeThread) return;
    if (!textOverride) setDraft('');
    await api(`/api/messages/threads/${activeThread.id}/send`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    });
    loadThreads();
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-[#2B2118]">Messages</h1>
      <p className="mt-1 text-sm text-[#6E5D52]">Direct Guest ↔ Host inbox for bookings & inquiries.</p>

      {loading ? (
        <p className="mt-8 text-sm text-[#6E5D52]">Loading inbox...</p>
      ) : threads.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-[#EADBC9] bg-white p-12 text-center">
          <MessageSquare className="mx-auto h-8 w-8 text-[#8B72BE]" />
          <p className="mt-3 font-display text-xl font-semibold">No conversations yet</p>
          <p className="mt-1 text-sm text-[#6E5D52]">
            Open any stay and click "Message Host" to start an inquiry.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Thread List */}
          <div className="space-y-2 rounded-3xl border border-[#EADBC9] bg-white p-3 lg:col-span-3">
            {threads.map((t) => {
              const other = user?.id === t.host.id ? t.guest.fullName : t.host.fullName;
              const lastMsg = t.messages[t.messages.length - 1]?.body || 'No messages yet';
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveId(t.id)}
                  className={`w-full rounded-2xl p-3 text-left transition ${
                    activeThread?.id === t.id
                      ? 'bg-[#FFEFE6] text-[#2B2118]'
                      : 'hover:bg-[#FFF9F2]'
                  }`}
                >
                  <p className="font-semibold text-sm">{other}</p>
                  <p className="truncate text-xs text-[#8B72BE]">{t.property.title}</p>
                  <p className="mt-1 truncate text-xs text-[#6E5D52]">{lastMsg}</p>
                </button>
              );
            })}
          </div>

          {/* Center: Chat Stream */}
          {activeThread && (
            <div className="flex h-[540px] flex-col rounded-3xl border border-[#EADBC9] bg-white lg:col-span-6">
              <div className="border-b border-[#F2E5D7] px-5 py-4">
                <p className="font-display text-lg font-semibold text-[#2B2118]">
                  {user?.id === activeThread.host.id
                    ? activeThread.guest.fullName
                    : activeThread.host.fullName}
                </p>
                <p className="text-xs text-[#6E5D52]">{activeThread.property.title}</p>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto p-5">
                {activeThread.messages.map((m) => {
                  const mine = m.senderId === user?.id;
                  return (
                    <div
                      key={m.id}
                      className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                          mine
                            ? 'bg-[#F4845F] text-white'
                            : 'border border-[#EADBC9] bg-[#FFF9F2] text-[#2B2118]'
                        }`}
                      >
                        {m.body}
                      </div>
                    </div>
                  );
                })}
              </div>

              {isHost && (
                <div className="flex flex-wrap gap-1.5 border-t border-[#F8EFE5] px-4 py-2">
                  {HOST_QUICK_REPLIES.map((qr, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => handleSend(qr)}
                      className="rounded-full bg-[#EAE4F7] px-3 py-1 text-[11px] font-semibold text-[#5C4491] hover:bg-[#D5C8F2]"
                    >
                      {i === 0 ? 'Share check-in guide' : i === 1 ? 'Share Google Maps pin' : 'Wi-Fi details'}
                    </button>
                  ))}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSend();
                }}
                className="flex gap-2 border-t border-[#F2E5D7] p-3"
              >
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Write a message..."
                  className="flex-1 rounded-full border border-[#EADBC9] bg-[#FFF9F2] px-4 py-2 text-sm focus:outline-none"
                />
                <button
                  type="submit"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-[#2B2118] text-white"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          )}

          {/* Right Sidebar: Trip & Property Context */}
          {activeThread && (
            <div className="space-y-4 rounded-3xl border border-[#EADBC9] bg-white p-5 lg:col-span-3">
              <img
                src={
                  activeThread.property.photos[0]?.url ||
                  'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=600&q=80'
                }
                alt={activeThread.property.title}
                className="h-36 w-full rounded-2xl object-cover"
              />
              <div>
                <p className="font-display text-base font-bold text-[#2B2118]">
                  {activeThread.property.title}
                </p>
                <p className="text-xs text-[#6E5D52]">
                  {activeThread.property.city}, {activeThread.property.state}
                </p>
              </div>
              {activeThread.booking ? (
                <div className="rounded-2xl bg-[#FFF9F2] p-3.5 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-[#B84E29]">
                    <Calendar className="h-3.5 w-3.5" /> {activeThread.booking.status}
                  </div>
                  <p className="mt-1 text-[#2B2118]">
                    {formatDateRange(activeThread.booking.checkIn, activeThread.booking.checkOut)}
                  </p>
                  <p className="mt-1 font-mono text-[#6E5D52]">
                    {activeThread.booking.bookingCode}
                  </p>
                  <p className="mt-1 font-bold text-[#2B2118]">
                    {formatINR(activeThread.booking.totalPayablePaise, true)}
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl bg-[#EAE4F7]/50 p-3.5 text-xs text-[#5C4491]">
                  Pre-booking inquiry · Check-in {activeThread.property.checkInTime} · Check-out{' '}
                  {activeThread.property.checkOutTime}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
