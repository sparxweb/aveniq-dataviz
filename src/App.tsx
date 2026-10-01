import { useEffect, Suspense, lazy, type ComponentType } from 'react';
import { Routes, Route } from 'react-router-dom';
import MainLayout from './layouts/MainLayout';
import ProtectedRoute from './components/ProtectedRoute';
import ErrorBoundary from './components/ErrorBoundary';
import CreativeLoader from './components/CreativeLoader';
import DashboardSkeleton from './components/dashboard/DashboardSkeleton';
import { useAuthStore } from './store/useAuthStore';

/**
 * Resilient lazy-load wrapper that gracefully recovers from stale chunk 404s after new deployments.
 */
function lazyLoad<T extends ComponentType<any>>(factory: () => Promise<{ default: T }>) {
  return lazy(async () => {
    try {
      return await factory();
    } catch (error) {
      const retryKey = `chunk_retry_${window.location.pathname}`;
      const hasRetried = sessionStorage.getItem(retryKey);
      if (!hasRetried) {
        sessionStorage.setItem(retryKey, 'true');
        window.location.reload();
        return new Promise(() => {}); // Hold suspense while reloading
      }
      sessionStorage.removeItem(retryKey);
      throw error;
    }
  });
}

import Home from './pages/Home';

// ── Public Marketing Pages (Code-split per route) ──
const Features = lazyLoad(() => import('./pages/Features'));
const Workflow = lazyLoad(() => import('./pages/Workflow'));
const About = lazyLoad(() => import('./pages/About'));
const Contact = lazyLoad(() => import('./pages/Contact'));
const Careers = lazyLoad(() => import('./pages/Careers'));
const Privacy = lazyLoad(() => import('./pages/Privacy'));
const Terms = lazyLoad(() => import('./pages/Terms'));
const TrustCenter = lazyLoad(() => import('./pages/TrustCenter'));
const Feedback = lazyLoad(() => import('./pages/Feedback'));
const Pricing = lazyLoad(() => import('./pages/Pricing'));

// ── Authentication Pages (Isolated lightweight bundles) ──
const Login = lazyLoad(() => import('./pages/Login'));
const Register = lazyLoad(() => import('./pages/Register'));
const VerifyEmail = lazyLoad(() => import('./pages/VerifyEmail'));
const ForgotPassword = lazyLoad(() => import('./pages/ForgotPassword'));
const ResetPassword = lazyLoad(() => import('./pages/ResetPassword'));

// ── Dashboard Layout & Workstation Modules (Deferred until authenticated) ──
const DashboardLayout = lazyLoad(() => import('./layouts/DashboardLayout'));
const DashboardOverview = lazyLoad(() => import('./pages/dashboard/Overview'));
const MyProjects = lazyLoad(() => import('./pages/dashboard/MyProjects'));
const UploadData = lazyLoad(() => import('./pages/dashboard/UploadData'));
const SpreadsheetView = lazyLoad(() => import('./pages/dashboard/SpreadsheetView'));
const Analysis = lazyLoad(() => import('./pages/dashboard/Analysis'));
const Compare = lazyLoad(() => import('./pages/dashboard/Compare'));
const Settings = lazyLoad(() => import('./pages/dashboard/Settings'));
const Help = lazyLoad(() => import('./pages/dashboard/Help'));
const AdminDashboard = lazyLoad(() => import('./pages/admin/AdminDashboard'));

function App() {
  const checkSession = useAuthStore(state => state.checkSession);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  return (
    <ErrorBoundary fallbackMessage="A critical application error occurred. Please reload the page.">
      <Suspense fallback={<CreativeLoader fullScreen={true} title="Aveniq Intelligence Workstation" />}>
        <Routes>
          {/* Public Marketing Routes */}
          <Route element={<MainLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/features" element={<Features />} />
            <Route path="/workflow" element={<Workflow />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/feedback" element={<Feedback />} />
            <Route path="/careers" element={<Careers />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/trust" element={<TrustCenter />} />
            <Route path="/pricing" element={<Pricing />} />
          </Route>
          
          {/* Auth Routes without layout */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/verify" element={<VerifyEmail />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          {/* Authenticated Dashboard Routes */}
          <Route element={<ProtectedRoute />}>
            <Route 
              path="/dashboard" 
              element={
                <Suspense fallback={<DashboardSkeleton />}>
                  <DashboardLayout />
                </Suspense>
              }
            >
              <Route index element={<DashboardOverview />} />
              <Route path="projects" element={<MyProjects />} />
              <Route path="upload" element={<UploadData />} />
              <Route path="spreadsheet" element={<SpreadsheetView />} />
              <Route path="analysis" element={<Analysis />} />
              <Route path="compare" element={<Compare />} />
              <Route path="settings" element={<Settings />} />
              <Route path="help" element={<Help />} />
              <Route path="admin" element={<AdminDashboard />} />
            </Route>
          </Route>
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}

export default App;
