import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  Crown,
  LogIn,
  LogOut,
  Settings,
  UserPlus,
  X,
} from 'lucide-react';
import { ASSETS, getActiveSiteUrl } from '../data/seedCatalog';
import { useMarketplace } from '../context/MarketplaceContext';
import { SaniaChatWidget } from './SaniaChatWidget';
import { SaniaOwnerBadge } from './SaniaOwnerBadge';

const OwnerSyncDashboard = lazy(() =>
  import('./OwnerSyncDashboard').then((m) => ({ default: m.OwnerSyncDashboard }))
);

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    toasts,
    dismissToast,
    navigateTo,
    currentPath,
    isUnlocked,
    isAuthenticatedOwner,
    isOwnerActive,
    customerNickname,
    customerPhotoUrl,
    displayUserName,
    lockSession,
  } = useMarketplace();
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [customerPhotoUrl]);

  useEffect(() => {
    const cleanPath = currentPath.split('?')[0] || '/';
    const origin = getActiveSiteUrl();
    const canonicalUrl = origin ? `${origin}${cleanPath === '/' ? '/' : cleanPath}` : '';

    const ROUTE_SEO: Record<string, { title: string; description: string; noindex?: boolean }> = {
      '/': {
        title: 'Sania AI - Jobs, CV, Interview, File, Sania Talking',
        description:
          'Sania AI is free AI for Pakistan and whole world. Find online jobs, make CV, prepare for interview, and talk with Sania in all languages.',
      },
      '/courses': {
        title: 'Career Courses - Sania AI | English, Computer, CV & Interview',
        description:
          'Learn English Speaking, Computer Basics, CV Making, and Interview Preparation with Sania AI courses in simple Urdu and English.',
      },
      '/interview-kit': {
        title: 'Free Interview Preparation Kit (Urdu + English) - Sania AI',
        description:
          'Prepare for job interviews with Sania AI free Urdu and English interview Q&As, HR answers, self-introduction, and live AI coaching.',
      },
      '/projects': {
        title: 'Jobs, CV, Business Files & Packages - Sania AI',
        description:
          'Explore ATS Resume Maker, Corporate Business Files, and Career packages on Sania AI for Pakistan and international clients.',
      },
      '/about': {
        title: 'About Sania AI - Free Career & Multilingual AI for All',
        description:
          'About Sania AI: helping Pakistan and global users find online jobs, make CVs, prepare for interviews, and chat in any language.',
      },
      '/contact': {
        title: 'Contact Sania AI Support',
        description:
          'Reach Sania AI support for order tracking, courses, online jobs, ATS resume building, and multilingual help.',
      },
      '/privacy': {
        title: 'Privacy Policy - Sania AI',
        description: 'Privacy and account safety practices at Sania AI.',
      },
      '/return-policy': {
        title: 'Refund & Verification Policy - Sania AI',
        description: 'Order verification, digital service unlock, and support policy at Sania AI.',
      },
      '/auth': {
        title: 'Login & Sign Up - Sania AI',
        description: 'Sign in or create your free Sania AI account to track orders, courses, and job applications.',
        noindex: true,
      },
      '/account': {
        title: 'My Account - Sania AI',
        description: 'View your Sania AI orders, courses, and applications.',
        noindex: true,
      },
      '/owner': { title: 'Sania AI', description: 'Private workspace.', noindex: true },
      '/admin': { title: 'Sania AI', description: 'Private workspace.', noindex: true },
      '/owner-dashboard': { title: 'Sania AI', description: 'Private workspace.', noindex: true },
      '/owner-profile': { title: 'Sania AI', description: 'Private workspace.', noindex: true },
    };

    const meta =
      ROUTE_SEO[cleanPath] ||
      (cleanPath.startsWith('/courses/') ? ROUTE_SEO['/courses'] : ROUTE_SEO['/']);

    document.title = meta.title;

    const upsertMeta = (attr: 'name' | 'property', key: string, content: string) => {
      if (!content) return;
      let el = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.content = content;
    };

    upsertMeta('name', 'description', meta.description);
    upsertMeta(
      'name',
      'robots',
      meta.noindex
        ? 'noindex, nofollow'
        : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    );
    upsertMeta('property', 'og:title', meta.title);
    upsertMeta('property', 'og:description', meta.description);
    upsertMeta('property', 'og:site_name', 'Sania AI');
    if (canonicalUrl) upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('name', 'twitter:title', meta.title);
    upsertMeta('name', 'twitter:description', meta.description);

    const gscToken = String(import.meta.env.VITE_GOOGLE_SITE_VERIFICATION || '').trim();
    if (gscToken) {
      upsertMeta('name', 'google-site-verification', gscToken);
    }

    let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'canonical';
      document.head.appendChild(link);
    }
    if (canonicalUrl) {
      link.href = canonicalUrl;
    }
  }, [currentPath]);

  const goHome = () => {
    navigateTo('/');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToSection = (sectionId: string) => {
    const path = currentPath.split('?')[0] || '/';
    if (path !== '/') {
      navigateTo('/');
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
      return;
    }
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
  };

  const goDashboard = () => {
    if (isOwnerActive) {
      navigateTo('/owner-profile');
      return;
    }
    if (isUnlocked && !isAuthenticatedOwner) {
      navigateTo('/account');
      return;
    }
    navigateTo('/auth?mode=login&next=/account');
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-zinc-950 overflow-x-clip">
      {/* Header: Clean TikTok-style Navigation + Login/Sign Up OR User/Owner Profile + Logout */}
      <header className="sticky top-0 z-40 border-b border-pink-100 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-3">
          {/* Zone 1: Brand Wordmark */}
          <div className="flex items-center justify-between gap-3 min-w-0">
            <button
              type="button"
              onClick={goHome}
              className="flex min-w-0 items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500 rounded-md"
            >
              <img
                src={ASSETS.emblem}
                alt="SUN AI"
                className="h-9 w-9 shrink-0 rounded-full border-2 border-pink-500 object-cover shadow-sm"
              />
              <div className="min-w-0 leading-none">
                <span className="font-editorial text-xl sm:text-2xl font-extrabold tracking-tight pink-gradient-text whitespace-nowrap">
                  SUN AI
                </span>
              </div>
            </button>
          </div>

          {/* Zone 2: Minimal Navigation Links */}
          <nav
            aria-label="Primary Navigation"
            className="flex flex-wrap items-center gap-4 sm:gap-6 text-xs sm:text-sm font-semibold text-zinc-700"
          >
            <button
              type="button"
              onClick={goHome}
              className="whitespace-nowrap shrink-0 hover:text-pink-600 hover:underline underline-offset-4 transition-colors"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('jobs')}
              className="whitespace-nowrap shrink-0 hover:text-pink-600 hover:underline underline-offset-4 transition-colors"
            >
              Jobs
            </button>
            <button
              type="button"
              onClick={() => navigateTo('/courses')}
              className="whitespace-nowrap shrink-0 hover:text-pink-600 hover:underline underline-offset-4 transition-colors"
            >
              Courses
            </button>
            <button
              type="button"
              onClick={() => navigateTo('/interview-kit')}
              className="whitespace-nowrap shrink-0 hover:text-pink-600 hover:underline underline-offset-4 transition-colors"
            >
              Interview Kit
            </button>
            <button
              type="button"
              onClick={() => {
                const path = currentPath.split('?')[0] || '/';
                if (path !== '/') {
                  navigateTo('/');
                  window.setTimeout(() => {
                    window.dispatchEvent(new CustomEvent('sunai:open-track-order'));
                  }, 120);
                } else {
                  window.dispatchEvent(new CustomEvent('sunai:open-track-order'));
                }
              }}
              className="whitespace-nowrap shrink-0 text-pink-600 hover:text-pink-500 hover:underline underline-offset-4 transition-colors"
            >
              Track Order
            </button>
            {isUnlocked && (
              <button
                type="button"
                onClick={goDashboard}
                className="whitespace-nowrap shrink-0 hover:text-pink-600 hover:underline underline-offset-4 transition-colors"
              >
                {isOwnerActive ? 'Owner Profile' : 'My Account'}
              </button>
            )}
          </nav>

          {/* Zone 3: Top-Right User/Owner Name, Photo & Logout (when logged in) OR Login & Sign Up */}
          <div className="flex w-full sm:w-auto items-center justify-end gap-2 shrink-0 pb-0.5 sm:pb-0">
            {isUnlocked ? (
              <div className="flex w-full sm:w-auto items-center justify-between sm:justify-end gap-2.5">
                <button
                  type="button"
                  onClick={goDashboard}
                  className="inline-flex min-w-0 items-center gap-2 rounded-xl border border-pink-200 bg-pink-50/70 px-3 py-1.5 text-left hover:border-pink-400 transition-colors"
                >
                  {customerPhotoUrl && !avatarFailed ? (
                    <img
                      src={customerPhotoUrl}
                      alt={customerNickname || 'User'}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="h-8 w-8 shrink-0 rounded-full border border-pink-400 object-cover"
                    />
                  ) : (
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-pink-600 text-xs font-extrabold text-white">
                      {(customerNickname || displayUserName || 'U').slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span className="max-w-[140px] truncate text-xs font-bold text-zinc-900">
                    {customerNickname || displayUserName}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void lockSession()}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-950 px-4 py-2 text-xs font-bold text-white hover:bg-zinc-800 whitespace-nowrap shrink-0"
                >
                  <LogOut className="h-3.5 w-3.5 shrink-0" />
                  <span>Logout</span>
                </button>
              </div>
            ) : (
              <div className="flex w-full sm:w-auto items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => navigateTo('/auth?mode=login')}
                  className="inline-flex flex-1 sm:flex-none min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-4 py-2 text-xs font-bold text-zinc-900 hover:border-pink-500 hover:text-pink-600 whitespace-nowrap shrink-0"
                >
                  <LogIn className="h-3.5 w-3.5 shrink-0" />
                  <span>Login</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('/auth?mode=signup')}
                  className="inline-flex flex-1 sm:flex-none min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-pink-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-pink-500 whitespace-nowrap shrink-0 shadow-sm"
                >
                  <UserPlus className="h-3.5 w-3.5 shrink-0" />
                  <span>Sign Up</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Owner View Navigation Strip — ONLY rendered when logged in as Owner */}
        {isOwnerActive && (
          <div className="border-t border-pink-500/30 bg-zinc-950 text-white">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6 text-xs">
              <span className="inline-flex flex-wrap items-center gap-2 font-bold text-pink-300">
                <span className="uppercase tracking-wider text-[11px] text-pink-300">OWNER VIEW ·</span>
                <SaniaOwnerBadge variant="bar" />
              </span>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigateTo('/owner-profile')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-pink-500/50 bg-zinc-900 px-3 py-1 text-xs font-bold text-pink-300 hover:border-pink-400 whitespace-nowrap"
                >
                  <Crown className="h-3 w-3 text-pink-400" />
                  <span>Owner Profile &amp; Payouts</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    navigateTo('/');
                    window.setTimeout(() => {
                      document.getElementById('owner-settings-panel')?.scrollIntoView({ behavior: 'smooth' });
                    }, 80);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-zinc-900 px-3 py-1 text-xs font-bold text-white hover:border-pink-400 whitespace-nowrap"
                >
                  <Settings className="h-3 w-3 text-pink-400" />
                  <span>Owner Settings</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-6">
        {isOwnerActive && (
          <Suspense fallback={null}>
            <OwnerSyncDashboard />
          </Suspense>
        )}
        {children}
      </main>

      {/* Minimal Footer: Strictly SUN AI, About, Contact, Privacy Policy */}
      <footer className="border-t border-zinc-200 bg-zinc-950 py-8 pb-24 sm:pb-12 text-zinc-300">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-4 sm:px-6">
          <div className="flex items-center gap-3 select-none">
            <img
              src={ASSETS.emblem}
              alt="SUN AI"
              className="h-9 w-9 rounded-full border-2 border-pink-500 object-cover"
            />
            <div>
              <span className="font-editorial text-lg font-bold tracking-wider pink-dark-gradient-text">
                SUN AI
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs sm:text-sm font-semibold">
            <button type="button" onClick={() => navigateTo('/about')} className="hover:text-pink-400 transition-colors">
              About
            </button>
            <button type="button" onClick={() => navigateTo('/contact')} className="hover:text-pink-400 transition-colors">
              Contact
            </button>
            <button type="button" onClick={() => navigateTo('/privacy')} className="hover:text-pink-400 transition-colors">
              Privacy Policy
            </button>
          </div>
        </div>
      </footer>

      {/* Sania AI Box (Visitor Support when logged out; Owner Chat when logged in as Owner) */}
      <SaniaChatWidget />

      {/* Toast Stack */}
      <div className="fixed top-20 right-4 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto flex items-center justify-between gap-3 rounded-xl border border-pink-500/40 bg-zinc-950 px-4 py-3 text-sm text-white shadow-2xl"
          >
            <span>{toast.text}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => dismissToast(toast.id)}
              className="text-zinc-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
