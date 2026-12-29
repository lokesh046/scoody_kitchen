import { HideWhenHidden, HideVetWhenHidden, FlagRouteGate } from './components/HideWhenHidden';
import { useEffect, useState, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, useNavigate, useLocation, useParams, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/auth';
import { refreshToken } from './api/client';
import { Loader2 } from 'lucide-react';
import { useCartStore } from './store/cart';
import { RequireAuth } from './components/RequireAuth';
import { ChatbotWidget } from './components/ChatbotWidget';
// Lazy: pulls in libphonenumber-js (~100KB+ min), only needed once a user is actually
// logged in with an unverified phone, not on every anonymous page view (home/shop/blog/etc).
const PhoneVerificationGate = lazy(() => import('./components/PhoneVerificationGate').then((m) => ({ default: m.PhoneVerificationGate })));
import { ScrollToTop } from './components/ScrollToTop';
import { ChunkErrorBoundary } from './components/ChunkErrorBoundary';
import { VersionUpdateToast } from './components/VersionUpdateToast';

// Route-level code splitting via React.lazy
const HomePage = lazy(() => import('./features/home/HomePage'));
const ShopPage = lazy(() => import('./features/shop/ShopPage'));
const AuthPage = lazy(() => import('./features/auth/AuthPage').then((m) => ({ default: m.AuthPage })));
const VerifyCallback = lazy(() => import('./features/auth/VerifyCallback').then((m) => ({ default: m.VerifyCallback })));
const ProductDetailPage = lazy(() => import('./features/products/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage })));
const CheckoutPage = lazy(() => import('./features/checkout/CheckoutPage').then((m) => ({ default: m.CheckoutPage })));
const OrdersPage = lazy(() => import('./features/orders/OrdersPage').then((m) => ({ default: m.OrdersPage })));
const PetsPage = lazy(() => import('./features/pets/PetsPage').then((m) => ({ default: m.PetsPage })));
const PetsLandingPage = lazy(() => import('./features/pets/PetsLandingPage').then((m) => ({ default: m.PetsLandingPage })));
const ConsultationsPage = lazy(() => import('./features/consultations/ConsultationsPage').then((m) => ({ default: m.ConsultationsPage })));
const VetLandingPage = lazy(() => import('./features/consultations/VetLandingPage').then((m) => ({ default: m.VetLandingPage })));
const RecipeCalculatorPage = lazy(() => import('./features/calculator/RecipeCalculatorPage').then((m) => ({ default: m.RecipeCalculatorPage })));
const VideoCallPage = lazy(() => import('./features/consultations/VideoCallPage').then((m) => ({ default: m.VideoCallPage })));
const AssistantPage = lazy(() => import('./features/chatbot/AssistantPage').then((m) => ({ default: m.AssistantPage })));
const AdminDashboard = lazy(() => import('./features/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard })));
const AdminDoctorsPage = lazy(() => import('./features/admin/AdminDoctorsPage').then((m) => ({ default: m.AdminDoctorsPage })));
const AdminOrdersPage = lazy(() => import('./features/admin/AdminOrdersPage'));
const AdminSupportPage = lazy(() => import('./features/admin/AdminSupportPage'));
const AdminVaccineRulesPage = lazy(() => import('./features/admin/AdminVaccineRulesPage'));
const SupportPage = lazy(() => import('./features/support/SupportPage'));
const SupportTicketPage = lazy(() => import('./features/support/SupportTicketPage'));
const DoctorDashboard = lazy(() => import('./features/doctor/DoctorDashboard').then((m) => ({ default: m.DoctorDashboard })));
const ProfilePage = lazy(() => import('./features/profile/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const ApplyDoctorPage = lazy(() => import('./features/consultations/ApplyDoctorPage'));
const InsuranceApplyPage = lazy(() => import('./features/insurance/InsuranceApplyPage'));
const ContactPage = lazy(() => import('./features/contact/ContactPage'));
const OnboardingPage = lazy(() => import('./features/onboarding/OnboardingPage').then((m) => ({ default: m.OnboardingPage })));
const BlogListPage = lazy(() => import('./features/blog/BlogListPage').then((m) => ({ default: m.BlogListPage })));
const BlogPostPage = lazy(() => import('./features/blog/BlogPostPage').then((m) => ({ default: m.BlogPostPage })));
const PrivacyPolicyPage = lazy(() => import('./features/legal/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage })));
const TermsPage = lazy(() => import('./features/legal/TermsPage').then((m) => ({ default: m.TermsPage })));
const DeleteAccountPage = lazy(() => import('./features/legal/DeleteAccountPage').then((m) => ({ default: m.DeleteAccountPage })));
const NotFoundPage = lazy(() => import('./components/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));
const DownloadAppPage = lazy(() => import('./components/DownloadAppPage').then((m) => ({ default: m.DownloadAppPage })));

// The dark landing pages. Their loading screens must be dark too, or every visit flashes a
// cream screen before the dark hero. Keep this list in sync with the inline script in index.html.
const DARK_LANDING_PATHS = new Set(['/', '/pets', '/consultations', '/recipe-calculator']);
const isDarkLandingPath = () =>
  typeof window !== 'undefined' &&
  DARK_LANDING_PATHS.has(window.location.pathname.replace(/\/+$/, '') || '/');

// index.html marks the page `dark-landing` on first load so the body is dark before React draws
// anything; this keeps that mark correct as the visitor navigates between dark and light pages.
function DarkLandingBackground() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.documentElement.classList.toggle(
      'dark-landing',
      DARK_LANDING_PATHS.has(pathname.replace(/\/+$/, '') || '/'),
    );
  }, [pathname]);
  return null;
}

function RouteLoadingFallback() {
  const dark = isDarkLandingPath();
  return (
    <div className={`${dark ? 'min-h-screen bg-midnight' : 'min-h-[60vh] bg-paper'} flex items-center justify-center`}>
      <div className="text-center space-y-3">
        <Loader2 className="w-8 h-8 text-turmeric animate-spin mx-auto" />
        <p className={`font-mono text-[9px] uppercase tracking-wider font-bold ${dark ? 'text-turmeric' : 'text-herb'}`}>
          Loading Hearth & One... 🐾
        </p>
      </div>
    </div>
  );
}

function AuthEventListener() {
  const navigate = useNavigate();
  const clearAuth = useAuthStore((state) => state.clearAuth);
  const user = useAuthStore((state) => state.user);
  const loadCart = useCartStore((state) => state.loadCart);
  const clearCart = useCartStore((state) => state.clear);

  useEffect(() => {
    if (user) {
      loadCart();
    } else {
      clearCart();
    }
  }, [user, loadCart, clearCart]);

  useEffect(() => {
    const handleAuthExpired = () => {
      clearAuth();
      clearCart();
      navigate('/login', { replace: true });
    };

    window.addEventListener('auth-expired', handleAuthExpired);
    return () => {
      window.removeEventListener('auth-expired', handleAuthExpired);
    };
  }, [clearAuth, clearCart, navigate]);

  // Logging out only clears this tab's own state. The `storage` event fires automatically in
  // every OTHER open tab (never the one that made the change) the moment clearAuth() removes
  // `scooby_logged_in`, so they can follow suit instead of staying signed in until something
  // else happens to fail.
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== 'scooby_logged_in' || event.newValue !== null) return;
      if (!useAuthStore.getState().user) return; // this tab wasn't signed in anyway
      clearAuth();
      clearCart();
      navigate('/login', { replace: true });
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [clearAuth, clearCart, navigate]);

  return null;
}

function SessionProvider({ children }: { children: React.ReactNode }) {
  const { setAuth, clearAuth } = useAuthStore();
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    const initSession = async () => {
      try {
        const wasLoggedIn = localStorage.getItem('scooby_logged_in') === 'true';
        
        if (!wasLoggedIn) {
          // Guest user - resolve instantly with zero backend calls
          setIsInitializing(false);
          return;
        }

        try {
          // Logged-in user - fetch new token and user profile (shared/deduplicated to prevent race conditions)
          await refreshToken();
        } catch (refreshErr) {
          // Refresh expired or invalid - clear auth
          clearAuth();
        }
      } catch (err) {
        clearAuth();
      } finally {
        setIsInitializing(false);
      }
    };
    initSession();
  }, [setAuth, clearAuth]);

  if (isInitializing) {
    const dark = isDarkLandingPath();
    return (
      <div className={`min-h-screen ${dark ? 'bg-midnight' : 'bg-paper'} flex items-center justify-center`}>
        <div className="text-center space-y-4">
          <Loader2 className="w-8 h-8 text-turmeric animate-spin mx-auto" />
          <p className={`font-mono text-[10px] uppercase tracking-wider font-bold ${dark ? 'text-turmeric' : 'text-herb'}`}>
            Verifying secure session ledger...
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

// React Query Wrapper
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 5000,
    },
  },
});

import { WebSocketNotificationListener } from './components/WebSocketNotificationListener';

function DoctorConsultationRedirect() {
  const { id } = useParams();
  return <Navigate to={`/doctor/dashboard?consultationId=${id}`} replace />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ScrollToTop />
        <SessionProvider>
          <AuthEventListener />
          <DarkLandingBackground />
          <WebSocketNotificationListener />
          <Suspense fallback={null}>
            <PhoneVerificationGate />
          </Suspense>
          <ChunkErrorBoundary>
          <Suspense fallback={<RouteLoadingFallback />}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/shop" element={<HideWhenHidden flag="shop_checkout"><ShopPage /></HideWhenHidden>} />
              <Route path="/shop/app" element={<ShopPage />} />
              <Route path="/recipe-calculator" element={<HideWhenHidden flag="shop_calorie_counter"><RecipeCalculatorPage /></HideWhenHidden>} />
              <Route path="/login" element={<AuthPage />} />
              <Route path="/auth/verify" element={<VerifyCallback />} />
              <Route path="/auth/magic-link/verify" element={<VerifyCallback />} />
              <Route path="/profile" element={<RequireAuth><ProfilePage /></RequireAuth>} />
              <Route path="/product/:id" element={<ProductDetailPage />} />
              <Route path="/checkout" element={<RequireAuth><CheckoutPage /></RequireAuth>} />
              <Route path="/orders" element={<RequireAuth><OrdersPage /></RequireAuth>} />
              <Route path="/pets" element={<HideWhenHidden flag="pets_know_your_pet"><PetsLandingPage /></HideWhenHidden>} />
              <Route path="/pets/app" element={<RequireAuth><PetsPage /></RequireAuth>} />
              <Route path="/consultations" element={<HideVetWhenHidden><VetLandingPage /></HideVetWhenHidden>} />
              <Route path="/consultations/app" element={<RequireAuth><ConsultationsPage /></RequireAuth>} />
              <Route path="/consultations/:id" element={<RequireAuth><ConsultationsPage /></RequireAuth>} />
              <Route path="/consultations/:id/call" element={<RequireAuth><VideoCallPage /></RequireAuth>} />
              <Route path="/consultations/room/:id" element={<RequireAuth><VideoCallPage /></RequireAuth>} />
              <Route path="/apply-doctor" element={<RequireAuth><HideWhenHidden flag="doctor_apply"><ApplyDoctorPage /></HideWhenHidden></RequireAuth>} />
              <Route path="/insurance/apply" element={<RequireAuth><HideWhenHidden flag="pet_insurance_apply"><InsuranceApplyPage /></HideWhenHidden></RequireAuth>} />
              <Route path="/onboarding" element={<OnboardingPage />} />
              <Route path="/blog" element={<FlagRouteGate flag="journal" name="Journal" activeTab="blog"><BlogListPage /></FlagRouteGate>} />
              <Route path="/blog/:slug" element={<FlagRouteGate flag="journal" name="Journal" activeTab="blog"><BlogPostPage /></FlagRouteGate>} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/privacy" element={<PrivacyPolicyPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/delete-account" element={<DeleteAccountPage />} />
              <Route path="/download" element={<DownloadAppPage />} />
              <Route path="/assistant" element={<RequireAuth><AssistantPage /></RequireAuth>} />
              <Route path="/support" element={<RequireAuth><SupportPage /></RequireAuth>} />
              <Route path="/support/:ticketId" element={<RequireAuth><SupportTicketPage /></RequireAuth>} />
              <Route path="/admin" element={<RequireAuth adminOnly={true}><AdminDashboard /></RequireAuth>} />
              <Route path="/admin/doctors" element={<RequireAuth adminOnly={true}><AdminDoctorsPage /></RequireAuth>} />
              <Route path="/admin/orders" element={<RequireAuth adminOnly={true}><AdminOrdersPage /></RequireAuth>} />
              <Route path="/admin/support" element={<RequireAuth adminOnly={true}><AdminSupportPage /></RequireAuth>} />
              <Route path="/admin/vaccine-rules" element={<RequireAuth adminOnly={true}><AdminVaccineRulesPage /></RequireAuth>} />
              <Route path="/doctor" element={<RequireAuth doctorOnly={true}><DoctorDashboard /></RequireAuth>} />
              <Route path="/doctor/dashboard" element={<RequireAuth doctorOnly={true}><DoctorDashboard /></RequireAuth>} />
              {/* Notification/email deep-links send "/doctor/consultations/:id" (the
                  mobile app has a real screen for that path); the web dashboard has no
                  matching page, only the Consultation Ledger modal on /doctor/dashboard,
                  so forward there with the id as a query param it already reads. */}
              <Route path="/doctor/consultations/:id" element={<RequireAuth doctorOnly={true}><DoctorConsultationRedirect /></RequireAuth>} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
          </ChunkErrorBoundary>
          <ChatbotWidget />
          <VersionUpdateToast />
        </SessionProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
