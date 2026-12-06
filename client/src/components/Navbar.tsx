import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, Home, LifeBuoy, LogOut, Menu, MessageSquare, ShieldAlert, Sparkles, User as UserIcon, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    setMobileOpen(false);
    await logout();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#F2E5D7] bg-[#FFFDF9]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6 lg:px-10">
        <Link to="/" onClick={() => setMobileOpen(false)} className="inline-flex items-center gap-3 select-none" aria-label="JUSTBRB Home">
          <svg width="38" height="36" viewBox="0 0 120 110" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M42 22 L72 12 L72 96 L32 96 C16 96 8 85 6 72 L18 69 C19 77 24 83 33 83 L42 83 Z" fill="#1F1916" />
            <path d="M68 12 L84 12 C102 12 112 22 112 36 C112 45 106 52 98 55 C108 58 115 66 115 76 C115 90 103 96 85 96 L68 96 L68 83 L84 83 C95 83 101 79 101 72 C101 65 95 61 84 61 L68 61 L68 49 L82 49 C92 49 98 45 98 38 C98 31 92 25 82 25 L68 25 Z" fill="#1F1916" />
            <path d="M51 34 L62 30.5 L62 46 L51 46 Z" fill="#C97353" />
            <path d="M44 96 L44 68 C44 60 50 54 57 54 C64 54 70 60 70 68 L70 96 Z" fill="#FAF5EE" />
            <path d="M48 96 L48 69 C48 63 52 59 57 59 C62 59 66 63 66 69 L66 96 Z" fill="#C97353" />
            <circle cx="61.5" cy="78" r="2.2" fill="#1F1916" />
          </svg>
          <span className="font-sans text-xl font-extrabold tracking-tight text-[#1F1916]">
            JUSTBRB
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-6 text-sm font-medium text-[#6E5D52] md:flex">
          <Link to="/explore" className="transition hover:text-[#2B2118]">
            Explore Stays
          </Link>
          {user && (
            <>
              <Link to="/trips" className="transition hover:text-[#2B2118]">
                Trips
              </Link>
              <Link to="/wishlists" className="flex items-center gap-1 transition hover:text-[#2B2118]">
                <Heart className="h-4 w-4 text-[#E56B45]" /> Wishlist
              </Link>
              <Link to="/messages" className="transition hover:text-[#2B2118]">
                Messages
              </Link>
              <Link to="/support" className="flex items-center gap-1 transition hover:text-[#2B2118]">
                <LifeBuoy className="h-4 w-4 text-[#8B72BE]" /> Support
              </Link>
            </>
          )}
          {user?.isHost || user?.role === 'HOST' || user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN' ? (
            <div className="flex items-center gap-2">
              <Link
                to="/become-a-host/create"
                className="rounded-full bg-[#FFEFE6] px-3.5 py-1.5 font-semibold text-[#B84E29] transition hover:bg-[#FFD7C4]"
              >
                + List Property
              </Link>
              <Link
                to="/host/dashboard"
                className="rounded-full bg-[#EAE4F7] px-3.5 py-1.5 font-semibold text-[#5C4491] transition hover:bg-[#D5C8F2]"
              >
                Host Studio
              </Link>
            </div>
          ) : (
            <Link
              to="/become-a-host"
              className="rounded-full bg-[#FFEFE6] px-3.5 py-1.5 font-semibold text-[#B84E29] transition hover:bg-[#FFD7C4]"
            >
              Become a Host
            </Link>
          )}
        </nav>

        {/* Desktop Right Auth + Mobile Hamburger */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <span className="hidden items-center rounded-full border border-[#EADBC9] bg-[#FFF9F2] px-2.5 py-1 text-xs font-semibold text-[#6E5D52] md:inline-flex">
            ₹ INR
          </span>

          <div className="hidden items-center gap-2 md:flex">
            {user ? (
              <>
                {(user.role === 'ADMIN' || user.role === 'SUPER_ADMIN') && (
                  <Link
                    to="/parkerdays"
                    className="rounded-xl bg-[#2B2118] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Admin
                  </Link>
                )}
                <Link
                  to="/profile"
                  className="flex items-center gap-1.5 rounded-full border border-[#EADBC9] bg-white px-3 py-1.5 text-sm font-medium text-[#2B2118] shadow-xs transition hover:border-[#F4845F]"
                >
                  <UserIcon className="h-4 w-4 shrink-0 text-[#8B72BE]" />
                  <span className="max-w-[110px] truncate">{user.fullName.split(' ')[0]}</span>
                </Link>
                <button
                  onClick={handleLogout}
                  title="Sign out"
                  className="rounded-full p-2 text-[#6E5D52] transition hover:bg-[#FFEFE6] hover:text-[#2B2118]"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-full px-4 py-2 text-sm font-semibold text-[#2B2118] transition hover:bg-[#FFEFE6]"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="rounded-full bg-[#F4845F] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#E56B45]"
                >
                  Join JUSTBRB
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[#EADBC9] bg-white text-[#2B2118] md:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs md:hidden">
          <div className="flex h-full w-80 max-w-[85vw] flex-col bg-[#FFFDF9] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#F2E5D7] pb-4">
              <div className="flex items-center gap-2">
                <span className="font-display text-xl font-bold text-[#2B2118]">JUSTBRB</span>
                <span className="rounded-full border border-[#EADBC9] bg-[#FFF9F2] px-2 py-0.5 text-[11px] font-semibold text-[#6E5D52]">
                  ₹ INR
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#EADBC9] bg-white text-[#2B2118]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex flex-1 flex-col gap-1.5 overflow-y-auto text-sm font-medium text-[#2B2118]">
              <Link
                to="/explore"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center gap-3 rounded-2xl px-3.5 py-2.5 hover:bg-[#FFEFE6]/60"
              >
                <Home className="h-4 w-4 text-[#F4845F]" /> Explore Stays
              </Link>
              <Link
                to="/become-a-host"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center gap-3 rounded-2xl bg-[#FFEFE6]/70 px-3.5 py-2.5 font-semibold text-[#B84E29]"
              >
                <Sparkles className="h-4 w-4" /> Become a Host
              </Link>
              {user ? (
                <>
                  <Link
                    to="/trips"
                    onClick={() => setMobileOpen(false)}
                    className="flex min-h-[44px] items-center gap-3 rounded-2xl px-3.5 py-2.5 hover:bg-[#FFEFE6]/60"
                  >
                    Trips
                  </Link>
                  <Link
                    to="/wishlists"
                    onClick={() => setMobileOpen(false)}
                    className="flex min-h-[44px] items-center gap-3 rounded-2xl px-3.5 py-2.5 hover:bg-[#FFEFE6]/60"
                  >
                    <Heart className="h-4 w-4 text-[#E56B45]" /> Wishlists
                  </Link>
                  <Link
                    to="/messages"
                    onClick={() => setMobileOpen(false)}
                    className="flex min-h-[44px] items-center gap-3 rounded-2xl px-3.5 py-2.5 hover:bg-[#FFEFE6]/60"
                  >
                    <MessageSquare className="h-4 w-4 text-[#8B72BE]" /> Messages
                  </Link>
                  <Link
                    to="/support"
                    onClick={() => setMobileOpen(false)}
                    className="flex min-h-[44px] items-center gap-3 rounded-2xl px-3.5 py-2.5 hover:bg-[#FFEFE6]/60"
                  >
                    <LifeBuoy className="h-4 w-4 text-[#8B72BE]" /> Support
                  </Link>
                  <Link
                    to="/host/dashboard"
                    onClick={() => setMobileOpen(false)}
                    className="flex min-h-[44px] items-center gap-3 rounded-2xl bg-[#EAE4F7]/70 px-3.5 py-2.5 font-semibold text-[#5C4491]"
                  >
                    Host Studio
                  </Link>
                  <Link
                    to="/profile"
                    onClick={() => setMobileOpen(false)}
                    className="flex min-h-[44px] items-center gap-3 rounded-2xl px-3.5 py-2.5 hover:bg-[#FFEFE6]/60"
                  >
                    <UserIcon className="h-4 w-4 text-[#8B72BE]" /> Profile ({user.fullName.split(' ')[0]})
                  </Link>
                  {(user.role === 'ADMIN' || user.role === 'SUPER_ADMIN') && (
                    <Link
                      to="/parkerdays"
                      onClick={() => setMobileOpen(false)}
                      className="flex min-h-[44px] items-center gap-3 rounded-2xl bg-[#2B2118] px-3.5 py-2.5 font-semibold text-white"
                    >
                      <ShieldAlert className="h-4 w-4 text-[#FFD7C4]" /> Admin (/parkerdays)
                    </Link>
                  )}
                  <button
                    onClick={handleLogout}
                    className="mt-2 flex min-h-[44px] items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left text-red-700 hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4" /> Sign out
                  </button>
                </>
              ) : (
                <div className="mt-4 flex flex-col gap-2 border-t border-[#F2E5D7] pt-4">
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="flex min-h-[44px] items-center justify-center rounded-2xl border border-[#EADBC9] bg-white font-semibold"
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="flex min-h-[44px] items-center justify-center rounded-2xl bg-[#F4845F] font-bold text-white"
                  >
                    Join JUSTBRB
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
