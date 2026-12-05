import { Link, useNavigate } from 'react-router-dom';
import { Heart, Home, LifeBuoy, LogOut, Sparkles, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#F2E5D7] bg-[#FFFDF9]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FFD7C4] to-[#EAE4F7] shadow-sm">
            <Sparkles className="h-5 w-5 text-[#2B2118]" />
          </span>
          <div>
            <span className="font-display text-xl font-bold tracking-tight text-[#2B2118]">
              JUSTBRB
            </span>
            <span className="ml-2 hidden rounded-full bg-[#FFEFE6] px-2 py-0.5 text-[11px] font-semibold text-[#C85A32] sm:inline-block">
              INR Stays
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-medium text-[#6E5D52] md:flex">
          <Link to="/search" className="transition hover:text-[#2B2118]">
            Explore Stays
          </Link>
          {user && (
            <>
              <Link to="/trips" className="transition hover:text-[#2B2118]">
                Trips
              </Link>
              <Link to="/wishlist" className="flex items-center gap-1 transition hover:text-[#2B2118]">
                <Heart className="h-4 w-4 text-[#E56B45]" /> Wishlist
              </Link>
              <Link to="/support" className="flex items-center gap-1 transition hover:text-[#2B2118]">
                <LifeBuoy className="h-4 w-4 text-[#8B72BE]" /> Support
              </Link>
            </>
          )}
          {user?.role === 'HOST' || user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN' ? (
            <Link
              to="/host/dashboard"
              className="rounded-full bg-[#EAE4F7] px-3.5 py-1.5 font-semibold text-[#5C4491] transition hover:bg-[#D5C8F2]"
            >
              Host Studio
            </Link>
          ) : (
            <Link
              to="/host/onboarding"
              className="rounded-full bg-[#FFEFE6] px-3.5 py-1.5 font-semibold text-[#B84E29] transition hover:bg-[#FFD7C4]"
            >
              Become a Host
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-3">
          {user ? (
            <div className="flex items-center gap-2.5">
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
                className="flex items-center gap-2 rounded-full border border-[#EADBC9] bg-white px-3 py-1.5 text-sm font-medium text-[#2B2118] shadow-xs transition hover:border-[#F4845F]"
              >
                <UserIcon className="h-4 w-4 text-[#8B72BE]" />
                <span className="max-w-[110px] truncate">{user.fullName.split(' ')[0]}</span>
              </Link>
              <button
                onClick={handleLogout}
                title="Sign out"
                className="rounded-full p-2 text-[#6E5D52] transition hover:bg-[#FFEFE6] hover:text-[#2B2118]"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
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
            </div>
          )}
        </div>
      </div>

      {/* Mobile quick bar */}
      <div className="flex items-center justify-around border-t border-[#F2E5D7] bg-[#FFFDF9] py-2 text-xs text-[#6E5D52] md:hidden">
        <Link to="/search" className="flex items-center gap-1">
          <Home className="h-3.5 w-3.5" /> Explore
        </Link>
        {user && (
          <>
            <Link to="/trips">Trips</Link>
            <Link to="/wishlist">Wishlist</Link>
          </>
        )}
        <Link to={user?.role === 'HOST' ? '/host/dashboard' : '/host/onboarding'}>
          {user?.role === 'HOST' ? 'Host Studio' : 'Host'}
        </Link>
      </div>
    </header>
  );
}
