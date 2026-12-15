import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import {
  AccessLevel,
  AccessRole,
  DailyReportEntry,
  DailyStreakInfo,
  OwnerProfileFields,
  OwnerProfitVault,
  PublicPaymentInfo,
  ServiceOrderItem,
} from '../types';
import { SITE_DOMAIN_URL } from '../data/seedCatalog';
import {
  auth,
  fetchOrdersFromFirestoreForAdmin,
  fetchPublicPaymentConfigFromFirestore,
  googleProvider,
  syncGoogleUserProfile,
  syncPublicPaymentConfigToFirestore,
  syncSunaiDailyReportToFirestore,
  syncSunaiOrderToFirestore,
  syncSunaiProfitEntryToFirestore,
  syncSunaiProfitWalletToFirestore,
} from '../firebase';
import { safeFetchJson } from '../utils/safeFetch';

export interface ToastMessage {
  id: string;
  kind: 'success' | 'error' | 'info';
  text: string;
}

export type HomeTab = 'business_file' | 'resume' | 'cv_check' | 'courses' | 'vip';

const STREAK_VISITOR_KEY = 'sunai_visitor_id';
const STREAK_CACHE_KEY = 'sunai_daily_streak';

interface AccessSessionPayload {
  configured: boolean;
  ownerConfigured?: boolean;
  customersCount?: number;
  authenticated: boolean;
  role: AccessRole | null;
  accessLevel: AccessLevel | null;
  customerId?: string | null;
  nickname?: string | null;
  email?: string | null;
  photoUrl?: string | null;
  phone?: string | null;
  ownerEmail?: string | null;
  referralCode?: string | null;
  token?: string;
}

export interface OwnerSettingsState {
  jazzCashNumber: string;
  jazzCashAccountName: string;
  easypaisaNumber: string;
  easypaisaAccountName: string;
  bankName: string;
  bankAccountTitle: string;
  bankAccountNumber: string;
  whatsappNumber: string;
}

interface ClaimOwnerSetupPayload extends OwnerProfileFields {
  ownerPassword: string;
}

interface MarketplaceContextValue {
  accessReady: boolean;
  accessConfigured: boolean;
  ownerConfigured: boolean;
  isUnlocked: boolean;
  accessRole: AccessRole | null;
  accessLevel: AccessLevel | null;
  accessToken: string | null;
  customerId: string | null;
  customerNickname: string | null;
  customerEmail: string | null;
  customerPhotoUrl: string | null;
  customerPhone: string | null;
  customerReferralCode: string | null;
  ownerEmail: string | null;
  isAuthenticatedOwner: boolean;
  ownerProfile: OwnerProfileFields | null;
  ownerSettings: OwnerSettingsState | null;
  publicPaymentInfo: PublicPaymentInfo;
  refreshPublicPaymentInfo: () => Promise<void>;
  saveOwnerProfile: (profile: OwnerProfileFields, ownerPassword?: string) => Promise<void>;
  changeOwnerPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  refreshOwnerProfile: () => Promise<void>;
  saveOwnerSettings: (
    settingsOrJazzCash:
      | string
      | {
          jazzCashNumber: string;
          jazzCashAccountName?: string;
          easypaisaNumber: string;
          easypaisaAccountName?: string;
          whatsappNumber: string;
        },
    jazzCashAccountName?: string,
    ownerPassword?: string
  ) => Promise<void>;
  isOwnerActive: boolean;
  displayUserName: string;
  streak: DailyStreakInfo | null;
  refreshAccessSession: () => Promise<void>;
  refreshOwnerSettings: () => Promise<void>;
  sendCustomerOtp: (phone: string) => Promise<{ maskedPhone: string; verificationCodePreview?: string }>;
  customerSignup: (params: {
    name: string;
    phone: string;
    email?: string;
    otp?: string;
    password: string;
    referralCode?: string;
  }) => Promise<AccessRole>;
  customerLogin: (identifier: string, password: string) => Promise<AccessRole>;
  continueWithGoogle: () => Promise<{ role: AccessRole; isNewUser: boolean }>;
  resetCustomerPassword: (params: { phone: string; otp: string; newPassword: string }) => Promise<void>;
  lockSession: () => Promise<void>;
  toasts: ToastMessage[];
  notify: (text: string, kind?: ToastMessage['kind']) => void;
  dismissToast: (id: string) => void;
  navigateTo: (path: string) => void;
  currentPath: string;
  activeHomeTab: HomeTab;
  setActiveHomeTab: (tab: HomeTab) => void;
  openConciergeChat: () => void;
  syncSaniaFirebaseManager: (opts?: { silent?: boolean }) => Promise<{
    ok: boolean;
    syncedOrders: number;
    syncedProfitEntries: number;
    walletSynced: boolean;
    reportSynced: boolean;
  }>;
}

