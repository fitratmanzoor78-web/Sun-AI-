import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Briefcase,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  Coins,
  Copy,
  Crown,
  Download,
  Eye,
  EyeOff,
  FileText,
  Flame,
  GraduationCap,
  HelpCircle,
  ImagePlus,
  KeyRound,
  Keyboard,
  Lightbulb,
  ListChecks,
  Lock,
  Mail,
  MessageCircle,
  Mic,
  Package,
  Paperclip,
  Play,
  Plus,
  RefreshCw,
  Send,
  Settings,
  Share2,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Smile,
  Square,
  Trash2,
  TrendingUp,
  Truck,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { SaniaOwnerBadge } from './SaniaOwnerBadge';
import {
  ClientLeadRecord,
  ContactMessageItem,
  CustomerCredentialSummary,
  DailyGrowthIdea,
  DailyReportEntry,
  JobApplicationRecord,
  OrderTrackingStage,
  OwnerApiKeyItem,
  OwnerEscalatedQuestion,
  OwnerProfileFields,
  OwnerProfitVault,
  SaniaChatRecord,
  ServiceOrderItem,
  StagedOwnerJob,
  StagedOwnerProduct,
} from '../types';
import { ASSETS, getActiveSiteUrl } from '../data/seedCatalog';
import { safeFetchJson } from '../utils/safeFetch';
import {
  auth,
  deleteSunaiProfitEntryFromFirestore,
  fetchOrdersFromFirestoreForAdmin,
  fetchProfitVaultFromFirestoreForAdmin,
  syncPublicPaymentConfigToFirestore,
  syncSunaiDailyReportToFirestore,
  syncSunaiOrderToFirestore,
  syncSunaiProfitEntryToFirestore,
  syncSunaiProfitWalletToFirestore,
} from '../firebase';

interface OwnerDashboardPayload {
  server_today: string;
  ownerConfigured?: boolean;
  profitVault?: OwnerProfitVault;
  apiKeys: OwnerApiKeyItem[];
  stagedCatalog: {
    jobsCount: number;
    productsCount: number;
    todayJobsAddedCount?: number;
    todayProductsAddedCount?: number;
    jobs: StagedOwnerJob[];
    products: StagedOwnerProduct[];
  };
  metrics: {
    todayOrdersCount: number;
    todayJobsAppliedCount?: number;
    todayChatsCount: number;
    totalOrdersCount: number;
    activeStreaksCount: number;
    today15PercentProfitRs?: number;
    todayJobsAddedYesNo?: string;
    todayProductsAddedYesNo?: string;
  };
  works14Checklist: string[];
  todayDailyReport: DailyReportEntry | null;
  dailyReports: DailyReportEntry[];
  leads: ClientLeadRecord[];
  dailyWorkReport: {
    date: string;
    summaryLine: string;
    todayProfitRs: number;
    todayProfitUsd: number;
  };
  orders: ServiceOrderItem[];
  jobApplications?: JobApplicationRecord[];
  chats: SaniaChatRecord[];
  contactMessages: ContactMessageItem[];
  ownerProfile?: OwnerProfileFields;
  ownerSettings: {
    jazzCashNumber: string;
    jazzCashAccountName: string;
    easypaisaNumber?: string;
    easypaisaAccountName?: string;
    bankName?: string;
    bankAccountTitle?: string;
    bankAccountNumber?: string;
    whatsappNumber?: string;
  };
  todayGrowthIdea: DailyGrowthIdea | null;
  customersCount?: number;
  customersList?: CustomerCredentialSummary[];
  escalatedQuestions?: OwnerEscalatedQuestion[];
}

const USD_TO_PKR = 278;

const FX_TO_USD: Record<string, number> = {
  USD: 1,
  PKR: 1 / USD_TO_PKR,
  INR: 0.012,
  GBP: 1.27,
  CAD: 0.72,
  AUD: 0.65,
  EUR: 1.08,
};

const ORDER_TRACKING_STAGES: OrderTrackingStage[] = [
  'Order Confirmed',
  'Packed',
  'Shipped',
  'Delivered',
];

const JOB_APPLICATION_STAGES: Array<'Applied' | 'Under Review' | 'Selected'> = [
  'Applied',
  'Under Review',
  'Selected',
];

interface AdzunaStatusPayload {
  status: 'green' | 'red';
  working: boolean;
  lastCheckedAt: string;
  lastHttpStatus: number | null;
  lastFetchedCount: number;
  reason: string;
  hasEnvKeys?: boolean;
  hasVaultKeys?: boolean;
  maskedAppId?: string;
}

interface DailyInventoryStatusResponse {
  ok?: boolean;
  date: string;
  newJobsToday: number;
  newProductsToday: number;
  expiredJobsRemovedToday: number;
  expiredProductsRemovedToday: number;
  totalJobsNow: number;
  totalProductsNow: number;
  lastSyncAt: string | null;
  lastJobsAddedAt: string | null;
  lastProductsAddedAt: string | null;
  syncInProgress: boolean;
  adzunaStatus: AdzunaStatusPayload;
  dailyReport?: {
    summaryBullets: string[];
    workDoneList: Array<{ task: string; detail: string }>;
    workPendingList: Array<{ task: string; detail: string }>;
    activityLog: Array<{ time: string; message: string; kind: string }>;
    metrics: {
      visitorsToday: number;
      shopViewsToday: number;
      jobsViewsToday: number;
      cvMakerUsesToday: number;
      businessFilesViewsToday: number;
      mostRequestedTopic: string;
      todayOrdersCount: number;
      todayJobsAppliedCount: number;
      todayNewCustomersCount: number;
      totalCustomersCount: number;
      todayGrossSalesPKR: number;
      todayGrossSalesUSD: number;
      today15ProfitPKR: number;
      today15ProfitUSD: number;
      allTime15ProfitPKR: number;
    };
  };
}

