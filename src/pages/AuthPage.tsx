import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  Mail,
  Phone,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { ASSETS } from '../data/seedCatalog';
import { useMarketplace } from '../context/MarketplaceContext';

export const AuthPage: React.FC = () => {
  const {
    accessReady,
    isUnlocked,
    isAuthenticatedOwner,
    customerNickname,
    currentPath,
    sendCustomerOtp,
    customerSignup,
    customerLogin,
    continueWithGoogle,
    resetCustomerPassword,
    navigateTo,
    notify,
  } = useMarketplace();

  const [tab, setTab] = useState<'login' | 'signup' | 'forgot'>(() => {
    const query = typeof window !== 'undefined' ? window.location.search : '';
    return query.includes('mode=signup') ? 'signup' : 'login';
  });

  useEffect(() => {
    if (currentPath.includes('mode=signup')) setTab('signup');
    else if (currentPath.includes('mode=login')) setTab('login');
  }, [currentPath]);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpPreview, setOtpPreview] = useState('');
  const [otpSending, setOtpSending] = useState(false);
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!accessReady) {
    return <div className="mx-auto max-w-md px-4 py-20 text-center text-sm text-zinc-500">Loading...</div>;
  }

  if (isUnlocked) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-2xl border border-pink-200 bg-white p-8 text-center shadow-lg">
          <img
            src={ASSETS.emblem}
            alt="SUN AI"
            className="mx-auto h-14 w-14 rounded-full border-2 border-pink-500 object-cover"
          />
          <p className="mt-4 text-xs font-extrabold uppercase tracking-[0.2em] text-pink-600">
            SUN AI Account
          </p>
          <h1 className="mt-1 font-editorial text-3xl font-bold text-zinc-950">
            {customerNickname || 'Signed In'}
          </h1>
          <p className="mt-2 text-xs text-zinc-500">
            {isAuthenticatedOwner
              ? 'You are logged in as Owner. Your full daily report and controls are active on the home view.'
              : 'Track your orders, applied jobs, and 5% referral rewards anytime.'}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => navigateTo('/')}
              className="inline-flex items-center gap-2 rounded-xl bg-pink-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-pink-500"
            >
              <span>{isAuthenticatedOwner ? 'Open Owner View' : 'Browse Shop & Jobs'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => navigateTo(isAuthenticatedOwner ? '/owner-profile' : '/account')}
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-900 hover:border-pink-500"
            >
              <UserCheck className="h-4 w-4" />
              <span>{isAuthenticatedOwner ? 'Owner Profile' : 'My Orders & Jobs'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  async function handleSendOtpClick() {
    if (otpSending) return;
    setErrorMsg('');
    setOtpSending(true);
    try {
      const res = await sendCustomerOtp(phone);
      setOtpPreview(res.verificationCodePreview || '');
      notify(
        res.verificationCodePreview
          ? `6-Digit OTP sent to ${res.maskedPhone}: ${res.verificationCodePreview}`
          : `OTP sent to ${res.maskedPhone}`,
        'success'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Enter a valid phone number first.');
    } finally {
      setOtpSending(false);
    }
  }

  function getPostAuthDestination(role: 'owner' | 'customer'): string {
    const search = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const nextParam = search?.get('next');
    if (nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//') && role === 'customer') {
      return nextParam;
    }
    return '/';
  }

  async function handleGoogleLoginClick() {
    if (googleBusy || busy) return;
    setErrorMsg('');
    setGoogleBusy(true);
    try {
      const result = await continueWithGoogle();
      navigateTo(getPostAuthDestination(result.role));
    } catch {
      const msg = 'Google login failed, please try again';
      setErrorMsg(msg);
      notify(msg, 'error');
    } finally {
      setGoogleBusy(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || googleBusy) return;
    setErrorMsg('');
    setBusy(true);
    try {
      if (tab === 'login') {
        const loggedRole = await customerLogin(phone, password);
        navigateTo(getPostAuthDestination(loggedRole));
      } else if (tab === 'signup') {
        const signedRole = await customerSignup({
          name,
          phone,
          email: email.trim() || undefined,
          password,
          referralCode: referralCode.trim() || undefined,
        });
        navigateTo(getPostAuthDestination(signedRole));
      } else {
        await resetCustomerPassword({ phone, otp, newPassword: password });
        setPassword('');
        setOtp('');
        setOtpPreview('');
        setTab('login');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error && err.message ? err.message : 'Could not complete request.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md px-4 pt-8 pb-24 sm:py-14">
      <div className="rounded-2xl border border-pink-200 bg-white p-6 sm:p-8 shadow-xl overflow-visible">
        <div className="text-center">
          <img
            src={ASSETS.emblem}
            alt="SUN AI Logo"
            className="mx-auto h-14 w-14 rounded-full border-2 border-pink-500 object-cover"
          />
          <p className="mt-3 text-xs font-extrabold uppercase tracking-[0.2em] text-pink-600">
            SUN AI
          </p>
          <h1 className="mt-1 font-editorial text-3xl font-bold text-zinc-950">
            {tab === 'login' ? 'Welcome Back' : tab === 'signup' ? 'Create Account' : 'Reset Password'}
          </h1>
          <p className="mt-1.5 text-xs text-zinc-500">
            {tab === 'forgot'
              ? 'Reset your password using your Mobile Number and 6-Digit OTP.'
              : 'Sign in with Google, Email, or Mobile Number to access your SUN AI profile.'}
          </p>
        </div>

        {/* Mode Tabs */}
        <div className="mt-5 grid grid-cols-3 gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 p-1.5 text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setErrorMsg('');
            }}
            className={`w-full rounded-lg px-2 py-2.5 leading-tight transition-colors ${
              tab === 'login' ? 'bg-zinc-950 text-white' : 'text-zinc-600 hover:text-zinc-950'
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('signup');
              setErrorMsg('');
            }}
            className={`w-full rounded-lg px-2 py-2.5 leading-tight transition-colors ${
              tab === 'signup' ? 'bg-pink-600 text-white' : 'text-zinc-600 hover:text-zinc-950'
            }`}
          >
            Sign Up
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('forgot');
              setErrorMsg('');
            }}
            className={`w-full rounded-lg px-2 py-2.5 leading-tight transition-colors ${
              tab === 'forgot' ? 'bg-zinc-950 text-white' : 'text-zinc-600 hover:text-zinc-950'
            }`}
          >
            Forgot PW
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
            <span>{errorMsg}</span>
          </div>
        )}

        {(tab === 'login' || tab === 'signup') && (
          <div className="mt-5">
            <button
              type="button"
              disabled={googleBusy || busy}
              onClick={() => void handleGoogleLoginClick()}
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-3 rounded-xl border-2 border-zinc-200 bg-white px-4 py-3 text-sm font-bold text-zinc-900 shadow-sm hover:border-pink-400 hover:bg-pink-50/40 active:scale-[0.99] transition-all disabled:opacity-60"
            >
              <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>{googleBusy ? 'Connecting to Google...' : 'Continue with Google'}</span>
            </button>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-zinc-200" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Or with Email / Mobile
              </span>
              <div className="h-px flex-1 bg-zinc-200" />
            </div>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          {tab === 'signup' && (
            <>
              <div>
                <label className="block text-xs font-bold text-zinc-700">Full Name *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-700">Email Address</label>
                <div className="relative mt-1">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="your@email.com (Optional for customers)"
                    className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-2.5 pl-9 pr-3 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-bold text-zinc-700">
              {tab === 'login' ? 'Email or Mobile Number *' : 'Mobile Phone Number *'}
            </label>
            <div className="mt-1 flex gap-2">
              <div className="relative flex-1">
                <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  required={tab !== 'signup' || !email.trim().includes('@')}
                  type={tab === 'login' ? 'text' : 'tel'}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={tab === 'login' ? '03XX-XXXXXXX or email@example.com' : '03XX-XXXXXXX'}
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-2.5 pl-9 pr-3 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
                />
              </div>
              {tab === 'forgot' && (
                <button
                  type="button"
                  disabled={otpSending || !phone.trim()}
                  onClick={() => void handleSendOtpClick()}
                  className="shrink-0 rounded-xl bg-zinc-950 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-zinc-800 disabled:opacity-50"
                >
                  {otpSending ? 'Sending...' : 'Send OTP'}
                </button>
              )}
            </div>
          </div>

          {otpPreview && tab === 'forgot' && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-900">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Your 6-Digit OTP: <strong className="font-mono text-sm">{otpPreview}</strong>
              </span>
              <button
                type="button"
                onClick={() => setOtp(otpPreview)}
                className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-500"
              >
                Auto-Fill
              </button>
            </div>
          )}

          {tab === 'forgot' && (
            <div>
              <label className="block text-xs font-bold text-zinc-700">6-Digit OTP Verification Code *</label>
              <input
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="Enter 6-digit OTP"
                maxLength={6}
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 font-mono text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-zinc-700">
              {tab === 'forgot' ? 'New Password *' : 'Password *'}
            </label>
            <div className="relative mt-1">
              <input
                required
                type={showPw ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={tab === 'forgot' ? 'Enter new password (4+ chars)' : 'Enter password'}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 pr-10 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-800"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {tab === 'signup' && (
            <div>
              <label className="block text-xs font-bold text-zinc-700">
                Invite / Referral Code (Optional — 5% OFF: SUNAI5)
              </label>
              <input
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                placeholder="SUNAI5"
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs font-mono text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
              />
            </div>
          )}

          <div className="pt-2 pb-1">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-pink-600 px-6 py-3.5 text-sm font-extrabold leading-normal text-white hover:bg-pink-500 disabled:opacity-50 shadow-sm"
            >
              {tab === 'login' ? (
                <LogIn className="h-4 w-4 shrink-0" />
              ) : tab === 'signup' ? (
                <UserPlus className="h-4 w-4 shrink-0" />
              ) : (
                <KeyRound className="h-4 w-4 shrink-0" />
              )}
              <span>
                {busy
                  ? 'Processing...'
                  : tab === 'login'
                  ? 'Login Now'
                  : tab === 'signup'
                  ? 'Sign Up'
                  : 'Reset Password'}
              </span>
            </button>
          </div>
        </form>

        <div className="mt-6 flex items-center justify-center gap-2 border-t border-zinc-100 pt-4 text-[11px] text-zinc-500">
          <ShieldCheck className="h-4 w-4 text-pink-600 shrink-0" />
          <span>SUN AI · No login required to browse Shop and Jobs — sign in anytime for your profile.</span>
        </div>
      </div>
    </div>
  );
};