const DEFAULT_PUBLIC_PAYMENT: PublicPaymentInfo = {
  hasJazzCash: false,
  jazzCashNumber: '',
  jazzCashAccountName: '',
  hasEasypaisa: false,
  easypaisaNumber: '',
  easypaisaAccountName: '',
  hasBank: false,
  bankName: '',
  bankAccountTitle: '',
  bankAccountNumber: '',
  whatsappNumber: '',
  bitlyShareUrl: SITE_DOMAIN_URL,
};

const MarketplaceContext = createContext<MarketplaceContextValue | null>(null);

const makeId = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

function getOrCreateStreakVisitorId(): string {
  try {
    const existing = localStorage.getItem(STREAK_VISITOR_KEY);
    if (existing) return existing;
    const created = `vis_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    localStorage.setItem(STREAK_VISITOR_KEY, created);
    return created;
  } catch {
    return 'vis_guest';
  }
}

function readCachedStreak(): DailyStreakInfo | null {
  try {
    const raw = localStorage.getItem(STREAK_CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as DailyStreakInfo;
  } catch {
    return null;
  }
}

export const MarketplaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [accessReady, setAccessReady] = useState(false);
  const [ownerConfigured, setOwnerConfigured] = useState(false);
  const [accessRole, setAccessRole] = useState<AccessRole | null>(null);
  const [accessLevel, setAccessLevel] = useState<AccessLevel | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [customerNickname, setCustomerNickname] = useState<string | null>(null);
  const [customerEmail, setCustomerEmail] = useState<string | null>(null);
  const [customerPhotoUrl, setCustomerPhotoUrl] = useState<string | null>(null);
  const [customerPhone, setCustomerPhone] = useState<string | null>(null);
  const [customerReferralCode, setCustomerReferralCode] = useState<string | null>(null);
  const [ownerEmail, setOwnerEmail] = useState<string | null>(null);

  const [ownerProfile, setOwnerProfile] = useState<OwnerProfileFields | null>(null);
  const [ownerSettings, setOwnerSettings] = useState<OwnerSettingsState | null>(null);
  const [publicPaymentInfo, setPublicPaymentInfo] = useState<PublicPaymentInfo>(DEFAULT_PUBLIC_PAYMENT);

  const [streak, setStreak] = useState<DailyStreakInfo | null>(() => readCachedStreak());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [currentPath, setCurrentPath] = useState<string>(
    () => window.location.pathname + window.location.search
  );
  const [activeHomeTab, setActiveHomeTab] = useState<HomeTab>('business_file');

  const isUnlocked = accessRole !== null;
  const isAuthenticatedOwner = accessRole === 'owner';
  const isOwnerActive = isAuthenticatedOwner;
  const displayUserName = isOwnerActive
    ? customerNickname || 'SUN AI Owner'
    : isUnlocked
    ? customerNickname || 'SUN AI Member'
    : 'Guest';

  const notify = useCallback((text: string, kind: ToastMessage['kind'] = 'info') => {
    const id = makeId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, kind, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const navigateTo = useCallback((to: string) => {
    window.history.pushState({}, '', to);
    setCurrentPath(window.location.pathname + window.location.search);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openConciergeChat = useCallback(() => {
    window.dispatchEvent(new CustomEvent('sunai:open-chat'));
  }, []);

  const refreshPublicPaymentInfo = useCallback(async () => {
    const [res, cloudConfig] = await Promise.all([
      safeFetchJson<PublicPaymentInfo>('/api/public/payment-info', {
        cache: 'no-store',
      }),
      fetchPublicPaymentConfigFromFirestore().catch(() => null),
    ]);

    const serverInfo = res.ok && res.data ? res.data : DEFAULT_PUBLIC_PAYMENT;
    const jazzCashNumber = serverInfo.jazzCashNumber.trim() || cloudConfig?.jazzCashNumber || '';
    const jazzCashAccountName =
      serverInfo.jazzCashAccountName.trim() || cloudConfig?.jazzCashAccountName || '';
    const easypaisaNumber = serverInfo.easypaisaNumber.trim() || cloudConfig?.easypaisaNumber || '';
    const easypaisaAccountName =
      serverInfo.easypaisaAccountName.trim() || cloudConfig?.easypaisaAccountName || '';
    const whatsappNumber = serverInfo.whatsappNumber.trim() || cloudConfig?.whatsappNumber || '';

    setPublicPaymentInfo({
      ...serverInfo,
      hasJazzCash: Boolean(jazzCashNumber),
      jazzCashNumber,
      jazzCashAccountName,
      hasEasypaisa: Boolean(easypaisaNumber),
      easypaisaNumber,
      easypaisaAccountName,
      whatsappNumber,
    });
  }, []);

  const refreshOwnerProfile = useCallback(async () => {
    if (!isAuthenticatedOwner) {
      setOwnerProfile(null);
      setOwnerSettings(null);
      return;
    }
    const headers: Record<string, string> = {};
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    const res = await safeFetchJson<{
      ownerProfile?: OwnerProfileFields;
      ownerSettings?: OwnerSettingsState;
    }>('/api/owner/dashboard', {
      cache: 'no-store',
      credentials: 'include',
      headers,
    });
    if (res.ok && res.data) {
      if (res.data.ownerProfile) setOwnerProfile(res.data.ownerProfile);
      if (res.data.ownerSettings) setOwnerSettings(res.data.ownerSettings);
    }
  }, [isAuthenticatedOwner, accessToken]);

  const syncSaniaFirebaseManager = useCallback(
    async (opts?: { silent?: boolean }) => {
      const fbUser = auth.currentUser;
      const isOwnerGoogle =
        Boolean(fbUser?.uid && fbUser.emailVerified) &&
        (fbUser?.email || '').toLowerCase() === 'fitratmanzoor21@gmail.com';
      if (!isAuthenticatedOwner || !isOwnerGoogle) {
        return {
          ok: false,
          syncedOrders: 0,
          syncedProfitEntries: 0,
          walletSynced: false,
          reportSynced: false,
        };
      }

      const headers: Record<string, string> = {};
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
      const res = await safeFetchJson<{
        server_today?: string;
        orders?: ServiceOrderItem[];
        profitVault?: OwnerProfitVault;
        todayDailyReport?: DailyReportEntry | null;
        ownerSettings?: OwnerSettingsState;
      }>('/api/owner/dashboard', {
        cache: 'no-store',
        credentials: 'include',
        headers,
      });

      if (!res.ok || !res.data) {
        return {
          ok: false,
          syncedOrders: 0,
          syncedProfitEntries: 0,
          walletSynced: false,
          reportSynced: false,
        };
      }

      let orders = res.data.orders || [];

      // Restore any cloud orders missing from server disk store so nothing disappears across device/server restarts
      const cloudOrders = await fetchOrdersFromFirestoreForAdmin().catch(() => []);
      const localIds = new Set(orders.map((o) => o.id));
      const missingLocally = cloudOrders.filter((co) => !localIds.has(co.id));
      if (missingLocally.length > 0) {
        const restoreRes = await safeFetchJson<{ ok?: boolean; restoredCount?: number }>(
          '/api/owner/orders/restore-from-cloud',
          {
            method: 'POST',
            credentials: 'include',
            headers: {
              ...headers,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ orders: missingLocally }),
          }
        );
        if (restoreRes.ok && (restoreRes.data?.restoredCount || 0) > 0) {
          const refreshed = await safeFetchJson<{
            orders?: ServiceOrderItem[];
          }>('/api/owner/dashboard', {
            cache: 'no-store',
            credentials: 'include',
            headers,
          });
          if (refreshed.ok && refreshed.data?.orders) {
            orders = refreshed.data.orders;
          }
        }
      }

      let syncedOrders = 0;
      for (const ord of orders) {
        const method =
          ord.paymentMethod === 'Cash on Delivery' ||
          ord.paymentMethod === 'JazzCash' ||
          ord.paymentMethod === 'Easypaisa' ||
          ord.paymentMethod === 'Bank Transfer' ||
          ord.paymentMethod === 'Paid Reference'
            ? ord.paymentMethod
            : 'Paid Reference';
        const ok = await syncSunaiOrderToFirestore({
          id: ord.id,
          kind: ord.kind,
          title: ord.title,
          buyerName: ord.buyerName,
          buyerContact: ord.buyerContact || 'N/A',
          buyerCity: ord.buyerCity || 'Pakistan',
          buyerCountry: ord.buyerCountry || 'Pakistan',
          baseAmount: Number(ord.baseAmount ?? Math.round(Number(ord.price || 0) / 1.15)),
          price: Number(ord.price || 1),
          currency: ord.currency || 'PKR',
          profit15Amount: Number(ord.profit15Amount ?? 0),
          paymentMethod: method,
          transactionId: ord.transactionId || 'ORDER-REF',
          paymentVerified: Boolean(ord.paymentVerified),
          status: ord.status,
          trackingStatus: ord.trackingStatus || 'Order Confirmed',
          courierName: ord.courierName || '',
          trackingNumber: ord.trackingNumber || '',
        }).catch(() => false);
        if (ok) syncedOrders += 1;
      }

      if (res.data.ownerSettings) {
        await syncPublicPaymentConfigToFirestore({
          jazzCashNumber: res.data.ownerSettings.jazzCashNumber || '',
          jazzCashAccountName: res.data.ownerSettings.jazzCashAccountName || '',
          easypaisaNumber: res.data.ownerSettings.easypaisaNumber || '',
          easypaisaAccountName: res.data.ownerSettings.easypaisaAccountName || '',
          whatsappNumber: res.data.ownerSettings.whatsappNumber || '',
        }).catch(() => false);
      }

      const vault = res.data.profitVault;
      let syncedProfitEntries = 0;
      for (const entry of (vault?.recentEntries || []).slice(0, 250)) {
        const ok = await syncSunaiProfitEntryToFirestore({
          id: entry.id,
          sourceType: entry.sourceType,
          referenceId: entry.referenceId,
          title: entry.title,
          customerName: entry.customerName,
          paymentMethod: entry.paymentMethod,
          currency: entry.currency,
          baseAmountPKR: entry.baseAmountPKR,
          grossAmountPKR: entry.grossAmountPKR,
          profit15PKR: entry.profit15PKR,
          date: entry.date,
        }).catch(() => false);
        if (ok) syncedProfitEntries += 1;
      }

      const todayStr = res.data.server_today || vault?.todayDate || new Date().toISOString().slice(0, 10);
      const verifiedOrdersToday = orders.filter(
        (o) =>
          Boolean(o.paymentVerified) &&
          o.status !== 'Pending Proof' &&
          o.status !== 'Rejected' &&
          String(o.createdAt || '').slice(0, 10) === todayStr
      );
      const latestVerifiedOrder = orders.find(
        (o) => Boolean(o.paymentVerified) && o.status !== 'Pending Proof' && o.status !== 'Rejected'
      );
      const walletSynced = await syncSunaiProfitWalletToFirestore({
        totalOrdersCount: vault?.totalSalesCount ?? 0,
        totalGrossPKR: vault?.totalGrossSalesPKR || 0,
        total15ProfitPKR: vault?.totalProfit15PKR || 0,
        todayDate: todayStr,
        todayOrdersCount: vault?.todaySalesCount ?? verifiedOrdersToday.length,
        todayGrossPKR: vault?.todayIncomePKR || 0,
        today15ProfitPKR: vault?.today15ProfitPKR || 0,
        lastOrderId: latestVerifiedOrder?.id || '',
        lastOrderTitle: latestVerifiedOrder?.title || '',
      }).catch(() => false);

      const report = res.data.todayDailyReport;
      const reportSynced = await syncSunaiDailyReportToFirestore({
        date: report?.date || todayStr,
        visitorsToday: report?.dailyAnalytics?.visitorsToday ?? report?.visitorsTodayCount ?? 0,
        todayOrdersCount: report?.todayOrdersCount ?? vault?.todaySalesCount ?? verifiedOrdersToday.length,
        todayJobsAppliedCount: report?.todayJobsAppliedCount ?? 0,
        todayGrossPKR: report?.todayProfitRs ?? vault?.todayIncomePKR ?? 0,
        today15ProfitPKR: report?.today15PercentProfitRs ?? vault?.today15ProfitPKR ?? 0,
        allTime15ProfitPKR: vault?.totalProfit15PKR ?? 0,
        summaryText: report?.fullReportEnglish || `SUN AI Daily Report (${todayStr})`,
      }).catch(() => false);

      if (!opts?.silent) {
        notify(
          `Firebase synced: ${syncedOrders} order(s), 15% Profit Wallet & Daily Report updated.`,
          'success'
        );
      }

      return {
        ok: true,
        syncedOrders,
        syncedProfitEntries,
        walletSynced,
        reportSynced,
      };
    },
    [accessToken, isAuthenticatedOwner, notify]
  );

  useEffect(() => {
    if (isAuthenticatedOwner) {
      void refreshOwnerProfile();
      void syncSaniaFirebaseManager({ silent: true });
    } else {
      setOwnerProfile(null);
      setOwnerSettings(null);
    }
  }, [isAuthenticatedOwner, refreshOwnerProfile, syncSaniaFirebaseManager]);



  useEffect(() => {
    if (!isAuthenticatedOwner) return;
    let cancelled = false;
    void (async () => {
      const cloudConfig = await fetchPublicPaymentConfigFromFirestore().catch(() => null);
      if (cancelled || !cloudConfig) return;
      const needsRestore =
        (!ownerSettings?.jazzCashNumber && Boolean(cloudConfig.jazzCashNumber)) ||
        (!ownerSettings?.easypaisaNumber && Boolean(cloudConfig.easypaisaNumber)) ||
        (!ownerSettings?.whatsappNumber && Boolean(cloudConfig.whatsappNumber));
      if (!needsRestore) return;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
      const res = await safeFetchJson<{ changed?: boolean }>(
        '/api/owner/payment-info/restore',
        {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify(cloudConfig),
        }
      );
      if (res.ok && res.data?.changed && !cancelled) {
        await Promise.all([refreshOwnerProfile(), refreshPublicPaymentInfo()]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    isAuthenticatedOwner,
    accessToken,
    ownerSettings?.jazzCashNumber,
    ownerSettings?.easypaisaNumber,
    ownerSettings?.whatsappNumber,
    refreshOwnerProfile,
    refreshPublicPaymentInfo,
  ]);

  const saveOwnerProfile = useCallback(
    async (profile: OwnerProfileFields, ownerPassword?: string) => {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (ownerPassword?.trim()) headers['x-owner-password'] = ownerPassword.trim();
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
      const res = await safeFetchJson<{ ok?: boolean; ownerProfile?: OwnerProfileFields; error?: string }>(
        '/api/owner/profile',
        {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify(profile),
        },
        'Access Denied'
      );
      if (!res.ok || !res.data?.ownerProfile) {
        throw new Error(res.errorText || 'Access Denied');
      }
      setOwnerProfile(res.data.ownerProfile);
      setOwnerSettings({
        jazzCashNumber: res.data.ownerProfile.jazzCashNumber,
        jazzCashAccountName: res.data.ownerProfile.jazzCashAccountName,
        easypaisaNumber: res.data.ownerProfile.easypaisaNumber,
        easypaisaAccountName: res.data.ownerProfile.easypaisaAccountName,
        bankName: res.data.ownerProfile.bankName || '',
        bankAccountTitle: res.data.ownerProfile.bankAccountTitle || '',
        bankAccountNumber: res.data.ownerProfile.bankAccountNumber || '',
        whatsappNumber: res.data.ownerProfile.whatsappNumber,
      });
      await syncPublicPaymentConfigToFirestore({
        jazzCashNumber: res.data.ownerProfile.jazzCashNumber,
        jazzCashAccountName: res.data.ownerProfile.jazzCashAccountName,
        easypaisaNumber: res.data.ownerProfile.easypaisaNumber,
        easypaisaAccountName: res.data.ownerProfile.easypaisaAccountName,
        whatsappNumber: res.data.ownerProfile.whatsappNumber,
      }).catch(() => false);
      await refreshPublicPaymentInfo();
      notify('Private Owner Profile saved safely.', 'success');
    },
    [accessToken, notify, refreshPublicPaymentInfo]
  );

  const changeOwnerPassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'x-owner-password': currentPassword.trim(),
      };
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
      const res = await safeFetchJson<{ ok?: boolean; error?: string }>(
        '/api/owner/password/change',
        {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({ newPassword: newPassword.trim() }),
        },
        'Access Denied'
      );
      if (!res.ok) {
        throw new Error(res.errorText || 'Access Denied');
      }
      notify('Owner Password updated securely!', 'success');
    },
    [accessToken, notify]
  );

  const saveOwnerSettings = useCallback(
    async (
      settingsOrJazzCash:
        | string
        | {
            jazzCashNumber: string;
            jazzCashAccountName?: string;
            easypaisaNumber: string;
            easypaisaAccountName?: string;
            whatsappNumber: string;
          },
      jazzCashAccountNameArg = '',
      ownerPassword?: string
    ) => {
      const payload =
        typeof settingsOrJazzCash === 'string'
          ? {
              jazzCashNumber: settingsOrJazzCash.trim(),
              jazzCashAccountName: jazzCashAccountNameArg.trim(),
            }
          : {
              jazzCashNumber: settingsOrJazzCash.jazzCashNumber.trim(),
              ...(settingsOrJazzCash.jazzCashAccountName !== undefined
                ? { jazzCashAccountName: settingsOrJazzCash.jazzCashAccountName.trim() }
                : {}),
              easypaisaNumber: settingsOrJazzCash.easypaisaNumber.trim(),
              ...(settingsOrJazzCash.easypaisaAccountName !== undefined
                ? { easypaisaAccountName: settingsOrJazzCash.easypaisaAccountName.trim() }
                : {}),
              whatsappNumber: settingsOrJazzCash.whatsappNumber.trim(),
            };

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (ownerPassword?.trim()) headers['x-owner-password'] = ownerPassword.trim();
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
      const res = await safeFetchJson<{
        ok?: boolean;
        ownerProfile?: OwnerProfileFields;
        ownerSettings?: OwnerSettingsState;
        error?: string;
      }>(
        '/api/owner/settings',
        {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify(payload),
        },
        'Access Denied'
      );
      if (!res.ok || !res.data?.ownerSettings) {
        throw new Error(res.errorText || 'Access Denied');
      }
      if (res.data.ownerProfile) setOwnerProfile(res.data.ownerProfile);
      setOwnerSettings(res.data.ownerSettings);
      await syncPublicPaymentConfigToFirestore({
        jazzCashNumber: res.data.ownerSettings.jazzCashNumber,
        jazzCashAccountName: res.data.ownerSettings.jazzCashAccountName,
        easypaisaNumber: res.data.ownerSettings.easypaisaNumber,
        easypaisaAccountName: res.data.ownerSettings.easypaisaAccountName,
        whatsappNumber: res.data.ownerSettings.whatsappNumber,
      }).catch(() => false);
      await refreshPublicPaymentInfo();
      notify('JazzCash, Easypaisa & WhatsApp numbers saved securely.', 'success');
    },
    [accessToken, notify, refreshPublicPaymentInfo]
  );



  const sendCustomerOtp = useCallback(async (phone: string) => {
    const res = await safeFetchJson<{
      ok?: boolean;
      maskedPhone?: string;
      verificationCodePreview?: string;
      error?: string;
    }>(
      '/api/customer/send-otp',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      },
      'Could not send OTP right now.'
    );
    if (!res.ok || !res.data?.ok) {
      throw new Error(res.errorText || 'Please enter a valid 10-11 digit phone number.');
    }
    return {
      maskedPhone: res.data.maskedPhone || phone,
      verificationCodePreview: res.data.verificationCodePreview,
    };
  }, []);

  const customerSignup = useCallback(
    async (params: {
      name: string;
      phone: string;
      email?: string;
      otp?: string;
      password: string;
      referralCode?: string;
    }): Promise<AccessRole> => {
      const res = await safeFetchJson<{
        ok?: boolean;
        role?: AccessRole;
        accessLevel?: AccessLevel;
        customerId?: string;
        nickname?: string;
        phone?: string;
        ownerEmail?: string;
        ownerProfile?: OwnerProfileFields;
        referralCode?: string;
        token?: string;
        error?: string;
      }>(
        '/api/customer/signup',
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(params),
        },
        'Unable to create account.'
      );
      if (!res.ok || !res.data?.ok) {
        throw new Error(res.errorText || 'Unable to create customer account.');
      }

      if (res.data.role === 'owner') {
        setOwnerConfigured(true);
        setAccessRole('owner');
        setAccessLevel('BIG_ABC');
        setCustomerId(null);
        setCustomerPhone(null);
        setCustomerReferralCode(null);
        setOwnerEmail(res.data.ownerEmail || params.email || null);
        setCustomerNickname(res.data.nickname || 'Sania (Owner)');
        setAccessToken(res.data.token || null);
        notify('Welcome back, Owner!', 'success');
        return 'owner';
      }

      setAccessRole('customer');
      setAccessLevel('SMALL_ABC');
      setOwnerEmail(null);
      setCustomerId(res.data.customerId || null);
      setCustomerNickname(res.data.nickname || params.name);
      setCustomerEmail(params.email || null);
      setCustomerPhotoUrl(null);
      setCustomerPhone(res.data.phone || params.phone);
      setCustomerReferralCode(res.data.referralCode || 'SUNAI5');
      setAccessToken(res.data.token || null);
      notify(`Welcome to SUN AI, ${res.data.nickname || params.name}!`, 'success');
      return 'customer';
    },
    [notify]
  );

  const customerLogin = useCallback(
    async (identifier: string, password: string): Promise<AccessRole> => {
      const res = await safeFetchJson<{
        ok?: boolean;
        role?: AccessRole;
        accessLevel?: AccessLevel;
        customerId?: string;
        nickname?: string;
        email?: string | null;
        photoUrl?: string | null;
        phone?: string;
        ownerEmail?: string;
        referralCode?: string;
        token?: string;
        error?: string;
      }>(
        '/api/customer/login',
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifier, phone: identifier, password }),
        },
        'Wrong email/phone or password.'
      );
      if (!res.ok || !res.data?.ok) {
        throw new Error(res.errorText || 'Wrong email/phone or password.');
      }

      if (res.data.role === 'owner') {
        setOwnerConfigured(true);
        setAccessRole('owner');
        setAccessLevel('BIG_ABC');
        setCustomerId(null);
        setCustomerEmail(res.data.email || res.data.ownerEmail || null);
        setCustomerPhotoUrl(res.data.photoUrl || null);
        setCustomerPhone(null);
        setCustomerReferralCode(null);
        setOwnerEmail(res.data.ownerEmail || null);
        setCustomerNickname(res.data.nickname || 'Sania (Owner)');
        setAccessToken(res.data.token || null);
        notify('Welcome back! Owner View active.', 'success');
        return 'owner';
      }

      setAccessRole('customer');
      setAccessLevel('SMALL_ABC');
      setOwnerEmail(null);
      setCustomerId(res.data.customerId || null);
      setCustomerNickname(res.data.nickname || 'SUN AI Member');
      setCustomerEmail(res.data.email || (identifier.includes('@') ? identifier : null));
      setCustomerPhotoUrl(res.data.photoUrl || null);
      setCustomerPhone(res.data.phone || identifier);
      setCustomerReferralCode(res.data.referralCode || 'SUNAI5');
      setAccessToken(res.data.token || null);
      notify(`Welcome, ${res.data.nickname || 'Member'}! Account opened.`, 'success');
      return 'customer';
    },
    [notify]
  );

  const continueWithGoogle = useCallback(async (): Promise<{ role: AccessRole; isNewUser: boolean }> => {
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      const user = credential.user;
      const idToken = await user.getIdToken();

      // Best-effort Firestore profile sync (never blocks login if offline)
      void syncGoogleUserProfile(user).catch(() => undefined);

      const res = await safeFetchJson<{
        ok?: boolean;
        isNewUser?: boolean;
        role?: AccessRole;
        accessLevel?: AccessLevel;
        customerId?: string | null;
        nickname?: string;
        email?: string | null;
        photoUrl?: string | null;
        ownerEmail?: string | null;
        phone?: string;
        referralCode?: string;
        token?: string;
        error?: string;
      }>(
        '/api/customer/google-login',
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        },
        'Google login failed, please try again'
      );

      if (!res.ok || !res.data?.ok) {
        throw new Error('Google login failed, please try again');
      }

      const displayName = res.data.nickname || user.displayName || 'SUN AI Member';

      if (res.data.role === 'owner') {
        setOwnerConfigured(true);
        setAccessRole('owner');
        setAccessLevel('BIG_ABC');
        setOwnerEmail(res.data.ownerEmail || user.email || null);
        setCustomerId(null);
        setCustomerNickname(displayName);
        setCustomerEmail(res.data.email || user.email || null);
        setCustomerPhotoUrl(res.data.photoUrl || user.photoURL || null);
        setCustomerPhone('');
        setCustomerReferralCode(null);
        setAccessToken(res.data.token || null);
        notify(`Welcome back, ${displayName}! Owner View active.`, 'success');
        return { role: 'owner', isNewUser: false };
      }

      setAccessRole('customer');
      setAccessLevel('SMALL_ABC');
      setOwnerEmail(null);
      setCustomerId(res.data.customerId || null);
      setCustomerNickname(displayName);
      setCustomerEmail(res.data.email || user.email || null);
      setCustomerPhotoUrl(res.data.photoUrl || user.photoURL || null);
      setCustomerPhone(res.data.phone || '');
      setCustomerReferralCode(res.data.referralCode || 'SUNAI5');
      setAccessToken(res.data.token || null);
      notify(
        res.data.isNewUser ? `Welcome to SUN AI, ${displayName}!` : `Welcome back, ${displayName}!`,
        'success'
      );
      return { role: 'customer', isNewUser: Boolean(res.data.isNewUser) };
    } catch {
      throw new Error('Google login failed, please try again');
    }
  }, [notify]);

  const resetCustomerPassword = useCallback(
    async (params: { phone: string; otp: string; newPassword: string }) => {
      const res = await safeFetchJson<{ ok?: boolean; message?: string; error?: string }>(
        '/api/customer/reset-password',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(params),
        },
        'Unable to reset password.'
      );
      if (!res.ok || !res.data?.ok) {
        throw new Error(res.errorText || 'Invalid OTP or phone number.');
      }
      notify('Password updated! You can login now.', 'success');
    },
    [notify]
  );

  const refreshAccessSession = useCallback(async () => {
    const res = await safeFetchJson<AccessSessionPayload>('/api/access/session', {
      credentials: 'include',
      cache: 'no-store',
    });
    if (res.ok && res.data) {
      setOwnerConfigured(Boolean(res.data.ownerConfigured ?? res.data.configured));
      if (res.data.authenticated && res.data.role) {
        setAccessRole(res.data.role);
        setAccessLevel(res.data.accessLevel || (res.data.role === 'owner' ? 'BIG_ABC' : 'SMALL_ABC'));
        setCustomerId(res.data.customerId || null);
        setCustomerNickname(res.data.nickname || null);
        setCustomerEmail(res.data.email || (res.data.role === 'owner' ? res.data.ownerEmail || null : null));
        setCustomerPhotoUrl(res.data.photoUrl || null);
        setCustomerPhone(res.data.phone || null);
        setOwnerEmail(res.data.role === 'owner' ? res.data.ownerEmail || null : null);
        setCustomerReferralCode(res.data.referralCode || null);
        setAccessToken(res.data.token || null);
      } else {
        setAccessRole(null);
        setAccessLevel(null);
        setCustomerId(null);
        setCustomerNickname(null);
        setCustomerEmail(null);
        setCustomerPhotoUrl(null);
        setCustomerPhone(null);
        setOwnerEmail(null);
        setCustomerReferralCode(null);
        setAccessToken(null);
      }
    }
    setAccessReady(true);
  }, []);

  useEffect(() => {
    void refreshAccessSession();
    void refreshPublicPaymentInfo();
  }, [refreshAccessSession, refreshPublicPaymentInfo]);

  useEffect(() => {
    const onPop = () => setCurrentPath(window.location.pathname + window.location.search);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Automatic Daily Visit Streak Check-In
  useEffect(() => {
    if (!accessReady) return;
    const streakKey = isAuthenticatedOwner
      ? 'owner_desk'
      : customerId || getOrCreateStreakVisitorId();
    const sessionCheckKey = `sunai_streak_checked_${streakKey}_${new Date().toISOString().slice(0, 10)}`;

    void safeFetchJson<DailyStreakInfo>('/api/streak/checkin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ streakKey }),
    }).then((res) => {
      if (!res.ok || !res.data) return;
      setStreak(res.data);
      try {
        localStorage.setItem(STREAK_CACHE_KEY, JSON.stringify(res.data));
        if (!sessionStorage.getItem(sessionCheckKey)) {
          sessionStorage.setItem(sessionCheckKey, '1');
          if (res.data.statusToday === 'incremented') {
            notify(`Daily Streak: ${res.data.currentStreak} Days! Welcome back to SUN AI.`, 'success');
          } else if (res.data.statusToday === 'broken_restarted') {
            notify('Daily Streak started fresh from Day 1 today.', 'info');
          }
        }
      } catch {
        // ignore storage errors
      }
    });
  }, [accessReady, isAuthenticatedOwner, customerId, notify]);

  // Daily Website Visitor Counter (Privacy-safe, non-owner sessions only)
  useEffect(() => {
    if (!accessReady || isAuthenticatedOwner || isOwnerActive) return;
    const visitorId = customerId || getOrCreateStreakVisitorId();
    const visitKey = `sunai_visit_tracked_${new Date().toISOString().slice(0, 10)}`;
    try {
      if (sessionStorage.getItem(visitKey)) return;
      sessionStorage.setItem(visitKey, '1');
    } catch {
      // ignore storage errors
    }
    void safeFetchJson('/api/public/analytics/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'visit', visitorId }),
    });
  }, [accessReady, isAuthenticatedOwner, isOwnerActive, customerId]);

  const lockSession = useCallback(async () => {
    const headers: Record<string, string> = {};
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    await safeFetchJson('/api/access/logout', {
      method: 'POST',
      credentials: 'include',
      headers,
    });
    try {
      localStorage.removeItem('sunai_owner_chat_v3');
    } catch {
      // ignore
    }
    await signOut(auth).catch(() => undefined);
    setAccessRole(null);
    setAccessLevel(null);
    setCustomerId(null);
    setCustomerNickname(null);
    setCustomerEmail(null);
    setCustomerPhotoUrl(null);
    setCustomerPhone(null);
    setOwnerEmail(null);
    setCustomerReferralCode(null);
    setAccessToken(null);
    setOwnerProfile(null);
    setOwnerSettings(null);
    notify('Signed out safely.', 'info');
    navigateTo('/');
  }, [accessToken, navigateTo, notify]);

  const value: MarketplaceContextValue = {
    accessReady,
    accessConfigured: ownerConfigured,
    ownerConfigured,
    isUnlocked,
    accessRole,
    accessLevel,
    accessToken,
    customerId,
    customerNickname,
    customerEmail,
    customerPhotoUrl,
    customerPhone,
    customerReferralCode,
    ownerEmail,
    isAuthenticatedOwner,
    ownerProfile,
    ownerSettings,
    publicPaymentInfo,
    refreshPublicPaymentInfo,
    saveOwnerProfile,
    changeOwnerPassword,
    refreshOwnerProfile,
    saveOwnerSettings,
    isOwnerActive,
    displayUserName,
    streak,
    refreshAccessSession,
    refreshOwnerSettings: refreshOwnerProfile,
    sendCustomerOtp,
    customerSignup,
    customerLogin,
    continueWithGoogle,
    resetCustomerPassword,
    lockSession,
    toasts,
    notify,
    dismissToast,
    navigateTo,
    currentPath,
    activeHomeTab,
    setActiveHomeTab,
    openConciergeChat,
    syncSaniaFirebaseManager,
  };

  return <MarketplaceContext.Provider value={value}>{children}</MarketplaceContext.Provider>;
};

export function useMarketplace() {
  const ctx = useContext(MarketplaceContext);
  if (!ctx) throw new Error('useMarketplace must be used inside MarketplaceProvider');
  return ctx;
}