function formatRsAndUsd(rs: number, usd: number): string {
  return `Rs ${Math.round(rs).toLocaleString('en-US')} / $${usd.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDateTimeWithRelative(iso: string | null | undefined): string {
  if (!iso) return 'Not synced yet';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Not synced yet';
  const diffMs = Math.max(0, Date.now() - d.getTime());
  const mins = Math.floor(diffMs / 60000);
  const hours = Math.floor(mins / 60);
  const rel =
    mins < 1
      ? 'just now'
      : mins < 60
      ? `${mins} min${mins === 1 ? '' : 's'} ago`
      : hours < 24
      ? `${hours} hr${hours === 1 ? '' : 's'} ago`
      : `${Math.floor(hours / 24)} day(s) ago`;
  return `${d.toLocaleString()} (${rel})`;
}

export const OwnerSyncDashboard: React.FC = () => {
  const {
    accessReady,
    isOwnerActive,
    accessToken,
    ownerProfile,
    continueWithGoogle,
    navigateTo,
    notify,
    refreshPublicPaymentInfo,
    saveOwnerSettings,
  } = useMarketplace();

  const [dashboard, setDashboard] = useState<OwnerDashboardPayload | null>(null);
  const [inventoryStatus, setInventoryStatus] = useState<DailyInventoryStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [updatingJobAppId, setUpdatingJobAppId] = useState<string | null>(null);
  const [resolvingEscalationId, setResolvingEscalationId] = useState<string | null>(null);
  const [refreshingCatalog, setRefreshingCatalog] = useState(false);
  const [proofModalImage, setProofModalImage] = useState<string | null>(null);
  const [cloudSyncState, setCloudSyncState] = useState<'connected' | 'not_linked' | 'syncing'>('not_linked');
  const [cloudSyncedCount, setCloudSyncedCount] = useState<number>(0);
  const [manualSyncing, setManualSyncing] = useState<boolean>(false);
  const [syncSuccessMessage, setSyncSuccessMessage] = useState<string>('');
  const [syncErrorMessage, setSyncErrorMessage] = useState<string>('');
  const [courierEdits, setCourierEdits] = useState<
    Record<string, { courierName: string; trackingNumber: string }>
  >({});

  // Adzuna API key vault controls
  const [adzunaAppId, setAdzunaAppId] = useState('');
  const [adzunaAppKey, setAdzunaAppKey] = useState('');
  const [showAdzunaKey, setShowAdzunaKey] = useState(false);
  const [adzunaConfirmPw, setAdzunaConfirmPw] = useState('');
  const [showAdzunaConfirmPw, setShowAdzunaConfirmPw] = useState(false);
  const [savingAdzunaKeys, setSavingAdzunaKeys] = useState(false);
  const [adzunaFeedback, setAdzunaFeedback] = useState('');
  const [adzunaErr, setAdzunaErr] = useState('');

  // API Key manager
  const [newKeyLabel, setNewKeyLabel] = useState('Owner Catalog Sync Key');
  const [creatingKey, setCreatingKey] = useState(false);
  const [freshPlaintextKey, setFreshPlaintextKey] = useState('');
  const [copiedFreshKey, setCopiedFreshKey] = useState(false);
  const [revokingKeyId, setRevokingKeyId] = useState<string | null>(null);

  // Private Payout quick editor (3 main boxes: JazzCash, Easypaisa, WhatsApp)
  const [jazzCashNumber, setJazzCashNumber] = useState('');
  const [easypaisaNumber, setEasypaisaNumber] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [payoutSavedMsg, setPayoutSavedMsg] = useState('');

  // Private Owner Shop Product Manager (auto +15% markup)
  const [newProductTitle, setNewProductTitle] = useState('');
  const [newProductPrice, setNewProductPrice] = useState('');
  const [newProductCurrency, setNewProductCurrency] = useState<'PKR' | 'USD'>('PKR');
  const [newProductImage, setNewProductImage] = useState('');
  const [savingProduct, setSavingProduct] = useState(false);
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);

  // Private Owner Verified Jobs Manager
  const [newJobTitle, setNewJobTitle] = useState('');
  const [newJobCompany, setNewJobCompany] = useState('');
  const [newJobSalary, setNewJobSalary] = useState('');
  const [newJobCountry, setNewJobCountry] = useState('USA');
  const [newJobLink, setNewJobLink] = useState('');
  const [savingJob, setSavingJob] = useState(false);
  const [deletingJobId, setDeletingJobId] = useState<string | null>(null);

  // Customer management
  const [deletingCustomerId, setDeletingCustomerId] = useState<string | null>(null);

  // Permanent Owner Lock Confirmation ("Give me password" before any change or delete)
  const [pendingOwnerAction, setPendingOwnerAction] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    danger?: boolean;
    run: (ownerPassword: string) => Promise<void>;
  } | null>(null);
  const [actionPwInput, setActionPwInput] = useState('');
  const [showActionPw, setShowActionPw] = useState(false);
  const [actionPwError, setActionPwError] = useState('');
  const [actionPwBusy, setActionPwBusy] = useState(false);

  const [generatingIdea, setGeneratingIdea] = useState(false);
  const [runningDailyWork, setRunningDailyWork] = useState(false);
  const [updatingLeadId, setUpdatingLeadId] = useState<string | null>(null);
  const [selectedReportDate, setSelectedReportDate] = useState<string>('');
  const [showFullReport, setShowFullReport] = useState<boolean>(false);
  const [copiedReport, setCopiedReport] = useState(false);

  // Owner Direct Manager Chat (Typing + Voice + Pic + File + Emoji + Delete)
  const [ownerChatInput, setOwnerChatInput] = useState('');
  const [ownerChatBusy, setOwnerChatBusy] = useState(false);
  const [ownerMedia, setOwnerMedia] = useState<{
    type: 'audio' | 'image' | 'file';
    mimeType: string;
    dataBase64: string;
    label: string;
    fileName?: string;
  } | null>(null);
  const [ownerRecording, setOwnerRecording] = useState(false);
  const [ownerEmojiOpen, setOwnerEmojiOpen] = useState(false);
  const [clearingOwnerChat, setClearingOwnerChat] = useState(false);
  const ownerRecorderRef = React.useRef<MediaRecorder | null>(null);
  const ownerChunksRef = React.useRef<Blob[]>([]);
  const ownerTextRef = React.useRef<HTMLInputElement | null>(null);
  const ownerPicRef = React.useRef<HTMLInputElement | null>(null);
  const ownerFileRef = React.useRef<HTMLInputElement | null>(null);
  const [ownerChatMessages, setOwnerChatMessages] = useState<
    Array<{
      id: string;
      sender: 'sania' | 'owner';
      text: string;
      replyMode?: 'voice' | 'text';
      voiceAudioUrl?: string;
      voiceLanguage?: string;
      voiceAudioFailed?: boolean;
    }>
  >([
    {
      id: 'owner_welcome',
      sender: 'sania',
      text: 'Hi Sania! Ask anything directly, or type "Full Report" when you want the complete daily summary.',
    },
  ]);

  const ownerDisplayName =
    dashboard?.ownerProfile?.ownerName || ownerProfile?.ownerName || 'Owner';

  const basePriceNumeric = Number(newProductPrice);
  const computedSellingPrice =
    Number.isFinite(basePriceNumeric) && basePriceNumeric > 0
      ? Math.round(basePriceNumeric * 1.15)
      : 0;
  const computedProfit15 =
    Number.isFinite(basePriceNumeric) && basePriceNumeric > 0
      ? Math.round(basePriceNumeric * 0.15)
      : 0;

  const buildAuthHeaders = useCallback(
    (json = false, ownerPassword?: string): Record<string, string> => {
      const headers: Record<string, string> = {};
      if (json) headers['Content-Type'] = 'application/json';
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
      if (ownerPassword) headers['x-owner-password'] = ownerPassword;
      return headers;
    },
    [accessToken]
  );

  const requestOwnerActionConfirmation = (config: {
    title: string;
    description: string;
    confirmLabel: string;
    danger?: boolean;
    run: (ownerPassword: string) => Promise<void>;
  }) => {
    setActionPwInput('');
    setShowActionPw(false);
    setActionPwError('');
    setPendingOwnerAction(config);
  };

  const submitPendingOwnerAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingOwnerAction || actionPwBusy) return;
    const entered = actionPwInput.trim();
    if (!entered) {
      setActionPwError('Enter Owner Password. No password = no change, no delete.');
      return;
    }
    setActionPwBusy(true);
    setActionPwError('');
    try {
      await pendingOwnerAction.run(entered);
      setActionPwInput('');
      setShowActionPw(false);
      setPendingOwnerAction(null);
    } catch (err) {
      setActionPwInput('');
      setActionPwError(
        err instanceof Error && err.message
          ? err.message
          : 'Wrong Owner password. No password = no change, no delete.'
      );
    } finally {
      setActionPwBusy(false);
    }
  };

  const syncWithFirebaseCloud = useCallback(
    async (
      payload: OwnerDashboardPayload,
      showToast = false,
      strictThrow = false
    ): Promise<{
      ok: boolean;
      reason?: 'auth_required' | 'error';
      syncedOrders: number;
      totalOrders: number;
      restoredCount: number;
      errorMessage?: string;
    }> => {
      const fbUser = auth.currentUser;
      const isOwnerFb =
        Boolean(fbUser?.uid && fbUser.emailVerified) &&
        (fbUser?.email || '').toLowerCase() === 'fitratmanzoor21@gmail.com';
      if (!isOwnerFb) {
        setCloudSyncState('not_linked');
        return {
          ok: false,
          reason: 'auth_required',
          syncedOrders: 0,
          totalOrders: (payload.orders || []).length,
          restoredCount: 0,
        };
      }

      setCloudSyncState('syncing');
      try {
        let activePayload = payload;
        let restoredCount = 0;

        // 1. Restore any cloud orders missing from local runtime store
        const cloudOrders = await fetchOrdersFromFirestoreForAdmin();
        const localIds = new Set((activePayload.orders || []).map((o) => o.id));
        const missingLocally = cloudOrders.filter((co) => !localIds.has(co.id));
        if (missingLocally.length > 0) {
          const restoreRes = await safeFetchJson<{ ok?: boolean; restoredCount?: number }>(
            '/api/owner/orders/restore-from-cloud',
            {
              method: 'POST',
              credentials: 'include',
              headers: buildAuthHeaders(true),
              body: JSON.stringify({ orders: missingLocally }),
            },
            'Cloud order restore skipped.'
          );
          if (restoreRes.ok && (restoreRes.data?.restoredCount || 0) > 0) {
            restoredCount = restoreRes.data?.restoredCount || 0;
            const reloaded = await safeFetchJson<OwnerDashboardPayload>(
              '/api/owner/dashboard',
              {
                cache: 'no-store',
                credentials: 'include',
                headers: buildAuthHeaders(false),
              }
            );
            if (reloaded.ok && reloaded.data) {
              activePayload = reloaded.data;
              setDashboard(reloaded.data);
            }
            if (showToast) {
              notify(`Restored ${restoredCount} order(s) from Firebase Cloud.`, 'success');
            }
          }
        }

        // 2. Push ALL local orders to Firestore backup (no 50-order truncation)
        const ordersList = activePayload.orders || [];
        let syncedOrders = 0;
        for (const ord of ordersList) {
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
          });
          if (ok) syncedOrders += 1;
        }

        // 3. Push Owner payout & WhatsApp numbers so Easypaisa/JazzCash never reset
        if (activePayload.ownerSettings) {
          await syncPublicPaymentConfigToFirestore({
            jazzCashNumber: activePayload.ownerSettings.jazzCashNumber || '',
            jazzCashAccountName: activePayload.ownerSettings.jazzCashAccountName || '',
            easypaisaNumber: activePayload.ownerSettings.easypaisaNumber || '',
            easypaisaAccountName: activePayload.ownerSettings.easypaisaAccountName || '',
            whatsappNumber: activePayload.ownerSettings.whatsappNumber || '',
          });
        }

        // 4. Push 15% Profit Vault entries to Firestore backup (verified only) & prune stale unverified/rejected entries
        const cloudProfitEntries = await fetchProfitVaultFromFirestoreForAdmin().catch(() => []);
        const verifiedEntries = (activePayload.profitVault?.recentEntries || []).slice(0, 250);
        const validOrderEntryIds = new Set(verifiedEntries.map((e) => e.id));
        for (const oldEntry of cloudProfitEntries) {
          if (oldEntry.sourceType === 'order' && !validOrderEntryIds.has(oldEntry.id)) {
            await deleteSunaiProfitEntryFromFirestore(oldEntry.id).catch(() => false);
          }
        }
        let syncedProfitCount = 0;
        for (const entry of verifiedEntries) {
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
          if (ok) syncedProfitCount += 1;
        }

        // 5. Push Sania 15% Profit Wallet Summary & Today's Daily Report to Firestore (verified profit only)
        const vault = activePayload.profitVault;
        const todayStr =
          activePayload.server_today || vault?.todayDate || new Date().toISOString().slice(0, 10);
        const verifiedOrdersToday = ordersList.filter(
          (o) =>
            Boolean(o.paymentVerified) &&
            o.status !== 'Pending Proof' &&
            o.status !== 'Rejected' &&
            String(o.createdAt || '').slice(0, 10) === todayStr
        );
        const latestVerifiedOrder = ordersList.find(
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

        const report = activePayload.todayDailyReport;
        const reportSynced = await syncSunaiDailyReportToFirestore({
          date: report?.date || todayStr,
          visitorsToday:
            report?.dailyAnalytics?.visitorsToday ?? report?.visitorsTodayCount ?? 0,
          todayOrdersCount: report?.todayOrdersCount ?? vault?.todaySalesCount ?? verifiedOrdersToday.length,
          todayJobsAppliedCount: report?.todayJobsAppliedCount ?? 0,
          todayGrossPKR: report?.todayProfitRs ?? vault?.todayIncomePKR ?? 0,
          today15ProfitPKR: report?.today15PercentProfitRs ?? vault?.today15ProfitPKR ?? 0,
          allTime15ProfitPKR: vault?.totalProfit15PKR ?? 0,
          summaryText: report?.fullReportEnglish || `SUN AI Daily Report (${todayStr})`,
        }).catch(() => false);

        const totalOrdersBacked = Math.max(syncedOrders, cloudOrders.length);
        const totalProfitBacked = Math.max(syncedProfitCount, cloudProfitEntries.length);
        setCloudSyncedCount(totalOrdersBacked);
        setCloudSyncState('connected');
        if (showToast) {
          notify(
            `Sync Successful (${totalOrdersBacked} order(s), ${totalProfitBacked} profit entry(s)${
              walletSynced && reportSynced ? ', Wallet & Report synced' : ''
            }).`,
            'success'
          );
        }
        return {
          ok: syncedOrders === ordersList.length,
          syncedOrders,
          totalOrders: ordersList.length,
          restoredCount,
        };
      } catch (err) {
        setCloudSyncState('not_linked');
        const msg =
          err instanceof Error && err.message
            ? 'Firebase sync failed. Check Google login (fitratmanzoor21@gmail.com) and try again.'
            : 'Firebase sync failed. Please try again.';
        if (strictThrow) {
          return {
            ok: false,
            reason: 'error',
            syncedOrders: 0,
            totalOrders: (payload.orders || []).length,
            restoredCount: 0,
            errorMessage: msg,
          };
        }
        return {
          ok: false,
          reason: 'error',
          syncedOrders: 0,
          totalOrders: (payload.orders || []).length,
          restoredCount: 0,
          errorMessage: msg,
        };
      }
    },
    [buildAuthHeaders, notify]
  );

  const handleExplicitOrderSync = useCallback(async () => {
    if (manualSyncing) return;
    setManualSyncing(true);
    setSyncSuccessMessage('');
    setSyncErrorMessage('');
    try {
      let fbUser = auth.currentUser;
      const isValidOwnerGoogle = (u: typeof fbUser) =>
        Boolean(u?.uid && u.emailVerified) &&
        (u?.email || '').toLowerCase() === 'fitratmanzoor21@gmail.com';

      if (!isValidOwnerGoogle(fbUser)) {
        await continueWithGoogle();
        fbUser = auth.currentUser;
      }

      if (!isValidOwnerGoogle(fbUser)) {
        const authErr =
          'Please sign in with Google (fitratmanzoor21@gmail.com) to save orders in Firebase.';
        setSyncErrorMessage(authErr);
        notify(authErr, 'error');
        return;
      }

      const freshRes = await safeFetchJson<OwnerDashboardPayload>(
        '/api/owner/dashboard',
        {
          cache: 'no-store',
          credentials: 'include',
          headers: buildAuthHeaders(false),
        },
        'Could not load latest orders for sync.'
      );
      const targetPayload = freshRes.ok && freshRes.data ? freshRes.data : dashboard;
      if (!targetPayload) {
        const loadErr = 'Could not load orders right now. Please press Refresh and try again.';
        setSyncErrorMessage(loadErr);
        notify(loadErr, 'error');
        return;
      }
      if (freshRes.ok && freshRes.data) {
        setDashboard(freshRes.data);
      }

      const result = await syncWithFirebaseCloud(targetPayload, false, true);
      if (result.ok) {
        const detail =
          result.syncedOrders > 0
            ? `Sync Successful · All ${result.syncedOrders} order(s) saved in Firebase`
            : 'Sync Successful · Firebase backup is up to date';
        setSyncSuccessMessage(detail);
        notify('Sync Successful', 'success');
      } else {
        const errMsg =
          result.errorMessage ||
          (result.reason === 'auth_required'
            ? 'Please sign in with Google (fitratmanzoor21@gmail.com) to sync orders.'
            : `Synced ${result.syncedOrders} of ${result.totalOrders} order(s). Please press Sync again.`);
        setSyncErrorMessage(errMsg);
        notify(errMsg, 'error');
      }
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Firebase sync cancelled or failed. Please try again.';
      setSyncErrorMessage(msg);
      notify(msg, 'error');
    } finally {
      setManualSyncing(false);
    }
  }, [manualSyncing, continueWithGoogle, buildAuthHeaders, dashboard, syncWithFirebaseCloud, notify]);

  const loadOwnerDashboard = useCallback(async () => {
    if (!isOwnerActive) return;
    setLoadingStatus(true);
    try {
      const headers = buildAuthHeaders(false);
      const [result, invRes] = await Promise.all([
        safeFetchJson<OwnerDashboardPayload>(
          '/api/owner/dashboard',
          {
            cache: 'no-store',
            credentials: 'include',
            headers,
          },
          'Unable to load Owner Control Center.'
        ),
        safeFetchJson<DailyInventoryStatusResponse>(
          '/api/owner/daily-inventory-status',
          {
            cache: 'no-store',
            credentials: 'include',
            headers,
          },
          'Unable to load daily inventory report.'
        ),
      ]);

      if (invRes.ok && invRes.data?.ok) {
        setInventoryStatus(invRes.data);
      }

      if (!result.ok || !result.data) return;
      setDashboard(result.data);
      setJazzCashNumber(result.data.ownerSettings?.jazzCashNumber || '');
      setEasypaisaNumber(result.data.ownerSettings?.easypaisaNumber || '');
      setWhatsappNumber(result.data.ownerSettings?.whatsappNumber || '');
      setCourierEdits((prev) => {
        const next = { ...prev };
        for (const o of result.data!.orders || []) {
          if (!next[o.id]) {
            next[o.id] = {
              courierName: o.courierName || '',
              trackingNumber: o.trackingNumber || '',
            };
          }
        }
        return next;
      });
      void syncWithFirebaseCloud(result.data, false);

      const persistedOwnerHistory = (result.data.chats || [])
        .filter((c) => c.roleMode === 'owner')
        .slice(0, 30)
        .reverse()
        .map((c) => ({
          id: c.id,
          sender: (c.sender === 'sania' ? 'sania' : 'owner') as 'sania' | 'owner',
          text: c.text,
        }));
      if (persistedOwnerHistory.length > 0) {
        setOwnerChatMessages(persistedOwnerHistory);
      }
    } finally {
      setLoadingStatus(false);
    }
  }, [isOwnerActive, buildAuthHeaders, syncWithFirebaseCloud]);

  useEffect(() => {
    if (!accessReady || !isOwnerActive) {
      setDashboard(null);
      setInventoryStatus(null);
      return;
    }
    void loadOwnerDashboard();
  }, [accessReady, isOwnerActive, loadOwnerDashboard]);

  useEffect(() => {
    if (!isOwnerActive) return;
    const onRefresh = () => {
      void loadOwnerDashboard();
    };
    window.addEventListener('sunai:owner-dashboard-refresh', onRefresh);
    return () => window.removeEventListener('sunai:owner-dashboard-refresh', onRefresh);
  }, [isOwnerActive, loadOwnerDashboard]);

  const earningStats = useMemo(() => {
    const orders = dashboard?.orders || [];
    const now = new Date();
    const todayKey = now.toISOString().slice(0, 10);
    const localTodayStr = now.toDateString();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    let todayRs = 0;
    let todayUsd = 0;
    let monthRs = 0;
    let monthUsd = 0;
    let totalRs = 0;
    let totalUsd = 0;
    let todayOrdersCount = 0;

    const enriched = orders.map((ord) => {
      const createdAtMs = Date.parse(ord.createdAt) || Date.now();
      const dt = new Date(createdAtMs);
      const currency = ord.currency || 'PKR';
      const rate = FX_TO_USD[currency] ?? 1;
      const profitUsd = ord.ownerProfit * rate;
      const profitRs = profitUsd * USD_TO_PKR;
      const isVerifiedProfit =
        Boolean(ord.paymentVerified) && ord.status !== 'Pending Proof' && ord.status !== 'Rejected';

      const isToday =
        dt.toISOString().slice(0, 10) === todayKey || dt.toDateString() === localTodayStr;
      const isThisMonth = dt.getMonth() === currentMonth && dt.getFullYear() === currentYear;

      if (isVerifiedProfit) {
        totalRs += profitRs;
        totalUsd += profitUsd;
        if (isThisMonth) {
          monthRs += profitRs;
          monthUsd += profitUsd;
        }
        if (isToday) {
          todayRs += profitRs;
          todayUsd += profitUsd;
          todayOrdersCount += 1;
        }
      }

      return {
        ...ord,
        isVerifiedProfit,
        profitRs,
        profitUsd,
        dateTimeFormatted: dt.toLocaleString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
    });

    return {
      todayRs,
      todayUsd,
      monthRs,
      monthUsd,
      totalRs,
      totalUsd,
      todayOrdersCount,
      todayHasOrders: todayOrdersCount > 0,
      enriched,
    };
  }, [dashboard?.orders]);

  const activeDailyReport = useMemo<DailyReportEntry | null>(() => {
    const reports = dashboard?.dailyReports || [];
    if (selectedReportDate) {
      const matched = reports.find((r) => r.date === selectedReportDate);
      if (matched) return matched;
    }
    return dashboard?.todayDailyReport || reports[0] || null;
  }, [dashboard?.dailyReports, dashboard?.todayDailyReport, selectedReportDate]);

  // Strictly hidden unless Owner Mode is unlocked
  if (!accessReady || !isOwnerActive) {
    return null;
  }

  async function handleRunDailySyncNow() {
    if (refreshingCatalog) return;
    setRefreshingCatalog(true);
    try {
      const res = await safeFetchJson<DailyInventoryStatusResponse>(
        '/api/owner/run-daily-inventory-sync',
        {
          method: 'POST',
          credentials: 'include',
          headers: buildAuthHeaders(false),
        },
        'Could not run daily sync right now.'
      );
      if (!res.ok || !res.data?.ok) {
        notify(res.errorText || 'Daily sync failed.', 'error');
        return;
      }
      setInventoryStatus(res.data);
      notify(
        `Sync complete: ${res.data.newJobsToday} job(s) & ${res.data.newProductsToday} product(s) added today.`,
        'success'
      );
      await loadOwnerDashboard();
    } finally {
      setRefreshingCatalog(false);
    }
  }

  async function handleSaveAdzunaKeys(e: React.FormEvent) {
    e.preventDefault();
    if (savingAdzunaKeys) return;
    setAdzunaFeedback('');
    setAdzunaErr('');
    const id = adzunaAppId.trim();
    const key = adzunaAppKey.trim();
    const pw = adzunaConfirmPw.trim();
    if (!id || !key) {
      setAdzunaErr('Enter both Adzuna App ID and Adzuna App Key.');
      return;
    }
    if (!pw) {
      setAdzunaErr('Enter your Owner Password to update Adzuna credentials.');
      return;
    }
    setSavingAdzunaKeys(true);
    try {
      const res = await safeFetchJson<DailyInventoryStatusResponse>(
        '/api/owner/adzuna-credentials',
        {
          method: 'POST',
          credentials: 'include',
          headers: buildAuthHeaders(true, pw),
          body: JSON.stringify({ adzunaAppId: id, adzunaAppKey: key }),
        },
        'Could not save Adzuna credentials.'
      );
      if (!res.ok || !res.data?.ok) {
        throw new Error(res.errorText || 'Could not save Adzuna credentials.');
      }
      setInventoryStatus(res.data);
      setAdzunaAppId('');
      setAdzunaAppKey('');
      setAdzunaConfirmPw('');
      const msg =
        res.data.adzunaStatus.status === 'green'
          ? 'Adzuna API verified LIVE (GREEN)!'
          : `Saved, status: ${res.data.adzunaStatus.reason}`;
      setAdzunaFeedback(msg);
      notify(msg, res.data.adzunaStatus.status === 'green' ? 'success' : 'info');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save Adzuna credentials.';
      setAdzunaErr(msg);
      notify(msg, 'error');
    } finally {
      setSavingAdzunaKeys(false);
    }
  }

  function handleCreateApiKey(e: React.FormEvent) {
    e.preventDefault();
    if (creatingKey) return;
    const labelToCreate = newKeyLabel.trim() || 'Owner Catalog Sync Key';
    requestOwnerActionConfirmation({
      title: 'Owner Lock — Generate API Key',
      description: `Enter Owner Password to create API Key "${labelToCreate}". No password = no change.`,
      confirmLabel: 'Verify & Generate Key',
      run: async (ownerPassword: string) => {
        setCreatingKey(true);
        try {
          const res = await safeFetchJson<{
            ok?: boolean;
            apiKey?: OwnerApiKeyItem;
            error?: string;
          }>(
            '/api/owner/api-keys',
            {
              method: 'POST',
              credentials: 'include',
              headers: buildAuthHeaders(true, ownerPassword),
              body: JSON.stringify({ label: labelToCreate }),
            },
            'Could not create API Key right now.'
          );
          if (!res.ok || !res.data?.apiKey?.plaintextKey) {
            throw new Error(res.errorText || 'API Key generation failed.');
          }
          setFreshPlaintextKey(res.data.apiKey.plaintextKey);
          setCopiedFreshKey(false);
          notify('Owner API Key generated! Copy and store it securely now.', 'success');
          await loadOwnerDashboard();
        } finally {
          setCreatingKey(false);
        }
      },
    });
  }

  function handleRevokeApiKey(id: string) {
    requestOwnerActionConfirmation({
      title: 'Owner Lock — Revoke API Key',
      description: 'Enter Owner Password to revoke and disable this API Key.',
      confirmLabel: 'Verify & Revoke Key',
      danger: true,
      run: async (ownerPassword: string) => {
        setRevokingKeyId(id);
        try {
          const res = await safeFetchJson<{ ok?: boolean }>(
            `/api/owner/api-keys/${id}`,
            {
              method: 'DELETE',
              credentials: 'include',
              headers: buildAuthHeaders(false, ownerPassword),
            },
            'Unable to revoke API Key.'
          );
          if (!res.ok) throw new Error(res.errorText || 'Revoke failed.');
          notify('API Key revoked.', 'success');
          await loadOwnerDashboard();
        } finally {
          setRevokingKeyId(null);
        }
      },
    });
  }

  async function copyFreshKey() {
    if (!freshPlaintextKey) return;
    try {
      await navigator.clipboard.writeText(freshPlaintextKey);
      setCopiedFreshKey(true);
      notify('Owner API Key copied to clipboard.', 'success');
      window.setTimeout(() => setCopiedFreshKey(false), 2000);
    } catch {
      notify('Clipboard unavailable — please copy the key manually.', 'error');
    }
  }

  const runSaniaAllWorksNow = async () => {
    if (runningDailyWork) return;
    setRunningDailyWork(true);
    try {
      const result = await safeFetchJson<{
        ok?: boolean;
        dailyReport?: DailyReportEntry;
        dailyReports?: DailyReportEntry[];
        growthIdea?: DailyGrowthIdea;
        works14Checklist?: string[];
        error?: string;
      }>(
        '/api/owner/run-daily-work',
        {
          method: 'POST',
          credentials: 'include',
          headers: buildAuthHeaders(false),
        },
        'Compiling Owner daily report...'
      );
      if (!result.ok || !result.data?.dailyReport) {
        throw new Error(result.errorText || 'Could not compile daily report right now.');
      }
      setSelectedReportDate(result.data.dailyReport.date);
      setShowFullReport(true);
      setDashboard((prev) =>
        prev
          ? {
              ...prev,
              todayDailyReport: result.data!.dailyReport!,
              dailyReports: result.data!.dailyReports || prev.dailyReports,
              todayGrowthIdea: result.data!.growthIdea || prev.todayGrowthIdea,
              works14Checklist: result.data!.works14Checklist || prev.works14Checklist,
            }
          : prev
      );
      notify('Full Report compiled.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not refresh daily report.', 'error');
    } finally {
      setRunningDailyWork(false);
    }
  };

  const handleUpdateLeadStage = (
    leadId: string,
    stage: 'New Inquiry' | 'Warm Lead' | 'Converted'
  ) => {
    requestOwnerActionConfirmation({
      title: 'Owner Lock — Update Lead Stage',
      description: `Enter Owner Password to change lead stage to "${stage}".`,
      confirmLabel: 'Verify & Update Stage',
      run: async (ownerPassword: string) => {
        setUpdatingLeadId(leadId);
        try {
          const result = await safeFetchJson<{ ok?: boolean; lead?: ClientLeadRecord }>(
            `/api/owner/leads/${leadId}/stage`,
            {
              method: 'POST',
              credentials: 'include',
              headers: buildAuthHeaders(true, ownerPassword),
              body: JSON.stringify({ stage }),
            },
            'Failed to update lead stage.'
          );
          if (!result.ok) throw new Error(result.errorText || 'Update failed.');
          await loadOwnerDashboard();
          notify(`Lead stage updated to ${stage}.`, 'success');
        } finally {
          setUpdatingLeadId(null);
        }
      },
    });
  };

  const handleUpdateOrderTracking = (
    orderId: string,
    payload: {
      trackingStatus?: OrderTrackingStage;
      courierName?: string;
      trackingNumber?: string;
      paymentVerified?: boolean;
      status?: ServiceOrderItem['status'];
    },
    descriptionText?: string
  ) => {
    requestOwnerActionConfirmation({
      title: 'Owner Lock — Update Order Dispatch & Payment',
      description:
        descriptionText ||
        `Enter Owner Password to update order ${orderId}${payload.trackingStatus ? ` to "${payload.trackingStatus}"` : ''}.`,
      confirmLabel: 'Verify & Save Order Update',
      run: async (ownerPassword: string) => {
        setUpdatingOrderId(orderId);
        try {
          const res = await safeFetchJson<{ ok?: boolean; order?: ServiceOrderItem }>(
            `/api/owner/orders/${orderId}/tracking`,
            {
              method: 'POST',
              credentials: 'include',
              headers: buildAuthHeaders(true, ownerPassword),
              body: JSON.stringify(payload),
            },
            'Could not update order details.'
          );
          if (!res.ok) throw new Error(res.errorText || 'Order update failed.');
          await loadOwnerDashboard();
          notify(`Order ${orderId} updated & backed up!`, 'success');
        } finally {
          setUpdatingOrderId(null);
        }
      },
    });
  };

  const handleUpdateJobAppStatus = (
    appId: string,
    status: 'Applied' | 'Under Review' | 'Selected'
  ) => {
    requestOwnerActionConfirmation({
      title: 'Owner Lock — Update Job Application Status',
      description: `Enter Owner Password to change applicant status to "${status}".`,
      confirmLabel: 'Verify & Update Status',
      run: async (ownerPassword: string) => {
        setUpdatingJobAppId(appId);
        try {
          const res = await safeFetchJson<{ ok?: boolean }>(
            `/api/owner/jobs/applications/${appId}/status`,
            {
              method: 'POST',
              credentials: 'include',
              headers: buildAuthHeaders(true, ownerPassword),
              body: JSON.stringify({ status }),
            },
            'Could not update application status.'
          );
          if (!res.ok) throw new Error(res.errorText || 'Status update failed.');
          await loadOwnerDashboard();
          notify(`Job application updated to ${status}.`, 'success');
        } finally {
          setUpdatingJobAppId(null);
        }
      },
    });
  };

  const handleDeleteCustomer = (custId: string, name: string) => {
    requestOwnerActionConfirmation({
      title: 'Owner Lock — Remove Customer Record',
      description: `Enter Owner Password to delete customer "${name}". No password = no delete.`,
      confirmLabel: 'Verify & Delete Customer',
      danger: true,
      run: async (ownerPassword: string) => {
        setDeletingCustomerId(custId);
        try {
          const res = await safeFetchJson<{ ok?: boolean }>(
            `/api/owner/customers/${custId}`,
            {
              method: 'DELETE',
              credentials: 'include',
              headers: buildAuthHeaders(false, ownerPassword),
            },
            'Could not delete customer.'
          );
          if (!res.ok) throw new Error(res.errorText || 'Delete failed.');
          await loadOwnerDashboard();
          notify(`Customer "${name}" removed.`, 'success');
        } finally {
          setDeletingCustomerId(null);
        }
      },
    });
  };

  const handleResolveEscalation = (escId: string, questionPreview: string) => {
    requestOwnerActionConfirmation({
      title: 'Owner Lock — Mark Customer Question Replied',
      description: `Enter Owner Password to mark question "${questionPreview.slice(0, 60)}" as Replied / Resolved.`,
      confirmLabel: 'Verify & Mark Replied',
      run: async (ownerPassword: string) => {
        setResolvingEscalationId(escId);
        try {
          const res = await safeFetchJson<{ ok?: boolean }>(
            `/api/owner/escalations/${escId}/resolve`,
            {
              method: 'POST',
              credentials: 'include',
              headers: buildAuthHeaders(true, ownerPassword),
              body: JSON.stringify({ ownerReply: 'Owner reviewed & replied' }),
            },
            'Could not mark question resolved.'
          );
          if (!res.ok) throw new Error(res.errorText || 'Update failed.');
          await loadOwnerDashboard();
          notify('Customer question marked Replied.', 'success');
        } finally {
          setResolvingEscalationId(null);
        }
      },
    });
  };

  const copyDailyReport = async (report: DailyReportEntry) => {
    const text = `SUN AI — PRIVATE OWNER DAILY REPORT (${report.date})\n\n${report.fullReportEnglish}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedReport(true);
      notify('Daily report copied to clipboard.', 'success');
      window.setTimeout(() => setCopiedReport(false), 2000);
    } catch {
      notify('Clipboard unavailable.', 'error');
    }
  };

  const downloadPrintableDailyReport = (report: DailyReportEntry) => {
    const esc = (s: string) =>
      s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>SUN AI Daily Report — ${esc(report.date)}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #111827; max-width: 820px; margin: 32px auto; padding: 0 20px; line-height: 1.55; }
  h1, h2 { margin: 0 0 8px; }
  .meta { color: #4b5563; font-size: 13px; margin-bottom: 20px; border-bottom: 2px solid #db2777; padding-bottom: 12px; }
  .grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; margin: 16px 0 24px; }
  .stat { border: 1px solid #e5e7eb; padding: 10px; border-radius: 8px; background: #fdf2f8; }
  .stat b { display: block; font-size: 18px; margin-top: 4px; color: #09090b; }
  pre { white-space: pre-wrap; font-family: inherit; background: #f9fafb; padding: 14px; border-radius: 8px; border: 1px solid #e5e7eb; }
  ul { padding-left: 18px; }
  li { margin-bottom: 6px; }
</style>
</head>
<body>
  <h1>SUN AI · Private Daily Executive Report</h1>
  <div class="meta">Date: ${esc(report.date)} · Generated: ${esc(new Date(report.generatedAt).toLocaleString())} · Private Owner Desk</div>
  <div class="grid">
    <div class="stat">Visitors Today<b>${report.visitorsTodayCount}</b></div>
    <div class="stat">Leads Today<b>${report.leadsCapturedTodayCount}</b></div>
    <div class="stat">Orders Today<b>${report.todayOrdersCount}</b></div>
    <div class="stat">Profit Today<b>Rs ${Math.round(report.todayProfitRs).toLocaleString('en-US')}</b></div>
    <div class="stat">15% Profit Today<b>Rs ${Math.round(report.today15PercentProfitRs || 0).toLocaleString('en-US')}</b></div>
  </div>
  <h2>Executive Summary</h2>
  <pre>${esc(report.fullReportEnglish)}</pre>
  <h2>Active Work Streams</h2>
  <ul>${report.executedTasks.map((t) => `<li><strong>${esc(t.taskName)}</strong> (${esc(t.status)}): ${esc(t.detail)}</li>`).join('')}</ul>
  <h2>Blockers & Action Plan</h2>
  <ul>${report.actionPlanForOwner.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sunai-daily-report-${report.date}.html`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify('Printable Daily Report downloaded.', 'success');
  };

  const generateDailyGrowthIdea = async () => {
    if (generatingIdea) return;
    setGeneratingIdea(true);
    try {
      const result = await safeFetchJson<{ ok?: boolean; growthIdea?: DailyGrowthIdea; error?: string }>(
        '/api/owner/daily-idea',
        {
          method: 'POST',
          credentials: 'include',
          headers: buildAuthHeaders(false),
        },
        'Preparing today’s growth plan.'
      );
      if (!result.ok || !result.data?.growthIdea) {
        throw new Error(result.errorText || 'Could not generate growth idea right now.');
      }
      setDashboard((prev) => (prev ? { ...prev, todayGrowthIdea: result.data!.growthIdea! } : prev));
      notify('Fresh daily growth strategy ready!', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not generate growth idea right now.', 'error');
    } finally {
      setGeneratingIdea(false);
    }
  };

  const saveOwnerPayoutNumbers = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingSettings) return;
    const cleanJazz = jazzCashNumber.trim();
    const cleanEasy = easypaisaNumber.trim();
    const cleanWa = whatsappNumber.trim();
    setSavingSettings(true);
    setPayoutSavedMsg('');
    try {
      await saveOwnerSettings({
        jazzCashNumber: cleanJazz,
        easypaisaNumber: cleanEasy,
        whatsappNumber: cleanWa,
      });
      await Promise.all([loadOwnerDashboard(), refreshPublicPaymentInfo()]);
      setPayoutSavedMsg(
        `Saved permanently! JazzCash: ${cleanJazz || '—'} · Easypaisa: ${cleanEasy || '—'} · WhatsApp: ${cleanWa || '—'} (Live in Sania Payment Box & Checkout)`
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save numbers.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const markOrderCompleted = (orderId: string) => {
    requestOwnerActionConfirmation({
      title: 'Owner Lock — Complete Paid Order',
      description: `Enter Owner Password to mark order ${orderId} as Completed.`,
      confirmLabel: 'Verify & Complete Order',
      run: async (ownerPassword: string) => {
        setUpdatingOrderId(orderId);
        try {
          const result = await safeFetchJson<{ ok?: boolean }>(
            `/api/owner/orders/${orderId}/complete`,
            {
              method: 'POST',
              credentials: 'include',
              headers: buildAuthHeaders(false, ownerPassword),
            },
            'Failed to update order.'
          );
          if (!result.ok) throw new Error(result.errorText || 'Could not update order status.');
          await loadOwnerDashboard();
          notify(`Order ${orderId} marked Completed!`, 'success');
        } finally {
          setUpdatingOrderId(null);
        }
      },
    });
  };

  const handlePickProductPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Please pick an image file (JPG, PNG, or WebP).', 'error');
      return;
    }
    if (file.size > 500 * 1024) {
      notify('Please choose an image under 500 KB (or paste an image URL).', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setNewProductImage(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const handleAddShopProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newProductTitle.trim();
    const price = Number(newProductPrice);
    const currency = newProductCurrency;
    const image = newProductImage.trim();

    if (!title || !Number.isFinite(price) || price <= 0) {
      notify('Enter a valid product name and positive base price.', 'error');
      return;
    }

    requestOwnerActionConfirmation({
      title: 'Owner Lock — Add Shop Product (+15% Auto Profit)',
      description: `Enter Owner Password to publish "${title}" (Base: ${currency} ${price.toLocaleString('en-US')} → Customer Price w/ +15%: ${currency} ${Math.round(price * 1.15).toLocaleString('en-US')}).`,
      confirmLabel: 'Verify & Publish Product',
      run: async (ownerPassword: string) => {
        setSavingProduct(true);
        try {
          const res = await safeFetchJson<{ ok?: boolean }>(
            '/api/owner/products',
            {
              method: 'POST',
              credentials: 'include',
              headers: buildAuthHeaders(true, ownerPassword),
              body: JSON.stringify({ title, price, currency, image }),
            },
            'Could not add product.'
          );
          if (!res.ok) throw new Error(res.errorText || 'Failed to add product.');
          setNewProductTitle('');
          setNewProductPrice('');
          setNewProductImage('');
          notify('Product published to SUN AI shop with +15% margin!', 'success');
          await loadOwnerDashboard();
        } finally {
          setSavingProduct(false);
        }
      },
    });
  };

  const handleDeleteShopProduct = (productId: string, productTitle: string) => {
    requestOwnerActionConfirmation({
      title: 'Owner Lock — Delete Shop Product',
      description: `Enter Owner Password to remove "${productTitle}" from the SUN AI shop.`,
      confirmLabel: 'Verify & Delete Product',
      danger: true,
      run: async (ownerPassword: string) => {
        setDeletingProductId(productId);
        try {
          const res = await safeFetchJson<{ ok?: boolean }>(
            `/api/owner/products/${productId}`,
            {
              method: 'DELETE',
              credentials: 'include',
              headers: buildAuthHeaders(false, ownerPassword),
            },
            'Could not delete product.'
          );
          if (!res.ok) throw new Error(res.errorText || 'Delete failed.');
          notify('Product removed from SUN AI shop.', 'success');
          await loadOwnerDashboard();
        } finally {
          setDeletingProductId(null);
        }
      },
    });
  };

  const handleAddVerifiedJob = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newJobTitle.trim();
    const company = newJobCompany.trim();
    const salary = newJobSalary.trim();
    const country = newJobCountry.trim() || 'USA';
    const link = newJobLink.trim();

    if (!title || !company || !salary || !/^https?:\/\/.+/i.test(link)) {
      notify('Enter Job Title, Company, Salary, and a valid https:// link.', 'error');
      return;
    }

    requestOwnerActionConfirmation({
      title: 'Owner Lock — Publish Verified Job',
      description: `Enter Owner Password to publish "${title}" at ${company} on SUN AI Jobs.`,
      confirmLabel: 'Verify & Publish Job',
      run: async (ownerPassword: string) => {
        setSavingJob(true);
        try {
          const res = await safeFetchJson<{ ok?: boolean }>(
            '/api/owner/jobs',
            {
              method: 'POST',
              credentials: 'include',
              headers: buildAuthHeaders(true, ownerPassword),
              body: JSON.stringify({ title, company, salary, country, link }),
            },
            'Could not publish job.'
          );
          if (!res.ok) throw new Error(res.errorText || 'Failed to publish job.');
          setNewJobTitle('');
          setNewJobCompany('');
          setNewJobSalary('');
          setNewJobLink('');
          notify('Verified job published to SUN AI!', 'success');
          await loadOwnerDashboard();
        } finally {
          setSavingJob(false);
        }
      },
    });
  };

  const handleDeleteVerifiedJob = (jobId: string, jobTitle: string) => {
    requestOwnerActionConfirmation({
      title: 'Owner Lock — Delete Verified Job',
      description: `Enter Owner Password to remove "${jobTitle}".`,
      confirmLabel: 'Verify & Delete Job',
      danger: true,
      run: async (ownerPassword: string) => {
        setDeletingJobId(jobId);
        try {
          const res = await safeFetchJson<{ ok?: boolean }>(
            `/api/owner/jobs/${jobId}`,
            {
              method: 'DELETE',
              credentials: 'include',
              headers: buildAuthHeaders(false, ownerPassword),
            },
            'Could not delete job.'
          );
          if (!res.ok) throw new Error(res.errorText || 'Delete failed.');
          notify('Verified job removed.', 'success');
          await loadOwnerDashboard();
        } finally {
          setDeletingJobId(null);
        }
      },
    });
  };

  const handleOwnerPickDashboardFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      notify('Please keep documents under 50 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const resStr = String(reader.result || '');
      const comma = resStr.indexOf(',');
      setOwnerMedia({
        type: 'file',
        mimeType: file.type || (file.name.endsWith('.pdf') ? 'application/pdf' : 'text/plain'),
        dataBase64: comma >= 0 ? resStr.slice(comma + 1) : resStr,
        label: file.name || 'Owner Document',
        fileName: file.name,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleOwnerPickDashboardImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Please upload an image file (JPG, PNG, or WebP).', 'error');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      notify('Please keep images under 50 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const resStr = String(reader.result || '');
      const comma = resStr.indexOf(',');
      setOwnerMedia({
        type: 'image',
        mimeType: file.type || 'image/jpeg',
        dataBase64: comma >= 0 ? resStr.slice(comma + 1) : resStr,
        label: file.name || 'Owner Picture',
      });
    };
    reader.readAsDataURL(file);
  };

  const toggleOwnerDashboardVoice = async () => {
    if (ownerRecording && ownerRecorderRef.current) {
      ownerRecorderRef.current.stop();
      setOwnerRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType });
      ownerChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) ownerChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(ownerChunksRef.current, { type: mimeType });
        if (blob.size < 200) return;
        const cleanRecordedMime = mimeType.split(';')[0].trim().toLowerCase() || 'audio/webm';
        const reader = new FileReader();
        reader.onload = () => {
          const resStr = String(reader.result || '');
          const comma = resStr.indexOf(',');
          setOwnerMedia({
            type: 'audio',
            mimeType: cleanRecordedMime,
            dataBase64: comma >= 0 ? resStr.slice(comma + 1) : resStr,
            label: 'Owner Voice Note Ready',
          });
        };
        reader.readAsDataURL(blob);
      };
      ownerRecorderRef.current = recorder;
      recorder.start();
      setOwnerRecording(true);
    } catch {
      notify('Please allow microphone access to record an Owner voice note.', 'error');
    }
  };

  const sendOwnerChatToSania = async (e: React.FormEvent) => {
    e.preventDefault();
    const msg = ownerChatInput.trim();
    const attached = ownerMedia;
    if ((!msg && !attached) || ownerChatBusy) return;

    const displayMsg =
      msg ||
      (attached?.type === 'audio'
        ? '[Voice Message Sent]'
        : attached?.type === 'image'
        ? '[Picture Sent]'
        : `[File Sent: ${attached?.fileName || attached?.label || 'Document'}]`);

    setOwnerChatInput('');
    setOwnerMedia(null);
    setOwnerChatMessages((prev) => [...prev, { id: `u_${Date.now()}`, sender: 'owner', text: displayMsg }]);

    setOwnerChatBusy(true);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 180000);
    const ownerDirectFallback =
      'Sania AI could not reply right now. Please check GEMINI_API_KEY in AI Studio Settings > Secrets and try again.';
    try {
      const payload: Record<string, unknown> = {
        message: msg,
        roleMode: 'owner',
        visitorId: 'owner_private',
        history: ownerChatMessages.slice(-10).map((m) => ({ sender: m.sender, text: m.text })),
      };
      if (attached) {
        payload.media = {
          type: attached.type,
          mimeType: attached.mimeType,
          dataBase64: attached.dataBase64,
          ...(attached.fileName ? { fileName: attached.fileName } : {}),
        };
      }

      const result = await safeFetchJson<{
        reply?: string;
        replyMode?: 'voice' | 'text';
        voiceReply?: { audioBase64: string; mimeType: string; language: string };
        error?: string;
      }>(
        '/api/sania/chat',
        {
          method: 'POST',
          credentials: 'include',
          headers: buildAuthHeaders(true),
          signal: controller.signal,
          body: JSON.stringify(payload),
        },
        ownerDirectFallback
      );
      if (!result.ok || !result.data?.reply) {
        throw new Error(result.errorText || ownerDirectFallback);
      }
      const isVoiceReply = Boolean(
        result.data.replyMode === 'voice' && result.data.voiceReply?.audioBase64
      );
      const voiceAudioUrl = isVoiceReply
        ? `data:${result.data.voiceReply!.mimeType || 'audio/wav'};base64,${result.data.voiceReply!.audioBase64}`
        : undefined;
      setOwnerChatMessages((prev) => [
        ...prev,
        {
          id: `s_${Date.now()}`,
          sender: 'sania',
          text: result.data!.reply!,
          replyMode: isVoiceReply ? 'voice' : 'text',
          voiceAudioUrl,
          voiceLanguage: isVoiceReply ? result.data!.voiceReply!.language : undefined,
        },
      ]);
      void loadOwnerDashboard();
    } catch (err) {
      setOwnerChatMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          sender: 'sania',
          text: err instanceof Error ? err.message : ownerDirectFallback,
        },
      ]);
    } finally {
      window.clearTimeout(timer);
      setOwnerChatBusy(false);
    }
  };

  const handleClearOwnerDashboardChat = async () => {
    if (clearingOwnerChat) return;
    setClearingOwnerChat(true);
    try {
      const res = await safeFetchJson<{ ok?: boolean }>(
        '/api/owner/chat/clear',
        {
          method: 'POST',
          credentials: 'include',
          headers: buildAuthHeaders(false),
        },
        'Could not delete Owner chat history.'
      );
      if (!res.ok) {
        notify(res.errorText || 'Could not delete Owner chat history.', 'error');
        return;
      }
      setOwnerChatMessages([
        {
          id: `owner_welcome_${Date.now()}`,
          sender: 'sania',
          text: 'Owner chat cleared — type or upload Voice, Pic, File, or Emoji anytime.',
        },
      ]);
      try {
        localStorage.removeItem('sunai_owner_chat_v3');
        window.dispatchEvent(new CustomEvent('sunai:owner-chat-sync'));
      } catch {
        // ignore
      }
      notify('Owner Manager chat cleared.', 'success');
    } finally {
      setClearingOwnerChat(false);
    }
  };

  const handleDeleteOwnerDashboardMessage = async (msgId: string, text: string) => {
    await safeFetchJson<{ ok?: boolean }>(
      '/api/owner/chat/delete-message',
      {
        method: 'POST',
        credentials: 'include',
        headers: buildAuthHeaders(true),
        body: JSON.stringify({ messageId: msgId, text }),
      },
      'Could not delete message.'
    );
    setOwnerChatMessages((prev) => prev.filter((item) => item.id !== msgId));
    notify('Message deleted.', 'success');
  };

  const activeApiKeys = (dashboard?.apiKeys || []).filter((k) => k.active);
  const isAdzunaGreen = inventoryStatus?.adzunaStatus?.status === 'green';
  const invReport = inventoryStatus?.dailyReport;

  return (
    <section
      id="private-owner-dashboard"
      aria-label="Private Control Center for SUN AI Owner"
      className="w-full border-b-2 border-pink-500/45 bg-zinc-950 text-white"
    >
      <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 space-y-6">
        {/* TOP OWNER VIEW BANNER */}
        <div className="rounded-2xl border-2 border-pink-500/60 bg-gradient-to-r from-zinc-950 via-zinc-900 to-pink-950/35 p-5 sm:p-6 shadow-2xl">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <img
                src={ASSETS.emblem}
                alt="SUN AI Logo"
                referrerPolicy="no-referrer"
                className="h-14 w-14 sm:h-16 sm:w-16 shrink-0 rounded-full border-2 border-pink-500 object-cover shadow-lg"
              />
              <div>
                <p className="inline-flex flex-wrap items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-pink-400">
                  <span>OWNER VIEW · PRIVATE DAILY REPORT &amp; CONTROLS</span>
                </p>
                <h2 className="mt-1">
                  <SaniaOwnerBadge variant="profile" suffix="— SUN AI Owner Dashboard" />
                </h2>
                <p className="mt-1 text-xs text-zinc-300 font-medium">
                  Report Date: <strong className="text-white">{inventoryStatus?.date || dashboard?.server_today || 'Today'}</strong> · Logged in as Owner (100% hidden from Visitors)
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={manualSyncing}
                onClick={() => void handleExplicitOrderSync()}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-500 px-4 py-2 text-xs font-extrabold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                <Cloud className={`h-3.5 w-3.5 ${manualSyncing ? 'animate-pulse' : ''}`} />
                <span>{manualSyncing ? 'Syncing...' : 'Sync'}</span>
              </button>
              <button
                type="button"
                onClick={() => navigateTo('/owner-profile')}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-pink-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-pink-500"
              >
                <Crown className="h-3.5 w-3.5" />
                <span>Owner Profile &amp; Payouts</span>
              </button>
              <button
                type="button"
                disabled={refreshingCatalog}
                onClick={() => void handleRunDailySyncNow()}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white hover:border-emerald-400 disabled:opacity-50"
              >
                <Activity className={`h-3.5 w-3.5 ${refreshingCatalog ? 'animate-pulse' : ''}`} />
                <span>{refreshingCatalog ? 'Syncing Today...' : 'Run Daily Sync Now'}</span>
              </button>
              <button
                type="button"
                disabled={loadingStatus}
                onClick={() => void loadOwnerDashboard()}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white hover:border-pink-500 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingStatus ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {(syncSuccessMessage || syncErrorMessage) && (
            <div
              role="status"
              className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
                syncSuccessMessage
                  ? 'border-emerald-500/50 bg-emerald-950/60 text-emerald-200'
                  : 'border-rose-500/50 bg-rose-950/60 text-rose-200'
              }`}
            >
              <div className="flex items-center gap-2">
                {syncSuccessMessage ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
                )}
                <span>{syncSuccessMessage || syncErrorMessage}</span>
              </div>
              {syncSuccessMessage && (
                <span className="text-[11px] text-emerald-300/90">
                  Saved in Firebase — stays safe even when mobile is off
                </span>
              )}
            </div>
          )}
        </div>

        {/* ADZUNA LIVE SIGNAL BANNER (GREEN / RED) + SYNC TIMESTAMPS */}
        <div
          className={`rounded-2xl border-2 p-5 transition-colors ${
            isAdzunaGreen
              ? 'border-emerald-500/70 bg-emerald-500/10'
              : 'border-rose-500/70 bg-rose-500/10'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <span
                className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${
                  isAdzunaGreen ? 'bg-emerald-500 text-zinc-950' : 'bg-rose-500 text-white'
                }`}
              >
                {isAdzunaGreen ? <ShieldCheck className="h-6 w-6" /> : <ShieldAlert className="h-6 w-6" />}
              </span>
              <div>
                <div className="flex items-center gap-2.5">
                  <span
                    className={`h-3.5 w-3.5 rounded-full ${
                      isAdzunaGreen
                        ? 'bg-emerald-400 shadow-[0_0_12px_#34d399]'
                        : 'bg-rose-400 shadow-[0_0_12px_#fb7185]'
                    }`}
                  />
                  <h3 className="text-base sm:text-lg font-extrabold tracking-tight text-white">
                    Adzuna API Today:{' '}
                    <span className={isAdzunaGreen ? 'text-emerald-300' : 'text-rose-300'}>
                      {isAdzunaGreen ? 'GREEN · WORKING' : 'RED · NOT WORKING'}
                    </span>
                  </h3>
                </div>
                <p className="mt-1 text-xs text-zinc-200">
                  {inventoryStatus?.adzunaStatus?.reason || 'Checking live Adzuna connection...'}
                </p>
                <p className="mt-1 text-[11px] text-emerald-200/90">
                  Quota-Safe Sync: Uses at most 2 Adzuna calls/day so Pending Activation (25 test calls) never burns out at once. Old jobs &amp; unlimited Backup Live Pakistan/Global feeds stay active automatically.
                </p>
              </div>
            </div>

            <div className="text-right text-xs text-zinc-200 space-y-0.5">
              <div>
                HTTP Status:{' '}
                <strong className="font-mono text-white">
                  {inventoryStatus?.adzunaStatus?.lastHttpStatus ?? 'Not checked'}
                </strong>
              </div>
              <div>
                Adzuna Fetched:{' '}
                <strong className="font-mono text-white">
                  {inventoryStatus?.adzunaStatus?.lastFetchedCount ?? 0}
                </strong>
              </div>
              {inventoryStatus?.adzunaStatus?.lastCheckedAt && (
                <div className="text-[11px] text-zinc-300">
                  Checked: {formatDateTimeWithRelative(inventoryStatus.adzunaStatus.lastCheckedAt)}
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3 border-t border-white/10 pt-3.5 text-xs">
            <div className="flex items-start gap-2">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-pink-400" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Last Sync Time</p>
                <p className="font-semibold text-white">{formatDateTimeWithRelative(inventoryStatus?.lastSyncAt)}</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Briefcase className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Last Time Jobs Arrived</p>
                <p className="font-semibold text-white">{formatDateTimeWithRelative(inventoryStatus?.lastJobsAddedAt)}</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Package className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Last Time Products Arrived</p>
                <p className="font-semibold text-white">{formatDateTimeWithRelative(inventoryStatus?.lastProductsAddedAt)}</p>
              </div>
            </div>
          </div>
        </div>

        {/* TODAY JOBS & PRODUCTS: CAME · FINISHED (EXPIRED/REMOVED) · LEFT (LIVE NOW) */}
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-6">
          <div className="rounded-xl border border-emerald-500/40 bg-zinc-900 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              Jobs Came Today
            </p>
            <p className="mt-1.5 font-mono text-2xl font-extrabold text-white tabular-nums">
              {(inventoryStatus?.newJobsToday ?? dashboard?.stagedCatalog?.todayJobsAddedCount ?? 0).toLocaleString()}
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-400">New jobs arrived today</p>
          </div>

          <div className="rounded-xl border border-amber-500/40 bg-zinc-900 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              Jobs Finished Today
            </p>
            <p className="mt-1.5 font-mono text-2xl font-extrabold text-white tabular-nums">
              {(inventoryStatus?.expiredJobsRemovedToday ?? 0).toLocaleString()}
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-400">Expired / removed today</p>
          </div>

          <div className="rounded-xl border border-sky-500/40 bg-zinc-900 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-sky-400">
              Total Live Jobs Left
            </p>
            <p className="mt-1.5 font-mono text-2xl font-extrabold text-white tabular-nums">
              {(inventoryStatus?.totalJobsNow ?? dashboard?.stagedCatalog?.jobsCount ?? 0).toLocaleString()}
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-400">Active jobs on website now</p>
          </div>

          <div className="rounded-xl border border-pink-500/40 bg-zinc-900 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-pink-400">
              Products Came Today
            </p>
            <p className="mt-1.5 font-mono text-2xl font-extrabold text-white tabular-nums">
              {(inventoryStatus?.newProductsToday ?? dashboard?.stagedCatalog?.todayProductsAddedCount ?? 0).toLocaleString()}
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-400">
              {(inventoryStatus?.totalProductsNow ?? 0) === 0 ? 'Paused / empty by Owner' : 'Auto +15% Owner margin'}
            </p>
          </div>

          <div className="rounded-xl border border-orange-500/40 bg-zinc-900 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-orange-300">
              Products Finished Today
            </p>
            <p className="mt-1.5 font-mono text-2xl font-extrabold text-white tabular-nums">
              {(inventoryStatus?.expiredProductsRemovedToday ?? 0).toLocaleString()}
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-400">Expired / removed today</p>
          </div>

          <div className="rounded-xl border border-violet-500/40 bg-zinc-900 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-violet-300">
              Total Live Products Left
            </p>
            <p className="mt-1.5 font-mono text-2xl font-extrabold text-white tabular-nums">
              {(inventoryStatus?.totalProductsNow ?? dashboard?.stagedCatalog?.productsCount ?? 0).toLocaleString()}
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-400">
              {(inventoryStatus?.totalProductsNow ?? dashboard?.stagedCatalog?.productsCount ?? 0) === 0
                ? 'Empty by Owner (add anytime)'
                : 'Active shop products now'}
            </p>
          </div>
        </div>

        {/* FULL DAILY REPORT: WHAT HAPPENED TODAY? + WORK DONE VS WORK PENDING */}
        <div className="rounded-2xl border border-white/15 bg-zinc-900/90 p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-pink-400" />
              <h3 className="text-base sm:text-lg font-extrabold text-white">
                What Happened Today? — Full Daily Report
              </h3>
            </div>
            <span className="text-xs font-semibold text-zinc-400">
              {inventoryStatus?.date || dashboard?.server_today || 'Today'}
            </span>
          </div>

          {invReport?.metrics && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-white/10 bg-zinc-950/75 p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Visitors Today</p>
                <p className="mt-1 font-mono text-xl font-extrabold text-white tabular-nums">
                  {invReport.metrics.visitorsToday.toLocaleString()}
                </p>
                <p className="mt-0.5 text-[11px] text-zinc-400">
                  Shop: {invReport.metrics.shopViewsToday} · Jobs: {invReport.metrics.jobsViewsToday}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-zinc-950/75 p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Orders &amp; Job Apps Today</p>
                <p className="mt-1 font-mono text-xl font-extrabold text-white tabular-nums">
                  {invReport.metrics.todayOrdersCount} / {invReport.metrics.todayJobsAppliedCount}
                </p>
                <p className="mt-0.5 text-[11px] text-zinc-400">
                  CV Maker: {invReport.metrics.cvMakerUsesToday} · Files: {invReport.metrics.businessFilesViewsToday}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-500/30 bg-zinc-950/75 p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">Today 15% Owner Profit</p>
                <p className="mt-1 font-mono text-xl font-extrabold text-emerald-300 tabular-nums">
                  Rs {invReport.metrics.today15ProfitPKR.toLocaleString('en-US')}
                </p>
                <p className="mt-0.5 text-[11px] text-zinc-400">
                  All-Time 15%: Rs {invReport.metrics.allTime15ProfitPKR.toLocaleString('en-US')}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-zinc-950/75 p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Customers &amp; Top Demand</p>
                <p className="mt-1 font-mono text-xl font-extrabold text-white tabular-nums">
                  +{invReport.metrics.todayNewCustomersCount} ({invReport.metrics.totalCustomersCount} total)
                </p>
                <p className="mt-0.5 truncate text-[11px] text-zinc-400">
                  Top: {invReport.metrics.mostRequestedTopic}
                </p>
              </div>
            </div>
          )}

          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-300">Today&apos;s Summary</h4>
              <ul className="mt-2 space-y-1.5 text-xs text-zinc-200">
                {(invReport?.summaryBullets || []).map((line, i) => (
                  <li key={i} className="flex items-start gap-2 rounded-lg border border-white/5 bg-zinc-950/65 px-3 py-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-pink-400" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-300">Today&apos;s Sync Timeline</h4>
              {invReport?.activityLog && invReport.activityLog.length > 0 ? (
                <ul className="mt-2 max-h-48 space-y-1.5 overflow-y-auto pr-1 text-xs text-zinc-200">
                  {invReport.activityLog.map((ev, idx) => (
                    <li
                      key={`${ev.time}-${idx}`}
                      className="flex items-start justify-between gap-3 rounded-lg border border-white/5 bg-zinc-950/65 px-3 py-2"
                    >
                      <span>{ev.message}</span>
                      <span className="shrink-0 text-[11px] text-zinc-400">
                        {new Date(ev.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-2 rounded-lg border border-white/5 bg-zinc-950/65 px-3 py-4 text-xs text-zinc-400">
                  No sync log events recorded yet today. Click &ldquo;Run Daily Sync Now&rdquo; above to run &amp; log today&apos;s sync.
                </div>
              )}
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2 pt-1">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
              <div className="flex items-center gap-2 border-b border-emerald-500/20 pb-2.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <h4 className="text-sm font-bold text-emerald-200">
                  Work Done ({invReport?.workDoneList?.length ?? 0})
                </h4>
              </div>
              <ul className="mt-3 space-y-2">
                {(invReport?.workDoneList || []).map((item, idx) => (
                  <li key={idx} className="rounded-lg border border-emerald-500/20 bg-zinc-950/70 px-3 py-2">
                    <p className="text-xs font-bold text-emerald-300">{item.task}</p>
                    <p className="mt-0.5 text-[11px] text-zinc-300">{item.detail}</p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
              <div className="flex items-center gap-2 border-b border-amber-500/20 pb-2.5">
                <ListChecks className="h-4 w-4 text-amber-400" />
                <h4 className="text-sm font-bold text-amber-200">
                  Work Pending ({invReport?.workPendingList?.length ?? 0})
                </h4>
              </div>
              {invReport?.workPendingList && invReport.workPendingList.length > 0 ? (
                <ul className="mt-3 space-y-2">
                  {invReport.workPendingList.map((item, idx) => (
                    <li key={idx} className="rounded-lg border border-amber-500/25 bg-zinc-950/70 px-3 py-2">
                      <p className="text-xs font-bold text-amber-300">{item.task}</p>
                      <p className="mt-0.5 text-[11px] text-zinc-300">{item.detail}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-3 rounded-lg border border-emerald-500/25 bg-zinc-950/70 p-3.5 text-xs text-emerald-200">
                  All daily work is completed — nothing pending right now!
                </div>
              )}
            </div>
          </div>

          {/* Adzuna Credentials Vault (Owner Only) */}
          <div className="rounded-xl border border-white/10 bg-zinc-950/75 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-white">Adzuna Job API Credentials (Server-Only Vault)</h4>
                <p className="text-[11px] text-zinc-400">
                  Keys are stored strictly on the server and NEVER shown on the public website. No credit card is required on Adzuna for Free Tier activation — verify your email &amp; app website URL on developer.adzuna.com to remove &quot;Pending Activation: 25 test calls&quot;.
                </p>
              </div>
              <span
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                  inventoryStatus?.adzunaStatus?.hasEnvKeys || inventoryStatus?.adzunaStatus?.hasVaultKeys
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-zinc-800 text-zinc-300'
                }`}
              >
                {inventoryStatus?.adzunaStatus?.hasEnvKeys
                  ? 'Using Server Secrets'
                  : inventoryStatus?.adzunaStatus?.hasVaultKeys
                  ? 'Using Saved Vault Keys'
                  : 'No Adzuna Keys Saved'}
              </span>
            </div>

            {adzunaErr && (
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-2.5 text-xs text-rose-200">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
                <span>{adzunaErr}</span>
              </div>
            )}
            {adzunaFeedback && (
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-2.5 text-xs text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>{adzunaFeedback}</span>
              </div>
            )}

            <form onSubmit={(e) => void handleSaveAdzunaKeys(e)} className="mt-3 grid gap-2.5 sm:grid-cols-4">
              <input
                required
                type="text"
                value={adzunaAppId}
                onChange={(e) => setAdzunaAppId(e.target.value)}
                placeholder="Adzuna App ID"
                className="rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white outline-none focus:border-pink-500"
              />
              <div className="relative">
                <input
                  required
                  type={showAdzunaKey ? 'text' : 'password'}
                  value={adzunaAppKey}
                  onChange={(e) => setAdzunaAppKey(e.target.value)}
                  placeholder="Adzuna App Key"
                  className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 pr-8 text-xs text-white outline-none focus:border-pink-500"
                />
                <button
                  type="button"
                  onClick={() => setShowAdzunaKey((v) => !v)}
                  aria-label={showAdzunaKey ? 'Hide key' : 'Show key'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                >
                  {showAdzunaKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
              <div className="relative">
                <input
                  required
                  type={showAdzunaConfirmPw ? 'text' : 'password'}
                  value={adzunaConfirmPw}
                  onChange={(e) => setAdzunaConfirmPw(e.target.value)}
                  placeholder="Confirm Owner Password *"
                  className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 pr-8 text-xs text-white outline-none focus:border-pink-500"
                />
                <button
                  type="button"
                  onClick={() => setShowAdzunaConfirmPw((v) => !v)}
                  aria-label={showAdzunaConfirmPw ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                >
                  {showAdzunaConfirmPw ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
              <button
                type="submit"
                disabled={savingAdzunaKeys || !adzunaAppId.trim() || !adzunaAppKey.trim() || !adzunaConfirmPw.trim()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>{savingAdzunaKeys ? 'Saving...' : 'Save & Test Adzuna'}</span>
              </button>
            </form>
          </div>
        </div>

        {/* OWNER PROFIT & METRICS SUMMARY CARDS */}
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-emerald-500/40 bg-zinc-900 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              Daily Earning &amp; Total Earning
            </p>
            <p className="mt-1.5 font-mono text-base font-extrabold text-white tabular-nums">
              {formatRsAndUsd(
                dashboard?.profitVault?.todayIncomePKR ?? earningStats.todayRs,
                dashboard?.profitVault?.todayIncomeUSD ?? earningStats.todayUsd
              )}
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-400">
              Total Earning: Rs {Math.round(dashboard?.profitVault?.totalGrossSalesPKR ?? earningStats.totalRs).toLocaleString('en-US')}
            </p>
          </div>

          <div className="rounded-xl border border-pink-500/50 bg-pink-950/25 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-pink-300">
              Product Profit (15%)
            </p>
            <p className="mt-1.5 font-mono text-base font-extrabold text-pink-300 tabular-nums">
              {formatRsAndUsd(
                dashboard?.profitVault?.productProfit15PKR ?? 0,
                dashboard?.profitVault?.productProfit15USD ?? 0
              )}
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-400">
              Today Product 15%: Rs {Math.round(dashboard?.profitVault?.todayProductProfit15PKR ?? 0).toLocaleString('en-US')}
            </p>
          </div>

          <div className="rounded-xl border border-pink-500/40 bg-zinc-900 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-pink-300">
              Job Profit (15%) &amp; Today 15%
            </p>
            <p className="mt-1.5 font-mono text-base font-extrabold text-pink-300 tabular-nums">
              {formatRsAndUsd(
                dashboard?.profitVault?.jobProfit15PKR ?? 0,
                dashboard?.profitVault?.jobProfit15USD ?? 0
              )}
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-400">
              Today Total 15% Profit: Rs {Math.round(dashboard?.profitVault?.today15ProfitPKR ?? (dashboard?.metrics?.today15PercentProfitRs || 0)).toLocaleString('en-US')}
            </p>
          </div>

          <div className="rounded-xl border border-zinc-700 bg-zinc-900 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-300">
              Total Sales &amp; Job Applications
            </p>
            <p className="mt-1.5 text-lg font-extrabold text-white tabular-nums">
              {dashboard?.profitVault?.totalSalesCount ?? dashboard?.metrics?.totalOrdersCount ?? 0} Sales ·{' '}
              {dashboard?.profitVault?.totalJobApplicationsCount ?? (dashboard?.jobApplications || []).length} Job Apps
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-400">
              Customers: {dashboard?.customersCount ?? 0} · Chats Today:{' '}
              {dashboard?.metrics?.todayChatsCount ?? 0}
            </p>
          </div>
        </div>

        {/* MY RECEIVING ACCOUNTS ONLY (MONEY COMES TO OWNER'S OWN ACCOUNT ONLY) */}
        <div className="rounded-xl border border-emerald-500/35 bg-zinc-900/90 p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
              Money Comes to My Account Only — Active Payout Accounts
            </p>
            <p className="text-xs text-zinc-300">
              JazzCash:{' '}
              <strong className="font-mono text-white">
                {dashboard?.ownerSettings?.jazzCashNumber
                  ? dashboard.ownerSettings.jazzCashNumber
                  : 'Not Filled Yet'}
              </strong>{' '}
              · Easypaisa:{' '}
              <strong className="font-mono text-white">
                {dashboard?.ownerSettings?.easypaisaNumber
                  ? dashboard.ownerSettings.easypaisaNumber
                  : 'Not Filled Yet'}
              </strong>{' '}
              · WhatsApp:{' '}
              <strong className="font-mono text-white">
                {dashboard?.ownerSettings?.whatsappNumber
                  ? dashboard.ownerSettings.whatsappNumber
                  : 'Not Filled Yet'}
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigateTo('/owner-profile')}
            className="shrink-0 self-start rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-emerald-500 lg:self-auto"
          >
            Fill / Edit My Accounts in Owner Profile →
          </button>
        </div>

        {/* CARD 1: OWNER API KEY MANAGER & VIRAL BITLY SHARING */}
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-pink-500/35 bg-zinc-900 p-5 shadow-xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-base sm:text-lg font-extrabold tracking-wide text-white">
                <KeyRound className="h-5 w-5 text-pink-400" />
                1. OWNER API KEY MANAGER (FAST SYNC)
              </h3>
              <span className="rounded bg-emerald-500/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-300">
                {activeApiKeys.length} Active Key(s)
              </span>
            </div>

            <p className="text-xs text-zinc-300 leading-relaxed">
              Manage your private <code className="text-pink-300">sunai_live_</code> API Key below to push verified
              Products (<code className="text-emerald-300">POST /api/v1/owner/products</code>), or add/remove products directly below.
            </p>

            <form onSubmit={(e) => void handleCreateApiKey(e)} className="flex flex-wrap gap-2">
              <input
                value={newKeyLabel}
                onChange={(e) => setNewKeyLabel(e.target.value)}
                placeholder="Key Label (e.g. Owner Fast Sync Key)"
                className="min-w-[180px] flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white outline-none focus:border-pink-500"
              />
              <button
                type="submit"
                disabled={creatingKey}
                className="rounded-lg bg-pink-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-pink-500 disabled:opacity-50"
              >
                {creatingKey ? 'Creating...' : 'Generate New API Key'}
              </button>
            </form>

            {freshPlaintextKey && (
              <div className="rounded-xl border border-emerald-400/50 bg-emerald-500/10 p-3.5 text-xs">
                <p className="font-bold text-emerald-300">
                  Copy your Owner API Key now — shown in plaintext only once:
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <code className="flex-1 overflow-x-auto rounded bg-zinc-950 px-2.5 py-1.5 font-mono text-[11px] text-white">
                    {freshPlaintextKey}
                  </code>
                  <button
                    type="button"
                    onClick={() => void copyFreshKey()}
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-500"
                  >
                    {copiedFreshKey ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedFreshKey ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
              {activeApiKeys.length === 0 ? (
                <p className="text-xs text-zinc-400">No active API keys generated yet.</p>
              ) : (
                activeApiKeys.map((k) => (
                  <div
                    key={k.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-white truncate">{k.label}</p>
                      <p className="font-mono text-[11px] text-zinc-400">
                        {k.prefix} · Created {k.createdAt.slice(0, 10)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={revokingKeyId === k.id}
                      onClick={() => void handleRevokeApiKey(k.id)}
                      className="shrink-0 rounded-md border border-rose-500/40 px-2.5 py-1 text-[11px] font-bold text-rose-300 hover:bg-rose-500/15"
                    >
                      {revokingKeyId === k.id ? 'Revoking...' : 'Revoke'}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-pink-500/35 bg-zinc-900 p-5 shadow-xl flex flex-col justify-between">
            <div>
              <h3 className="flex items-center gap-2 text-base sm:text-lg font-extrabold tracking-wide text-pink-300">
                <img
                  src={ASSETS.emblem}
                  alt="SUN AI Logo"
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 rounded-full border border-pink-500 object-cover"
                />
                2. VIRAL SHARE &amp; CLEAN BRANDING ENGINE
              </h3>
              <ul className="mt-3 space-y-2 text-xs sm:text-sm text-zinc-300 leading-relaxed">
                <li>
                  • <strong className="text-white">Zero Builder Footprints:</strong> Clean custom SUN AI brand
                  across every page, button, and invoice.
                </li>
                <li>
                  • <strong className="text-white">Active App Link:</strong> All Share buttons use your active link with 5% referral promo{' '}
                  <code className="text-emerald-300">SUNAI5</code>.
                </li>
                <li>
                  • <strong className="text-white">3-Strike Security Lock:</strong> 3 wrong Owner Password tries
                  trigger an automatic 5-minute lock.
                </li>
              </ul>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 pt-3 text-xs text-zinc-400">
              <span>Server Date: {dashboard?.server_today || new Date().toISOString().slice(0, 10)}</span>
              <button
                type="button"
                onClick={() => {
                  const shareUrl = getActiveSiteUrl();
                  const promo = `SUN AI — Career Courses, Urdu + English Interview Prep, ATS Resumes, Business Files & Global Jobs! Use code SUNAI5 for 5% OFF${shareUrl ? `: ${shareUrl}` : ''}`;
                  void navigator.clipboard?.writeText(promo);
                  notify('SUN AI share message copied!', 'success');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-pink-600 px-3.5 py-2 text-[11px] font-extrabold text-white hover:bg-pink-500"
              >
                <Share2 className="h-3.5 w-3.5" />
                Copy Promo Post
              </button>
            </div>
          </div>
        </div>

        {/* SHOP PRODUCTS MANAGER (AUTO +15% MARKUP — HIDDEN WHEN 0 PRODUCTS) */}
        {(dashboard?.stagedCatalog?.productsCount ?? 0) > 0 && (
        <div className="rounded-2xl border border-pink-500/35 bg-zinc-900 p-6 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-4">
            <div>
              <h3 className="flex items-center gap-2 text-base sm:text-lg font-extrabold tracking-wide text-white">
                <ShoppingBag className="h-5 w-5 text-pink-400" />
                SUN AI SHOP PRODUCTS MANAGER ({dashboard?.stagedCatalog?.productsCount ?? 0} Live)
              </h3>
              <p className="mt-0.5 text-xs text-zinc-400">
                Enter your Base Price below — SUN AI automatically adds +15% Profit for Customer Selling Price.
              </p>
            </div>
            {computedSellingPrice > 0 && (
              <div className="rounded-lg border border-pink-500/50 bg-pink-950/35 px-3 py-1.5 text-xs font-bold text-pink-200">
                Customer Price: {newProductCurrency} {computedSellingPrice.toLocaleString('en-US')} (+15% Profit:{' '}
                {newProductCurrency} {computedProfit15.toLocaleString('en-US')})
              </div>
            )}
          </div>

          <form onSubmit={handleAddShopProduct} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <input
              required
              value={newProductTitle}
              onChange={(e) => setNewProductTitle(e.target.value)}
              placeholder="Product Name *"
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white outline-none focus:border-pink-500 lg:col-span-2"
            />
            <div className="flex gap-2">
              <input
                required
                type="number"
                min="1"
                step="any"
                value={newProductPrice}
                onChange={(e) => setNewProductPrice(e.target.value)}
                placeholder="Base Price *"
                className="min-w-0 flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white outline-none focus:border-pink-500"
              />
              <select
                value={newProductCurrency}
                onChange={(e) => setNewProductCurrency(e.target.value === 'USD' ? 'USD' : 'PKR')}
                className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-xs font-bold text-pink-300 outline-none"
              >
                <option value="PKR">PKR</option>
                <option value="USD">USD</option>
              </select>
            </div>
            <div className="flex gap-2">
              <input
                value={newProductImage}
                onChange={(e) => setNewProductImage(e.target.value)}
                placeholder="Image URL or upload"
                className="min-w-0 flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white outline-none focus:border-pink-500"
              />
              <label className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-pink-500/40 bg-zinc-950 px-3 py-2 text-xs font-bold text-pink-300 hover:border-pink-500">
                <ImagePlus className="h-3.5 w-3.5" />
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePickProductPhoto}
                  className="hidden"
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={savingProduct}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-pink-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-pink-500 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              {savingProduct ? 'Adding...' : 'Add (+15% Markup)'}
            </button>
          </form>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(dashboard?.stagedCatalog?.products || []).slice(0, 12).map((prod) => (
              <div
                key={prod.id}
                className="flex items-center justify-between gap-2.5 rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {prod.image ? (
                    <img
                      src={prod.image}
                      alt={prod.title}
                      className="h-10 w-10 shrink-0 rounded-md border border-zinc-800 object-cover"
                    />
                  ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-zinc-800 bg-zinc-900">
                      <ShoppingBag className="h-4 w-4 text-pink-400" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-bold text-white">{prod.title}</p>
                    <p className="font-mono text-[11px] font-semibold text-pink-300 tabular-nums">
                      Sell: {prod.priceText}
                      {prod.profit15 ? ` (+${prod.profit15} 15%)` : ''}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={deletingProductId === prod.id}
                  onClick={() => handleDeleteShopProduct(prod.id, prod.title)}
                  aria-label={`Delete ${prod.title}`}
                  className="shrink-0 rounded-md border border-rose-500/40 p-1.5 text-rose-300 hover:bg-rose-500/15 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
        )}

        {/* VERIFIED JOBS MANAGER + APPLICATIONS TABLE */}
        <div className="rounded-2xl border border-pink-500/35 bg-zinc-900 p-6 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-4">
            <div>
              <h3 className="flex items-center gap-2 text-base sm:text-lg font-extrabold tracking-wide text-white">
                <Briefcase className="h-5 w-5 text-pink-400" />
                HIGH-SALARY JOBS MANAGER ({dashboard?.stagedCatalog?.jobsCount ?? 0} Active)
              </h3>
              <p className="mt-0.5 text-xs text-zinc-400">
                Publish new verified jobs or review customer job applications below.
              </p>
            </div>
          </div>

          <form onSubmit={handleAddVerifiedJob} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <input
              required
              value={newJobTitle}
              onChange={(e) => setNewJobTitle(e.target.value)}
              placeholder="Job Title *"
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white outline-none focus:border-pink-500"
            />
            <input
              required
              value={newJobCompany}
              onChange={(e) => setNewJobCompany(e.target.value)}
              placeholder="Company *"
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white outline-none focus:border-pink-500"
            />
            <input
              required
              value={newJobSalary}
              onChange={(e) => setNewJobSalary(e.target.value)}
              placeholder="Salary (e.g. Rs 333,600 / $1,200 per month) *"
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white outline-none focus:border-pink-500"
            />
            <input
              value={newJobCountry}
              onChange={(e) => setNewJobCountry(e.target.value)}
              placeholder="Country (USA, UK, Canada, Dubai, Saudi, Germany...)"
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white outline-none focus:border-pink-500"
            />
            <input
              required
              type="url"
              value={newJobLink}
              onChange={(e) => setNewJobLink(e.target.value)}
              placeholder="https://apply-link *"
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white outline-none focus:border-pink-500"
            />
            <button
              type="submit"
              disabled={savingJob}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-pink-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-pink-500 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              {savingJob ? 'Publishing...' : 'Add Job'}
            </button>
          </form>

          {(dashboard?.stagedCatalog?.jobs || []).length > 0 && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(dashboard?.stagedCatalog?.jobs || []).slice(0, 9).map((job) => (
                <div
                  key={job.id}
                  className="flex items-center justify-between gap-2.5 rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-white">{job.title}</p>
                    <p className="truncate text-[11px] text-zinc-400">
                      {job.company} · {job.country} · <span className="text-pink-300">{job.salary}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={deletingJobId === job.id}
                    onClick={() => handleDeleteVerifiedJob(job.id, job.title)}
                    aria-label={`Delete ${job.title}`}
                    className="shrink-0 rounded-md border border-rose-500/40 p-1.5 text-rose-300 hover:bg-rose-500/15 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* JOB APPLICATIONS TABLE */}
          <div className="mt-6 border-t border-zinc-800 pt-5">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-pink-400">
              Customer Job Applications ({(dashboard?.jobApplications || []).length})
            </h4>
            <div className="mt-3 space-y-2 max-h-60 overflow-y-auto pr-1">
              {(dashboard?.jobApplications || []).length === 0 ? (
                <p className="text-xs text-zinc-400">No job applications submitted yet.</p>
              ) : (
                (dashboard?.jobApplications || []).slice(0, 20).map((app) => (
                  <div
                    key={app.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-white">
                        {app.applicantName} ({app.applicantPhone}) · {app.jobTitle}
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        {app.company} · {app.city} · {app.salary}
                        {app.note ? ` · "${app.note}"` : ''}
                      </p>
                    </div>
                    <select
                      disabled={updatingJobAppId === app.id}
                      value={app.status}
                      onChange={(e) =>
                        handleUpdateJobAppStatus(
                          app.id,
                          e.target.value as 'Applied' | 'Under Review' | 'Selected'
                        )
                      }
                      className="rounded-lg border border-pink-500/40 bg-zinc-900 px-2.5 py-1.5 text-[11px] font-bold text-pink-200 outline-none"
                    >
                      {JOB_APPLICATION_STAGES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* PRIVATE EARNINGS LEDGER + SEPARATE PROFIT VAULT + ORDERS TRACKING + REGISTERED CUSTOMERS */}
        <div className="rounded-2xl border-2 border-pink-500/45 bg-zinc-900 p-6 shadow-2xl space-y-6">
          <div className="flex flex-col gap-2 border-b border-zinc-800 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-pink-400">
                <Coins className="h-4 w-4" />
                100% PRIVATE OWNER PROFIT VAULT (SEPARATE SAVED LEDGER)
              </p>
              <h3 className="mt-1 font-editorial text-2xl sm:text-3xl font-extrabold text-white">
                Total Profit, Daily Income, Sales &amp; Job Applications
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-lg border border-amber-400/35 bg-zinc-950 px-3 py-1.5 text-xs font-bold text-amber-300">
                <Flame className="h-3.5 w-3.5" />
                Streaks: {dashboard?.metrics?.activeStreaksCount ?? 0}
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg border border-pink-500/40 bg-pink-950/35 px-3 py-1.5 text-xs font-bold text-pink-200">
                This Month: Rs {Math.round(earningStats.monthRs).toLocaleString('en-US')}
              </span>
            </div>
          </div>

          {dashboard?.profitVault && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-emerald-500/35 bg-zinc-950 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                    Daily Earning (Today)
                  </p>
                  <p className="mt-1 font-mono text-sm font-extrabold text-white">
                    {formatRsAndUsd(dashboard.profitVault.todayIncomePKR, dashboard.profitVault.todayIncomeUSD)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-zinc-400">
                    Today 15% Profit: Rs {Math.round(dashboard.profitVault.today15ProfitPKR).toLocaleString('en-US')}
                  </p>
                </div>
                <div className="rounded-xl border border-zinc-700 bg-zinc-950 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-300">
                    Total Earning (All-Time)
                  </p>
                  <p className="mt-1 font-mono text-sm font-extrabold text-white">
                    {formatRsAndUsd(dashboard.profitVault.totalGrossSalesPKR, dashboard.profitVault.totalGrossSalesUSD)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-zinc-400">
                    Total 15% Profit: Rs {Math.round(dashboard.profitVault.totalProfit15PKR).toLocaleString('en-US')}
                  </p>
                </div>
                <div className="rounded-xl border border-pink-500/40 bg-zinc-950 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-pink-400">
                    Services &amp; Courses (15%)
                  </p>
                  <p className="mt-1 font-mono text-sm font-extrabold text-pink-300">
                    {formatRsAndUsd(dashboard.profitVault.productProfit15PKR, dashboard.profitVault.productProfit15USD)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-zinc-400">
                    Today Service 15%: Rs {Math.round(dashboard.profitVault.todayProductProfit15PKR).toLocaleString('en-US')}
                  </p>
                </div>
                <div className="rounded-xl border border-amber-400/35 bg-zinc-950 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    Job Profit (15%)
                  </p>
                  <p className="mt-1 font-mono text-sm font-extrabold text-amber-200">
                    {formatRsAndUsd(dashboard.profitVault.jobProfit15PKR, dashboard.profitVault.jobProfit15USD)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-zinc-400">
                    Today Job 15%: Rs {Math.round(dashboard.profitVault.todayJobProfit15PKR).toLocaleString('en-US')}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 rounded-xl border border-emerald-500/30 bg-zinc-950 p-4 lg:grid-cols-2">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
                    Daily Earning, Product 15% &amp; Job 15% Log (Private Vault)
                  </p>
                  <div className="mt-2.5 space-y-1.5 max-h-40 overflow-y-auto pr-1 text-xs">
                    {dashboard.profitVault.dailyBreakdown.length === 0 ? (
                      <p className="text-zinc-400">No profit records logged yet.</p>
                    ) : (
                      dashboard.profitVault.dailyBreakdown.slice(0, 14).map((day) => (
                        <div
                          key={day.date}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2"
                        >
                          <span className="font-mono font-bold text-white">{day.date}</span>
                          <span className="text-zinc-400">
                            {day.salesCount} sale(s) · {day.jobApplicationsCount} job app(s)
                          </span>
                          <span className="font-mono font-bold text-emerald-400">
                            Earn: Rs {Math.round(day.grossSalesPKR).toLocaleString('en-US')} · Prod 15%: Rs{' '}
                            {Math.round(day.productProfit15PKR).toLocaleString('en-US')} · Job 15%: Rs{' '}
                            {Math.round(day.jobProfit15PKR).toLocaleString('en-US')}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-pink-400">
                  Latest Saved Profit Entries ({dashboard.profitVault.recentEntries.length})
                </p>
                <div className="mt-2.5 space-y-1.5 max-h-40 overflow-y-auto pr-1 text-xs">
                  {dashboard.profitVault.recentEntries.length === 0 ? (
                    <p className="text-zinc-400">Awaiting first order or job application.</p>
                  ) : (
                    dashboard.profitVault.recentEntries.slice(0, 12).map((entry) => (
                      <div
                        key={entry.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-bold text-white">
                            {entry.sourceType === 'order' ? 'Sale' : 'Job App'}: {entry.title}
                          </p>
                          <p className="text-[10px] text-zinc-400">
                            {entry.customerName} · {entry.paymentMethod} · {entry.date}
                          </p>
                        </div>
                        <span className="font-mono font-bold text-pink-300 shrink-0">
                          +Rs {Math.round(entry.profit15PKR).toLocaleString('en-US')}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Paid Orders Ledger with Payment Verification, Courier Dispatch & Firestore Cloud Sync */}
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-extrabold uppercase tracking-wider text-pink-400 tabular-nums">
                    Recent Orders ({earningStats.enriched.length})
                  </h4>
                  <p className="mt-0.5 text-[11px] text-zinc-400">
                    {syncSuccessMessage
                      ? syncSuccessMessage
                      : cloudSyncState === 'connected'
                      ? `Firebase Cloud Backup: ${cloudSyncedCount} order(s) saved — safe even when mobile is off`
                      : 'Press Sync to save all orders permanently in Firebase'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={manualSyncing || cloudSyncState === 'syncing'}
                  onClick={() => void handleExplicitOrderSync()}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-extrabold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
                >
                  {manualSyncing || cloudSyncState === 'syncing' ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      <span>Syncing...</span>
                    </>
                  ) : (
                    <>
                      <Cloud className="h-3.5 w-3.5" />
                      <span>Sync</span>
                    </>
                  )}
                </button>
              </div>
              <div className="mt-3 space-y-2.5 max-h-96 overflow-y-auto pr-1">
                {earningStats.enriched.length === 0 ? (
                  <p className="text-xs text-zinc-400">No orders recorded yet.</p>
                ) : (
                  earningStats.enriched.slice(0, 25).map((ord) => {
                    const editVals = courierEdits[ord.id] || {
                      courierName: ord.courierName || '',
                      trackingNumber: ord.trackingNumber || '',
                    };
                    const cleanWa = String(ord.buyerContact || '').replace(/[^0-9]/g, '');
                    const waPhone = cleanWa.startsWith('0') && cleanWa.length === 11 ? `92${cleanWa.slice(1)}` : cleanWa;
                    const waHref =
                      waPhone.length >= 10
                        ? `https://wa.me/${waPhone}?text=${encodeURIComponent(
                            `Assalam-o-Alaikum ${ord.buyerName}! Update for your SUN AI Order ${ord.id} (${ord.title}): Status is "${ord.trackingStatus || 'Order Confirmed'}"${
                              editVals.courierName ? ` via ${editVals.courierName}` : ''
                            }${editVals.trackingNumber ? ` · Tracking #: ${editVals.trackingNumber}` : ''}.`
                          )}`
                        : '';

                    return (
                      <div
                        key={ord.id}
                        className="flex flex-col gap-2 rounded-lg border border-zinc-800 bg-zinc-900 p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="font-bold text-white truncate">{ord.title}</p>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                  ord.status === 'Rejected'
                                    ? 'bg-rose-500/20 text-rose-300'
                                    : ord.isVerifiedProfit
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : 'bg-amber-500/20 text-amber-300'
                                }`}
                              >
                                {ord.status === 'Rejected'
                                  ? 'Rejected'
                                  : ord.isVerifiedProfit
                                  ? 'Verified ✓'
                                  : ord.status || 'Pending Proof'}
                              </span>
                            </div>
                            <p className="text-[11px] text-zinc-400">
                              {ord.buyerName} · {ord.buyerContact} · {ord.buyerCity} · {ord.paymentMethod}
                            </p>
                            <p className="text-[11px] text-zinc-500">
                              ID: {ord.id} · Txn: {ord.transactionId} · {ord.dateTimeFormatted}
                              {ord.referralCodeUsed ? ` · Promo: ${ord.referralCodeUsed}` : ''}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p
                              className={`font-mono font-bold ${
                                ord.status === 'Rejected'
                                  ? 'text-rose-400 line-through'
                                  : ord.isVerifiedProfit
                                  ? 'text-emerald-400'
                                  : 'text-amber-300'
                              }`}
                            >
                              {formatRsAndUsd(ord.profitRs, ord.profitUsd)}
                            </p>
                            {ord.status === 'Rejected' ? (
                              <p className="font-mono text-[10px] text-rose-300">
                                Rejected · Rs 0 profit
                              </p>
                            ) : ord.isVerifiedProfit ? (
                              typeof ord.profit15Amount === 'number' &&
                              ord.profit15Amount > 0 && (
                                <p className="font-mono text-[10px] text-pink-300">
                                  15% Profit Added: +Rs {Math.round(ord.profit15Amount).toLocaleString('en-US')}
                                </p>
                              )
                            ) : (
                              <p className="font-mono text-[10px] text-amber-300">
                                Pending verification (Rs 0 added yet)
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Courier & Tracking Number Dispatch Bar */}
                        <div className="grid gap-1.5 sm:grid-cols-12 border-t border-zinc-800 pt-2">
                          <select
                            value={editVals.courierName}
                            onChange={(e) =>
                              setCourierEdits((prev) => ({
                                ...prev,
                                [ord.id]: { ...editVals, courierName: e.target.value },
                              }))
                            }
                            aria-label="Courier Service"
                            className="sm:col-span-4 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-[11px] text-white outline-none focus:border-pink-500"
                          >
                            <option value="">Select Courier...</option>
                            <option value="Leopards">Leopards Courier</option>
                            <option value="TCS">TCS Express</option>
                            <option value="Pakistan Post">Pakistan Post</option>
                            <option value="M&P">M&amp;P Courier</option>
                            <option value="Trax">Trax</option>
                            <option value="Self Delivery">Self Delivery</option>
                          </select>
                          <input
                            value={editVals.trackingNumber}
                            onChange={(e) =>
                              setCourierEdits((prev) => ({
                                ...prev,
                                [ord.id]: { ...editVals, trackingNumber: e.target.value },
                              }))
                            }
                            placeholder="Tracking Number (CN #)..."
                            className="sm:col-span-5 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 font-mono text-[11px] text-white outline-none focus:border-pink-500"
                          />
                          <button
                            type="button"
                            disabled={updatingOrderId === ord.id}
                            onClick={() =>
                              handleUpdateOrderTracking(
                                ord.id,
                                {
                                  courierName: editVals.courierName,
                                  trackingNumber: editVals.trackingNumber,
                                },
                                `Enter Owner Password to save courier "${editVals.courierName || 'None'}" & tracking "${editVals.trackingNumber || 'None'}" for order ${ord.id}.`
                              )
                            }
                            className="sm:col-span-3 inline-flex items-center justify-center gap-1 rounded border border-pink-500/40 bg-zinc-950 px-2 py-1 text-[10px] font-bold text-pink-200 hover:bg-pink-600 hover:text-white"
                          >
                            <Truck className="h-3 w-3" />
                            <span>Save Courier</span>
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 pt-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              disabled={updatingOrderId === ord.id}
                              value={ord.trackingStatus || 'Order Confirmed'}
                              onChange={(e) =>
                                handleUpdateOrderTracking(ord.id, {
                                  trackingStatus: e.target.value as OrderTrackingStage,
                                })
                              }
                              className="rounded border border-pink-500/40 bg-zinc-950 px-2 py-1 text-[11px] font-bold text-pink-200 outline-none"
                            >
                              {ORDER_TRACKING_STAGES.map((stage) => (
                                <option key={stage} value={stage}>
                                  {stage}
                                </option>
                              ))}
                            </select>

                            <button
                              type="button"
                              disabled={updatingOrderId === ord.id}
                              onClick={() =>
                                handleUpdateOrderTracking(
                                  ord.id,
                                  { paymentVerified: !ord.paymentVerified },
                                  `Enter Owner Password to ${!ord.paymentVerified ? `verify TID/Payment for ${ord.id} and add 15% profit` : `mark payment for ${ord.id} as Unverified`}.`
                                )
                              }
                              className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-bold ${
                                ord.paymentVerified
                                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                                  : 'border-amber-400/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                              }`}
                            >
                              <ShieldCheck className="h-3 w-3" />
                              <span>{ord.paymentVerified ? 'Payment Verified ✓' : 'Verify TID/Payment'}</span>
                            </button>

                            <button
                              type="button"
                              disabled={updatingOrderId === ord.id || ord.status === 'Rejected'}
                              onClick={() =>
                                handleUpdateOrderTracking(
                                  ord.id,
                                  { status: 'Rejected', paymentVerified: false },
                                  `Enter Owner Password to REJECT order ${ord.id}. 15% profit will NOT be added.`
                                )
                              }
                              className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-bold ${
                                ord.status === 'Rejected'
                                  ? 'border-rose-500/60 bg-rose-500/20 text-rose-300 opacity-85'
                                  : 'border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/25'
                              }`}
                            >
                              <X className="h-3 w-3" />
                              <span>{ord.status === 'Rejected' ? 'Rejected ✕' : 'Reject'}</span>
                            </button>

                            {ord.paymentProofImage && (
                              <button
                                type="button"
                                onClick={() => setProofModalImage(ord.paymentProofImage || null)}
                                className="inline-flex items-center gap-1 rounded border border-pink-500/40 bg-pink-500/15 px-2 py-1 text-[10px] font-bold text-pink-200 hover:bg-pink-500/25"
                              >
                                <Eye className="h-3 w-3" />
                                Proof Pic
                              </button>
                            )}

                            {waHref && (
                              <a
                                href={waHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-600/20 px-2 py-1 text-[10px] font-bold text-emerald-300 hover:bg-emerald-600 hover:text-white"
                              >
                                <MessageCircle className="h-3 w-3" />
                                <span>WhatsApp Buyer</span>
                              </a>
                            )}
                          </div>

                          {ord.status === 'Rejected' ? (
                            <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                              Rejected
                            </span>
                          ) : ord.status !== 'Completed' ? (
                            <button
                              type="button"
                              disabled={updatingOrderId === ord.id}
                              onClick={() => void markOrderCompleted(ord.id)}
                              className="rounded bg-pink-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-pink-500"
                            >
                              Mark Completed
                            </button>
                          ) : (
                            <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                              Completed
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Captured Leads + Registered Customers + Contact Inbox */}
            <div className="space-y-4">
              <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-5">
                <h4 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-pink-400">
                  <Users className="h-4 w-4" />
                  Customer Leads ({(dashboard?.leads || []).length})
                </h4>
                <div className="mt-3 space-y-2 max-h-40 overflow-y-auto pr-1">
                  {(dashboard?.leads || []).length === 0 ? (
                    <p className="text-xs text-zinc-400">No inquiries captured yet.</p>
                  ) : (
                    (dashboard?.leads || []).slice(0, 15).map((lead) => (
                      <div
                        key={lead.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-900 p-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-white">
                            {lead.name} · {lead.serviceInterest}
                          </p>
                          <p className="font-mono text-[11px] font-semibold text-emerald-300">
                            {lead.contact || '—'}{lead.city ? ` · ${lead.city}` : ''}
                          </p>
                          <p className="text-[11px] text-zinc-400 truncate">{lead.summary}</p>
                        </div>
                        <select
                          disabled={updatingLeadId === lead.id}
                          value={lead.stage}
                          onChange={(e) =>
                            void handleUpdateLeadStage(
                              lead.id,
                              e.target.value as 'New Inquiry' | 'Warm Lead' | 'Converted'
                            )
                          }
                          className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-[11px] font-bold text-pink-300 outline-none"
                        >
                          <option value="New Inquiry">New Inquiry</option>
                          <option value="Warm Lead">Warm Lead</option>
                          <option value="Converted">Converted</option>
                        </select>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-5">
                <h4 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-pink-400">
                  <Users className="h-4 w-4" />
                  Registered Customers ({dashboard?.customersCount ?? 0})
                </h4>
                <div className="mt-3 space-y-2 max-h-36 overflow-y-auto pr-1">
                  {(dashboard?.customersList || []).length === 0 ? (
                    <p className="text-xs text-zinc-400">No customers signed up yet.</p>
                  ) : (
                    (dashboard?.customersList || []).slice(0, 15).map((cust) => (
                      <div
                        key={cust.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-white truncate">{cust.nickname}</p>
                          <p className="text-[11px] text-zinc-400">
                            {cust.phone || 'Verified Customer'} · Code: {cust.referralCode || 'SUNAI5'}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={deletingCustomerId === cust.id}
                          onClick={() => handleDeleteCustomer(cust.id, cust.nickname)}
                          className="rounded border border-rose-500/40 p-1 text-rose-300 hover:bg-rose-500/15"
                          aria-label={`Delete customer ${cust.nickname}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-5">
                <h4 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-pink-400">
                  <Mail className="h-4 w-4" />
                  In-Site Contact Inbox ({(dashboard?.contactMessages || []).length})
                </h4>
                <div className="mt-3 space-y-2 max-h-36 overflow-y-auto pr-1">
                  {(dashboard?.contactMessages || []).length === 0 ? (
                    <p className="text-xs text-zinc-400">No contact form messages yet.</p>
                  ) : (
                    (dashboard?.contactMessages || []).slice(0, 10).map((msg) => (
                      <div key={msg.id} className="rounded-lg border border-zinc-800 bg-zinc-900 p-2.5 text-xs">
                        <p className="font-bold text-white">
                          {msg.name} — {msg.subject}
                        </p>
                        <p className="mt-0.5 text-[11px] text-zinc-300">{msg.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* COURSE BUYERS & 15% PROFIT STATUS + CUSTOMER ESCALATED QUESTIONS */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Course Buyers & 15% Profit Status */}
            <div className="rounded-xl border border-pink-500/35 bg-zinc-950 p-5">
              {(() => {
                const courseOrders = earningStats.enriched.filter(
                  (o) => o.kind === 'course' || o.kind === 'vip' || o.kind === 'interview'
                );
                return (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-pink-400">
                        <GraduationCap className="h-4 w-4" />
                        Course Buyers &amp; 15% Profit ({courseOrders.length})
                      </h4>
                      <span className="text-[10px] font-bold text-zinc-400">
                        Unlocks strictly for buyer after Verify TID
                      </span>
                    </div>
                    <div className="mt-3 space-y-2.5 max-h-72 overflow-y-auto pr-1">
                      {courseOrders.length === 0 ? (
                        <p className="text-xs text-zinc-400">
                          No course purchases yet. When a customer pays for English Speaking, Computer Basics, CV Making, or Interview Preparation, their TID &amp; 15% profit status appear here.
                        </p>
                      ) : (
                        courseOrders.slice(0, 20).map((ord) => (
                          <div
                            key={`course_${ord.id}`}
                            className="flex flex-col gap-2 rounded-lg border border-zinc-800 bg-zinc-900 p-3 text-xs"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-bold text-white truncate">{ord.title}</p>
                                <p className="text-[11px] text-zinc-400">
                                  Buyer: <strong className="text-zinc-200">{ord.buyerName}</strong> · {ord.buyerContact}
                                </p>
                                <p className="text-[11px] text-zinc-500">
                                  {ord.paymentMethod} · TID: <span className="font-mono text-pink-300">{ord.transactionId}</span> · {ord.id}
                                </p>
                              </div>
                              <div className="text-right shrink-0">
                                <p className="font-mono font-bold text-white">
                                  {formatRsAndUsd(ord.profitRs, ord.profitUsd)}
                                </p>
                                <p
                                  className={`font-mono text-[10px] font-bold ${
                                    ord.status === 'Rejected'
                                      ? 'text-rose-400'
                                      : ord.isVerifiedProfit
                                      ? 'text-emerald-400'
                                      : 'text-amber-300'
                                  }`}
                                >
                                  {ord.status === 'Rejected'
                                    ? 'Rejected · 15% Profit: Rs 0'
                                    : ord.isVerifiedProfit
                                    ? `Verified ✓ · 15% Profit: +Rs ${Math.round(ord.profit15Amount || ord.profitRs * 0.15).toLocaleString('en-US')}`
                                    : 'Pending Proof · 15% Profit: Rs 0'}
                                </p>
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 border-t border-zinc-800 pt-2">
                              <button
                                type="button"
                                disabled={updatingOrderId === ord.id}
                                onClick={() =>
                                  handleUpdateOrderTracking(
                                    ord.id,
                                    { paymentVerified: !ord.paymentVerified },
                                    `Enter Owner Password to ${!ord.paymentVerified ? `verify course payment for ${ord.id}, unlock "${ord.title}" for buyer, and add 15% profit` : `unverify course payment for ${ord.id}`}.`
                                  )
                                }
                                className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-bold ${
                                  ord.paymentVerified
                                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                                    : 'border-amber-400/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                                }`}
                              >
                                <ShieldCheck className="h-3 w-3" />
                                <span>{ord.paymentVerified ? 'Course Unlocked ✓' : 'Verify TID/Payment'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={updatingOrderId === ord.id || ord.status === 'Rejected'}
                                onClick={() =>
                                  handleUpdateOrderTracking(
                                    ord.id,
                                    { status: 'Rejected', paymentVerified: false },
                                    `Enter Owner Password to REJECT course order ${ord.id}. Course stays locked and 15% profit stays Rs 0.`
                                  )
                                }
                                className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-bold ${
                                  ord.status === 'Rejected'
                                    ? 'border-rose-500/60 bg-rose-500/20 text-rose-300 opacity-85'
                                    : 'border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/25'
                                }`}
                              >
                                <X className="h-3 w-3" />
                                <span>{ord.status === 'Rejected' ? 'Rejected ✕' : 'Reject'}</span>
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </>
                );
              })()}
            </div>

            {/* Customer Difficult Questions (Sania Escalations) */}
            <div className="rounded-xl border border-amber-400/35 bg-zinc-950 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-amber-300">
                  <HelpCircle className="h-4 w-4" />
                  Customer Difficult Questions ({(dashboard?.escalatedQuestions || []).length})
                </h4>
                <span className="text-[10px] font-bold text-zinc-400">
                  Saved by Sania AI (&quot;Owner will reply soon&quot;)
                </span>
              </div>
              <div className="mt-3 space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {(dashboard?.escalatedQuestions || []).length === 0 ? (
                  <p className="text-xs text-zinc-400">
                    No escalated customer questions yet. When a visitor asks something requiring Owner review, Sania saves it here automatically.
                  </p>
                ) : (
                  (dashboard?.escalatedQuestions || []).slice(0, 20).map((q) => (
                    <div
                      key={q.id}
                      className="rounded-lg border border-zinc-800 bg-zinc-900 p-3 text-xs space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-bold text-white">
                          {q.visitorName || 'Website Visitor'}
                          {q.customerEmail ? ` · ${q.customerEmail}` : ''}
                        </p>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            q.status === 'Resolved'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {q.status === 'Resolved' ? 'Resolved ✓' : 'Pending Reply'}
                        </span>
                      </div>
                      <p className="text-zinc-200 leading-relaxed">{q.question}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[10px] text-zinc-500">
                        <span>{new Date(q.createdAt).toLocaleString()}</span>
                        {q.status !== 'Resolved' && (
                          <button
                            type="button"
                            disabled={resolvingEscalationId === q.id}
                            onClick={() => handleResolveEscalation(q.id, q.question)}
                            className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            <span>Mark Replied</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Service Checklist & Daily Growth Idea */}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-pink-500/35 bg-zinc-900 p-5">
            <h4 className="text-sm font-extrabold uppercase tracking-wider text-pink-400">
              Website Service Audit (Honest Status)
            </h4>
            <div className="mt-3 space-y-1.5 max-h-72 overflow-y-auto pr-1">
              {(dashboard?.works14Checklist || []).map((w) => (
                <div
                  key={w}
                  className={`rounded-md border px-2.5 py-1.5 text-[11px] ${
                    w.includes('NOT DONE')
                      ? 'border-amber-400/30 bg-zinc-950 text-amber-200'
                      : 'border-emerald-400/25 bg-zinc-950 text-emerald-200'
                  }`}
                >
                  {w}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-pink-500/35 bg-zinc-900 p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h4 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-pink-400">
                  <Lightbulb className="h-4 w-4 text-pink-400" />
                  Daily Executive Growth Plan
                </h4>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Actionable strategy to grow Shop, Jobs, Business Files &amp; Viral Sharing.
                </p>
              </div>
              <button
                type="button"
                disabled={generatingIdea}
                onClick={() => void generateDailyGrowthIdea()}
                className="inline-flex items-center gap-2 self-start rounded-lg bg-pink-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-pink-500 disabled:opacity-50"
              >
                <Lightbulb className="h-3.5 w-3.5" />
                {generatingIdea ? 'Thinking...' : "Refresh Today's Plan"}
              </button>
            </div>

            <div className="mt-3 rounded-lg border border-zinc-800 bg-zinc-950 p-4 text-xs sm:text-sm leading-relaxed text-zinc-100 whitespace-pre-line">
              {dashboard?.todayGrowthIdea?.idea ? (
                <>
                  <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-pink-400">
                    Plan Date: {dashboard.todayGrowthIdea.date}
                  </p>
                  {dashboard.todayGrowthIdea.idea}
                </>
              ) : (
                'Click "Refresh Today’s Plan" to generate today’s action plan for SUN AI.'
              )}
            </div>
          </div>
        </div>

        {/* Full Report (Shown ONLY when Owner clicks Full Report) */}
        <div className="rounded-xl border border-pink-500/35 bg-zinc-900 p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-pink-400">
                Private Owner Full Report (On Demand Only)
              </p>
              <h4 className="mt-1 font-editorial text-xl sm:text-2xl font-bold text-white">
                {showFullReport ? 'Live Operations & Executive Summary' : 'Click "Full Report" to generate & view today’s full report'}
              </h4>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={runningDailyWork}
                onClick={() => {
                  if (showFullReport) {
                    setShowFullReport(false);
                  } else {
                    void runSaniaAllWorksNow();
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-pink-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-pink-500 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                {runningDailyWork ? 'Loading...' : showFullReport ? 'Hide Full Report' : 'Full Report'}
              </button>
              {showFullReport && activeDailyReport && (
                <>
                  <button
                    type="button"
                    onClick={() => void copyDailyReport(activeDailyReport)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-semibold text-white hover:border-pink-500"
                  >
                    {copiedReport ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-pink-400" />
                    )}
                    {copiedReport ? 'Copied' : 'Copy Report'}
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadPrintableDailyReport(activeDailyReport)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-semibold text-white hover:border-pink-500"
                  >
                    <Download className="h-3.5 w-3.5 text-pink-400" />
                    Save Report
                  </button>
                </>
              )}
            </div>
          </div>

          {showFullReport && activeDailyReport && (
            <div className="mt-4 space-y-5 border-t border-zinc-800 pt-4">
              {activeDailyReport.dailyAnalytics && (
                <div className="rounded-xl border border-pink-500/35 bg-zinc-950 p-4 space-y-3">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-pink-400">
                    Today&apos;s Live Website Activity &amp; Daily Report (Owner Only)
                  </p>
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                    <div className="rounded-lg border border-emerald-500/30 bg-zinc-900 p-3">
                      <p className="text-[10px] font-bold uppercase text-emerald-400">How Much Earning Today</p>
                      <p className="mt-1 font-mono text-sm font-extrabold text-white">
                        {formatRsAndUsd(
                          activeDailyReport.dailyAnalytics.todayEarningPKR,
                          activeDailyReport.dailyAnalytics.todayEarningUSD
                        )}
                      </p>
                      <p className="text-[10px] text-zinc-400">
                        15% Profit: Rs {Math.round(activeDailyReport.dailyAnalytics.today15ProfitPKR).toLocaleString('en-US')}
                      </p>
                    </div>
                    <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-3">
                      <p className="text-[10px] font-bold uppercase text-zinc-400">People Came Today</p>
                      <p className="mt-1 font-mono text-lg font-extrabold text-white">
                        {activeDailyReport.dailyAnalytics.visitorsToday}
                      </p>
                    </div>
                    <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-3">
                      <p className="text-[10px] font-bold uppercase text-zinc-400">People Saw Shop</p>
                      <p className="mt-1 font-mono text-lg font-extrabold text-pink-300">
                        {activeDailyReport.dailyAnalytics.shopViewsToday}
                      </p>
                    </div>
                    <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-3">
                      <p className="text-[10px] font-bold uppercase text-zinc-400">People Saw Jobs</p>
                      <p className="mt-1 font-mono text-lg font-extrabold text-pink-300">
                        {activeDailyReport.dailyAnalytics.jobsViewsToday}
                      </p>
                    </div>
                    <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-3">
                      <p className="text-[10px] font-bold uppercase text-zinc-400">Used CV Maker</p>
                      <p className="mt-1 font-mono text-lg font-extrabold text-white">
                        {activeDailyReport.dailyAnalytics.cvMakerUsesToday}
                      </p>
                    </div>
                    <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-3">
                      <p className="text-[10px] font-bold uppercase text-zinc-400">Saw Business Files</p>
                      <p className="mt-1 font-mono text-lg font-extrabold text-white">
                        {activeDailyReport.dailyAnalytics.businessFilesViewsToday}
                      </p>
                    </div>
                    <div className="rounded-lg border border-pink-500/30 bg-zinc-900 p-3 sm:col-span-2">
                      <p className="text-[10px] font-bold uppercase text-pink-400">Requested the Most Today</p>
                      <p className="mt-1 text-sm font-extrabold text-white">
                        {activeDailyReport.dailyAnalytics.mostRequestedTopic}
                      </p>
                      <p className="mt-0.5 text-[11px] text-zinc-300">
                        {activeDailyReport.dailyAnalytics.todayTotalWorkSummary}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid gap-4 lg:grid-cols-3">
                <div className="rounded-lg border border-emerald-500/30 bg-zinc-950 p-4 text-xs">
                  <h5 className="font-bold uppercase tracking-wider text-emerald-400">What Is Working</h5>
                  <ul className="mt-2.5 space-y-1.5 text-zinc-300 list-disc pl-4">
                    {activeDailyReport.whatIsWorking.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg border border-amber-500/30 bg-zinc-950 p-4 text-xs">
                  <h5 className="font-bold uppercase tracking-wider text-amber-300">Items Needing Attention</h5>
                  <ul className="mt-2.5 space-y-1.5 text-zinc-300 list-disc pl-4">
                    {activeDailyReport.blockersAndReasons.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg border border-pink-500/30 bg-zinc-950 p-4 text-xs">
                  <h5 className="font-bold uppercase tracking-wider text-pink-400">Recommended Next Actions</h5>
                  <ul className="mt-2.5 space-y-1.5 text-zinc-300 list-disc pl-4">
                    {activeDailyReport.actionPlanForOwner.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-4 text-xs leading-relaxed text-zinc-200 whitespace-pre-line">
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-pink-400">
                  Executive Report ({activeDailyReport.date})
                </p>
                {activeDailyReport.fullReportEnglish}
              </div>
            </div>
          )}
        </div>

        {/* Private Payout Settings & Owner Multimodal Manager Chat */}
        <div id="owner-settings-panel" className="grid gap-6 lg:grid-cols-2 scroll-mt-24">
          <div className="space-y-5">
            <div className="rounded-xl border border-pink-500/35 bg-zinc-900 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-pink-400">
                  <Settings className="h-4 w-4" />
                  Owner Profile — My Payout &amp; WhatsApp Numbers
                </h4>
                <button
                  type="button"
                  onClick={() => navigateTo('/owner-profile')}
                  className="text-[11px] font-bold text-pink-300 underline hover:text-white"
                >
                  Open Full Owner Profile →
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-zinc-400">
                Save your 3 numbers below. Customers will immediately see your saved JazzCash or Easypaisa number at checkout, and numbers stay saved permanently.
              </p>
              <form onSubmit={(e) => void saveOwnerPayoutNumbers(e)} className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-bold text-zinc-200">1. JazzCash Number</label>
                  <input
                    value={jazzCashNumber}
                    onChange={(e) => setJazzCashNumber(e.target.value)}
                    placeholder="Enter JazzCash Number"
                    className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white outline-none focus:border-pink-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-200">2. Easypaisa Number</label>
                  <input
                    value={easypaisaNumber}
                    onChange={(e) => setEasypaisaNumber(e.target.value)}
                    placeholder="Enter Easypaisa Number"
                    className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white outline-none focus:border-pink-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-200">3. WhatsApp Number</label>
                  <input
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    placeholder="Enter WhatsApp Number"
                    className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white outline-none focus:border-pink-500"
                  />
                </div>
                {payoutSavedMsg && (
                  <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/60 px-3 py-2 text-xs font-semibold text-emerald-200">
                    {payoutSavedMsg}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="w-full sm:w-auto rounded-lg bg-pink-600 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-pink-500 disabled:opacity-50"
                >
                  {savingSettings ? 'Saving...' : 'Save All 3 Numbers'}
                </button>
              </form>
            </div>

            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-white">Share SUN AI Link</span>
                <span className="font-mono font-bold text-emerald-400">ACTIVE</span>
              </div>
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                Copy your active SUN AI link. Customers get 5% OFF automatically with code{' '}
                <code className="text-pink-300">SUNAI5</code>:
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const shareUrl = getActiveSiteUrl();
                    void navigator.clipboard?.writeText(shareUrl);
                    notify(`Copied ${shareUrl}!`, 'success');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-pink-500/40 bg-zinc-950 px-3 py-1.5 text-[11px] font-bold text-pink-300 hover:border-pink-500"
                >
                  <Share2 className="h-3 w-3" />
                  Copy Share Link
                </button>
              </div>
            </div>
          </div>

          {/* Direct Owner Manager Chat (Typing / Voice / Pic / File / Emoji / Delete) */}
          <div className="flex flex-col rounded-xl border border-pink-500/35 bg-zinc-900 p-5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="flex flex-wrap items-center gap-2 text-sm font-extrabold tracking-wider text-pink-400">
                <img
                  src={ASSETS.emblem}
                  alt="SUN AI Logo"
                  referrerPolicy="no-referrer"
                  className="h-7 w-7 rounded-full border border-pink-400 object-cover"
                />
                <SaniaOwnerBadge variant="bar" suffix="· Manager Chat" />
              </h4>
              <button
                type="button"
                disabled={clearingOwnerChat}
                onClick={() => void handleClearOwnerDashboardChat()}
                className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-950/60 px-2.5 py-1 text-[11px] font-bold text-rose-200 hover:bg-rose-900"
              >
                <Trash2 className="h-3 w-3" />
                Delete Chat
              </button>
            </div>

            <div className="mt-3 flex-1 max-h-60 overflow-y-auto space-y-2 pr-1">
              {ownerChatMessages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-lg px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                    m.sender === 'owner'
                      ? 'ml-8 bg-pink-600 text-white font-semibold'
                      : 'mr-6 border border-zinc-800 bg-zinc-950 text-zinc-100'
                  }`}
                >
                  {m.sender === 'sania' && m.replyMode === 'voice' && m.voiceAudioUrl && !m.voiceAudioFailed ? (
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-pink-300">
                        <Volume2 className="h-3.5 w-3.5 text-pink-400" />
                        <span>Voice Reply{m.voiceLanguage ? ` · ${m.voiceLanguage}` : ''}</span>
                      </div>
                      <audio
                        controls
                        autoPlay
                        src={m.voiceAudioUrl}
                        onError={() =>
                          setOwnerChatMessages((prev) =>
                            prev.map((item) =>
                              item.id === m.id ? { ...item, voiceAudioFailed: true } : item
                            )
                          )
                        }
                        className="h-9 w-56 max-w-full"
                      />
                    </div>
                  ) : (
                    <div>{m.text}</div>
                  )}
                  <div className="mt-1 flex justify-end border-t border-white/10 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleDeleteOwnerDashboardMessage(m.id, m.text)}
                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold text-zinc-200 hover:bg-black/25"
                    >
                      <Trash2 className="h-2.5 w-2.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {ownerMedia && (
              <div className="mt-2 flex items-center justify-between rounded-lg border border-pink-500/30 bg-zinc-950 px-3 py-1.5 text-[11px] text-pink-200">
                <span>
                  {ownerMedia.type === 'audio'
                    ? 'Voice Note Ready'
                    : ownerMedia.type === 'image'
                    ? `Pic Ready: ${ownerMedia.label}`
                    : `File Ready: ${ownerMedia.fileName || ownerMedia.label}`}
                </span>
                <button
                  type="button"
                  onClick={() => setOwnerMedia(null)}
                  className="text-zinc-400 hover:text-white"
                  aria-label="Clear owner media"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {ownerEmojiOpen && (
              <div className="mt-2 flex flex-wrap gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 p-2">
                {['😊', '🙏', '👍', '❤️', '🔥', '💼', '📄', '✅'].map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setOwnerChatInput((prev) => `${prev}${em}`)}
                    className="rounded border border-zinc-800 bg-zinc-900 px-2 py-1 text-sm hover:border-pink-500"
                  >
                    {em}
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={(e) => void sendOwnerChatToSania(e)} className="mt-3 flex flex-wrap items-center gap-1.5">
              <input
                ref={ownerPicRef}
                type="file"
                accept="image/*"
                onChange={handleOwnerPickDashboardImage}
                className="hidden"
              />
              <input
                ref={ownerFileRef}
                type="file"
                accept=".pdf,.txt,.csv,.json,.doc,.docx,application/pdf,text/plain,text/csv,application/json"
                onChange={handleOwnerPickDashboardFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => ownerTextRef.current?.focus()}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-2 text-[11px] font-bold text-white hover:border-pink-500"
              >
                <Keyboard className="h-3.5 w-3.5 text-pink-400" />
                <span>Typing</span>
              </button>
              <button
                type="button"
                onClick={() => void toggleOwnerDashboardVoice()}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-2 text-[11px] font-bold ${
                  ownerRecording
                    ? 'border-rose-400 bg-rose-600 text-white'
                    : 'border-zinc-700 bg-zinc-950 text-pink-300 hover:border-pink-500'
                }`}
              >
                {ownerRecording ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                <span>{ownerRecording ? 'Stop' : 'Voice'}</span>
              </button>
              <button
                type="button"
                onClick={() => ownerPicRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-2 text-[11px] font-bold text-pink-300 hover:border-pink-500"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>Pic</span>
              </button>
              <button
                type="button"
                onClick={() => ownerFileRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-2 text-[11px] font-bold text-emerald-300 hover:border-emerald-400"
              >
                <Paperclip className="h-3.5 w-3.5" />
                <span>File</span>
              </button>
              <button
                type="button"
                onClick={() => setOwnerEmojiOpen((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-2 text-[11px] font-bold ${
                  ownerEmojiOpen
                    ? 'border-pink-500 bg-pink-600 text-white'
                    : 'border-zinc-700 bg-zinc-950 text-pink-300 hover:border-pink-500'
                }`}
              >
                <Smile className="h-3.5 w-3.5" />
                <span>Emoji</span>
              </button>
              <input
                ref={ownerTextRef}
                value={ownerChatInput}
                onChange={(e) => setOwnerChatInput(e.target.value)}
                placeholder="Write a message or send Voice / Pic / File..."
                className="min-w-[160px] flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white outline-none focus:border-pink-500"
              />
              <button
                type="submit"
                disabled={ownerChatBusy || (!ownerChatInput.trim() && !ownerMedia)}
                className="inline-flex items-center gap-1 rounded-lg bg-pink-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-pink-500 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                Send
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Payment Screenshot Lightbox Modal */}
      {proofModalImage && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setProofModalImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
        >
          <div className="relative max-h-[85vh] max-w-xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setProofModalImage(null)}
              className="absolute -top-3 -right-3 flex h-8 w-8 items-center justify-center rounded-full border border-zinc-700 bg-zinc-950 text-white hover:bg-zinc-800"
              aria-label="Close payment screenshot"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={proofModalImage}
              alt="Customer payment proof screenshot"
              className="max-h-[80vh] max-w-full rounded-xl border border-pink-500/40 object-contain"
            />
          </div>
        </div>
      )}

      {/* Permanent Owner Lock Verification Modal with Eye/Hide Toggle */}
      {pendingOwnerAction && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="owner-action-pw-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-pink-500/50 bg-zinc-950 p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-pink-500/40 bg-zinc-900">
                  <Lock className="h-4 w-4 text-pink-400" />
                </div>
                <div>
                  <h3 id="owner-action-pw-title" className="text-base font-extrabold text-white">
                    {pendingOwnerAction.title}
                  </h3>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-pink-400">
                    Owner Security Check
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Cancel action"
                onClick={() => {
                  if (actionPwBusy) return;
                  setActionPwInput('');
                  setShowActionPw(false);
                  setActionPwError('');
                  setPendingOwnerAction(null);
                }}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-900 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-zinc-300">
              {pendingOwnerAction.description}
            </p>

            <form onSubmit={(e) => void submitPendingOwnerAction(e)} className="mt-4 space-y-3">
              <div className="relative">
                <input
                  type={showActionPw ? 'text' : 'password'}
                  autoFocus
                  required
                  value={actionPwInput}
                  onChange={(e) => setActionPwInput(e.target.value)}
                  placeholder="Enter Owner Password..."
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2.5 pr-10 text-sm text-white outline-none focus:border-pink-500"
                />
                <button
                  type="button"
                  onClick={() => setShowActionPw((v) => !v)}
                  aria-label={showActionPw ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                >
                  {showActionPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {actionPwError && (
                <p className="rounded-lg border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-xs font-semibold text-rose-200">
                  {actionPwError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={actionPwBusy}
                  onClick={() => {
                    setActionPwInput('');
                    setShowActionPw(false);
                    setActionPwError('');
                    setPendingOwnerAction(null);
                  }}
                  className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-bold text-zinc-300 hover:border-zinc-500"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionPwBusy}
                  className={`rounded-lg px-4 py-2 text-xs font-extrabold disabled:opacity-50 ${
                    pendingOwnerAction.danger
                      ? 'bg-rose-600 text-white hover:bg-rose-500'
                      : 'bg-pink-600 text-white hover:bg-pink-500'
                  }`}
                >
                  {actionPwBusy ? 'Verifying...' : pendingOwnerAction.confirmLabel}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
