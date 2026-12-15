import React, { Suspense, lazy } from 'react';
import { Layout } from './components/Layout';
import { MarketplaceProvider, useMarketplace } from './context/MarketplaceContext';
import { HomePage } from './pages/HomePage';

const AccountPage = lazy(() => import('./pages/AccountPage').then((m) => ({ default: m.AccountPage })));
const AuthPage = lazy(() => import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })));
const CoursesPage = lazy(() => import('./pages/CoursesPage').then((m) => ({ default: m.CoursesPage })));
const InfoPages = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.InfoPages })));
const InterviewKitPage = lazy(() =>
  import('./pages/InterviewKitPage').then((m) => ({ default: m.InterviewKitPage }))
);
const ProjectPackagesPage = lazy(() =>
  import('./pages/ProjectPackagesPage').then((m) => ({ default: m.ProjectPackagesPage }))
);

const NotFoundFallback: React.FC = () => {
  const { navigateTo } = useMarketplace();
  return (
    <div className="mx-auto max-w-lg px-4 py-20 text-center">
      <h1 className="font-editorial text-5xl font-bold text-zinc-950">404</h1>
      <p className="mt-3 text-lg font-semibold text-pink-600">Page Not Found</p>
      <button
        type="button"
        onClick={() => navigateTo('/')}
        className="mt-6 rounded-xl bg-pink-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-pink-500"
      >
        Back to SUN AI
      </button>
    </div>
  );
};

const AppRouter: React.FC = () => {
  const { currentPath, isOwnerActive, isAuthenticatedOwner, isUnlocked, accessReady } = useMarketplace();
  const path = currentPath.split('?')[0] || '/';

  // Public Customer Sign Up / Login / Forgot Password
  if (path === '/auth') {
    return <AuthPage />;
  }

  // Courses & Dedicated Course Pages
  if (path === '/courses') {
    return <CoursesPage />;
  }
  if (path.startsWith('/courses/')) {
    const slug = path.slice('/courses/'.length).replace(/\/+$/, '');
    return <CoursesPage selectedSlug={slug} />;
  }

  // Interactive Urdu + English Interview Preparation Kit
  if (path === '/interview-kit') {
    return <InterviewKitPage />;
  }

  // Dedicated Project Packages page
  if (path === '/projects') {
    return <ProjectPackagesPage />;
  }

  // Trust & Information Pages
  if (path === '/about') return <InfoPages page="about" />;
  if (path === '/privacy') return <InfoPages page="privacy" />;
  if (path === '/return-policy') return <InfoPages page="return" />;
  if (path === '/contact') return <InfoPages page="contact" />;

  // Only show Owner Dashboard inside HomePage if logged in as Owner
  if (path === '/owner' || path === '/admin' || path === '/owner-dashboard') {
    return isOwnerActive ? <HomePage /> : <NotFoundFallback />;
  }

  if (path === '/owner-profile') {
    if (!accessReady) return <p className="p-16 text-center text-sm text-zinc-500">Loading...</p>;
    return isAuthenticatedOwner ? <AccountPage /> : <NotFoundFallback />;
  }

  // Customer My Orders/Jobs OR Private Owner Profile
  if (path === '/account') {
    if (!accessReady) return <p className="p-16 text-center text-sm text-zinc-500">Loading...</p>;
    return isUnlocked ? <AccountPage /> : <AuthPage />;
  }

  return <HomePage />;
};

export default function App() {
  return (
    <MarketplaceProvider>
      <Layout>
        <Suspense fallback={<div className="p-16 text-center text-sm text-zinc-500">Loading...</div>}>
          <AppRouter />
        </Suspense>
      </Layout>
    </MarketplaceProvider>
  );
}
