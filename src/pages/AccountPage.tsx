import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Download,
  Eye,
  EyeOff,
  FileText,
  Flame,
  GraduationCap,
  Lock,
  LogOut,
  Package,
  Save,
  ShieldCheck,
  ShoppingBag,
  UserCheck,
  X,
} from 'lucide-react';
import { ASSETS, getActiveSiteUrl } from '../data/seedCatalog';
import { CourseSlug, PUBLIC_COURSES } from '../data/learningCatalog';
import { useMarketplace } from '../context/MarketplaceContext';
import { OrderTrackingStage } from '../types';
import { safeFetchJson } from '../utils/safeFetch';
import { fetchMyOrdersFromFirestore } from '../firebase';
import { SaniaOwnerBadge } from '../components/SaniaOwnerBadge';

interface CustomerOrderRow {
  id: string;
  kind: string;
  title: string;
  price: number;
  currency: string;
  paymentMethod: string;
  transactionId: string;
  paymentVerified?: boolean;
  deliverableReady?: boolean;
  status: string;
  trackingStatus: OrderTrackingStage;
  courierName?: string;
  trackingNumber?: string;
  buyerCity: string;
  createdAt: string;
}

interface UnlockedDeliverablePayload {
  orderId: string;
  kind: string;
  title: string;
  resume?: {
    orderId?: string;
    targetRole?: string;
    fullName?: string;
    atsScore?: number;
    fullResumeText: string;
  };
  businessFile?: {
    orderId?: string;
    tierLabel?: string;
    companyName?: string;
    clientName?: string;
    city?: string;
    sections: Array<{ title: string; content: string }>;
  };
}

interface CustomerJobRow {
  id: string;
  jobId: string;
  jobTitle: string;
  company: string;
  city: string;
  salary: string;
  status: 'Applied' | 'Under Review' | 'Selected';
  createdAt: string;
}

const ORDER_STEPS: OrderTrackingStage[] = ['Order Confirmed', 'Packed', 'Shipped', 'Delivered'];
const JOB_STEPS: Array<'Applied' | 'Under Review' | 'Selected'> = ['Applied', 'Under Review', 'Selected'];

