import { Link, useLocation } from 'react-router-dom';
import { Briefcase, Compass, Heart, Home, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function MobileBottomNav() {
  const location = useLocation();
  const { user } = useAuth();

  // Hide on admin routes and property detail (which has its own sticky Reserve bar)
  if (
    location.pathname.startsWith('/parkerdays') ||
    location.pathname.startsWith('/admin') ||
    location.pathname.startsWith('/stays/') ||
    location.pathname.startsWith('/properties/')
  ) {
    return null;
  }

  const items = [
    { to: '/explore', label: 'Explore', icon: Compass },
    { to: '/wishlists', label: 'Wishlists', icon: Heart },
    { to: '/trips', label: 'Trips', icon: Briefcase },
    {
      to: user?.isHost || user?.role === 'HOST' ? '/host/dashboard' : '/become-a-host',
      label: 'Host',
      icon: Home,
    },
    { to: user ? '/profile' : '/login', label: 'Profile', icon: User },
  ];

  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-[#EADBC9] bg-[#FFFDF9]/95 backdrop-blur-md md:hidden">
      <div className="grid grid-cols-5">
        {items.map((item) => {
          const Icon = item.icon;
          const active =
            location.pathname === item.to ||
            (item.to === '/explore' && location.pathname === '/');
          return (
            <Link
              key={item.label}
              to={item.to}
              className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition ${
                active ? 'text-[#E56B45]' : 'text-[#6E5D52]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
