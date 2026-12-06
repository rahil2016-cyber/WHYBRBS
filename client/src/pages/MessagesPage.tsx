import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCheck,
  FileText,
  Info,
  MapPin,
  MessageSquare,
  Paperclip,
  Phone,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatDateRange, formatINR } from '../utils/format';

interface Thread {
  id: string;
  unreadCount: number;
  updatedAt: string;
  property: {
    id: string;
    title: string;
    slug: string;
    city: string;
    state: string;
    addressLine: string;
    latitude?: number | null;
    longitude?: number | null;
    checkInTime: string;
    checkOutTime: string;
    photos: Array<{ url: string }>;
  };
  booking?: {
    id: string;
    bookingCode: string;
    checkIn: string;
    checkOut: string;
    guestsCount: number;
    status: string;
    totalPayablePaise: number;
    guestCheckIn?: { id: string; guestType: string; idType: string } | null;
  } | null;
  guest: { id: string; fullName: string; email: string; phone?: string | null };
  host: { id: string; fullName: string; email: string; phone?: string | null };
  messages: Array<{
    id: string;
    senderId: string;
    body: string;
    isSystem?: boolean;
    attachmentUrl?: string | null;
    readAt?: string | null;
    createdAt: string;
  }>;
}

const HOST_QUICK_REPLIES = [
  {
    label: 'Share Check-in Instructions',
    text: 'Check-in Instructions: Self check-in starts at 2:00 PM. Please complete your Pre-Check-In ID in Trips so our caretaker can welcome you smoothly.',
  },
  {
    label: 'Send Google Maps Pin',
    text: 'Here is our Google Maps pin for easy navigation: https://maps.google.com/?q=India',
  },
  {
    label: 'Share Wi-Fi Password',
    text: 'Wi-Fi Network: JUSTBRB_Guest · Password will be active on arrival (check the welcome card on the living room table).',
  },
  {
    label: 'House Rules Reminder',
    text: 'Quick House Rules reminder: Quiet hours start at 10:00 PM. Smoking is permitted outdoors only.',
  },
];

function getStatusPill(thread: Thread): string {
  if (!thread.booking) return 'Inquiry';
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  if (thread.booking.status === 'CONFIRMED' && thread.booking.checkIn === tomorrow) {
    return 'Check-in Tomorrow';
  }
  if (thread.booking.status === 'CONFIRMED') return 'Confirmed';
  return thread.booking.status;
}

