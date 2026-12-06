import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, Home, LifeBuoy, LogOut, Menu, ShieldAlert, Sparkles, User as UserIcon, X } from 'lucide-react';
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
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <Link to="/" onClick={() => setMobileOpen(false)} className="flex min-w-0 items-center gap-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FFD7C4] to-[#EAE4F7] shadow-sm sm:h-10 sm:w-10">
            <Sparkles className="h-4 w-4 text-[#2B2118] sm:h-5 sm:w-5" />
          </span>
          <div className="flex items-center truncate">
            <span className="font-display text-lg font-bold tracking-tight text-[#2B2118] sm:text-xl">
              JUSTBRB
            </span>
          </div>
        </Link>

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

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <span className="hidden items-center rounded-full border border-[#EADBC9] bg-[#FFF9F2] px-2.5 py-1 text-xs font-semibold text-[#6E5D52] sm:inline-flex">
            ₹ INR
          </span>
          {user ? (
            <div className="flex items-center gap-2">
              {(user.role === 'ADMIN' || user.role === 'SUPER_ADMIN') && (
                <Link
                  to="/parkerdays"
                  className="hidden rounded-xl bg-[#2B2118] px-3 py-1.5 text-xs font-semibold text-white sm:inline-block"
                >
                  Admin
                </Link>
              )}
              <Link
                to="/profile"
                className="flex items-center gap-1.5 rounded-full border border-[#EADBC9] bg-white px-2.5 py-1.5 text-xs font-medium text-[#2B2118] shadow-xs transition hover:border-[#F4845F] sm:px-3 sm:text-sm"
              >
                <UserIcon className="h-4 w-4 shrink-0 text-[#8B72BE]" />
                <span className="max-w-[72px] truncate sm:max-w-[110px]">
                  {user.fullName.split(' ')[0]}
                </span>
              </Link>
              <button
                onClick={handleLogout}
                title="Sign out"
                className="hidden rounded-full p-2 text-[#6E5D52] transition hover:bg-[#FFEFE6] hover:text-[#2B2118] md:inline-flex"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <Link
                to="/login"
                className="rounded-full px-3 py-1.5 text-xs font-semibold text-[#2B2118] transition hover:bg-[#FFEFE6] sm:px-4 sm:py-2 sm:text-sm"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="rounded-full bg-[#F4845F] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#E56B45] sm:px-4 sm:py-2 sm:text-sm"
              >
                Join
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle navigation menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#EADBC9] bg-white text-[#2B2118] md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile slide-down drawer */}
      {mobileOpen && (
        <div className="border-t border-[#F2E5D7] bg-[#FFFDF9] px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1.5 text-sm font-medium text-[#2B2118]">
            <Link
              to="/explore"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 rounded-xl px-3 py-2.5 hover:bg-[#FFEFE6]/60"
            >
              <Home className="h-4 w-4 text-[#F4845F]" /> Explore Stays
            </Link>
            {user && (
              <>
                <Link
                  to="/trips"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-2.5 hover:bg-[#FFEFE6]/60"
                >
                  Trips
                </Link>
                <Link
                  to="/wishlists"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2.5 hover:bg-[#FFEFE6]/60"
                >
                  <Heart className="h-4 w-4 text-[#E56B45]" /> Wishlist
                </Link>
                <Link
                  to="/messages"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-2.5 hover:bg-[#FFEFE6]/60"
                >
                  Messages
                </Link>
                <Link
                  to="/support"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2.5 hover:bg-[#FFEFE6]/60"
                >
                  <LifeBuoy className="h-4 w-4 text-[#8B72BE]" /> Support
                </Link>
              </>
            )}
            <Link
              to={
                user?.isHost || user?.role === 'HOST' || user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN'
                  ? '/host/dashboard'
                  : '/become-a-host'
              }
              onClick={() => setMobileOpen(false)}
              className="rounded-xl bg-[#EAE4F7]/70 px-3 py-2.5 font-semibold text-[#5C4491]"
            >
              {user?.isHost || user?.role === 'HOST' || user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN'
                ? 'Host Studio'
                : 'Become a Host'}
            </Link>
            <Link
              to="/become-a-host/create"
              onClick={() => setMobileOpen(false)}
              className="rounded-xl bg-[#FFEFE6]/70 px-3 py-2.5 font-semibold text-[#B84E29]"
            >
              List your property
            </Link>
            {(user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN') && (
              <Link
                to="/parkerdays"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 rounded-xl bg-[#2B2118] px-3 py-2.5 font-semibold text-white"
              >
                <ShieldAlert className="h-4 w-4 text-[#FFD7C4]" /> Admin (/parkerdays)
              </Link>
            )}
            {user && (
              <button
                onClick={handleLogout}
                className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-red-700 hover:bg-red-50"
              >
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
