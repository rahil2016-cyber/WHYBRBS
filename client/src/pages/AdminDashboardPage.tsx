import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  Building2,
  CalendarCheck,
  CreditCard,
  FileText,
  LifeBuoy,
  Percent,
  RefreshCcw,
  ShieldAlert,
  Star,
  Tag,
  Users,
  Wallet,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatINR } from '../utils/format';

type AdminTab =
  | 'analytics'
  | 'hosts'
  | 'properties'
  | 'bookings'
  | 'payments'
  | 'refunds'
  | 'commissions'
  | 'payouts'
  | 'coupons'
  | 'reviews'
  | 'support'
  | 'cms'
  | 'audit';

const TABS: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'hosts', label: 'Hosts', icon: Users },
  { id: 'properties', label: 'Properties', icon: Building2 },
  { id: 'bookings', label: 'Bookings', icon: CalendarCheck },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'refunds', label: 'Refunds', icon: RefreshCcw },
  { id: 'commissions', label: 'Commissions', icon: Percent },
  { id: 'payouts', label: 'Payouts', icon: Wallet },
  { id: 'coupons', label: 'Coupons', icon: Tag },
  { id: 'reviews', label: 'Reviews', icon: Star },
  { id: 'support', label: 'Support', icon: LifeBuoy },
  { id: 'cms', label: 'CMS', icon: BookOpen },
  { id: 'audit', label: 'Audit Logs', icon: FileText },
];

