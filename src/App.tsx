import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { ScrollTrigger } from 'gsap/all';
import { ensureGsapPlugins } from './utils/gsapSetup';
import { SiteDataProvider } from './context/SiteDataContext';
import { AdminAuthProvider } from './admin/AdminAuthContext';
import { WhatsAppProvider } from './components/WhatsAppWidget';
import { IntroProvider } from './components/IntroReveal';
import { ScrollToTop } from './components/ScrollToTop';
import { Navbar, NavbarBridgeProvider } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { AdminLayout } from './admin/AdminLayout';

const PropertiesPage = lazy(() =>
  import('./pages/PropertiesPage').then((m) => ({ default: m.PropertiesPage }))
);
const LocationsPage = lazy(() =>
  import('./pages/LocationsPage').then((m) => ({ default: m.LocationsPage }))
);
const PropertyDetailPage = lazy(() =>
  import('./pages/PropertyDetailPage').then((m) => ({ default: m.PropertyDetailPage }))
);
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const ContactPage = lazy(() =>
  import('./pages/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const JoinPage = lazy(() =>
  import('./pages/JoinPage').then((m) => ({ default: m.JoinPage }))
);
const LandDevelopmentPage = lazy(() =>
  import('./pages/LandDevelopmentPage').then((m) => ({ default: m.LandDevelopmentPage }))
);
const GalleryPage = lazy(() =>
  import('./pages/GalleryPage').then((m) => ({ default: m.GalleryPage }))
);

// Lazy-loaded Admin Portal modules
const AdminLoginPage = lazy(() =>
  import('./pages/admin/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const AdminPropertiesPage = lazy(() =>
  import('./pages/admin/AdminPropertiesPage').then((m) => ({ default: m.AdminPropertiesPage }))
);
const AdminPropertyFormPage = lazy(() =>
  import('./pages/admin/AdminPropertyFormPage').then((m) => ({ default: m.AdminPropertyFormPage }))
);
const AdminPlotsPage = lazy(() =>
  import('./pages/admin/AdminPlotsPage').then((m) => ({ default: m.AdminPlotsPage }))
);
const AdminEnquiriesPage = lazy(() =>
  import('./pages/admin/AdminEnquiriesPage').then((m) => ({ default: m.AdminEnquiriesPage }))
);
const AdminSiteVisitsPage = lazy(() =>
  import('./pages/admin/AdminSiteVisitsPage').then((m) => ({ default: m.AdminSiteVisitsPage }))
);
const AdminTestimonialsPage = lazy(() =>
  import('./pages/admin/AdminTestimonialsPage').then((m) => ({ default: m.AdminTestimonialsPage }))
);
const AdminWebsiteContentPage = lazy(() =>
  import('./pages/admin/AdminWebsiteContentPage').then((m) => ({ default: m.AdminWebsiteContentPage }))
);
const AdminMediaPage = lazy(() =>
  import('./pages/admin/AdminMediaPage').then((m) => ({ default: m.AdminMediaPage }))
);
const AdminUsersPage = lazy(() =>
  import('./pages/admin/AdminUsersPage').then((m) => ({ default: m.AdminUsersPage }))
);
const AdminSettingsPage = lazy(() =>
  import('./pages/admin/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage }))
);

function RouteFallback() {
  return (
    <div className="min-h-[55vh] flex items-center justify-center bg-white">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-[2px] bg-[#20B7D5] animate-pulse" />
        <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#1264A0]">
          Loading Grace SRK
        </p>
      </div>
    </div>
  );
}

function NotFoundPage() {
  return (
    <section className="max-w-2xl mx-auto px-4 py-24 text-center space-y-5">
      <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
        Page Not Found
      </p>
      <h1 className="font-heading text-3xl sm:text-4xl font-bold tracking-[-0.02em] text-[#1C2733]">
        Return to Grace SRK Builders &amp; Developers
      </h1>
      <p className="text-[15px] text-[#55565A]">
        The requested page address does not exist. Explore our plotted properties or return home.
      </p>
      <div className="flex justify-center gap-3 pt-2">
        <Link
          to="/"
          className="px-5 py-2.5 bg-[#1264A0] text-white text-[14px] font-semibold rounded-[2px]"
        >
          Go to Home
        </Link>
        <Link
          to="/properties"
          className="px-5 py-2.5 border border-[#1264A0] text-[#1264A0] text-[14px] font-semibold rounded-[2px]"
        >
          View Properties
        </Link>
      </div>
    </section>
  );
}

function PublicSiteShell() {
  const location = useLocation();
  const isHomeRoute = location.pathname === '/';

  const content = (
    <NavbarBridgeProvider>
      <div
        className={`min-h-screen flex flex-col ${
          isHomeRoute ? 'bg-[#000000] text-white' : 'bg-white text-[#55565A]'
        }`}
      >
        <Navbar />
        <main className={isHomeRoute ? 'flex-1' : 'flex-1 pt-[74px] sm:pt-[84px]'}>
          <Suspense fallback={<RouteFallback />}>
            <Outlet />
          </Suspense>
        </main>
        {!isHomeRoute && <Footer />}
      </div>
    </NavbarBridgeProvider>
  );

  if (isHomeRoute) {
    return content;
  }

  return (
    <IntroProvider>
      <WhatsAppProvider>{content}</WhatsAppProvider>
    </IntroProvider>
  );
}

export function App() {
  useEffect(() => {
    ensureGsapPlugins();
    const refresh = () => ScrollTrigger.refresh();
    if (document.fonts) {
      document.fonts.ready.then(refresh);
    }
    window.addEventListener('load', refresh);
    return () => window.removeEventListener('load', refresh);
  }, []);

  return (
    <BrowserRouter>
      <SiteDataProvider>
        <AdminAuthProvider>
          <ScrollToTop />
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              {/* Public Website Layout (with official Navbar, Footer, Intro & WhatsApp) */}
              <Route element={<PublicSiteShell />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/projects" element={<PropertiesPage />} />
                <Route path="/properties" element={<PropertiesPage />} />
                <Route path="/properties/:slug" element={<PropertyDetailPage />} />
                <Route path="/locations" element={<LocationsPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/join" element={<JoinPage />} />
                <Route path="/land-development" element={<LandDevelopmentPage />} />
                <Route path="/gallery" element={<GalleryPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>

              {/* Secure Admin Routes (Standalone Portal) */}
              <Route path="/admin/login" element={<AdminLoginPage />} />
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<Navigate to="/admin/dashboard" replace />} />
                <Route path="dashboard" element={<AdminDashboardPage />} />
                <Route path="properties" element={<AdminPropertiesPage />} />
                <Route path="properties/new" element={<AdminPropertyFormPage />} />
                <Route path="properties/:id/edit" element={<AdminPropertyFormPage />} />
                <Route path="properties/:propertyId/plots" element={<AdminPlotsPage />} />
                <Route path="plots" element={<Navigate to="/admin/properties" replace />} />
                <Route path="enquiries" element={<AdminEnquiriesPage />} />
                <Route path="site-visits" element={<AdminSiteVisitsPage />} />
                <Route path="testimonials" element={<AdminTestimonialsPage />} />
                <Route path="content" element={<AdminWebsiteContentPage />} />
                <Route path="media" element={<AdminMediaPage />} />
                <Route path="users" element={<AdminUsersPage />} />
                <Route path="settings" element={<AdminSettingsPage />} />
              </Route>
            </Routes>
          </Suspense>
        </AdminAuthProvider>
      </SiteDataProvider>
    </BrowserRouter>
  );
}

export default App;
