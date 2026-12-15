import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Lock,
  ShieldCheck,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import {
  CourseSlug,
  PUBLIC_COURSES,
  PublicCourseSummary,
} from '../data/learningCatalog';
import { useMarketplace } from '../context/MarketplaceContext';
import { safeFetchJson } from '../utils/safeFetch';
import { syncSunaiOrderToFirestore, FirestoreSunaiOrderPayload } from '../firebase';

interface CourseAccessPayload {
  authenticated: boolean;
  role: string | null;
  customerId?: string;
  unlockedSlugs: CourseSlug[];
  pendingSlugs: CourseSlug[];
}

interface ProtectedLesson {
  lessonNumber: number;
  title: string;
  urduTitle: string;
  durationMinutes: number;
  urduExplanation: string;
  englishKeyLines: string[];
  practiceExercise: string;
}

interface ProtectedCourseData {
  slug: CourseSlug;
  title: string;
  urduTitle: string;
  pricePKR: number;
  lessons: ProtectedLesson[];
}

interface CoursesPageProps {
  selectedSlug?: string;
}

export const CoursesPage: React.FC<CoursesPageProps> = ({ selectedSlug }) => {
  const {
    navigateTo,
    notify,
    accessToken,
    accessRole,
    isUnlocked,
    customerNickname,
    customerPhone,
    publicPaymentInfo,
    syncSaniaFirebaseManager,
  } = useMarketplace();

  const [accessState, setAccessState] = useState<CourseAccessPayload>({
    authenticated: false,
    role: null,
    unlockedSlugs: [],
    pendingSlugs: [],
  });
  const [loadingAccess, setLoadingAccess] = useState(true);

  const [buyCourse, setBuyCourse] = useState<PublicCourseSummary | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'JazzCash' | 'Easypaisa'>('JazzCash');
  const [buyerName, setBuyerName] = useState(customerNickname || '');
  const [buyerPhone, setBuyerPhone] = useState(customerPhone || '');
  const [buyerCity, setBuyerCity] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [copiedNum, setCopiedNum] = useState<'jazzcash' | 'easypaisa' | null>(null);

  const [protectedCourse, setProtectedCourse] = useState<ProtectedCourseData | null>(null);
  const [loadingLessons, setLoadingLessons] = useState(false);
  const [activeLessonIndex, setActiveLessonIndex] = useState(0);

  const activeCourse = useMemo(
    () => (selectedSlug ? PUBLIC_COURSES.find((c) => c.slug === selectedSlug) || null : null),
    [selectedSlug]
  );

  useEffect(() => {
    if (customerNickname && !buyerName) setBuyerName(customerNickname);
    if (customerPhone && !buyerPhone) setBuyerPhone(customerPhone);
  }, [customerNickname, customerPhone, buyerName, buyerPhone]);

  const fetchCourseAccess = useCallback(async () => {
    setLoadingAccess(true);
    try {
      const headers: Record<string, string> = {};
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
      const res = await safeFetchJson<CourseAccessPayload>(
        '/api/customer/courses/access',
        { credentials: 'include', headers },
        'Could not check course access.'
      );
      if (res.ok && res.data) {
        setAccessState(res.data);
      }
    } finally {
      setLoadingAccess(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void fetchCourseAccess();
  }, [fetchCourseAccess, isUnlocked, accessRole]);

  useEffect(() => {
    setActiveLessonIndex(0);
    setProtectedCourse(null);
    if (!activeCourse) return;
    if (!accessState.unlockedSlugs.includes(activeCourse.slug)) return;

    let cancelled = false;
    setLoadingLessons(true);
    const headers: Record<string, string> = {};
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

    void safeFetchJson<{ ok?: boolean; unlocked?: boolean; course?: ProtectedCourseData }>(
      `/api/customer/courses/${encodeURIComponent(activeCourse.slug)}/content`,
      { credentials: 'include', headers },
      'Could not load course lessons.'
    ).then((res) => {
      if (cancelled) return;
      setLoadingLessons(false);
      if (res.ok && res.data?.course) {
        setProtectedCourse(res.data.course);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [activeCourse, accessState.unlockedSlugs, accessToken]);

  function openBuyFlow(course: PublicCourseSummary) {
    if (!isUnlocked) {
      notify('Please sign in or create your customer account first so your course unlocks safely.', 'info');
      navigateTo(`/auth?mode=login&next=/courses/${course.slug}`);
      return;
    }
    setPaymentError('');
    setTransactionId('');
    if (publicPaymentInfo?.jazzCashNumber) setPaymentMethod('JazzCash');
    else if (publicPaymentInfo?.easypaisaNumber) setPaymentMethod('Easypaisa');
    setBuyCourse(course);
  }

  async function handleCopyPaymentNumber(which: 'jazzcash' | 'easypaisa', num: string) {
    if (!num) return;
    try {
      await navigator.clipboard?.writeText(num);
    } catch {
      // ignore clipboard errors
    }
    setPaymentMethod(which === 'jazzcash' ? 'JazzCash' : 'Easypaisa');
    setCopiedNum(which);
    notify(`${which === 'jazzcash' ? 'JazzCash' : 'Easypaisa'} number copied!`, 'success');
    window.setTimeout(() => setCopiedNum((prev) => (prev === which ? null : prev)), 2000);
  }

  async function handleCoursePaymentSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!buyCourse || submittingPayment) return;
    setPaymentError('');

    const cleanName = buyerName.trim();
    const cleanPhone = buyerPhone.trim();
    const cleanTxn = transactionId.trim();
    if (!cleanName || cleanPhone.replace(/\D/g, '').length < 7) {
      setPaymentError('Please enter your Full Name and valid Mobile Number (7+ digits).');
      return;
    }
    if (cleanTxn.length < 5) {
      setPaymentError('Please enter your real Transaction ID (TID).');
      return;
    }

    setSubmittingPayment(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

      const res = await safeFetchJson<{
        ok?: boolean;
        error?: string;
        order?: FirestoreSunaiOrderPayload;
      }>(
        '/api/public/orders',
        {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({
            kind: 'course',
            itemSlug: buyCourse.slug,
            title: buyCourse.title,
            price: buyCourse.pricePKR,
            currency: 'PKR',
            buyerName: cleanName,
            buyerContact: cleanPhone,
            buyerCity: buyerCity.trim() || 'Pakistan',
            paymentMethod,
            transactionId: cleanTxn,
            awaitingPaymentCheck: true,
          }),
        },
        'Could not submit course payment right now.'
      );

      if (!res.ok || !res.data?.order) {
        setPaymentError(res.errorText || 'Please check your Transaction ID and try again.');
        return;
      }

      void syncSunaiOrderToFirestore(res.data.order).catch(() => false);
      void syncSaniaFirebaseManager({ silent: true }).catch(() => undefined);
      window.dispatchEvent(new CustomEvent('sunai:owner-dashboard-refresh'));
      window.dispatchEvent(new CustomEvent('sunai:order-confirmed', { detail: { order: res.data.order } }));

      setBuyCourse(null);
      notify('Your payment is pending, owner will verify soon. Course unlocks after owner verification.', 'success');
      await fetchCourseAccess();
    } finally {
      setSubmittingPayment(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigateTo(activeCourse ? '/courses' : '/')}
          className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-bold text-zinc-700 hover:border-pink-400 hover:text-pink-600"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{activeCourse ? 'All 4 Courses' : 'Back to Home'}</span>
        </button>

        <button
          type="button"
          onClick={() => navigateTo('/interview-kit')}
          className="inline-flex items-center gap-2 rounded-xl border border-pink-200 bg-pink-50 px-4 py-2 text-xs font-bold text-pink-700 hover:bg-pink-100"
        >
          <Sparkles className="h-4 w-4" />
          <span>Open Free Urdu Interview Kit</span>
        </button>
      </div>

      {/* Course Catalog Grid View */}
      {!activeCourse && (
        <>
          <div className="mt-6 rounded-3xl border border-zinc-200 bg-zinc-950 p-6 sm:p-9 text-white shadow-xl">
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-pink-400">
              SUN AI Career Academy
            </p>
            <h1 className="mt-2 font-editorial text-3xl sm:text-4xl font-bold">
              Practical Skill Courses in Urdu &amp; English
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-zinc-300">
              Each course includes step-by-step lessons, Urdu explanations, English examples, and practical exercises. Lessons unlock strictly for your verified buyer account once the Owner verifies your payment.
            </p>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {PUBLIC_COURSES.map((course) => {
              const isCourseUnlocked = accessState.unlockedSlugs.includes(course.slug);
              const isCoursePending = accessState.pendingSlugs.includes(course.slug);

              return (
                <div
                  key={course.slug}
                  className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm transition hover:border-pink-300"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-pink-50 px-3 py-1 text-xs font-extrabold text-pink-700">
                        <BookOpen className="h-3.5 w-3.5" />
                        <span>{course.lessonsCount} Lessons</span>
                      </span>
                      <span className="font-mono text-lg font-black text-zinc-950">
                        Rs {course.pricePKR.toLocaleString('en-US')}
                      </span>
                    </div>

                    <h2 className="mt-3 font-editorial text-2xl font-bold text-zinc-950">
                      {course.title}
                    </h2>
                    <p className="text-sm font-bold text-pink-600" dir="rtl">
                      {course.urduTitle}
                    </p>
                    <p className="mt-2 text-xs sm:text-sm text-zinc-600">{course.tagline}</p>

                    <div className="mt-4 rounded-xl border border-zinc-100 bg-zinc-50 p-4">
                      <p className="text-xs font-extrabold uppercase tracking-wider text-zinc-800">
                        What You Will Learn:
                      </p>
                      <ul className="mt-2 space-y-1.5">
                        {course.whatYouWillLearn.slice(0, 4).map((point) => (
                          <li key={point} className="flex items-start gap-2 text-xs text-zinc-700">
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-4">
                    <button
                      type="button"
                      onClick={() => navigateTo(`/courses/${course.slug}`)}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-xs font-bold text-zinc-900 hover:border-pink-400"
                    >
                      <span>{isCourseUnlocked ? 'Open Course Lessons' : 'View Curriculum'}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>

                    {isCourseUnlocked ? (
                      <button
                        type="button"
                        onClick={() => navigateTo(`/courses/${course.slug}`)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-500"
                      >
                        <Unlock className="h-3.5 w-3.5" />
                        <span>Verified · Open</span>
                      </button>
                    ) : isCoursePending ? (
                      <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-800">
                        <Clock className="h-3.5 w-3.5" />
                        <span>Pending Verification</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openBuyFlow(course)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-pink-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-pink-500"
                      >
                        <span>Buy · Rs {course.pricePKR.toLocaleString('en-US')}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Single Course Detail + Strictly Gated Course Content */}
      {activeCourse && (
        <div className="mt-6 space-y-6">
          <div className="rounded-3xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-sm">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
              <div className="max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-pink-50 px-3 py-1 text-xs font-extrabold text-pink-700">
                    {activeCourse.lessonsCount} Lessons
                  </span>
                  <span className="rounded-lg bg-zinc-100 px-3 py-1 text-xs font-bold text-zinc-700">
                    {activeCourse.level}
                  </span>
                </div>
                <h1 className="mt-3 font-editorial text-3xl sm:text-4xl font-bold text-zinc-950">
                  {activeCourse.title}
                </h1>
                <p className="mt-1 text-lg font-bold text-pink-600" dir="rtl">
                  {activeCourse.urduTitle}
                </p>
                <p className="mt-2 text-sm text-zinc-600">{activeCourse.tagline}</p>
                <p className="mt-1 text-sm text-zinc-700" dir="rtl">
                  {activeCourse.urduTagline}
                </p>
              </div>

              <div className="shrink-0 rounded-2xl border border-zinc-200 bg-zinc-50 p-5 sm:min-w-[260px]">
                <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">Course Fee</p>
                <p className="mt-1 font-mono text-3xl font-black text-zinc-950">
                  Rs {activeCourse.pricePKR.toLocaleString('en-US')}
                </p>
                <p className="text-[11px] text-zinc-500">
                  {activeCourse.lessonsCount} Complete Urdu + English Lessons
                </p>

                {loadingAccess ? (
                  <p className="mt-4 text-xs font-semibold text-zinc-500">Checking access...</p>
                ) : accessState.unlockedSlugs.includes(activeCourse.slug) ? (
                  <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-extrabold text-emerald-800">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                    <span>Verified Access Active for Your Account</span>
                  </div>
                ) : accessState.pendingSlugs.includes(activeCourse.slug) ? (
                  <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-bold text-amber-900">
                    Your payment is pending, owner will verify soon. Lessons open automatically once verified.
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => openBuyFlow(activeCourse)}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-pink-600 px-5 py-3 text-sm font-extrabold text-white shadow hover:bg-pink-500"
                  >
                    <span>Buy Course Now</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {/* What You Will Learn */}
            <div className="mt-6 border-t border-zinc-100 pt-6">
              <h2 className="text-base font-extrabold text-zinc-950">What You Will Learn</h2>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {activeCourse.whatYouWillLearn.map((item) => (
                  <div key={item} className="flex items-start gap-2 rounded-xl border border-zinc-100 bg-zinc-50 p-3 text-xs sm:text-sm text-zinc-800">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Protected Lesson Area vs Locked Syllabus Preview */}
          {accessState.unlockedSlugs.includes(activeCourse.slug) ? (
            <div className="rounded-3xl border border-emerald-200 bg-white p-6 sm:p-8 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                    <Unlock className="h-4 w-4" />
                    <span>Unlocked Full Course Content</span>
                  </span>
                  <h2 className="mt-1 font-editorial text-2xl font-bold text-zinc-950">
                    {activeCourse.title} — All {activeCourse.lessonsCount} Lessons
                  </h2>
                </div>
              </div>

              {loadingLessons || !protectedCourse ? (
                <p className="py-10 text-center text-sm text-zinc-500">Loading your verified lessons...</p>
              ) : (
                <div className="mt-6 grid gap-6 lg:grid-cols-[290px,1fr]">
                  <div className="space-y-1.5">
                    {protectedCourse.lessons.map((lesson, idx) => (
                      <button
                        key={lesson.lessonNumber}
                        type="button"
                        onClick={() => setActiveLessonIndex(idx)}
                        className={`w-full rounded-xl border p-3 text-left transition-colors ${
                          activeLessonIndex === idx
                            ? 'border-pink-500 bg-pink-50 text-zinc-950'
                            : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-pink-300'
                        }`}
                      >
                        <p className="text-[11px] font-extrabold text-pink-600">
                          Lesson {lesson.lessonNumber} · {lesson.durationMinutes} min
                        </p>
                        <p className="mt-0.5 text-xs font-bold text-zinc-950">{lesson.title}</p>
                        <p className="mt-0.5 text-xs text-zinc-600" dir="rtl">
                          {lesson.urduTitle}
                        </p>
                      </button>
                    ))}
                  </div>

                  {protectedCourse.lessons[activeLessonIndex] && (
                    <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-5 sm:p-6">
                      {(() => {
                        const l = protectedCourse.lessons[activeLessonIndex];
                        return (
                          <>
                            <span className="rounded-md bg-pink-100 px-2.5 py-1 text-[11px] font-extrabold text-pink-800">
                              Lesson {l.lessonNumber} of {protectedCourse.lessons.length} · {l.durationMinutes} min
                            </span>
                            <h3 className="mt-3 font-editorial text-2xl font-bold text-zinc-950">
                              {l.title}
                            </h3>
                            <p className="mt-1 text-base font-bold text-pink-700" dir="rtl">
                              {l.urduTitle}
                            </p>

                            <div className="mt-4 rounded-xl border border-zinc-200 bg-white p-4" dir="rtl">
                              <p className="text-xs font-extrabold text-zinc-500">اردو سبق (Urdu Explanation):</p>
                              <p className="mt-1.5 text-sm sm:text-base leading-relaxed text-zinc-900">
                                {l.urduExplanation}
                              </p>
                            </div>

                            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                              <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-900">
                                Key English Lines &amp; Examples:
                              </p>
                              <ul className="mt-2 space-y-1.5">
                                {l.englishKeyLines.map((line) => (
                                  <li key={line} className="text-xs sm:text-sm font-medium text-zinc-900">
                                    • {line}
                                  </li>
                                ))}
                              </ul>
                            </div>

                            <div className="mt-4 rounded-xl border border-pink-200 bg-pink-50/70 p-4" dir="rtl">
                              <p className="text-xs font-extrabold text-pink-900">عملی مشق (Practice Exercise):</p>
                              <p className="mt-1 text-sm text-zinc-900">{l.practiceExercise}</p>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-3xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-zinc-500">
                    <Lock className="h-4 w-4 text-pink-600" />
                    <span>Lesson Syllabus ({activeCourse.lessonsCount} Lessons — Unlocks After Verification)</span>
                  </span>
                  <h2 className="mt-1 font-editorial text-2xl font-bold text-zinc-950">
                    Course Curriculum
                  </h2>
                </div>
                {!accessState.pendingSlugs.includes(activeCourse.slug) && (
                  <button
                    type="button"
                    onClick={() => openBuyFlow(activeCourse)}
                    className="rounded-xl bg-pink-600 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-pink-500"
                  >
                    Buy to Unlock All {activeCourse.lessonsCount} Lessons
                  </button>
                )}
              </div>

              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {activeCourse.lessonOutlines.map((l) => (
                  <div
                    key={l.lessonNumber}
                    className="flex items-start justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5"
                  >
                    <div>
                      <p className="text-[11px] font-extrabold text-pink-600">
                        Lesson {l.lessonNumber} · {l.durationMinutes} min
                      </p>
                      <p className="text-xs sm:text-sm font-bold text-zinc-900">{l.title}</p>
                      <p className="mt-0.5 text-xs text-zinc-600" dir="rtl">
                        {l.urduTitle}
                      </p>
                    </div>
                    <Lock className="mt-1 h-4 w-4 shrink-0 text-zinc-400" />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Course Payment Modal (JazzCash / Easypaisa Copy + Pending Proof) */}
      {buyCourse && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div className="relative w-full max-w-md rounded-2xl border border-pink-200 bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setBuyCourse(null)}
              aria-label="Close payment modal"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
            >
              <X className="h-4 w-4" />
            </button>

            <p className="text-xs font-extrabold uppercase tracking-wider text-pink-600">
              Course Enrollment Payment
            </p>
            <h2 className="mt-1 font-editorial text-2xl font-bold text-zinc-950">
              {buyCourse.title}
            </h2>
            <p className="mt-1 font-mono text-lg font-black text-emerald-700">
              Total Amount: Rs {buyCourse.pricePKR.toLocaleString('en-US')}
            </p>

            {/* Owner JazzCash & Easypaisa Copy Boxes */}
            <div className="mt-4 space-y-2">
              <div
                onClick={() => setPaymentMethod('JazzCash')}
                className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border p-3 ${
                  paymentMethod === 'JazzCash'
                    ? 'border-pink-500 bg-pink-50/70'
                    : 'border-zinc-200 bg-zinc-50'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-zinc-900">
                    JazzCash {publicPaymentInfo?.jazzCashAccountName ? `· ${publicPaymentInfo.jazzCashAccountName}` : ''}
                  </p>
                  <p className="truncate font-mono text-xs font-bold text-zinc-700">
                    {publicPaymentInfo?.jazzCashNumber || 'Owner number not configured yet'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!publicPaymentInfo?.jazzCashNumber}
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleCopyPaymentNumber('jazzcash', publicPaymentInfo?.jazzCashNumber || '');
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-zinc-800 disabled:opacity-40"
                >
                  {copiedNum === 'jazzcash' ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                  <span>{copiedNum === 'jazzcash' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              <div
                onClick={() => setPaymentMethod('Easypaisa')}
                className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border p-3 ${
                  paymentMethod === 'Easypaisa'
                    ? 'border-emerald-500 bg-emerald-50/70'
                    : 'border-zinc-200 bg-zinc-50'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-zinc-900">
                    Easypaisa {publicPaymentInfo?.easypaisaAccountName ? `· ${publicPaymentInfo.easypaisaAccountName}` : ''}
                  </p>
                  <p className="truncate font-mono text-xs font-bold text-zinc-700">
                    {publicPaymentInfo?.easypaisaNumber || 'Owner number not configured yet'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!publicPaymentInfo?.easypaisaNumber}
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleCopyPaymentNumber('easypaisa', publicPaymentInfo?.easypaisaNumber || '');
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-zinc-800 disabled:opacity-40"
                >
                  {copiedNum === 'easypaisa' ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                  <span>{copiedNum === 'easypaisa' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <form onSubmit={(e) => void handleCoursePaymentSubmit(e)} className="mt-4 space-y-3">
              <input
                required
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
                placeholder="Your Full Name *"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs sm:text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  type="tel"
                  value={buyerPhone}
                  onChange={(e) => setBuyerPhone(e.target.value)}
                  placeholder="Phone Number *"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs sm:text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
                />
                <input
                  value={buyerCity}
                  onChange={(e) => setBuyerCity(e.target.value)}
                  placeholder="City"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs sm:text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
                />
              </div>
              <input
                required
                value={transactionId}
                onChange={(e) => setTransactionId(e.target.value)}
                placeholder="Transaction ID likhen *"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 font-mono text-xs sm:text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
              />

              {paymentError && <p className="text-xs font-semibold text-rose-600">{paymentError}</p>}

              <button
                type="submit"
                disabled={submittingPayment}
                className="flex w-full items-center justify-center rounded-xl bg-pink-600 px-5 py-3 text-sm font-extrabold text-white hover:bg-pink-500 disabled:opacity-50"
              >
                {submittingPayment ? 'Submitting...' : 'Payment Done'}
              </button>
              <p className="text-center text-[11px] text-zinc-500">
                After payment, your order stays Pending Proof until Owner verifies TID in real payment app.
              </p>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
