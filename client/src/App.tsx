import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { HomePage } from './pages/HomePage';
import { SearchPage } from './pages/SearchPage';
import { PropertyDetailPage } from './pages/PropertyDetailPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { TripsPage } from './pages/TripsPage';
import { WishlistPage } from './pages/WishlistPage';
import { ProfilePage } from './pages/ProfilePage';
import { SupportPage } from './pages/SupportPage';
import { HostOnboardingPage } from './pages/HostOnboardingPage';
import { HostDashboardPage } from './pages/HostDashboardPage';
import { BecomeAHostPage } from './pages/BecomeAHostPage';
import { BecomeAHostWizardPage } from './pages/BecomeAHostWizardPage';
import { MessagesPage } from './pages/MessagesPage';
import { GuestCheckInPage } from './pages/GuestCheckInPage';
import { TripGuidePage } from './pages/TripGuidePage';
import { ReportDamagePage } from './pages/ReportDamagePage';
import { LegalPage } from './pages/LegalPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="p-10 text-center text-sm">Loading...</div>;
  if (!user) {
    return (
      <Navigate
        to={`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`}
        replace
      />
    );
  }
  return <>{children}</>;
}

function Layout({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const isAdminRoute =
    location.pathname.startsWith('/parkerdays') || location.pathname.startsWith('/admin');
  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden">
      {!isAdminRoute && <Navbar />}
      <main className="flex-1 pb-20 md:pb-0">{children}</main>
      {!isAdminRoute && <MobileBottomNav />}
      {!isAdminRoute && (
        <footer className="border-t border-[#EADBC9] bg-[#FFFDF9] py-8 pb-24 text-center text-xs text-[#6E5D52] md:pb-8">
          <p className="font-display text-sm font-semibold text-[#2B2118]">JUSTBRB</p>
          <p className="mt-1">
            Warm Pastel Curated Stays Across India · All prices in INR (₹) · 256-bit Encrypted Checkout
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-4 font-semibold text-[#1F1916]">
            <a href="/terms" className="hover:underline">Terms</a>
            <a href="/privacy" className="hover:underline">Privacy (DPDP)</a>
            <a href="/payments-terms" className="hover:underline">Payments &amp; Escrow</a>
            <a href="/cancellation-policy" className="hover:underline">Cancellation Policy</a>
          </div>
        </footer>
      )}
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/explore" element={<SearchPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/stays/:id" element={<PropertyDetailPage />} />
            <Route path="/properties/:idOrSlug" element={<PropertyDetailPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route
              path="/trips"
              element={
                <RequireAuth>
                  <TripsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/trips/:id/checkin"
              element={
                <RequireAuth>
                  <GuestCheckInPage />
                </RequireAuth>
              }
            />
            <Route
              path="/trips/:id/guide"
              element={
                <RequireAuth>
                  <TripGuidePage />
                </RequireAuth>
              }
            />
            <Route
              path="/trips/:id/report-damage"
              element={
                <RequireAuth>
                  <ReportDamagePage />
                </RequireAuth>
              }
            />
            <Route
              path="/wishlists"
              element={
                <RequireAuth>
                  <WishlistPage />
                </RequireAuth>
              }
            />
            <Route
              path="/wishlist"
              element={
                <RequireAuth>
                  <WishlistPage />
                </RequireAuth>
              }
            />
            <Route
              path="/messages"
              element={
                <RequireAuth>
                  <MessagesPage />
                </RequireAuth>
              }
            />
            <Route
              path="/messages/:conversationId"
              element={
                <RequireAuth>
                  <MessagesPage />
                </RequireAuth>
              }
            />
            <Route
              path="/profile"
              element={
                <RequireAuth>
                  <ProfilePage />
                </RequireAuth>
              }
            />
            <Route
              path="/support"
              element={
                <RequireAuth>
                  <SupportPage />
                </RequireAuth>
              }
            />

            <Route path="/become-a-host" element={<BecomeAHostPage />} />
            <Route
              path="/become-a-host/create"
              element={
                <RequireAuth>
                  <BecomeAHostWizardPage />
                </RequireAuth>
              }
            />
            <Route path="/host/onboarding" element={<HostOnboardingPage />} />
            <Route
              path="/host/dashboard"
              element={
                <RequireAuth>
                  <HostDashboardPage />
                </RequireAuth>
              }
            />
            <Route
              path="/host/earnings"
              element={
                <RequireAuth>
                  <HostDashboardPage initialTab="payouts" />
                </RequireAuth>
              }
            />

            <Route path="/terms" element={<LegalPage type="terms" />} />
            <Route path="/privacy" element={<LegalPage type="privacy" />} />
            <Route path="/payments-terms" element={<LegalPage type="payments" />} />
            <Route path="/cancellation-policy" element={<LegalPage type="cancellation" />} />

            <Route path="/parkerdays/login" element={<AdminLoginPage />} />
            <Route path="/parkerdays" element={<AdminDashboardPage />} />
            <Route path="/admin" element={<AdminDashboardPage />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