export const AccountPage: React.FC = () => {
  const {
    accessReady,
    isUnlocked,
    isAuthenticatedOwner,
    ownerProfile,
    ownerEmail: sessionOwnerEmail,
    accessToken,
    customerNickname,
    customerEmail,
    customerPhotoUrl,
    customerPhone,
    customerReferralCode,
    saveOwnerProfile,
    changeOwnerPassword,
    streak,
    lockSession,
    navigateTo,
    notify,
  } = useMarketplace();

  // Customer My Orders, Courses & My Jobs state
  const [myOrders, setMyOrders] = useState<CustomerOrderRow[]>([]);
  const [myJobs, setMyJobs] = useState<CustomerJobRow[]>([]);
  const [unlockedCourses, setUnlockedCourses] = useState<CourseSlug[]>([]);
  const [pendingCourses, setPendingCourses] = useState<CourseSlug[]>([]);
  const [loadingMyData, setLoadingMyData] = useState(false);
  const [loadingDeliverableId, setLoadingDeliverableId] = useState('');
  const [openedDeliverable, setOpenedDeliverable] = useState<UnlockedDeliverablePayload | null>(null);

  // Full Empty-By-Default Owner Profile Fields
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [jazzCashNumber, setJazzCashNumber] = useState('');
  const [jazzCashAccountName, setJazzCashAccountName] = useState('');
  const [easypaisaNumber, setEasypaisaNumber] = useState('');
  const [easypaisaAccountName, setEasypaisaAccountName] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAccountTitle, setBankAccountTitle] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [ownerDescription, setOwnerDescription] = useState('');
  const [confirmSavePw, setConfirmSavePw] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileErr, setProfileErr] = useState('');
  const [profileSavedMsg, setProfileSavedMsg] = useState('');

  // Change Owner Password form
  const [currOwnerPw, setCurrOwnerPw] = useState('');
  const [newOwnerPw, setNewOwnerPw] = useState('');
  const [showCurrPw, setShowCurrPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [changingPw, setChangingPw] = useState(false);

  useEffect(() => {
    if (accessReady && !isUnlocked) {
      navigateTo('/auth');
    }
  }, [accessReady, isUnlocked, navigateTo]);

  useEffect(() => {
    if (!accessReady || !isUnlocked || isAuthenticatedOwner) return;
    setLoadingMyData(true);
    const headers: Record<string, string> = {};
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    void Promise.all([
      safeFetchJson<{
        orders?: CustomerOrderRow[];
        jobApplications?: CustomerJobRow[];
        courseAccess?: {
          unlockedSlugs?: CourseSlug[];
          pendingSlugs?: CourseSlug[];
        };
      }>('/api/customer/my-data', {
        cache: 'no-store',
        credentials: 'include',
        headers,
      }),
      fetchMyOrdersFromFirestore().catch(() => []),
    ])
      .then(([res, cloudOrders]) => {
        const serverOrders = res.ok && res.data && Array.isArray(res.data.orders) ? res.data.orders : [];
        const byId = new Map<string, CustomerOrderRow>();
        for (const o of serverOrders) byId.set(o.id, o);
        for (const co of cloudOrders) {
          if (!byId.has(co.id)) {
            byId.set(co.id, {
              id: co.id,
              kind: co.kind,
              title: co.title,
              price: co.price,
              currency: co.currency,
              paymentMethod: co.paymentMethod,
              transactionId: co.transactionId,
              paymentVerified: Boolean(co.paymentVerified),
              status: co.status,
              trackingStatus: co.trackingStatus,
              courierName: co.courierName || '',
              trackingNumber: co.trackingNumber || '',
              buyerCity: co.buyerCity,
              createdAt: new Date().toISOString(),
            });
          }
        }
        setMyOrders(Array.from(byId.values()));
        if (res.ok && res.data) {
          setMyJobs(Array.isArray(res.data.jobApplications) ? res.data.jobApplications : []);
          setUnlockedCourses(
            Array.isArray(res.data.courseAccess?.unlockedSlugs) ? res.data.courseAccess.unlockedSlugs : []
          );
          setPendingCourses(
            Array.isArray(res.data.courseAccess?.pendingSlugs) ? res.data.courseAccess.pendingSlugs : []
          );
        }
      })
      .finally(() => setLoadingMyData(false));
  }, [accessReady, isUnlocked, isAuthenticatedOwner, accessToken]);

  const handleOpenCustomerDeliverable = async (ord: CustomerOrderRow) => {
    if (loadingDeliverableId) return;
    setLoadingDeliverableId(ord.id);
    try {
      const headers: Record<string, string> = {};
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
      const res = await safeFetchJson<{
        ok?: boolean;
        unlocked?: boolean;
        kind?: string;
        resume?: UnlockedDeliverablePayload['resume'];
        businessFile?: UnlockedDeliverablePayload['businessFile'];
        error?: string;
      }>(`/api/public/digital-deliverable?orderId=${encodeURIComponent(ord.id)}`, {
        cache: 'no-store',
        credentials: 'include',
        headers,
      });
      if (!res.ok || !res.data?.ok || !res.data.unlocked) {
        notify(res.data?.error || 'This file remains locked until Owner verifies your payment.', 'error');
        return;
      }
      setOpenedDeliverable({
        orderId: ord.id,
        kind: res.data.kind || ord.kind,
        title: ord.title,
        resume: res.data.resume,
        businessFile: res.data.businessFile,
      });
    } finally {
      setLoadingDeliverableId('');
    }
  };

  useEffect(() => {
    if (ownerProfile) {
      setOwnerName(ownerProfile.ownerName || '');
      setOwnerEmail(ownerProfile.ownerEmail || '');
      setOwnerPhone(ownerProfile.ownerPhone || '');
      setJazzCashNumber(ownerProfile.jazzCashNumber || '');
      setJazzCashAccountName(ownerProfile.jazzCashAccountName || '');
      setEasypaisaNumber(ownerProfile.easypaisaNumber || '');
      setEasypaisaAccountName(ownerProfile.easypaisaAccountName || '');
      setBankName(ownerProfile.bankName || '');
      setBankAccountTitle(ownerProfile.bankAccountTitle || '');
      setBankAccountNumber(ownerProfile.bankAccountNumber || '');
      setWhatsappNumber(ownerProfile.whatsappNumber || '');
      setOwnerDescription(ownerProfile.ownerDescription || '');
    }
  }, [ownerProfile]);

  if (!accessReady) {
    return <div className="mx-auto max-w-lg px-4 py-16 text-center text-sm text-zinc-500">Loading...</div>;
  }

  if (!isUnlocked) return null;

  // ==================== CLEAN CUSTOMER DASHBOARD: MY ORDERS + MY JOBS + INVITE & EARN ====================
  if (!isAuthenticatedOwner) {
    const shareUrl = getActiveSiteUrl();
    const shareMsg = `Explore SUN AI Products, Jobs & Business Files — use code ${customerReferralCode || 'SUNAI5'} for 5% OFF${shareUrl ? `: ${shareUrl}` : ''}`;
    const fbHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;
    const waHref = `https://wa.me/?text=${encodeURIComponent(shareMsg)}`;

    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-8">
        {/* Customer Header Card */}
        <div className="rounded-2xl border border-pink-200 bg-white p-6 sm:p-8 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-100 pb-5">
            <div className="flex items-center gap-4">
              <img
                src={customerPhotoUrl || ASSETS.emblem}
                alt={customerNickname || 'SUN AI Member'}
                referrerPolicy="no-referrer"
                className="h-14 w-14 rounded-full border-2 border-pink-500 object-cover"
              />
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.2em] text-pink-600">
                  <UserCheck className="h-3.5 w-3.5" />
                  SUN AI Customer Account
                </p>
                <h1 className="mt-1 font-editorial text-2xl sm:text-3xl font-bold text-zinc-950">
                  {customerNickname || 'SUN AI Member'}
                </h1>
                {customerEmail && <p className="text-xs font-medium text-zinc-600">{customerEmail}</p>}
                {customerPhone && <p className="font-mono text-xs text-zinc-500">{customerPhone}</p>}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="rounded-xl border border-pink-100 bg-pink-50 px-4 py-2 text-right">
                <p className="text-[10px] font-bold uppercase tracking-wider text-pink-700">Daily Streak</p>
                <p className="inline-flex items-center gap-1 font-mono text-base font-extrabold text-zinc-950 tabular-nums">
                  <Flame className="h-4 w-4 text-pink-600" />
                  {streak?.currentStreak || 1} Day(s)
                </p>
              </div>
              <button
                type="button"
                onClick={() => void lockSession()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 px-3.5 py-2.5 text-xs font-bold text-zinc-700 hover:border-rose-400 hover:text-rose-600"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Logout</span>
              </button>
            </div>
          </div>

          {/* Invite & Earn Referral Card */}
          <div className="mt-6 flex flex-col gap-4 rounded-2xl bg-zinc-950 p-5 text-white sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="text-xs font-extrabold uppercase tracking-wider text-pink-400">
                Invite Friends &amp; Get 5% OFF Discount
              </p>
              <p className="text-sm font-semibold">
                Share <span className="font-bold text-pink-300">SUN AI</span> · Code:{' '}
                <span className="rounded bg-pink-600 px-2 py-0.5 font-mono text-xs font-bold">
                  {customerReferralCode || 'SUNAI5'}
                </span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500"
              >
                WhatsApp Share
              </a>
              <a
                href={fbHref}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-500"
              >
                Facebook Share
              </a>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(getActiveSiteUrl());
                  notify('SUN AI share link copied!', 'success');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-pink-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-pink-500"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Copy Link</span>
              </button>
            </div>
          </div>
        </div>

        {/* MY ORDERS + 4-STEP TRACKING */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
            <h2 className="flex items-center gap-2 font-editorial text-2xl font-bold text-zinc-950">
              <ShoppingBag className="h-5 w-5 text-pink-600" />
              <span>My Orders ({myOrders.length})</span>
            </h2>
            <button
              type="button"
              onClick={() => navigateTo('/')}
              className="inline-flex items-center gap-1 text-xs font-bold text-pink-600 hover:underline"
            >
              <span>Order More</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {loadingMyData ? (
            <p className="text-xs text-zinc-500">Loading your orders...</p>
          ) : myOrders.length === 0 ? (
            <div className="rounded-xl border border-zinc-100 bg-zinc-50 p-6 text-center">
              <Package className="mx-auto h-7 w-7 text-pink-500" />
              <p className="mt-2 text-sm font-semibold text-zinc-800">No orders yet.</p>
              <p className="mt-1 text-xs text-zinc-500">Enroll in Career Courses or Services and track them live here.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {myOrders.map((ord) => {
                const activeIdx = Math.max(0, ORDER_STEPS.indexOf(ord.trackingStatus || 'Order Confirmed'));
                return (
                  <div key={ord.id} className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-mono text-[11px] font-bold text-pink-600">
                          {ord.id} · {ord.paymentMethod}
                        </p>
                        <h3 className="text-sm font-bold text-zinc-950">{ord.title}</h3>
                        <p className="text-[11px] text-zinc-500">
                          {ord.buyerCity} · {new Date(ord.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-sm font-extrabold text-zinc-950">
                          {ord.currency === 'USD' ? '$' : 'Rs '}
                          {Number(ord.price).toLocaleString('en-US')}
                        </p>
                        <span
                          className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-bold ${
                            ord.status === 'Rejected'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {ord.status === 'Rejected' ? 'Rejected' : ord.trackingStatus || 'Order Confirmed'}
                        </span>
                      </div>
                    </div>

                    {/* 4-Step Tracking Bar */}
                    <div className="grid grid-cols-4 gap-1.5 pt-1">
                      {ORDER_STEPS.map((step, idx) => {
                        const done = idx <= activeIdx;
                        return (
                          <div
                            key={step}
                            className={`rounded-lg px-2 py-1.5 text-center text-[10px] font-bold ${
                              done ? 'bg-pink-600 text-white' : 'bg-white border border-zinc-200 text-zinc-400'
                            }`}
                          >
                            {step}
                          </div>
                        );
                      })}
                    </div>

                    {/* Courier, Tracking Number & Payment Verification */}
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-[11px]">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="text-zinc-600">
                          Courier: <strong className="text-zinc-950">{ord.courierName || 'Assigning'}</strong>
                        </span>
                        <span className="text-zinc-600">
                          Tracking #: <strong className="font-mono text-zinc-950">{ord.trackingNumber || 'Pending'}</strong>
                        </span>
                      </div>
                      <span
                        className={`font-bold ${
                          ord.status === 'Rejected'
                            ? 'text-rose-700'
                            : ord.paymentVerified
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {ord.status === 'Rejected'
                          ? 'Payment Rejected'
                          : ord.paymentVerified
                          ? 'Payment Verified ✓'
                          : ord.paymentMethod === 'Cash on Delivery'
                          ? 'COD Order'
                          : 'Pending TID Verification'}
                      </span>
                    </div>

                    {(ord.kind === 'resume' || ord.kind === 'business_file') && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        {ord.deliverableReady ? (
                          <button
                            type="button"
                            disabled={loadingDeliverableId === ord.id}
                            onClick={() => void handleOpenCustomerDeliverable(ord)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-emerald-500 disabled:opacity-50"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            <span>
                              {loadingDeliverableId === ord.id ? 'Opening...' : 'Open & Download Verified File'}
                            </span>
                          </button>
                        ) : ord.status === 'Rejected' ? (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-rose-100 px-2.5 py-1 text-[10px] font-bold text-rose-800">
                            <Lock className="h-3 w-3" /> File Locked (Payment Rejected)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-[10px] font-bold text-amber-800">
                            <Lock className="h-3 w-3" /> Locked Until Owner Verifies TID
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* MY COURSES (PER-CUSTOMER VERIFIED ACCESS) */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
            <h2 className="flex items-center gap-2 font-editorial text-2xl font-bold text-zinc-950">
              <GraduationCap className="h-5 w-5 text-pink-600" />
              <span>My Courses ({unlockedCourses.length} Verified)</span>
            </h2>
            <button
              type="button"
              onClick={() => navigateTo('/courses')}
              className="inline-flex items-center gap-1 text-xs font-bold text-pink-600 hover:underline"
            >
              <span>Browse All Courses</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {loadingMyData ? (
            <p className="text-xs text-zinc-500">Checking your course access...</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {PUBLIC_COURSES.map((course) => {
                const isCourseUnlocked = unlockedCourses.includes(course.slug);
                const isCoursePending = !isCourseUnlocked && pendingCourses.includes(course.slug);
                return (
                  <div
                    key={course.slug}
                    className={`flex flex-col justify-between rounded-xl border p-4 space-y-3 ${
                      isCourseUnlocked
                        ? 'border-emerald-200 bg-emerald-50/50'
                        : isCoursePending
                        ? 'border-amber-200 bg-amber-50/50'
                        : 'border-zinc-200 bg-zinc-50/60'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-zinc-500">
                          {course.lessonsCount} Lessons · {course.pricePKR.toLocaleString('en-US')} PKR
                        </span>
                        {isCourseUnlocked ? (
                          <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                            <CheckCircle2 className="h-3 w-3" /> Unlocked
                          </span>
                        ) : isCoursePending ? (
                          <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-800">
                            <Clock className="h-3 w-3" /> Pending Proof
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded bg-zinc-200 px-2 py-0.5 text-[10px] font-bold text-zinc-700">
                            <Lock className="h-3 w-3" /> Locked
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-zinc-950">{course.title}</h3>
                      <p className="text-xs font-medium text-pink-700" dir="rtl">{course.urduTitle}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigateTo(`/courses/${course.slug}`)}
                      className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-extrabold ${
                        isCourseUnlocked
                          ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                          : isCoursePending
                          ? 'border border-amber-300 bg-white text-amber-800 hover:bg-amber-50'
                          : 'bg-zinc-950 text-white hover:bg-pink-600'
                      }`}
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      <span>
                        {isCourseUnlocked
                          ? 'Open Lessons'
                          : isCoursePending
                          ? 'Waiting Owner Verification'
                          : `Enroll (${course.pricePKR.toLocaleString('en-US')} PKR)`}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* MY APPLIED JOBS + 3-STEP TRACKING */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
            <h2 className="flex items-center gap-2 font-editorial text-2xl font-bold text-zinc-950">
              <Briefcase className="h-5 w-5 text-pink-600" />
              <span>My Jobs Applied ({myJobs.length})</span>
            </h2>
            <button
              type="button"
              onClick={() => {
                navigateTo('/');
                window.setTimeout(() => document.getElementById('jobs')?.scrollIntoView({ behavior: 'smooth' }), 120);
              }}
              className="inline-flex items-center gap-1 text-xs font-bold text-pink-600 hover:underline"
            >
              <span>Browse High-Salary Jobs</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {loadingMyData ? (
            <p className="text-xs text-zinc-500">Loading job applications...</p>
          ) : myJobs.length === 0 ? (
            <div className="rounded-xl border border-zinc-100 bg-zinc-50 p-6 text-center">
              <Briefcase className="mx-auto h-7 w-7 text-pink-500" />
              <p className="mt-2 text-sm font-semibold text-zinc-800">No job applications yet.</p>
              <p className="mt-1 text-xs text-zinc-500">Open the High-Salary Jobs section and apply in one click.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {myJobs.map((app) => {
                const activeIdx = Math.max(0, JOB_STEPS.indexOf(app.status || 'Applied'));
                return (
                  <div key={app.id} className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-mono text-[11px] font-bold text-pink-600">
                          {app.id} · {app.city}
                        </p>
                        <h3 className="text-sm font-bold text-zinc-950">{app.jobTitle}</h3>
                        <p className="text-xs text-zinc-600">
                          {app.company} · <span className="font-mono font-bold text-emerald-700">{app.salary}</span>
                        </p>
                      </div>
                      <span className="rounded-md bg-zinc-950 px-2.5 py-1 text-[10px] font-bold text-pink-300">
                        {app.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      {JOB_STEPS.map((st, idx) => (
                        <div
                          key={st}
                          className={`rounded-lg px-2 py-1.5 text-center text-[10px] font-bold ${
                            idx <= activeIdx ? 'bg-zinc-950 text-pink-300' : 'bg-white border border-zinc-200 text-zinc-400'
                          }`}
                        >
                          {st}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {openedDeliverable && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/75 p-4 backdrop-blur-sm">
            <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-zinc-100 pb-3">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                    Verified File Unlocked · {openedDeliverable.orderId}
                  </p>
                  <h3 className="mt-0.5 text-lg font-bold text-zinc-950">{openedDeliverable.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setOpenedDeliverable(null)}
                  aria-label="Close verified file"
                  className="rounded-lg border border-zinc-200 p-1.5 text-zinc-500 hover:text-zinc-950"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {openedDeliverable.resume ? (
                <div className="space-y-3">
                  {typeof openedDeliverable.resume.atsScore === 'number' && (
                    <p className="text-xs font-bold text-emerald-700">
                      ATS Score: {openedDeliverable.resume.atsScore}/100 · {openedDeliverable.resume.targetRole}
                    </p>
                  )}
                  <pre className="max-h-96 overflow-y-auto whitespace-pre-wrap rounded-xl border border-zinc-200 bg-zinc-50 p-4 font-sans text-xs text-zinc-800">
                    {openedDeliverable.resume.fullResumeText}
                  </pre>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(openedDeliverable.resume?.fullResumeText || '');
                        notify('Resume copied to clipboard!', 'success');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-bold text-zinc-900 hover:border-pink-500"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy Resume</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const txt = openedDeliverable.resume?.fullResumeText || '';
                        const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `SUN-AI-Resume-${openedDeliverable.orderId}.txt`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-pink-600 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-pink-500"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download .TXT</span>
                    </button>
                  </div>
                </div>
              ) : openedDeliverable.businessFile ? (
                <div className="space-y-3">
                  <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
                    {openedDeliverable.businessFile.sections.map((sec, i) => (
                      <div key={i} className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-pink-700">{sec.title}</h4>
                        <p className="mt-1 whitespace-pre-wrap text-xs text-zinc-700 leading-relaxed">{sec.content}</p>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const fullText = (openedDeliverable.businessFile?.sections || [])
                          .map((s) => `${s.title}\n${s.content}`)
                          .join('\n\n');
                        void navigator.clipboard?.writeText(fullText);
                        notify('Business File copied to clipboard!', 'success');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-bold text-zinc-900 hover:border-pink-500"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy Full File</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const fullText = (openedDeliverable.businessFile?.sections || [])
                          .map((s) => `${s.title}\n${s.content}`)
                          .join('\n\n');
                        const blob = new Blob([fullText], { type: 'text/plain;charset=utf-8' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `SUN-AI-Business-File-${openedDeliverable.orderId}.txt`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-pink-600 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-pink-500"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download .TXT</span>
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== OWNER PROFILE (UNLOCKED IMMEDIATELY WHEN LOGGED IN AS OWNER) ====================
  const handleSaveFullOwnerProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingProfile) return;
    setProfileErr('');
    setProfileSavedMsg('');
    setSavingProfile(true);
    try {
      await saveOwnerProfile(
        {
          ownerName,
          ownerEmail,
          ownerPhone,
          jazzCashNumber,
          jazzCashAccountName,
          easypaisaNumber,
          easypaisaAccountName,
          bankName,
          bankAccountTitle,
          bankAccountNumber,
          whatsappNumber,
          ownerDescription,
        },
        confirmSavePw
      );
      setConfirmSavePw('');
      setProfileSavedMsg(
        `Saved permanently! JazzCash: ${jazzCashNumber.trim() || '—'} · Easypaisa: ${easypaisaNumber.trim() || '—'} · WhatsApp: ${whatsappNumber.trim() || '—'}`
      );
    } catch (err) {
      setConfirmSavePw('');
      setProfileErr(err instanceof Error && err.message ? err.message : 'Unable to save Owner Profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (changingPw) return;
    if (!currOwnerPw.trim() || newOwnerPw.trim().length < 4) {
      notify('Enter current password and a new password (4+ characters).', 'error');
      return;
    }
    setChangingPw(true);
    try {
      await changeOwnerPassword(currOwnerPw, newOwnerPw);
      setCurrOwnerPw('');
      setNewOwnerPw('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not change Owner Password.', 'error');
    } finally {
      setChangingPw(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 space-y-6">
      <div className="rounded-2xl border-2 border-pink-500/50 bg-zinc-950 p-6 sm:p-8 text-white shadow-2xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div className="flex items-center gap-4">
            <img
              src={customerPhotoUrl || ownerProfile?.photoUrl || ASSETS.emblem}
              alt={ownerName || customerNickname || 'SUN AI Owner'}
              referrerPolicy="no-referrer"
              className="h-16 w-16 rounded-full border-2 border-pink-500 object-cover"
            />
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.2em] text-pink-400">
                <Crown className="h-3.5 w-3.5" />
                Private Owner Profile
              </p>
              <h1 className="mt-1">
                <SaniaOwnerBadge variant="profile" />
              </h1>
              {(customerEmail || ownerEmail || sessionOwnerEmail) && (
                <p className="mt-0.5 text-xs text-zinc-300 font-medium">
                  {customerEmail || ownerEmail || sessionOwnerEmail}
                </p>
              )}
              <p className="mt-0.5 text-xs text-emerald-300 font-semibold">
                Hidden completely from Visitors · Edit Anytime
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200">
            <ShieldCheck className="h-4 w-4" />
            <span>Owner Active</span>
          </span>
        </div>

        {/* Full Self-Filled Owner Profile Form */}
        <form onSubmit={(e) => void handleSaveFullOwnerProfile(e)} className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-pink-400">
              My Personal &amp; Receiving Account Details (Owner Only)
            </h2>
            <p className="text-xs text-zinc-400">
              All course, service, and career orders, 15% profit, and earnings route strictly to the JazzCash, Easypaisa, or Bank Account you save below.
            </p>
          </div>

          {profileErr && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
              <span>{profileErr}</span>
            </div>
          )}

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-zinc-400">
                My Permanent Owner Email (For Owner Login From Any Mobile or Browser)
              </label>
              <input
                type="email"
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                placeholder="Enter your permanent Owner Email"
                className="mt-1 w-full rounded-xl border border-pink-500/35 bg-zinc-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-pink-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400">My Name</label>
              <input
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="Enter your name"
                className="mt-1 w-full rounded-xl border border-white/15 bg-zinc-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-pink-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400">My Mobile Number</label>
              <input
                value={ownerPhone}
                onChange={(e) => setOwnerPhone(e.target.value)}
                placeholder="03XX-XXXXXXX"
                className="mt-1 w-full rounded-xl border border-white/15 bg-zinc-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-pink-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400">My JazzCash Number</label>
              <input
                value={jazzCashNumber}
                onChange={(e) => setJazzCashNumber(e.target.value)}
                placeholder="03XX-XXXXXXX"
                className="mt-1 w-full rounded-xl border border-white/15 bg-zinc-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-pink-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400">JazzCash Account Title</label>
              <input
                value={jazzCashAccountName}
                onChange={(e) => setJazzCashAccountName(e.target.value)}
                placeholder="Account Holder Name"
                className="mt-1 w-full rounded-xl border border-white/15 bg-zinc-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-pink-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400">My Easypaisa Number</label>
              <input
                value={easypaisaNumber}
                onChange={(e) => setEasypaisaNumber(e.target.value)}
                placeholder="03XX-XXXXXXX"
                className="mt-1 w-full rounded-xl border border-white/15 bg-zinc-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-pink-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400">Easypaisa Account Title</label>
              <input
                value={easypaisaAccountName}
                onChange={(e) => setEasypaisaAccountName(e.target.value)}
                placeholder="Account Holder Name"
                className="mt-1 w-full rounded-xl border border-white/15 bg-zinc-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-pink-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400">My Bank Name</label>
              <input
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="e.g. Meezan Bank / HBL / UBL"
                className="mt-1 w-full rounded-xl border border-white/15 bg-zinc-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-pink-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400">Bank Account Title</label>
              <input
                value={bankAccountTitle}
                onChange={(e) => setBankAccountTitle(e.target.value)}
                placeholder="Account Holder Name"
                className="mt-1 w-full rounded-xl border border-white/15 bg-zinc-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-pink-500"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-zinc-400">
                My Bank Account Number / IBAN
              </label>
              <input
                value={bankAccountNumber}
                onChange={(e) => setBankAccountNumber(e.target.value)}
                placeholder="Enter your Account Number or IBAN (shown only when you fill it)"
                className="mt-1 w-full rounded-xl border border-white/15 bg-zinc-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-pink-500"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-zinc-400">
                My WhatsApp Number (Used ONLY for Order Payment Screenshot Proof Button)
              </label>
              <input
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="03XX-XXXXXXX"
                className="mt-1 w-full rounded-xl border border-white/15 bg-zinc-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-pink-500"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-zinc-400">My Description / Note</label>
              <textarea
                rows={2}
                value={ownerDescription}
                onChange={(e) => setOwnerDescription(e.target.value)}
                placeholder="Private description or store notes..."
                className="mt-1 w-full rounded-xl border border-white/15 bg-zinc-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-pink-500"
              />
            </div>
          </div>

          {profileSavedMsg && (
            <div
              role="status"
              className="rounded-xl border border-emerald-500/40 bg-emerald-950/50 px-4 py-3 text-xs font-semibold text-emerald-200"
            >
              {profileSavedMsg}
            </div>
          )}

          <div className="flex flex-col gap-3 rounded-xl border border-pink-500/30 bg-zinc-900 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-zinc-300">
              Your saved JazzCash, Easypaisa, and WhatsApp numbers are immediately shown in Sania Payment Box and Checkout and stay saved.
            </p>
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-pink-600 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-pink-500 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>{savingProfile ? 'Saving...' : 'Save Owner Profile'}</span>
            </button>
          </div>
        </form>

        {/* Change Owner Password Card */}
        <form
          onSubmit={(e) => void handleChangePassword(e)}
          className="rounded-xl border border-white/10 bg-zinc-900/70 p-4 space-y-3"
        >
          <p className="text-xs font-extrabold uppercase tracking-wider text-pink-400">Change Owner Password</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="relative">
              <input
                type={showCurrPw ? 'text' : 'password'}
                value={currOwnerPw}
                onChange={(e) => setCurrOwnerPw(e.target.value)}
                placeholder="Current Owner Password"
                className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2 pr-10 text-xs text-white outline-none focus:border-pink-500"
              />
              <button
                type="button"
                onClick={() => setShowCurrPw((v) => !v)}
                aria-label={showCurrPw ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
              >
                {showCurrPw ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
            <div className="relative">
              <input
                type={showNewPw ? 'text' : 'password'}
                value={newOwnerPw}
                onChange={(e) => setNewOwnerPw(e.target.value)}
                placeholder="New Owner Password (4+ chars)"
                className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2 pr-10 text-xs text-white outline-none focus:border-pink-500"
              />
              <button
                type="button"
                onClick={() => setShowNewPw((v) => !v)}
                aria-label={showNewPw ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
              >
                {showNewPw ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
          <button
            type="submit"
            disabled={changingPw}
            className="rounded-xl border border-pink-500/50 bg-zinc-950 px-4 py-2 text-xs font-bold text-pink-300 hover:bg-pink-600 hover:text-white"
          >
            {changingPw ? 'Updating...' : 'Update Owner Password'}
          </button>
        </form>

        {/* Quick Actions */}
        <div className="flex flex-wrap gap-3 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={() => navigateTo('/')}
            className="rounded-xl bg-pink-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-pink-500"
          >
            Open Owner View &amp; Daily Report
          </button>
          <button
            type="button"
            onClick={() => void lockSession()}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-5 py-2.5 text-sm font-semibold text-zinc-300 hover:border-rose-400"
          >
            <LogOut className="h-4 w-4" />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </div>
  );
};