export function AdminDashboardPage() {
  const { user, loading } = useAuth();
  const [tab, setTab] = useState<AdminTab>('analytics');
  const [payload, setPayload] = useState<Record<string, unknown> | null>(null);
  const [toast, setToast] = useState('');

  // Form states for Commissions, Coupons, CMS
  const [commissionForm, setCommissionForm] = useState({
    hostCommissionBps: 1200,
    guestServiceFeeBps: 800,
    gstOnServiceFeeBps: 1800,
    accommodationGstLowBps: 1200,
    accommodationGstHighBps: 1800,
    tdsRateBps: 100,
  });
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    description: '',
    discountType: 'PERCENT',
    discountValue: '10',
    minBookingRupees: '3000',
    maxDiscountRupees: '2000',
  });
  const [cmsForm, setCmsForm] = useState({
    eyebrow: '',
    headline: '',
    subheadline: '',
  });

  const loadTab = async (active: AdminTab) => {
    const endpointMap: Record<AdminTab, string> = {
      analytics: '/api/parkerdays/analytics',
      hosts: '/api/parkerdays/hosts',
      properties: '/api/parkerdays/properties',
      bookings: '/api/parkerdays/bookings',
      payments: '/api/parkerdays/payments',
      refunds: '/api/parkerdays/refunds',
      commissions: '/api/parkerdays/commissions',
      payouts: '/api/parkerdays/payouts',
      coupons: '/api/parkerdays/coupons',
      reviews: '/api/parkerdays/reviews',
      support: '/api/parkerdays/support',
      cms: '/api/parkerdays/cms',
      audit: '/api/parkerdays/audit-logs',
    };
    const res = await api<Record<string, unknown>>(endpointMap[active]);
    setPayload(res);

    if (active === 'commissions' && res.setting) {
      const s = res.setting as typeof commissionForm;
      setCommissionForm({
        hostCommissionBps: s.hostCommissionBps,
        guestServiceFeeBps: s.guestServiceFeeBps,
        gstOnServiceFeeBps: s.gstOnServiceFeeBps,
        accommodationGstLowBps: s.accommodationGstLowBps,
        accommodationGstHighBps: s.accommodationGstHighBps,
        tdsRateBps: s.tdsRateBps,
      });
    }
    if (active === 'cms' && Array.isArray(res.contents)) {
      const hero = (res.contents as Array<{ slug: string; content: typeof cmsForm }>).find(
        (c) => c.slug === 'home-hero'
      );
      if (hero?.content) setCmsForm(hero.content);
    }
  };

  useEffect(() => {
    if (user && (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN')) {
      void loadTab(tab);
    }
  }, [tab, user]);

  if (loading) {
    return <div className="p-10 text-center text-sm">Verifying admin session...</div>;
  }
  if (!user || (user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN')) {
    return <Navigate to="/parkerdays/login" replace />;
  }

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  return (
    <div className="min-h-screen bg-[#FFF9F2] px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#EADBC9] bg-white p-5 shadow-xs">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#2B2118] px-3 py-1 text-[11px] font-bold text-white">
              <ShieldAlert className="h-3 w-3 text-[#FFD7C4]" /> /parkerdays Admin
            </span>
            <h1 className="mt-1 font-display text-2xl font-bold text-[#2B2118]">
              JUSTBRB Operations & Finance Console
            </h1>
          </div>
          <div className="text-right text-xs text-[#6E5D52]">
            Signed in as <span className="font-semibold text-[#2B2118]">{user.email}</span> (
            {user.role})
          </div>
        </div>

        {toast && (
          <div className="mt-4 rounded-2xl bg-[#EAE4F7] px-4 py-3 text-sm font-semibold text-[#5C4491]">
            {toast}
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Mobile horizontal tabs */}
          <div className="flex flex-nowrap gap-2 overflow-x-auto pb-1 lg:hidden">
            {TABS.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                    tab === t.id
                      ? 'bg-[#FFEFE6] text-[#B84E29]'
                      : 'border border-[#EADBC9] bg-white text-[#6E5D52]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Desktop Sidebar */}
          <aside className="hidden space-y-1 rounded-3xl border border-[#EADBC9] bg-white p-3 lg:col-span-3 lg:block">
            {TABS.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`flex w-full items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition ${
                    tab === t.id
                      ? 'bg-[#FFEFE6] text-[#B84E29]'
                      : 'text-[#6E5D52] hover:bg-[#FFF9F2] hover:text-[#2B2118]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {t.label}
                </button>
              );
            })}
          </aside>

          {/* Main Panel */}
          <main className="min-w-0 rounded-3xl border border-[#EADBC9] bg-white p-4 sm:p-6 lg:col-span-9">
            {tab === 'analytics' && Boolean(payload?.kpis) && (
              <div>
                <h2 className="font-display text-xl font-bold">Marketplace Analytics (INR)</h2>
                <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
                  {(() => {
                    const k = payload!.kpis as Record<string, number>;
                    return [
                      ['Confirmed GMV', formatINR(k.gmvPaise, true)],
                      ['Platform Revenue', formatINR(k.platformRevenuePaise, true)],
                      ['Pending Payouts', `${formatINR(k.pendingPayoutsPaise, true)} (${k.pendingPayoutsCount})`],
                      ['Total Users / Hosts', `${k.totalUsers} / ${k.totalHosts}`],
                      ['Pending Host KYC', String(k.pendingHosts)],
                      ['Pending Properties', String(k.pendingProperties)],
                      ['Confirmed / Total Bookings', `${k.confirmedBookings} / ${k.totalBookings}`],
                      ['Processed Refunds', formatINR(k.refundedPaise, true)],
                      ['Open Support Tickets', String(k.openTickets)],
                    ].map(([label, val]) => (
                      <div key={label} className="rounded-2xl border border-[#F2E5D7] bg-[#FFF9F2] p-4">
                        <p className="text-xs font-semibold text-[#6E5D52]">{label}</p>
                        <p className="mt-1 font-display text-xl font-bold text-[#2B2118]">{val}</p>
                      </div>
                    ));
                  })()}
                </div>
              </div>
            )}

            {tab === 'hosts' && (
              <div>
                <h2 className="font-display text-xl font-bold">Host KYC & Profiles</h2>
                <div className="mt-4 space-y-3">
                  {((payload?.hosts as Array<{
                    id: string;
                    displayName: string;
                    city: string;
                    state: string;
                    kycStatus: string;
                    panNumber?: string;
                    govIdUrl?: string | null;
                    user: { email: string; fullName: string };
                  }>) ?? []).map((h) => (
                    <div
                      key={h.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EADBC9] p-4 text-sm"
                    >
                      <div>
                        <p className="font-semibold">{h.displayName}</p>
                        <p className="text-xs text-[#6E5D52]">
                          {h.user.fullName} ({h.user.email}) · {h.city}, {h.state} · PAN:{' '}
                          {h.panNumber || 'N/A'}
                          {h.govIdUrl && (
                            <>
                              {' '}
                              ·{' '}
                              <a
                                href={h.govIdUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="font-semibold text-[#C97353] underline"
                              >
                                View Gov ID
                              </a>
                            </>
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-[#EAE4F7] px-2.5 py-0.5 text-xs font-semibold text-[#5C4491]">
                          {h.kycStatus}
                        </span>
                        <button
                          onClick={async () => {
                            await api(`/api/parkerdays/hosts/${h.id}/status`, {
                              method: 'PATCH',
                              body: JSON.stringify({ kycStatus: 'APPROVED' }),
                            });
                            notify('Host KYC approved.');
                            void loadTab('hosts');
                          }}
                          className="rounded-xl bg-emerald-600 px-3 py-1 text-xs font-bold text-white"
                        >
                          Approve
                        </button>
                        <button
                          onClick={async () => {
                            await api(`/api/parkerdays/hosts/${h.id}/status`, {
                              method: 'PATCH',
                              body: JSON.stringify({ kycStatus: 'SUSPENDED' }),
                            });
                            notify('Host suspended.');
                            void loadTab('hosts');
                          }}
                          className="rounded-xl bg-red-600 px-3 py-1 text-xs font-bold text-white"
                        >
                          Suspend
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'properties' && (
              <div>
                <h2 className="font-display text-xl font-bold">Property Moderation</h2>
                <div className="mt-4 space-y-3">
                  {((payload?.properties as Array<{
                    id: string;
                    title: string;
                    city: string;
                    status: string;
                    isFeatured: boolean;
                    basePricePaise: number;
                    host: { fullName: string };
                  }>) ?? []).map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EADBC9] p-4 text-sm"
                    >
                      <div>
                        <p className="font-semibold">{p.title}</p>
                        <p className="text-xs text-[#6E5D52]">
                          {p.city} · {formatINR(p.basePricePaise)}/night · Host: {p.host.fullName}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-[#FFEFE6] px-2.5 py-0.5 text-xs font-semibold text-[#B84E29]">
                          {p.status}
                        </span>
                        <button
                          onClick={async () => {
                            await api(`/api/parkerdays/properties/${p.id}/status`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: 'APPROVED' }),
                            });
                            notify('Property approved & published.');
                            void loadTab('properties');
                          }}
                          className="rounded-xl bg-emerald-600 px-3 py-1 text-xs font-bold text-white"
                        >
                          Approve
                        </button>
                        <button
                          onClick={async () => {
                            await api(`/api/parkerdays/properties/${p.id}/status`, {
                              method: 'PATCH',
                              body: JSON.stringify({ isFeatured: !p.isFeatured }),
                            });
                            notify('Featured status toggled.');
                            void loadTab('properties');
                          }}
                          className="rounded-xl bg-[#EAE4F7] px-3 py-1 text-xs font-bold text-[#5C4491]"
                        >
                          {p.isFeatured ? 'Unfeature' : 'Feature'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'bookings' && (
              <div>
                <h2 className="font-display text-xl font-bold">Bookings Ledger</h2>
                <div className="mt-4 space-y-3">
                  {((payload?.bookings as Array<{
                    id: string;
                    bookingCode: string;
                    checkIn: string;
                    checkOut: string;
                    status: string;
                    totalPayablePaise: number;
                    property: { title: string };
                    guest: { fullName: string };
                  }>) ?? []).map((b) => (
                    <div
                      key={b.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EADBC9] p-4 text-sm"
                    >
                      <div>
                        <p className="font-semibold">
                          {b.bookingCode} · {b.property.title}
                        </p>
                        <p className="text-xs text-[#6E5D52]">
                          Guest: {b.guest.fullName} · {b.checkIn} to {b.checkOut}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold">{formatINR(b.totalPayablePaise, true)}</span>
                        <span className="rounded-full bg-[#EAE4F7] px-2.5 py-0.5 text-xs font-semibold text-[#5C4491]">
                          {b.status}
                        </span>
                        {['PENDING_PAYMENT', 'AWAITING_HOST_APPROVAL', 'CONFIRMED'].includes(b.status) && (
                          <button
                            onClick={async () => {
                              await api(`/api/parkerdays/bookings/${b.id}/force-cancel`, {
                                method: 'POST',
                                body: JSON.stringify({ reason: 'Admin cancellation' }),
                              });
                              notify('Booking force-cancelled.');
                              void loadTab('bookings');
                            }}
                            className="rounded-xl bg-red-600 px-3 py-1 text-xs font-bold text-white"
                          >
                            Force Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'payments' && (
              <div>
                <h2 className="font-display text-xl font-bold">Payments Ledger</h2>
                <div className="mt-4 space-y-2 text-sm">
                  {((payload?.payments as Array<{
                    id: string;
                    razorpayOrderId: string;
                    razorpayPaymentId?: string;
                    amountPaise: number;
                    status: string;
                    booking: { bookingCode: string };
                  }>) ?? []).map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-2xl border border-[#EADBC9] p-3.5"
                    >
                      <div>
                        <p className="font-mono text-xs font-semibold">{p.razorpayOrderId}</p>
                        <p className="text-xs text-[#6E5D52]">
                          Booking: {p.booking.bookingCode} · Payment: {p.razorpayPaymentId || 'Pending'}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold">{formatINR(p.amountPaise, true)}</span>
                        <span className="rounded-full bg-[#FFEFE6] px-2.5 py-0.5 text-xs font-semibold text-[#B84E29]">
                          {p.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'refunds' && (
              <div>
                <h2 className="font-display text-xl font-bold">Refunds</h2>
                <div className="mt-4 space-y-2 text-sm">
                  {((payload?.refunds as Array<{
                    id: string;
                    amountPaise: number;
                    reason: string;
                    status: string;
                    booking: { bookingCode: string };
                  }>) ?? []).map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between rounded-2xl border border-[#EADBC9] p-3.5"
                    >
                      <div>
                        <p className="font-semibold">{r.booking.bookingCode}</p>
                        <p className="text-xs text-[#6E5D52]">{r.reason}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold">{formatINR(r.amountPaise, true)}</span>
                        <span className="rounded-full bg-[#EAE4F7] px-2.5 py-0.5 text-xs font-semibold text-[#5C4491]">
                          {r.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'commissions' && (
              <div>
                <h2 className="font-display text-xl font-bold">Commissions & Indian GST/TDS Rates (bps)</h2>
                <p className="mt-1 text-xs text-[#6E5D52]">100 bps = 1.00% (e.g. 1200 = 12%)</p>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await api('/api/parkerdays/commissions', {
                      method: 'PATCH',
                      body: JSON.stringify(commissionForm),
                    });
                    notify('Commission & tax rates updated.');
                  }}
                  className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2"
                >
                  {Object.entries(commissionForm).map(([key, val]) => (
                    <div key={key}>
                      <label className="block text-xs font-semibold text-[#6E5D52]">{key}</label>
                      <input
                        type="number"
                        value={val}
                        onChange={(e) =>
                          setCommissionForm((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                        }
                        className="mt-1 w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3 py-2 text-sm"
                      />
                    </div>
                  ))}
                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      className="rounded-2xl bg-[#2B2118] px-6 py-2.5 text-sm font-bold text-white"
                    >
                      Save Rates
                    </button>
                  </div>
                </form>
              </div>
            )}

            {tab === 'payouts' && (
              <div>
                <h2 className="font-display text-xl font-bold">Host Payouts</h2>
                <div className="mt-4 space-y-3">
                  {((payload?.payouts as Array<{
                    id: string;
                    netPayoutPaise: number;
                    status: string;
                    hostProfile: { displayName: string; bankAccountLast4?: string; bankIfsc?: string };
                    booking: { bookingCode: string };
                  }>) ?? []).map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EADBC9] p-4 text-sm"
                    >
                      <div>
                        <p className="font-semibold">
                          {p.hostProfile.displayName} · {p.booking.bookingCode}
                        </p>
                        <p className="text-xs text-[#6E5D52]">
                          A/C ****{p.hostProfile.bankAccountLast4} ({p.hostProfile.bankIfsc})
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold">{formatINR(p.netPayoutPaise, true)}</span>
                        <span className="rounded-full bg-[#FFEFE6] px-2.5 py-0.5 text-xs font-semibold">
                          {p.status}
                        </span>
                        {p.status !== 'PAID' && (
                          <button
                            onClick={async () => {
                              await api(`/api/parkerdays/payouts/${p.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({
                                  status: 'PAID',
                                  referenceNumber: `UTR-${Date.now()}`,
                                }),
                              });
                              notify('Payout marked PAID.');
                              void loadTab('payouts');
                            }}
                            className="rounded-xl bg-emerald-600 px-3 py-1 text-xs font-bold text-white"
                          >
                            Mark Paid
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'coupons' && (
              <div>
                <h2 className="font-display text-xl font-bold">Coupons</h2>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await api('/api/parkerdays/coupons', {
                      method: 'POST',
                      body: JSON.stringify({
                        code: newCoupon.code,
                        description: newCoupon.description,
                        discountType: newCoupon.discountType,
                        discountValue: Number(newCoupon.discountValue),
                        minBookingPaise: Number(newCoupon.minBookingRupees) * 100,
                        maxDiscountPaise: Number(newCoupon.maxDiscountRupees) * 100,
                        validFrom: new Date().toISOString(),
                        validUntil: new Date(Date.now() + 90 * 86_400_000).toISOString(),
                      }),
                    });
                    setNewCoupon({ ...newCoupon, code: '', description: '' });
                    notify('Coupon created.');
                    void loadTab('coupons');
                  }}
                  className="mt-4 grid grid-cols-1 gap-3 rounded-2xl bg-[#FFF9F2] p-4 sm:grid-cols-3"
                >
                  <input
                    required
                    placeholder="CODE"
                    value={newCoupon.code}
                    onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })}
                    className="rounded-xl border border-[#EADBC9] bg-white px-3 py-2 text-sm"
                  />
                  <input
                    required
                    placeholder="Description"
                    value={newCoupon.description}
                    onChange={(e) => setNewCoupon({ ...newCoupon, description: e.target.value })}
                    className="rounded-xl border border-[#EADBC9] bg-white px-3 py-2 text-sm sm:col-span-2"
                  />
                  <select
                    value={newCoupon.discountType}
                    onChange={(e) => setNewCoupon({ ...newCoupon, discountType: e.target.value })}
                    className="rounded-xl border border-[#EADBC9] bg-white px-3 py-2 text-sm"
                  >
                    <option value="PERCENT">Percent (%)</option>
                    <option value="FLAT_PAISE">Flat Paise</option>
                  </select>
                  <input
                    type="number"
                    placeholder="Value"
                    value={newCoupon.discountValue}
                    onChange={(e) => setNewCoupon({ ...newCoupon, discountValue: e.target.value })}
                    className="rounded-xl border border-[#EADBC9] bg-white px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-[#F4845F] px-4 py-2 text-sm font-bold text-white"
                  >
                    Create Coupon
                  </button>
                </form>

                <div className="mt-4 space-y-2 text-sm">
                  {((payload?.coupons as Array<{
                    id: string;
                    code: string;
                    description: string;
                    isActive: boolean;
                    usedCount: number;
                  }>) ?? []).map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between rounded-2xl border border-[#EADBC9] p-3.5"
                    >
                      <div>
                        <p className="font-mono font-bold">{c.code}</p>
                        <p className="text-xs text-[#6E5D52]">
                          {c.description} · Used: {c.usedCount}
                        </p>
                      </div>
                      <button
                        onClick={async () => {
                          await api(`/api/parkerdays/coupons/${c.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ isActive: !c.isActive }),
                          });
                          void loadTab('coupons');
                        }}
                        className="rounded-xl bg-[#EAE4F7] px-3 py-1 text-xs font-semibold text-[#5C4491]"
                      >
                        {c.isActive ? 'Disable' : 'Enable'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'reviews' && (
              <div>
                <h2 className="font-display text-xl font-bold">Reviews Moderation</h2>
                <div className="mt-4 space-y-3 text-sm">
                  {((payload?.reviews as Array<{
                    id: string;
                    rating: number;
                    comment: string;
                    isHidden: boolean;
                    property: { title: string };
                    guest: { fullName: string };
                  }>) ?? []).map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-4 rounded-2xl border border-[#EADBC9] p-4"
                    >
                      <div>
                        <p className="font-semibold">
                          {r.property.title} · {r.rating}★ by {r.guest.fullName}
                        </p>
                        <p className="text-xs text-[#6E5D52]">{r.comment}</p>
                      </div>
                      <button
                        onClick={async () => {
                          await api(`/api/parkerdays/reviews/${r.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ isHidden: !r.isHidden }),
                          });
                          void loadTab('reviews');
                        }}
                        className="rounded-xl bg-[#FFEFE6] px-3 py-1 text-xs font-semibold text-[#B84E29]"
                      >
                        {r.isHidden ? 'Unhide' : 'Hide'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'support' && (
              <div>
                <h2 className="font-display text-xl font-bold">Support Desk</h2>
                <div className="mt-4 space-y-3 text-sm">
                  {((payload?.tickets as Array<{
                    id: string;
                    subject: string;
                    status: string;
                    category: string;
                    user: { fullName: string; email: string };
                  }>) ?? []).map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-2xl border border-[#EADBC9] p-4"
                    >
                      <div>
                        <p className="font-semibold">{t.subject}</p>
                        <p className="text-xs text-[#6E5D52]">
                          {t.user.fullName} ({t.user.email}) · {t.category} · {t.status}
                        </p>
                      </div>
                      <button
                        onClick={async () => {
                          await api(`/api/parkerdays/support/${t.id}/reply`, {
                            method: 'POST',
                            body: JSON.stringify({
                              body: 'Resolved by JUSTBRB Support.',
                              status: 'RESOLVED',
                            }),
                          });
                          notify('Ticket marked resolved.');
                          void loadTab('support');
                        }}
                        className="rounded-xl bg-emerald-600 px-3 py-1 text-xs font-bold text-white"
                      >
                        Resolve
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'cms' && (
              <div>
                <h2 className="font-display text-xl font-bold">Homepage Hero CMS</h2>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await api('/api/parkerdays/cms/home-hero', {
                      method: 'PUT',
                      body: JSON.stringify({
                        title: 'Homepage Hero',
                        section: 'HERO',
                        content: cmsForm,
                        isPublished: true,
                      }),
                    });
                    notify('CMS content updated.');
                  }}
                  className="mt-4 space-y-3"
                >
                  <input
                    placeholder="Eyebrow"
                    value={cmsForm.eyebrow}
                    onChange={(e) => setCmsForm({ ...cmsForm, eyebrow: e.target.value })}
                    className="w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2 text-sm"
                  />
                  <input
                    placeholder="Headline"
                    value={cmsForm.headline}
                    onChange={(e) => setCmsForm({ ...cmsForm, headline: e.target.value })}
                    className="w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2 text-sm"
                  />
                  <textarea
                    rows={3}
                    placeholder="Subheadline"
                    value={cmsForm.subheadline}
                    onChange={(e) => setCmsForm({ ...cmsForm, subheadline: e.target.value })}
                    className="w-full rounded-xl border border-[#EADBC9] bg-[#FFF9F2] px-3.5 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    className="rounded-2xl bg-[#2B2118] px-6 py-2.5 text-sm font-bold text-white"
                  >
                    Publish Hero Copy
                  </button>
                </form>
              </div>
            )}

            {tab === 'audit' && (
              <div>
                <h2 className="font-display text-xl font-bold">Security & Operations Audit Logs</h2>
                <div className="mt-4 space-y-2 text-xs">
                  {((payload?.logs as Array<{
                    id: string;
                    action: string;
                    entityType: string;
                    entityId?: string;
                    createdAt: string;
                    actor?: { email: string; role: string } | null;
                  }>) ?? []).map((l) => (
                    <div
                      key={l.id}
                      className="flex items-center justify-between rounded-xl border border-[#F2E5D7] bg-[#FFF9F2] p-3"
                    >
                      <div>
                        <span className="font-mono font-bold text-[#2B2118]">{l.action}</span>{' '}
                        <span className="text-[#6E5D52]">
                          on {l.entityType} ({l.entityId || '-'})
                        </span>
                      </div>
                      <div className="text-[#6E5D52]">
                        {l.actor?.email || 'System'} · {new Date(l.createdAt).toLocaleString('en-IN')}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