export function MessagesPage() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [threads, setThreads] = useState<Thread[]>([]);
  const [activeId, setActiveId] = useState<string | null>(conversationId ?? null);
  const [filter, setFilter] = useState<'All' | 'Unread' | 'Hosting' | 'Traveling'>('All');
  const [draft, setDraft] = useState('');
  const [attachment, setAttachment] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileShowChat, setMobileShowChat] = useState(Boolean(conversationId));
  const [mobileDetailsOpen, setMobileDetailsOpen] = useState(false);

  const loadThreads = () => {
    api<{ threads: Thread[] }>('/api/messages/threads')
      .then((res) => {
        setThreads(res.threads);
        if (!activeId && res.threads[0]) {
          setActiveId(conversationId ?? res.threads[0].id);
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadThreads();
    const timer = setInterval(loadThreads, 6000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (conversationId) {
      setActiveId(conversationId);
      setMobileShowChat(true);
    }
  }, [conversationId]);

  const activeThread = threads.find((t) => t.id === activeId) ?? threads[0] ?? null;

  useEffect(() => {
    if (activeThread && activeThread.unreadCount > 0) {
      void api(`/api/messages/threads/${activeThread.id}/read`, { method: 'POST' }).then(() =>
        loadThreads()
      );
    }
  }, [activeThread?.id]);

  const filteredThreads = threads.filter((t) => {
    if (filter === 'Unread') return t.unreadCount > 0;
    if (filter === 'Hosting') return t.host.id === user?.id;
    if (filter === 'Traveling') return t.guest.id === user?.id;
    return true;
  });

  const isHost = activeThread && user?.id === activeThread.host.id;

  const handleSend = async (textOverride?: string) => {
    const body = (textOverride ?? draft).trim();
    if ((!body && !attachment) || !activeThread) return;

    if (attachment) {
      const fd = new FormData();
      if (body) fd.append('body', body);
      fd.append('attachment', attachment);
      setDraft('');
      setAttachment(null);
      await api(`/api/messages/threads/${activeThread.id}/send`, {
        method: 'POST',
        body: fd,
      });
    } else {
      if (!textOverride) setDraft('');
      await api(`/api/messages/threads/${activeThread.id}/send`, {
        method: 'POST',
        body: JSON.stringify({ body }),
      });
    }
    loadThreads();
  };

  const renderReservationSidebar = (thread: Thread) => {
    const counterpart = user?.id === thread.host.id ? thread.guest : thread.host;
    const mapsUrl =
      thread.property.latitude && thread.property.longitude
        ? `https://maps.google.com/?q=${thread.property.latitude},${thread.property.longitude}`
        : `https://maps.google.com/?q=${encodeURIComponent(
            `${thread.property.addressLine}, ${thread.property.city}`
          )}`;

    return (
      <div className="space-y-4">
        <img
          src={
            thread.property.photos[0]?.url ||
            'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=600&q=80'
          }
          alt={thread.property.title}
          className="h-36 w-full rounded-2xl object-cover"
        />
        <div>
          <span className="rounded-full bg-[#EFE3D6] px-2.5 py-0.5 text-[11px] font-bold text-[#1C1917]">
            {getStatusPill(thread)}
          </span>
          <p className="mt-1.5 font-display text-base font-bold text-[#1C1917]">
            {thread.property.title}
          </p>
          <p className="text-xs text-[#6E5D52]">
            {thread.property.city}, {thread.property.state}
          </p>
        </div>

        {thread.booking ? (
          <div className="space-y-3 rounded-2xl border border-[#EADBC9] bg-[#FAF5EE] p-3.5 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="block text-[10px] font-bold uppercase text-[#6E5D52]">Check-in</span>
                <span className="font-semibold text-[#1C1917]">{thread.booking.checkIn}</span>
              </div>
              <div>
                <span className="block text-[10px] font-bold uppercase text-[#6E5D52]">Check-out</span>
                <span className="font-semibold text-[#1C1917]">{thread.booking.checkOut}</span>
              </div>
            </div>
            <div className="flex justify-between border-t border-[#EADBC9] pt-2">
              <span className="text-[#6E5D52]">Guests</span>
              <span className="font-semibold">{thread.booking.guestsCount} Guests</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6E5D52]">Total Paid</span>
              <span className="font-bold text-[#1C1917]">
                {formatINR(thread.booking.totalPayablePaise, true)}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-[#EADBC9] pt-2">
              <span className="text-[#6E5D52]">Pre-Check-In ID</span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
                  thread.booking.guestCheckIn
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-[#FFEFE6] text-[#B84E29]'
                }`}
              >
                <ShieldCheck className="h-3 w-3" />
                {thread.booking.guestCheckIn ? 'Verified' : 'Pending'}
              </span>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#EAE4F7]/50 p-3.5 text-xs text-[#5C4491]">
            Pre-booking inquiry · Check-in {thread.property.checkInTime} · Check-out{' '}
            {thread.property.checkOutTime}
          </div>
        )}

        <div className="space-y-2">
          <Link
            to="/trips"
            className="flex min-h-[40px] w-full items-center justify-center rounded-xl border border-[#EADBC9] bg-white text-xs font-bold text-[#1C1917] hover:border-[#D97757]"
          >
            View Full Itinerary
          </Link>
          <a
            href={mapsUrl}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#EADBC9] bg-[#FAF5EE] text-xs font-bold text-[#1C1917]"
          >
            <MapPin className="h-3.5 w-3.5 text-[#D97757]" /> Get Directions
          </a>
          {counterpart.phone && (
            <a
              href={`tel:${counterpart.phone}`}
              className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#D97757] text-xs font-bold text-white"
            >
              <Phone className="h-3.5 w-3.5" /> Call {user?.id === thread.host.id ? 'Guest' : 'Host'}
            </a>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-10">
      <h1 className="font-display text-2xl font-bold text-[#1C1917] sm:text-3xl">Messages</h1>

      {loading ? (
        <p className="mt-8 text-sm text-[#6E5D52]">Loading inbox...</p>
      ) : threads.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-[#EADBC9] bg-white p-12 text-center">
          <MessageSquare className="mx-auto h-8 w-8 text-[#D97757]" />
          <p className="mt-3 font-display text-xl font-semibold">No conversations yet</p>
          <p className="mt-1 text-sm text-[#6E5D52]">
            Open any stay and click "Message Host" or book a stay to start chatting.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left Column: Conversation List */}
          <div
            className={`rounded-3xl border border-[#EADBC9] bg-white p-3 lg:col-span-3 ${
              mobileShowChat ? 'hidden lg:block' : 'block'
            }`}
          >
            <div className="no-scrollbar mb-3 flex gap-1.5 overflow-x-auto pb-1">
              {(['All', 'Unread', 'Hosting', 'Traveling'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${
                    filter === f
                      ? 'bg-[#1C1917] text-white'
                      : 'border border-[#EADBC9] bg-[#FAF5EE] text-[#6E5D52]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              {filteredThreads.map((t) => {
                const other = user?.id === t.host.id ? t.guest.fullName : t.host.fullName;
                const lastMsg = t.messages[t.messages.length - 1]?.body || 'No messages yet';
                const initials = other
                  .split(' ')
                  .map((w) => w[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();

                return (
                  <button
                    key={t.id}
                    onClick={() => {
                      setActiveId(t.id);
                      setMobileShowChat(true);
                      navigate(`/messages/${t.id}`, { replace: true });
                    }}
                    className={`flex w-full items-start gap-3 rounded-2xl p-3 text-left transition ${
                      activeThread?.id === t.id ? 'bg-[#F7ECE1]' : 'hover:bg-[#FAF5EE]'
                    }`}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EFE3D6] text-xs font-bold text-[#1C1917]">
                      {initials}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <p className="truncate text-sm font-bold text-[#1C1917]">{other}</p>
                        {t.unreadCount > 0 && (
                          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#D97757]" />
                        )}
                      </div>
                      <p className="truncate text-[11px] font-semibold text-[#D97757]">
                        {t.property.title}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-[#6E5D52]">{lastMsg}</p>
                      <span className="mt-1 inline-block rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#6E5D52]">
                        {getStatusPill(t)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Center Column: Real-Time Chat Thread */}
          {activeThread && (
            <div
              className={`flex h-[calc(100vh-11rem)] flex-col rounded-3xl border border-[#EADBC9] bg-white lg:col-span-6 lg:h-[620px] ${
                mobileShowChat ? 'flex' : 'hidden lg:flex'
              }`}
            >
              {/* Sticky Chat Header + Pinned Banner */}
              <div className="border-b border-[#F2E5D7] px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setMobileShowChat(false)}
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-[#EADBC9] lg:hidden"
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                    <div className="min-w-0">
                      <p className="truncate font-display text-base font-bold text-[#1C1917]">
                        {user?.id === activeThread.host.id
                          ? activeThread.guest.fullName
                          : activeThread.host.fullName}
                      </p>
                      <p className="truncate text-xs text-[#6E5D52]">
                        {activeThread.property.title}
                        {activeThread.booking
                          ? ` · ${formatDateRange(
                              activeThread.booking.checkIn,
                              activeThread.booking.checkOut
                            )} · ${formatINR(activeThread.booking.totalPayablePaise)}`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileDetailsOpen(true)}
                    className="inline-flex h-10 shrink-0 items-center gap-1 rounded-full border border-[#EADBC9] bg-[#FAF5EE] px-3 text-xs font-bold lg:hidden"
                  >
                    <Info className="h-3.5 w-3.5 text-[#D97757]" /> Details
                  </button>
                </div>
              </div>

              {/* Messages Stream */}
              <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
                {activeThread.messages.map((m) => {
                  if (m.isSystem) {
                    return (
                      <div key={m.id} className="flex justify-center py-1">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EADBC9] bg-[#FAF5EE] px-3.5 py-1 text-[11px] font-semibold text-[#6E5D52]">
                          <Calendar className="h-3 w-3 text-[#D97757]" /> {m.body}
                        </span>
                      </div>
                    );
                  }

                  const mine = m.senderId === user?.id;
                  const isPdf = m.attachmentUrl?.toLowerCase().endsWith('.pdf');
                  return (
                    <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm ${
                          mine
                            ? 'bg-[#D97757] text-white'
                            : 'border border-[#EADBC9] bg-[#FAF5EE] text-[#1C1917]'
                        }`}
                      >
                        {m.attachmentUrl && (
                          <div className="mb-2">
                            {isPdf ? (
                              <a
                                href={m.attachmentUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-xl bg-white/20 px-3 py-1.5 text-xs font-semibold underline"
                              >
                                <FileText className="h-4 w-4" /> View PDF Attachment
                              </a>
                            ) : (
                              <img
                                src={m.attachmentUrl}
                                alt="Attachment"
                                className="max-h-48 rounded-xl object-cover"
                              />
                            )}
                          </div>
                        )}
                        <p className="whitespace-pre-wrap">{m.body}</p>
                        {mine && (
                          <div className="mt-1 flex items-center justify-end gap-1 text-[10px] opacity-80">
                            {m.readAt ? (
                              <>
                                <CheckCheck className="h-3 w-3" /> Read
                              </>
                            ) : (
                              <>
                                <Check className="h-3 w-3" /> Sent
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Host Quick-Reply Chips */}
              {isHost && (
                <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto border-t border-[#F8EFE5] px-4 py-2">
                  {HOST_QUICK_REPLIES.map((qr) => (
                    <button
                      key={qr.label}
                      type="button"
                      onClick={() => handleSend(qr.text)}
                      className="shrink-0 whitespace-nowrap rounded-full bg-[#EFE3D6] px-3 py-1.5 text-[11px] font-semibold text-[#1C1917] hover:bg-[#D97757] hover:text-white"
                    >
                      {qr.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Composer */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSend();
                }}
                className="flex items-center gap-2 border-t border-[#F2E5D7] p-3"
              >
                <label className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#EADBC9] bg-[#FAF5EE] text-[#6E5D52] hover:text-[#1C1917]">
                  <Paperclip className="h-4 w-4" />
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    className="hidden"
                    onChange={(e) => setAttachment(e.target.files?.[0] ?? null)}
                  />
                </label>
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={attachment ? `Attached: ${attachment.name}` : 'Write a message...'}
                  className="min-h-[40px] flex-1 rounded-full border border-[#EADBC9] bg-[#FAF5EE] px-4 py-2 text-sm focus:outline-none"
                />
                <button
                  type="submit"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#D97757] text-white"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          )}

          {/* Right Column: Reservation Details Sidebar (Desktop) */}
          {activeThread && (
            <div className="hidden rounded-3xl border border-[#EADBC9] bg-white p-5 lg:col-span-3 lg:block">
              {renderReservationSidebar(activeThread)}
            </div>
          )}
        </div>
      )}

      {/* Mobile Bottom Sheet for Reservation Details */}
      {mobileDetailsOpen && activeThread && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/40 backdrop-blur-xs lg:hidden">
          <div className="max-h-[85vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b border-[#F2E5D7] pb-3">
              <span className="font-display text-lg font-bold">Reservation Details</span>
              <button
                type="button"
                onClick={() => setMobileDetailsOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#EADBC9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderReservationSidebar(activeThread)}
          </div>
        </div>
      )}
    </div>
  );
}
