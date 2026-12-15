import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { FunctionDeclaration, GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { getApp as getAdminApp, getApps as getAdminApps, initializeApp as initializeAdminApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { COURSE_PRICE_MAP, CourseSlug, PROTECTED_COURSES_CONTENT } from './server/coursesContent';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const firebaseAdminApp = (() => {
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
    if (!cfg?.projectId || cfg.projectId === 'remixed-project-id') return null;
    return getAdminApps().length ? getAdminApp() : initializeAdminApp({ projectId: cfg.projectId });
  } catch {
    return null;
  }
})();

function resolveWritableDataDir(): string {
  const preferred = process.env.SUNAI_DATA_DIR
    ? path.resolve(process.env.SUNAI_DATA_DIR)
    : path.resolve(__dirname, 'data');
  try {
    fs.mkdirSync(preferred, { recursive: true });
    fs.accessSync(preferred, fs.constants.W_OK);
    return preferred;
  } catch {
    const fallback = path.join(os.tmpdir(), 'sunai_data');
    fs.mkdirSync(fallback, { recursive: true });
    return fallback;
  }
}

const DATA_DIR = resolveWritableDataDir();
const STORE_FILE = path.join(DATA_DIR, 'sunai_store.json');
const PROFIT_LEDGER_FILE = path.join(DATA_DIR, 'owner_profit_ledger.json');

function getRawGeminiKey(): string {
  return (process.env.GEMINI_API_KEY || '').trim();
}

function hasConfiguredGeminiKey(): boolean {
  const key = getRawGeminiKey();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

let cachedGeminiClient: { key: string; client: GoogleGenAI } | null = null;
let cachedGeminiTtsClient: { key: string; client: GoogleGenAI } | null = null;

function getGeminiClient(): GoogleGenAI | null {
  if (!hasConfiguredGeminiKey()) return null;
  const apiKey = getRawGeminiKey();
  if (!cachedGeminiClient || cachedGeminiClient.key !== apiKey) {
    cachedGeminiClient = {
      key: apiKey,
      client: new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      }),
    };
  }
  return cachedGeminiClient.client;
}

function getGeminiTtsClient(): GoogleGenAI | null {
  if (!hasConfiguredGeminiKey()) return null;
  const apiKey = getRawGeminiKey();
  if (!cachedGeminiTtsClient || cachedGeminiTtsClient.key !== apiKey) {
    cachedGeminiTtsClient = {
      key: apiKey,
      client: new GoogleGenAI({
        apiKey,
        apiVersion: 'v1beta',
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      }),
    };
  }
  return cachedGeminiTtsClient.client;
}

export type AccessRole = 'owner' | 'customer';
export type AccessLevel = 'BIG_ABC' | 'SMALL_ABC';

interface StoredApiKey {
  id: string;
  label: string;
  prefix: string;
  keyHash: string;
  createdAt: string;
  lastUsedAt?: string;
  active: boolean;
}

interface StoredOwnerJob {
  id: string;
  title: string;
  company: string;
  country: string;
  cityTag: string;
  salary: string;
  salaryNumericPKR: number;
  commission15PKR: number;
  type: string;
  category: string;
  lastDate: string;
  publishedAt?: string;
  applyUrl?: string;
  description: string;
  link: string;
  createdAt: string;
  active: boolean;
}

interface StoredJobApplication {
  id: string;
  jobId: string;
  jobTitle: string;
  company: string;
  city: string;
  salary: string;
  commission15PKR: number;
  applicantName: string;
  applicantPhone: string;
  customerId?: string;
  note?: string;
  status: 'Applied' | 'Under Review' | 'Selected';
  createdAt: string;
  updatedAt?: string;
}

interface StoredOwnerProduct {
  id: string;
  title: string;
  brand: string;
  country: string;
  currency: string;
  category: string;
  basePrice: number;
  price: number;
  profit15: number;
  priceText: string;
  image: string;
  description: string;
  deliveryTime: string;
  rating: number;
  reviewCount: number;
  bestSeller: boolean;
  url: string;
  createdAt: string;
  expiresAt?: string;
  active: boolean;
}

type OrderTrackingStage = 'Order Confirmed' | 'Packed' | 'Shipped' | 'Delivered';

interface StoredOrder {
  id: string;
  kind: 'shop_product' | 'business_file' | 'resume' | 'interview' | 'course' | 'vip';
  itemSlug?: string;
  title: string;
  buyerName: string;
  buyerContact: string;
  buyerCity: string;
  buyerCountry: string;
  customerId?: string;
  baseAmount: number;
  price: number;
  currency: string;
  ownerProfit: number;
  profit15Amount: number;
  paymentMethod: string;
  transactionId: string;
  paymentProofImage?: string;
  whatsappConfirmed?: boolean;
  referralCodeUsed?: string;
  discountApplied?: number;
  status: 'Paid' | 'Pending Proof' | 'In progress' | 'Completed' | 'Rejected';
  trackingStatus: OrderTrackingStage;
  courierName?: string;
  trackingNumber?: string;
  paymentVerified?: boolean;
  details?: string;
  deliverableData?:
    | {
        kind: 'resume';
        resume: {
          orderId: string;
          fullName: string;
          city: string;
          mobile: string;
          email: string;
          targetRole: string;
          summary: string;
          experienceSection: string;
          educationSection: string;
          skillsList: string[];
          fullResumeText: string;
        };
      }
    | {
        kind: 'business_file';
        businessFile: {
          orderId: string;
          tierLabel: string;
          pricePKR: number;
          companyName: string;
          clientName: string;
          city: string;
          sections: {
            companyOverview: string;
            businessPlan: string;
            profitCalculation: string;
            companyProfile: string;
          };
        };
      };
  createdAt: string;
}

interface StoredEscalatedQuestion {
  id: string;
  visitorId: string;
  visitorName: string;
  customerEmail?: string;
  question: string;
  reason?: string;
  status: 'Pending Owner Reply' | 'Resolved';
  ownerReply?: string;
  createdAt: string;
  resolvedAt?: string;
}

interface StoredChatTurn {
  id: string;
  visitorId: string;
  sender: 'visitor' | 'sania' | 'owner';
  roleMode: 'visitor' | 'owner';
  text: string;
  createdAt: string;
}

interface StoredContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
}

interface StoredStreak {
  currentStreak: number;
  longestStreak: number;
  lastVisitDate: string;
  totalVisits: number;
}

interface StoredVisitorMemory {
  name?: string;
  city?: string;
  preferredLanguage?: string;
  preferredChoice?: string;
  skill?: string;
  lastTopic?: string;
  recentTurns?: Array<{ user: string; sania: string; at: string }>;
  updatedAt: string;
}

interface StoredDailyAnalytics {
  date: string;
  uniqueVisitorIds: string[];
  shopViews: number;
  jobsViews: number;
  cvMakerUses: number;
  businessFilesViews: number;
  topicCounts: Record<string, number>;
}

interface DailySiteAnalyticsView {
  date: string;
  visitorsToday: number;
  shopViewsToday: number;
  jobsViewsToday: number;
  cvMakerUsesToday: number;
  businessFilesViewsToday: number;
  mostRequestedTopic: string;
  todayEarningPKR: number;
  todayEarningUSD: number;
  today15ProfitPKR: number;
  todayTotalWorkSummary: string;
}

interface StoredGrowthIdea {
  date: string;
  idea: string;
  createdAt: string;
}

interface StoredClientLead {
  id: string;
  visitorId: string;
  name: string;
  contact: string;
  city: string;
  serviceInterest: string;
  summary: string;
  stage: 'New Inquiry' | 'Warm Lead' | 'Converted';
  createdAt: string;
  updatedAt: string;
}

interface SaniaWorkTaskRun {
  taskName: string;
  status: 'Active' | 'Action Needed' | 'Completed';
  detail: string;
}

interface StoredDailyReport {
  date: string;
  generatedAt: string;
  aiBrainActive: boolean;
  visitorsTodayCount: number;
  visitorMessagesTodayCount: number;
  leadsCapturedTodayCount: number;
  todayOrdersCount: number;
  todayJobsAppliedCount: number;
  todayJobsAddedCount: number;
  todayProductsAddedCount: number;
  todayProfitRs: number;
  todayProfitUsd: number;
  today15PercentProfitRs: number;
  activeStreakUsersCount: number;
  worksDoneCount: number;
  worksNotDoneCount: number;
  worksDeletedCount: number;
  executedTasks: SaniaWorkTaskRun[];
  whatIsWorking: string[];
  blockersAndReasons: string[];
  actionPlanForOwner: string[];
  fullReportEnglish: string;
  dailyAnalytics?: DailySiteAnalyticsView;
}

interface StoredCustomerCredential {
  id: string;
  nickname: string;
  phone: string;
  email?: string;
  photoUrl?: string;
  googleUid?: string;
  authProvider?: 'password' | 'google';
  referralCode: string;
  passwordHash: string;
  createdAt: string;
  lastLoginAt: string;
}

interface StoredOwnerProfile {
  ownerName: string;
  ownerEmail: string;
  photoUrl?: string;
  ownerPhone: string;
  jazzCashNumber: string;
  jazzCashAccountName: string;
  easypaisaNumber: string;
  easypaisaAccountName: string;
  bankName: string;
  bankAccountTitle: string;
  bankAccountNumber: string;
  whatsappNumber: string;
  ownerDescription: string;
}

interface OwnerProfitLedgerEntry {
  id: string;
  date: string;
  kind: 'order' | 'job_application';
  refId: string;
  title: string;
  customerName?: string;
  paymentMethod?: string;
  currency?: string;
  baseRs?: number;
  grossRs: number;
  profit15Rs: number;
  createdAt: string;
}

interface DailyIncomeBucket {
  date: string;
  incomeRs: number;
  productProfit15Rs: number;
  jobProfit15Rs: number;
  profit15Rs: number;
  salesCount: number;
  jobApplicationsCount: number;
}

interface OwnerProfitLedger {
  totalProfitRs: number;
  totalProfitUsd: number;
  total15ProfitRs: number;
  productProfit15Rs: number;
  jobProfit15Rs: number;
  totalSalesCount: number;
  totalSalesRevenueRs: number;
  totalJobApplicationsCount: number;
  dailyIncomeByDate: Record<string, DailyIncomeBucket>;
  entries: OwnerProfitLedgerEntry[];
  updatedAt: string;
}

interface StoredPendingOtp {
  otpHash: string;
  expiresAt: number;
  tries: number;
}

interface DailyInventoryActivityEntry {
  time: string;
  message: string;
  kind: 'sync' | 'cleanup' | 'adzuna' | 'info';
}

interface StoredDailyInventoryStat {
  date: string;
  newJobsAddedToday: number;
  newProductsAddedToday: number;
  expiredJobsRemovedToday: number;
  expiredProductsRemovedToday?: number;
  lastSyncAt: string;
  lastJobsAddedAt?: string;
  lastProductsAddedAt?: string;
  activityLog?: DailyInventoryActivityEntry[];
}

interface StoredAdzunaStatus {
  status: 'green' | 'red';
  working: boolean;
  lastCheckedAt: string;
  lastHttpStatus: number | null;
  lastFetchedCount: number;
  reason: string;
}

interface StoredSecretFeedConfig {
  adzunaAppId?: string;
  adzunaAppKey?: string;
  updatedAt?: string;
}

interface SunaiOperationalStore {
  sessionSecret: string;
  shopInitialized?: boolean;
  lastAutoCatalogDate?: string;
  lastDailyAutoSyncDate?: string;
  previousJobSignatures?: string[];
  dailyInventoryStats?: Record<string, StoredDailyInventoryStat>;
  adzunaStatus?: StoredAdzunaStatus;
  secretFeedConfig?: StoredSecretFeedConfig;
  pendingOtps?: Record<string, StoredPendingOtp>;
  authPasswords: {
    ownerHash: string;
    ownerEmail?: string;
    updatedAt: string;
  } | null;
  customerCredentials: StoredCustomerCredential[];
  apiKeys: StoredApiKey[];
  ownerJobs: StoredOwnerJob[];
  ownerProducts: StoredOwnerProduct[];
  jobApplications: StoredJobApplication[];
  orders: StoredOrder[];
  chats: StoredChatTurn[];
  contactMessages: StoredContactMessage[];
  streaks: Record<string, StoredStreak>;
  visitorMemories: Record<string, StoredVisitorMemory>;
  dailyAnalyticsByDate?: Record<string, StoredDailyAnalytics>;
  dailyGrowthIdeas: StoredGrowthIdea[];
  leads: StoredClientLead[];
  dailyReports: StoredDailyReport[];
  ownerMemoryNotes: string[];
  ownerEscalations?: StoredEscalatedQuestion[];
  ownerProfile: StoredOwnerProfile;
}

const RAW_SITE_URL = (process.env.APP_URL || 'https://sun-ai-2026.ai.studio')
  .trim()
  .replace(/\/+$/, '');
const PRIMARY_APP_URL = /run\.app/i.test(RAW_SITE_URL)
  ? 'https://sun-ai-2026.ai.studio'
  : RAW_SITE_URL;
const BITLY_SHARE_URL = PRIMARY_APP_URL;
const ROLLOVER_CHECK_MS = 30 * 60 * 1000;
const ACCESS_COOKIE_NAME = 'sunai_access';
const MAX_OWNER_ATTEMPTS = 3;
const LOCKOUT_DURATION_MS = 5 * 60 * 1000;

const FX_TO_USD: Record<string, number> = {
  USD: 1.0,
  EUR: 1.08,
  GBP: 1.27,
  CAD: 0.72,
  AUD: 0.65,
  INR: 0.012,
  PKR: 1 / 278,
};

// Track failed Owner Password tries (3 wrong tries = 5-minute lock)
const ownerAttemptLocks = new Map<string, { failures: number; lockedUntilMs: number }>();
const customerAuthRateLimits = new Map<string, { count: number; resetAtMs: number }>();

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function todayDateStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function yesterdayDateStr(): string {
  return new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function futureDateStr(daysAhead: number): string {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function normalizePhone(raw: unknown): string {
  const digits = String(raw || '').replace(/[^\d+]/g, '');
  return digits.slice(0, 20);
}

function cleanPhoneDigits(raw: unknown): string {
  return String(raw || '').replace(/\D/g, '').slice(-10);
}

function isValidHttpUrl(url: string | undefined): boolean {
  return Boolean(url && /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(url.trim()));
}

function sanitizeUploadedImageInput(raw: unknown): string {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (/^\/src\/assets\/[a-z0-9/_-]+\.(jpg|jpeg|png|webp)$/i.test(val)) return val;
  if (val.length <= 500 && isValidHttpUrl(val)) return val;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(val) && val.length <= 1_200_000) {
    return val;
  }
  return '';
}

const PRODUCT_STUDIO_IMAGES = [
  '/src/assets/images/sunai_fashion_accessories_1795934644858.jpg',
  '/src/assets/images/sunai_beauty_skincare_1795934645884.jpg',
  '/src/assets/images/sunai_tech_gadgets_1795934646147.jpg',
  '/src/assets/images/product_chronograph_watch_1795443873261.jpg',
  '/src/assets/images/product_leather_tote_1795443873611.jpg',
  '/src/assets/images/product_studio_headphones_1795443873001.jpg',
  '/src/assets/images/product_amber_perfume_1795443873706.jpg',
];

function normalizeEmail(raw: unknown): string {
  return String(raw || '').trim().toLowerCase().slice(0, 120);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function compute15PercentSellingPrice(basePrice: number): { finalPrice: number; profit15: number } {
  const cleanBase = Math.max(1, Math.round(basePrice));
  const profit15 = Math.max(1, Math.round(cleanBase * 0.15));
  const finalPrice = cleanBase + profit15;
  return { finalPrice, profit15 };
}

function ensureProduct15PercentMargin(p: StoredOwnerProduct): StoredOwnerProduct {
  const rawPrice = Math.max(1, Math.round(Number(p.price) || 1000));
  const existingBase = Number(p.basePrice);
  const existingProfit = Number(p.profit15);
  if (
    Number.isFinite(existingBase) &&
    existingBase > 0 &&
    Number.isFinite(existingProfit) &&
    existingProfit >= Math.round(existingBase * 0.15) &&
    rawPrice === Math.round(existingBase + existingProfit)
  ) {
    return {
      ...p,
      basePrice: Math.round(existingBase),
      profit15: Math.round(existingProfit),
      price: rawPrice,
      priceText: p.priceText || `${p.currency === 'USD' ? '$' : 'Rs '}${rawPrice.toLocaleString('en-US')}`,
    };
  }
  const basePrice =
    Number.isFinite(existingBase) && existingBase > 0
      ? Math.round(existingBase)
      : Math.max(1, Math.round(rawPrice / 1.15));
  const { finalPrice, profit15 } = compute15PercentSellingPrice(basePrice);
  const finalCurrency = p.currency || 'PKR';
  return {
    ...p,
    basePrice,
    profit15,
    price: finalPrice,
    priceText: `${finalCurrency === 'USD' ? '$' : 'Rs '}${finalPrice.toLocaleString('en-US')}`,
  };
}



const LEGACY_SEED_PRODUCT_IDS = new Set([
  'prod_chronograph_watch',
  'prod_leather_tote',
  'prod_studio_headphones',
  'prod_amber_perfume',
]);

function sanitizeSourceText(raw: unknown, fallback = ''): string {
  let text = String(raw || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/https?:\/\/[^\s)]+/gi, '')
    .replace(/\bwww\.[^\s)]+/gi, '')
    .replace(/\b(adzuna|remotive|arbeitnow|jobicy|himalayas|remoteok|dummyjson|openbeautyfacts|openfoodfacts|fakestoreapi|fakestore|escuelajs|platzi)\b(\.[a-z]{2,6})?/gi, '')
    .replace(/\b[a-z0-9-]{2,}\.(com|org|net|io|co|uk|de|ca|au|app)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return fallback;
  return text;
}

function getOrInitDailyInventoryStat(store: SunaiOperationalStore, dateStr = todayDateStr()): StoredDailyInventoryStat {
  if (!store.dailyInventoryStats || typeof store.dailyInventoryStats !== 'object') {
    store.dailyInventoryStats = {};
  }
  if (!store.dailyInventoryStats[dateStr]) {
    store.dailyInventoryStats[dateStr] = {
      date: dateStr,
      newJobsAddedToday: 0,
      newProductsAddedToday: 0,
      expiredJobsRemovedToday: 0,
      expiredProductsRemovedToday: 0,
      lastSyncAt: '',
      lastJobsAddedAt: '',
      lastProductsAddedAt: '',
      activityLog: [],
    };
  }
  const entry = store.dailyInventoryStats[dateStr];
  if (typeof entry.expiredProductsRemovedToday !== 'number') entry.expiredProductsRemovedToday = 0;
  if (!Array.isArray(entry.activityLog)) entry.activityLog = [];
  return entry;
}

function appendDailyActivityLog(
  store: SunaiOperationalStore,
  message: string,
  kind: DailyInventoryActivityEntry['kind'] = 'info',
  dateStr = todayDateStr()
): void {
  const stat = getOrInitDailyInventoryStat(store, dateStr);
  stat.activityLog = [
    { time: new Date().toISOString(), message: String(message).slice(0, 240), kind },
    ...(Array.isArray(stat.activityLog) ? stat.activityLog : []),
  ].slice(0, 30);
}

function normalizeJobTitleKey(title: unknown): string {
  return String(title || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function syncDailyAutomatedCatalog(store: SunaiOperationalStore, _force = false): boolean {
  const today = todayDateStr();
  const beforeJobs = store.ownerJobs.length;
  const beforeProds = store.ownerProducts.length;

  let expiredJobsRemoved = 0;
  let duplicateJobsRemoved = 0;
  const seenJobTitleKeys = new Set<string>();
  const nonAutoJobs = store.ownerJobs.filter((j) => j && !String(j.id || '').startsWith('auto_job_'));
  const realJobs: StoredOwnerJob[] = [];
  for (const j of nonAutoJobs) {
    const titleKey = normalizeJobTitleKey(j.title);
    if (!titleKey || seenJobTitleKeys.has(titleKey)) {
      duplicateJobsRemoved += 1;
      continue;
    }
    const ld = String(j.lastDate || '').trim();
    const isExpired = /^\d{4}-\d{2}-\d{2}$/.test(ld) && ld < today;
    // Never wipe out baseline jobs: always preserve at least 24 active jobs even if feeds/quota pause
    if (isExpired && nonAutoJobs.length - expiredJobsRemoved > 24) {
      expiredJobsRemoved += 1;
      continue;
    }
    seenJobTitleKeys.add(titleKey);
    realJobs.push(isExpired ? { ...j, lastDate: futureDateStr(21) } : j);
  }

  if (expiredJobsRemoved > 0 || duplicateJobsRemoved > 0) {
    const stat = getOrInitDailyInventoryStat(store, today);
    stat.expiredJobsRemovedToday = (Number(stat.expiredJobsRemovedToday) || 0) + expiredJobsRemoved;
    if (expiredJobsRemoved > 0) {
      appendDailyActivityLog(store, `Removed ${expiredJobsRemoved} expired job listing(s).`, 'cleanup', today);
    }
    if (duplicateJobsRemoved > 0) {
      appendDailyActivityLog(store, `Removed ${duplicateJobsRemoved} duplicate job listing(s).`, 'cleanup', today);
    }
  }

  let expiredProductsRemoved = 0;
  // Keep only real products manually created by Owner (oprod_manual_*); strip legacy/external sample products
  const realProds = store.ownerProducts
    .filter((p) => {
      if (!p || !String(p.id || '').startsWith('oprod_manual_')) {
        return false;
      }
      const exp = String(p.expiresAt || '').trim();
      if (p.active === false || !p.title || Number(p.price) <= 0 || (/^\d{4}-\d{2}-\d{2}$/.test(exp) && exp < today)) {
        expiredProductsRemoved += 1;
        return false;
      }
      return true;
    })
    .map(ensureProduct15PercentMargin);

  if (expiredProductsRemoved > 0) {
    const stat = getOrInitDailyInventoryStat(store, today);
    stat.expiredProductsRemovedToday = (Number(stat.expiredProductsRemovedToday) || 0) + expiredProductsRemoved;
    appendDailyActivityLog(store, `Removed ${expiredProductsRemoved} expired / inactive product(s).`, 'cleanup', today);
  }

  const prodsNormalized = realProds.some((np, idx) => {
    const prev = store.ownerProducts[idx];
    return !prev || np.basePrice !== prev.basePrice || np.profit15 !== prev.profit15 || np.price !== prev.price;
  });

  const changed =
    realJobs.length !== beforeJobs ||
    realProds.length !== beforeProds ||
    prodsNormalized ||
    expiredJobsRemoved > 0 ||
    duplicateJobsRemoved > 0 ||
    expiredProductsRemoved > 0;
  if (changed) {
    store.ownerJobs = realJobs;
    store.ownerProducts = realProds;
  }
  store.lastAutoCatalogDate = today;
  store.shopInitialized = true;
  return changed;
}

const DAILY_SYNC_TARGET_PER_KIND = 1000;
let dailyInventorySyncPromise: Promise<void> | null = null;

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 6000): Promise<{ ok: boolean; status: number | null; data: T | null }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      signal: ctrl.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'SUNAI-Server/1.0' },
    });
    if (!resp.ok) {
      return { ok: false, status: resp.status, data: null };
    }
    const data = (await resp.json()) as T;
    return { ok: true, status: resp.status, data };
  } catch {
    return { ok: false, status: null, data: null };
  } finally {
    clearTimeout(timer);
  }
}

async function runDailyRealInventorySyncAsync(force = false): Promise<void> {
  if (dailyInventorySyncPromise) {
    return dailyInventorySyncPromise;
  }
  dailyInventorySyncPromise = (async () => {
    const today = todayDateStr();
    const initialStore = loadOperationalStore();
    const statBefore = getOrInitDailyInventoryStat(initialStore, today);
    if (!force && initialStore.lastDailyAutoSyncDate === today && (statBefore.newJobsAddedToday > 0 || statBefore.newProductsAddedToday > 0)) {
      return;
    }

    const appId = (process.env.ADZUNA_APP_ID || initialStore.secretFeedConfig?.adzunaAppId || '').trim();
    const appKey = (process.env.ADZUNA_APP_KEY || initialStore.secretFeedConfig?.adzunaAppKey || '').trim();

    const fetchedJobs: StoredOwnerJob[] = [];
    const seenJobSigs = new Set<string>(
      initialStore.ownerJobs.map((j) => normalizeJobTitleKey(j.title)).filter(Boolean)
    );

    let adzunaStatus: StoredAdzunaStatus = {
      status: 'red',
      working: false,
      lastCheckedAt: new Date().toISOString(),
      lastHttpStatus: null,
      lastFetchedCount: 0,
      reason: 'Adzuna API App ID & App Key not configured yet.',
    };

    const pushUniqueJob = (candidate: {
      title: string;
      company: string;
      country: string;
      cityTag: string;
      salaryNumericPKR: number;
      salary: string;
      type: string;
      category: string;
      description: string;
      lastDate?: string;
      publishedAt?: string;
      applyUrl?: string;
    }) => {
      if (fetchedJobs.length >= DAILY_SYNC_TARGET_PER_KIND) return;
      const cleanTitle = sanitizeSourceText(candidate.title).slice(0, 140);
      const cleanCompany = sanitizeSourceText(candidate.company, 'International Employer').slice(0, 80);
      if (!cleanTitle) return;
      const sig = normalizeJobTitleKey(cleanTitle);
      if (!sig || seenJobSigs.has(sig)) return;
      seenJobSigs.add(sig);
      const salaryPKR = Math.max(45000, Math.round(Number(candidate.salaryNumericPKR) || 180000));
      const cleanApplyUrl = candidate.applyUrl && /^https?:\/\//i.test(candidate.applyUrl) ? candidate.applyUrl.trim() : '';
      const cleanPublishedAt = candidate.publishedAt && !Number.isNaN(Date.parse(candidate.publishedAt))
        ? new Date(candidate.publishedAt).toISOString()
        : new Date().toISOString();
      fetchedJobs.push({
        id: `sun_job_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
        title: cleanTitle,
        company: cleanCompany,
        country: sanitizeSourceText(candidate.country, 'Global').slice(0, 60),
        cityTag: sanitizeSourceText(candidate.cityTag, 'Remote').slice(0, 60),
        salary: sanitizeSourceText(candidate.salary, `Rs ${salaryPKR.toLocaleString('en-US')}/mo`).slice(0, 80),
        salaryNumericPKR: salaryPKR,
        commission15PKR: Math.round(salaryPKR * 0.15),
        type: sanitizeSourceText(candidate.type, 'Remote').slice(0, 60),
        category: sanitizeSourceText(candidate.category, 'International Roles').slice(0, 60),
        lastDate: candidate.lastDate && /^\d{4}-\d{2}-\d{2}$/.test(candidate.lastDate) ? candidate.lastDate : futureDateStr(21),
        publishedAt: cleanPublishedAt,
        applyUrl: cleanApplyUrl || undefined,
        description: sanitizeSourceText(candidate.description, 'Verified opportunity available on SUN AI.').slice(0, 320),
        link: cleanApplyUrl || '#apply-job',
        createdAt: new Date().toISOString(),
        active: true,
      });
    };

    const resolvePakistanFriendlyLocation = (
      rawCountry: string,
      rawCity: string,
      title: string,
      description: string
    ): { country: string; cityTag: string } => {
      const combined = `${rawCountry} ${rawCity} ${title} ${description}`;
      const pkCityMatch = combined.match(/\b(Lahore|Karachi|Islamabad|Rawalpindi|Faisalabad|Multan|Peshawar|Sialkot|Gujranwala|Quetta)\b/i);
      if (pkCityMatch) {
        return {
          country: 'Pakistan',
          cityTag: `${pkCityMatch[1][0].toUpperCase()}${pkCityMatch[1].slice(1).toLowerCase()} (Pakistan)`,
        };
      }
      if (/\bpakistan\b/i.test(combined)) {
        return { country: 'Pakistan', cityTag: 'Pakistan (Remote / Onsite)' };
      }
      if (
        !rawCity.trim() ||
        /\b(worldwide|anywhere|global|remote|emea|apac|asia|international)\b/i.test(`${rawCountry} ${rawCity}`)
      ) {
        return { country: 'Pakistan / Worldwide Remote', cityTag: 'Pakistan (Work From Home)' };
      }
      return { country: rawCountry || 'Global', cityTag: rawCity || 'Remote' };
    };

    // 1) Adzuna Primary Live Jobs Sync (Strictly Server-Side & Quota-Safe: Max 2 Calls/Day so 25 test calls never burn out in 1 click)
    if (appId && appKey) {
      let adzunaFetched = 0;
      let adzunaFirstStatus: number | null = null;
      let adzunaAnyOk = false;
      const dayIndex = Math.floor(Date.now() / 86400000);
      const rotatingCountries = ['gb', 'us', 'in', 'sg', 'ca', 'au', 'de', 'nl'];
      const primaryCountry = rotatingCountries[dayIndex % rotatingCountries.length];
      const secondaryCountry = rotatingCountries[(dayIndex + 2) % rotatingCountries.length];
      const adzunaQueries = [
        { countryCode: primaryCountry, query: 'remote' },
        { countryCode: secondaryCountry, query: 'pakistan OR remote' },
      ];

      for (const item of adzunaQueries) {
        if (fetchedJobs.length >= DAILY_SYNC_TARGET_PER_KIND) break;
        const url = `https://api.adzuna.com/v1/api/jobs/${item.countryCode}/search/1?app_id=${encodeURIComponent(
          appId
        )}&app_key=${encodeURIComponent(appKey)}&results_per_page=50&what=${encodeURIComponent(
          item.query
        )}&content-type=application/json`;
        const res = await fetchJsonWithTimeout<{
          results?: Array<{
            title?: string;
            company?: { display_name?: string };
            location?: { display_name?: string; area?: string[] };
            category?: { label?: string };
            salary_min?: number;
            salary_max?: number;
            contract_time?: string;
            description?: string;
            created?: string;
            redirect_url?: string;
          }>;
        }>(url, 6000);
        if (adzunaFirstStatus === null) adzunaFirstStatus = res.status;
        if (!res.ok || !res.data || !Array.isArray(res.data.results)) {
          break;
        }
        adzunaAnyOk = true;
        for (const r of res.data.results) {
          const annualAvg = Number(r.salary_max || r.salary_min || 42000);
          const monthlyUSD = Math.max(800, Math.round(annualAvg / 12));
          const monthlyPKR = Math.round(monthlyUSD * 278);
          const locArea =
            Array.isArray(r.location?.area) && r.location.area.length > 0
              ? r.location.area[0]
              : item.countryCode.toUpperCase();
          const mappedLoc = resolvePakistanFriendlyLocation(
            String(locArea || item.countryCode.toUpperCase()),
            String(r.location?.display_name || 'Remote'),
            String(r.title || ''),
            String(r.description || '')
          );
          pushUniqueJob({
            title: String(r.title || ''),
            company: String(r.company?.display_name || 'Global Employer'),
            country: mappedLoc.country,
            cityTag: mappedLoc.cityTag,
            salaryNumericPKR: monthlyPKR,
            salary: `$${monthlyUSD.toLocaleString('en-US')}/mo (Rs ${monthlyPKR.toLocaleString('en-US')})`,
            type: r.contract_time === 'part_time' ? 'Part-Time' : 'Full-Time',
            category: String(r.category?.label || 'International Jobs'),
            description: String(r.description || ''),
            publishedAt: r.created ? String(r.created) : undefined,
            applyUrl: r.redirect_url ? String(r.redirect_url) : undefined,
          });
          adzunaFetched += 1;
        }
      }

      adzunaStatus = adzunaAnyOk
        ? {
            status: 'green',
            working: true,
            lastCheckedAt: new Date().toISOString(),
            lastHttpStatus: adzunaFirstStatus ?? 200,
            lastFetchedCount: adzunaFetched,
            reason: `Connected — fetched ${adzunaFetched} live job(s) using quota-safe sync (old jobs preserved).`,
          }
        : {
            status: 'red',
            working: false,
            lastCheckedAt: new Date().toISOString(),
            lastHttpStatus: adzunaFirstStatus,
            lastFetchedCount: 0,
            reason:
              adzunaFirstStatus === 429
                ? 'Adzuna Pending Activation / 25 test call limit reached (HTTP 429). Website is safe — Backup Live Job Feeds & old jobs remain active.'
                : adzunaFirstStatus === 401 || adzunaFirstStatus === 403
                  ? `Adzuna Pending Activation or key check needed (HTTP ${adzunaFirstStatus}). Website & Backup Live Job Feeds remain active.`
                  : adzunaFirstStatus
                    ? `Adzuna returned HTTP ${adzunaFirstStatus}. Backup Live Job Feeds remain active & old jobs are safe.`
                    : 'Unable to reach Adzuna right now — Backup Live Job Feeds remain active.',
          };
    }

    // 2) Unlimited Free Live Pakistan & Global Job Feeds (Zero API key limit — runs daily even if Adzuna quota finishes)
    if (fetchedJobs.length < DAILY_SYNC_TARGET_PER_KIND) {
      const rem = await fetchJsonWithTimeout<{
        jobs?: Array<{
          title?: string;
          company_name?: string;
          candidate_required_location?: string;
          job_type?: string;
          category?: string;
          salary?: string;
          description?: string;
          url?: string;
          publication_date?: string;
        }>;
      }>('https://remotive.com/api/remote-jobs?limit=150', 6000);
      if (rem.ok && rem.data && Array.isArray(rem.data.jobs)) {
        for (const item of rem.data.jobs) {
          const loc = String(item.candidate_required_location || 'Worldwide');
          const mappedLoc = resolvePakistanFriendlyLocation(
            loc,
            loc,
            String(item.title || ''),
            String(item.description || '')
          );
          const monthlyUSD = mappedLoc.country.includes('Pakistan') ? 2600 : 3200;
          const monthlyPKR = Math.round(monthlyUSD * 278);
          const rawRemType = String(item.job_type || 'Remote (Work From Home)');
          pushUniqueJob({
            title: String(item.title || ''),
            company: String(item.company_name || 'Global Remote Team'),
            country: mappedLoc.country,
            cityTag: mappedLoc.cityTag,
            salaryNumericPKR: monthlyPKR,
            salary: String(item.salary || '').trim() || `$${monthlyUSD.toLocaleString('en-US')}/mo (Rs ${monthlyPKR.toLocaleString('en-US')})`,
            type: /remote/i.test(rawRemType) ? rawRemType : `Remote · ${rawRemType}`,
            category: String(item.category || 'Remote Roles'),
            description: String(item.description || ''),
            publishedAt: item.publication_date ? String(item.publication_date) : undefined,
            applyUrl: item.url ? String(item.url) : undefined,
          });
        }
      }
    }

    if (fetchedJobs.length < DAILY_SYNC_TARGET_PER_KIND) {
      const jobicy = await fetchJsonWithTimeout<{
        jobs?: Array<{
          jobTitle?: string;
          companyName?: string;
          jobGeo?: string;
          jobType?: string[];
          jobIndustry?: string[];
          salaryMin?: number;
          salaryMax?: number;
          jobExcerpt?: string;
          jobDescription?: string;
          pubDate?: string;
          url?: string;
        }>;
      }>('https://jobicy.com/api/jobs?count=50', 6000);
      if (jobicy.ok && jobicy.data && Array.isArray(jobicy.data.jobs)) {
        for (const item of jobicy.data.jobs) {
          const geo = String(item.jobGeo || 'Anywhere');
          const mappedLoc = resolvePakistanFriendlyLocation(
            geo,
            geo,
            String(item.jobTitle || ''),
            String(item.jobExcerpt || item.jobDescription || '')
          );
          const annualAvg = Number(item.salaryMax || item.salaryMin || 36000);
          const monthlyUSD = Math.max(900, Math.round(annualAvg / 12));
          const monthlyPKR = Math.round(monthlyUSD * 278);
          const rawJobicyType = Array.isArray(item.jobType) && item.jobType[0] ? String(item.jobType[0]) : 'Remote';
          pushUniqueJob({
            title: String(item.jobTitle || ''),
            company: String(item.companyName || 'Global Remote Company'),
            country: mappedLoc.country,
            cityTag: mappedLoc.cityTag,
            salaryNumericPKR: monthlyPKR,
            salary: `$${monthlyUSD.toLocaleString('en-US')}/mo (Rs ${monthlyPKR.toLocaleString('en-US')})`,
            type: /remote/i.test(rawJobicyType) ? rawJobicyType : `Remote · ${rawJobicyType}`,
            category: Array.isArray(item.jobIndustry) && item.jobIndustry[0] ? String(item.jobIndustry[0]) : 'Remote Work',
            description: String(item.jobExcerpt || item.jobDescription || ''),
            publishedAt: item.pubDate ? String(item.pubDate) : undefined,
            applyUrl: item.url ? String(item.url) : undefined,
          });
        }
      }
    }

    if (fetchedJobs.length < DAILY_SYNC_TARGET_PER_KIND) {
      const him = await fetchJsonWithTimeout<{
        jobs?: Array<{
          title?: string;
          companyName?: string;
          locationRestrictions?: string[];
          employmentType?: string;
          categories?: string[];
          minSalary?: number | null;
          maxSalary?: number | null;
          excerpt?: string;
          description?: string;
          pubDate?: number | string;
          applicationLink?: string;
          guid?: string;
        }>;
      }>('https://himalayas.app/jobs/api?limit=50', 6000);
      if (him.ok && him.data && Array.isArray(him.data.jobs)) {
        for (const item of him.data.jobs) {
          const locs = Array.isArray(item.locationRestrictions) ? item.locationRestrictions.filter(Boolean) : [];
          const locText = locs.length === 0 ? 'Worldwide' : locs.join(', ');
          const mappedLoc = resolvePakistanFriendlyLocation(
            locText,
            locText,
            String(item.title || ''),
            String(item.excerpt || item.description || '')
          );
          const annualAvg = Number(item.maxSalary || item.minSalary || 38000);
          const monthlyUSD = Math.max(950, Math.round(annualAvg / 12));
          const monthlyPKR = Math.round(monthlyUSD * 278);
          const rawHimType = String(item.employmentType || 'Remote');
          pushUniqueJob({
            title: String(item.title || ''),
            company: String(item.companyName || 'Verified Remote Employer'),
            country: mappedLoc.country,
            cityTag: mappedLoc.cityTag,
            salaryNumericPKR: monthlyPKR,
            salary: `$${monthlyUSD.toLocaleString('en-US')}/mo (Rs ${monthlyPKR.toLocaleString('en-US')})`,
            type: /remote/i.test(rawHimType) ? rawHimType : `Remote · ${rawHimType}`,
            category: Array.isArray(item.categories) && item.categories[0] ? String(item.categories[0]) : 'Global Remote',
            description: String(item.excerpt || item.description || ''),
            publishedAt:
              typeof item.pubDate === 'number'
                ? new Date(item.pubDate * 1000).toISOString()
                : item.pubDate
                  ? String(item.pubDate)
                  : undefined,
            applyUrl: String(item.applicationLink || item.guid || ''),
          });
        }
      }
    }

    if (fetchedJobs.length < DAILY_SYNC_TARGET_PER_KIND) {
      for (let p = 1; p <= 3; p++) {
        if (fetchedJobs.length >= DAILY_SYNC_TARGET_PER_KIND) break;
        const arb = await fetchJsonWithTimeout<{
          data?: Array<{
            title?: string;
            company_name?: string;
            location?: string;
            remote?: boolean;
            tags?: string[];
            job_types?: string[];
            description?: string;
            url?: string;
            created_at?: number;
          }>;
        }>(`https://www.arbeitnow.com/api/job-board-api?page=${p}`, 6000);
        if (!arb.ok || !arb.data || !Array.isArray(arb.data.data) || arb.data.data.length === 0) break;
        for (const item of arb.data.data) {
          const mappedLoc = item.remote
            ? resolvePakistanFriendlyLocation(
                'Worldwide',
                String(item.location || 'Worldwide'),
                String(item.title || ''),
                String(item.description || '')
              )
            : {
                country: 'Europe / International',
                cityTag: String(item.location || 'International'),
              };
          const monthlyUSD = 3000;
          const monthlyPKR = Math.round(monthlyUSD * 278);
          pushUniqueJob({
            title: String(item.title || ''),
            company: String(item.company_name || 'International Partner'),
            country: mappedLoc.country,
            cityTag: mappedLoc.cityTag,
            salaryNumericPKR: monthlyPKR,
            salary: `$${monthlyUSD.toLocaleString('en-US')}/mo (Rs ${monthlyPKR.toLocaleString('en-US')})`,
            type: Array.isArray(item.job_types) && item.job_types[0] ? String(item.job_types[0]) : item.remote ? 'Remote' : 'Full-Time',
            category: Array.isArray(item.tags) && item.tags[0] ? String(item.tags[0]) : 'Remote Work',
            description: String(item.description || ''),
            publishedAt: item.created_at ? new Date(Number(item.created_at) * 1000).toISOString() : undefined,
            applyUrl: item.url ? String(item.url) : undefined,
          });
        }
      }
    }

    // 3) Shop Products Paused/Empty (No third-party sample products synced; Owner can add real products manually anytime)
    const fetchedProducts: StoredOwnerProduct[] = [];

    // Commit changes to latest store snapshot safely
    const latestStore = loadOperationalStore();
    syncDailyAutomatedCatalog(latestStore, false);
    const stat = getOrInitDailyInventoryStat(latestStore, today);

    const existingJobSet = new Set(
      latestStore.ownerJobs.map((j) => normalizeJobTitleKey(j.title)).filter(Boolean)
    );
    const uniqueNewJobs = fetchedJobs.filter((j) => {
      const key = normalizeJobTitleKey(j.title);
      if (!key || existingJobSet.has(key)) return false;
      existingJobSet.add(key);
      return true;
    });

    const existingProdSet = new Set(latestStore.ownerProducts.map((p) => String(p.title || '').toLowerCase().trim()));
    const uniqueNewProds = fetchedProducts.filter((p) => !existingProdSet.has(p.title.toLowerCase().trim()));

    const nowIso = new Date().toISOString();
    if (uniqueNewJobs.length > 0) {
      latestStore.ownerJobs = [...uniqueNewJobs, ...latestStore.ownerJobs].slice(0, 3000);
      stat.newJobsAddedToday = (Number(stat.newJobsAddedToday) || 0) + uniqueNewJobs.length;
      stat.lastJobsAddedAt = nowIso;
      appendDailyActivityLog(latestStore, `Synced ${uniqueNewJobs.length} new real job(s) to live catalog.`, 'sync', today);
    }
    if (uniqueNewProds.length > 0) {
      latestStore.ownerProducts = [...uniqueNewProds, ...latestStore.ownerProducts].slice(0, 3000);
      stat.newProductsAddedToday = (Number(stat.newProductsAddedToday) || 0) + uniqueNewProds.length;
      stat.lastProductsAddedAt = nowIso;
      appendDailyActivityLog(latestStore, `Synced ${uniqueNewProds.length} new real product(s) with +15% margin.`, 'sync', today);
    }
    if (uniqueNewJobs.length === 0 && uniqueNewProds.length === 0) {
      appendDailyActivityLog(latestStore, 'Daily sync check completed — jobs catalog is up to date.', 'info', today);
    }
    appendDailyActivityLog(
      latestStore,
      `Adzuna API status: ${adzunaStatus.status.toUpperCase()} (${adzunaStatus.reason})`,
      'adzuna',
      today
    );

    stat.lastSyncAt = nowIso;
    latestStore.lastDailyAutoSyncDate = today;
    latestStore.adzunaStatus = adzunaStatus;
    saveOperationalStore(latestStore);
  })().finally(() => {
    dailyInventorySyncPromise = null;
  });
  return dailyInventorySyncPromise;
}

const OWNER_STANDING_RULE =
  'SUN AI EXECUTIVE CHARTER: Strict single-owner identity permanently bound via Owner Email + Owner Password across all browsers and devices. Real-data marketplace with mandatory 15% Owner margin on real orders and job applications. Primary link: https://sun-ai-2026.ai.studio.';

function emptyOwnerProfile(): StoredOwnerProfile {
  return {
    ownerName: '',
    ownerEmail: '',
    photoUrl: '',
    ownerPhone: '',
    jazzCashNumber: '',
    jazzCashAccountName: '',
    easypaisaNumber: '',
    easypaisaAccountName: '',
    bankName: '',
    bankAccountTitle: '',
    bankAccountNumber: '',
    whatsappNumber: '',
    ownerDescription: '',
  };
}

function loadOperationalStore(): SunaiOperationalStore {
  const defaultStore: SunaiOperationalStore = {
    sessionSecret: crypto.randomBytes(32).toString('hex'),
    shopInitialized: true,
    lastAutoCatalogDate: '',
    previousJobSignatures: [],
    pendingOtps: {},
    authPasswords: null,
    customerCredentials: [],
    apiKeys: [],
    ownerJobs: [],
    ownerProducts: [],
    jobApplications: [],
    orders: [],
    chats: [],
    contactMessages: [],
    streaks: {},
    visitorMemories: {},
    dailyAnalyticsByDate: {},
    dailyGrowthIdeas: [],
    leads: [],
    dailyReports: [],
    ownerMemoryNotes: [OWNER_STANDING_RULE],
    ownerEscalations: [],
    ownerProfile: emptyOwnerProfile(),
  };

  try {
    if (!fs.existsSync(STORE_FILE)) {
      const bundledSeedFile = path.resolve(__dirname, 'data', 'sunai_store.json');
      if (!process.env.SUNAI_DATA_DIR && bundledSeedFile !== STORE_FILE && fs.existsSync(bundledSeedFile)) {
        fs.copyFileSync(bundledSeedFile, STORE_FILE);
      } else {
        syncDailyAutomatedCatalog(defaultStore, true);
        fs.writeFileSync(STORE_FILE, JSON.stringify(defaultStore));
        return defaultStore;
      }
    }

    const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8')) as Partial<SunaiOperationalStore> & {
      ownerSettings?: { jazzCashNumber?: string; jazzCashAccountName?: string };
    };

    const loadedNotes = Array.isArray(parsed.ownerMemoryNotes) ? parsed.ownerMemoryNotes : [];
    const customNotes = loadedNotes.filter(
      (n) =>
        !n.startsWith('PATHAR KI LAKEER FOR OWNER') &&
        !n.startsWith('STONE LINE RULE FOR OWNER') &&
        !n.startsWith('SUN AI EXECUTIVE CHARTER')
    );

    const sessionSecret =
      typeof parsed.sessionSecret === 'string' && parsed.sessionSecret.length >= 32
        ? parsed.sessionSecret
        : crypto.randomBytes(32).toString('hex');

    const legacyJazzNum = String(parsed.ownerSettings?.jazzCashNumber || '').trim();
    const legacyJazzTitle = String(parsed.ownerSettings?.jazzCashAccountName || '').trim();
    const rawProfile: Partial<StoredOwnerProfile> = parsed.ownerProfile || {};

    const cleanJazzTitle =
      rawProfile.jazzCashAccountName ||
      (legacyJazzTitle && legacyJazzTitle.toLowerCase() !== 'sania' ? legacyJazzTitle : '');

    const store: SunaiOperationalStore = {
      sessionSecret,
      shopInitialized: true,
      lastAutoCatalogDate: typeof parsed.lastAutoCatalogDate === 'string' ? parsed.lastAutoCatalogDate : '',
      lastDailyAutoSyncDate: typeof parsed.lastDailyAutoSyncDate === 'string' ? parsed.lastDailyAutoSyncDate : '',
      previousJobSignatures: Array.isArray(parsed.previousJobSignatures)
        ? parsed.previousJobSignatures.map((s) => String(s)).slice(0, 12000)
        : [],
      dailyInventoryStats:
        parsed.dailyInventoryStats && typeof parsed.dailyInventoryStats === 'object' ? parsed.dailyInventoryStats : {},
      adzunaStatus:
        parsed.adzunaStatus && typeof parsed.adzunaStatus === 'object'
          ? parsed.adzunaStatus
          : {
              status: process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY ? 'green' : 'red',
              working: Boolean(process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY),
              lastCheckedAt: '',
              lastHttpStatus: null,
              lastFetchedCount: 0,
              reason:
                process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY
                  ? 'Adzuna credentials detected — waiting for today sync.'
                  : 'Adzuna API App ID & App Key not configured yet.',
            },
      secretFeedConfig:
        parsed.secretFeedConfig && typeof parsed.secretFeedConfig === 'object'
          ? {
              adzunaAppId: typeof parsed.secretFeedConfig.adzunaAppId === 'string' ? parsed.secretFeedConfig.adzunaAppId : '',
              adzunaAppKey: typeof parsed.secretFeedConfig.adzunaAppKey === 'string' ? parsed.secretFeedConfig.adzunaAppKey : '',
              updatedAt: typeof parsed.secretFeedConfig.updatedAt === 'string' ? parsed.secretFeedConfig.updatedAt : '',
            }
          : {},
      pendingOtps: parsed.pendingOtps && typeof parsed.pendingOtps === 'object' ? parsed.pendingOtps : {},
      authPasswords:
        parsed.authPasswords && typeof parsed.authPasswords.ownerHash === 'string' && parsed.authPasswords.ownerHash
          ? {
              ownerHash: parsed.authPasswords.ownerHash,
              ownerEmail: parsed.authPasswords.ownerEmail ? normalizeEmail(parsed.authPasswords.ownerEmail) : undefined,
              updatedAt: parsed.authPasswords.updatedAt || new Date().toISOString(),
            }
          : null,
      customerCredentials: Array.isArray(parsed.customerCredentials)
        ? parsed.customerCredentials
            .filter((c) => c && c.id)
            .map((c) => ({
              id: String(c.id),
              nickname: String(c.nickname || 'Member'),
              phone: String(c.phone || ''),
              email: c.email ? normalizeEmail(c.email) : undefined,
              photoUrl: typeof c.photoUrl === 'string' && c.photoUrl ? c.photoUrl : undefined,
              googleUid: typeof c.googleUid === 'string' && c.googleUid ? c.googleUid : undefined,
              authProvider: c.authProvider === 'google' ? ('google' as const) : ('password' as const),
              referralCode: String(c.referralCode || `SUN${String(c.id).slice(-4).toUpperCase()}`),
              passwordHash: String(c.passwordHash || ''),
              createdAt: String(c.createdAt || new Date().toISOString()),
              lastLoginAt: String(c.lastLoginAt || new Date().toISOString()),
            }))
        : [],
      apiKeys: Array.isArray(parsed.apiKeys) ? parsed.apiKeys : [],
      ownerJobs: Array.isArray(parsed.ownerJobs) ? parsed.ownerJobs : [],
      ownerProducts: Array.isArray(parsed.ownerProducts) ? parsed.ownerProducts.map(ensureProduct15PercentMargin) : [],
      jobApplications: Array.isArray(parsed.jobApplications) ? parsed.jobApplications : [],
      orders: Array.isArray(parsed.orders)
        ? parsed.orders
            .filter((o) => o && o.kind)
            .map((o) => ({
              ...o,
              baseAmount: Number(o.baseAmount || Math.round(Number(o.price || 0) / 1.15)),
              profit15Amount: Number(o.profit15Amount || Math.max(0, Number(o.price || 0) - Math.round(Number(o.price || 0) / 1.15))),
              trackingStatus: o.trackingStatus || (o.status === 'Completed' ? 'Delivered' : 'Order Confirmed'),
              courierName: o.courierName ? String(o.courierName).slice(0, 40) : '',
              trackingNumber: o.trackingNumber ? String(o.trackingNumber).slice(0, 80) : '',
              paymentVerified: Boolean(o.paymentVerified),
            }))
        : [],
      chats: Array.isArray(parsed.chats) ? parsed.chats : [],
      contactMessages: Array.isArray(parsed.contactMessages) ? parsed.contactMessages : [],
      streaks: parsed.streaks && typeof parsed.streaks === 'object' ? parsed.streaks : {},
      visitorMemories:
        parsed.visitorMemories && typeof parsed.visitorMemories === 'object' ? parsed.visitorMemories : {},
      dailyAnalyticsByDate:
        parsed.dailyAnalyticsByDate && typeof parsed.dailyAnalyticsByDate === 'object'
          ? parsed.dailyAnalyticsByDate
          : {},
      dailyGrowthIdeas: Array.isArray(parsed.dailyGrowthIdeas) ? parsed.dailyGrowthIdeas : [],
      leads: Array.isArray(parsed.leads) ? parsed.leads : [],
      dailyReports: Array.isArray(parsed.dailyReports) ? parsed.dailyReports : [],
      ownerMemoryNotes: [OWNER_STANDING_RULE, ...customNotes].slice(0, 15),
      ownerEscalations: Array.isArray(parsed.ownerEscalations) ? parsed.ownerEscalations.slice(0, 200) : [],
      ownerProfile: {
        ownerName: String(rawProfile.ownerName || ''),
        ownerEmail: getDesignatedOwnerEmail({ ownerProfile: rawProfile } as SunaiOperationalStore),
        photoUrl: typeof rawProfile.photoUrl === 'string' && rawProfile.photoUrl ? rawProfile.photoUrl : '',
        ownerPhone: String(rawProfile.ownerPhone || ''),
        jazzCashNumber: String(rawProfile.jazzCashNumber || legacyJazzNum || ''),
        jazzCashAccountName: String(cleanJazzTitle || ''),
        easypaisaNumber: String(rawProfile.easypaisaNumber || ''),
        easypaisaAccountName: String(rawProfile.easypaisaAccountName || ''),
        bankName: String(rawProfile.bankName || ''),
        bankAccountTitle: String(rawProfile.bankAccountTitle || ''),
        bankAccountNumber: String(rawProfile.bankAccountNumber || ''),
        whatsappNumber: String(rawProfile.whatsappNumber || ''),
        ownerDescription: String(rawProfile.ownerDescription || ''),
      },
    };

    const synced = syncDailyAutomatedCatalog(store, false);
    const notesNeedRefresh = loadedNotes.some((n) => /sunai\.com/i.test(String(n)));
    if (!parsed.sessionSecret || synced || notesNeedRefresh) {
      fs.writeFileSync(STORE_FILE, JSON.stringify(store));
    }
    return store;
  } catch {
    syncDailyAutomatedCatalog(defaultStore, true);
    return defaultStore;
  }
}

function saveOperationalStore(store: SunaiOperationalStore): void {
  fs.writeFileSync(STORE_FILE, JSON.stringify(store));
}

function emptyProfitLedger(): OwnerProfitLedger {
  return {
    totalProfitRs: 0,
    totalProfitUsd: 0,
    total15ProfitRs: 0,
    productProfit15Rs: 0,
    jobProfit15Rs: 0,
    totalSalesCount: 0,
    totalSalesRevenueRs: 0,
    totalJobApplicationsCount: 0,
    dailyIncomeByDate: {},
    entries: [],
    updatedAt: new Date().toISOString(),
  };
}

function recomputeProfitLedgerTotals(ledger: OwnerProfitLedger): OwnerProfitLedger {
  const buckets: Record<string, DailyIncomeBucket> = {};
  let totalProfitRs = 0;
  let total15ProfitRs = 0;
  let productProfit15Rs = 0;
  let jobProfit15Rs = 0;
  let totalSalesCount = 0;
  let totalSalesRevenueRs = 0;
  let totalJobApplicationsCount = 0;

  for (const e of ledger.entries) {
    const dateKey = String(e.date || e.createdAt || '').slice(0, 10) || todayDateStr();
    if (!buckets[dateKey]) {
      buckets[dateKey] = {
        date: dateKey,
        incomeRs: 0,
        productProfit15Rs: 0,
        jobProfit15Rs: 0,
        profit15Rs: 0,
        salesCount: 0,
        jobApplicationsCount: 0,
      };
    }
    const gross = Math.max(0, Number(e.grossRs) || 0);
    const p15 = Math.max(0, Number(e.profit15Rs) || 0);
    if (e.kind === 'order') {
      totalProfitRs += gross;
      totalSalesCount += 1;
      totalSalesRevenueRs += gross;
      productProfit15Rs += p15;
      buckets[dateKey].incomeRs += gross;
      buckets[dateKey].salesCount += 1;
      buckets[dateKey].productProfit15Rs += p15;
    } else {
      totalJobApplicationsCount += 1;
      jobProfit15Rs += p15;
      buckets[dateKey].jobApplicationsCount += 1;
      buckets[dateKey].jobProfit15Rs += p15;
    }
    total15ProfitRs += p15;
    buckets[dateKey].profit15Rs += p15;
  }

  ledger.totalProfitRs = Math.round(totalProfitRs);
  ledger.totalProfitUsd = Number((totalProfitRs / 278).toFixed(2));
  ledger.total15ProfitRs = Math.round(total15ProfitRs);
  ledger.productProfit15Rs = Math.round(productProfit15Rs);
  ledger.jobProfit15Rs = Math.round(jobProfit15Rs);
  ledger.totalSalesCount = totalSalesCount;
  ledger.totalSalesRevenueRs = Math.round(totalSalesRevenueRs);
  ledger.totalJobApplicationsCount = totalJobApplicationsCount;
  ledger.dailyIncomeByDate = buckets;
  ledger.updatedAt = new Date().toISOString();
  return ledger;
}

function loadProfitLedger(): OwnerProfitLedger {
  try {
    if (!fs.existsSync(PROFIT_LEDGER_FILE)) {
      const fresh = emptyProfitLedger();
      fs.writeFileSync(PROFIT_LEDGER_FILE, JSON.stringify(fresh));
      return fresh;
    }
    const parsed = JSON.parse(fs.readFileSync(PROFIT_LEDGER_FILE, 'utf8')) as Partial<OwnerProfitLedger>;
    const ledger: OwnerProfitLedger = {
      ...emptyProfitLedger(),
      ...parsed,
      entries: Array.isArray(parsed.entries) ? parsed.entries : [],
    };
    return recomputeProfitLedgerTotals(ledger);
  } catch {
    return emptyProfitLedger();
  }
}

function saveProfitLedger(ledger: OwnerProfitLedger): void {
  fs.writeFileSync(PROFIT_LEDGER_FILE, JSON.stringify(recomputeProfitLedgerTotals(ledger)));
}

function isOrderProfitVerified(order: Pick<StoredOrder, 'paymentVerified' | 'status'>): boolean {
  return Boolean(order.paymentVerified) && order.status !== 'Pending Proof' && order.status !== 'Rejected';
}

function recordProfitLedgerOrder(order: StoredOrder): void {
  if (!isOrderProfitVerified(order)) return;
  const ledger = loadProfitLedger();
  const refId = `order:${order.id}`;
  if (ledger.entries.some((e) => e.refId === refId)) return;
  const rate = FX_TO_USD[order.currency] ?? 1;
  const grossRs = Math.round((Number(order.ownerProfit) || 0) * rate * 278);
  const baseRs = Math.round((Number(order.baseAmount) || Math.round((Number(order.price) || 0) / 1.15)) * rate * 278);
  const profit15Rs = Math.round(
    (Number(order.profit15Amount) || Math.max(0, Number(order.price || 0) - Number(order.baseAmount || 0))) *
      rate *
      278
  );
  ledger.entries.unshift({
    id: `pl_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
    date: String(order.createdAt || '').slice(0, 10) || todayDateStr(),
    kind: 'order',
    refId,
    title: order.title,
    customerName: order.buyerName || 'Customer',
    paymentMethod: order.paymentMethod || 'Cash on Delivery',
    currency: order.currency || 'PKR',
    baseRs,
    grossRs,
    profit15Rs,
    createdAt: order.createdAt || new Date().toISOString(),
  });
  if (ledger.entries.length > 500) ledger.entries = ledger.entries.slice(0, 500);
  saveProfitLedger(ledger);
}

function recordProfitLedgerJobApp(app: StoredJobApplication): void {
  const ledger = loadProfitLedger();
  const refId = `jobapp:${app.id}`;
  if (ledger.entries.some((e) => e.refId === refId)) return;
  ledger.entries.unshift({
    id: `pl_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
    date: String(app.createdAt || '').slice(0, 10) || todayDateStr(),
    kind: 'job_application',
    refId,
    title: `${app.jobTitle} (${app.city})`,
    customerName: app.applicantName || 'Applicant',
    paymentMethod: 'One-Time 15% Employer Fee',
    currency: 'PKR',
    baseRs: 0,
    grossRs: 0,
    profit15Rs: Math.round(Number(app.commission15PKR) || 0),
    createdAt: app.createdAt || new Date().toISOString(),
  });
  if (ledger.entries.length > 500) ledger.entries = ledger.entries.slice(0, 500);
  saveProfitLedger(ledger);
}

function reconcileProfitLedgerFromStore(store: SunaiOperationalStore): OwnerProfitLedger {
  const ledger = loadProfitLedger();
  const orderByRef = new Map(store.orders.map((o) => [`order:${o.id}`, o]));
  let changed = false;

  const prunedEntries = ledger.entries.filter((e) => {
    if (e.kind !== 'order') return true;
    const matchedOrder = orderByRef.get(e.refId);
    if (!matchedOrder) return true;
    return isOrderProfitVerified(matchedOrder);
  });
  if (prunedEntries.length !== ledger.entries.length) {
    ledger.entries = prunedEntries;
    changed = true;
  }

  const existingByRef = new Map(ledger.entries.map((e) => [e.refId, e]));

  for (const order of store.orders) {
    if (!isOrderProfitVerified(order)) continue;
    const refId = `order:${order.id}`;
    const existing = existingByRef.get(refId);
    if (!existing) {
      const rate = FX_TO_USD[order.currency] ?? 1;
      const grossRs = Math.round((Number(order.ownerProfit) || 0) * rate * 278);
      const baseRs = Math.round((Number(order.baseAmount) || Math.round((Number(order.price) || 0) / 1.15)) * rate * 278);
      const profit15Rs = Math.round(
        (Number(order.profit15Amount) || Math.round((Number(order.price) || 0) * 0.15)) * rate * 278
      );
      const item: OwnerProfitLedgerEntry = {
        id: `pl_${order.id}`,
        date: String(order.createdAt || '').slice(0, 10) || todayDateStr(),
        kind: 'order',
        refId,
        title: order.title,
        customerName: order.buyerName || 'Customer',
        paymentMethod: order.paymentMethod || 'Cash on Delivery',
        currency: order.currency || 'PKR',
        baseRs,
        grossRs,
        profit15Rs,
        createdAt: order.createdAt || new Date().toISOString(),
      };
      ledger.entries.push(item);
      existingByRef.set(refId, item);
      changed = true;
    } else if (!existing.customerName || !existing.paymentMethod) {
      existing.customerName = order.buyerName || 'Customer';
      existing.paymentMethod = order.paymentMethod || 'Cash on Delivery';
      changed = true;
    }
  }

  for (const app of store.jobApplications) {
    const refId = `jobapp:${app.id}`;
    const existing = existingByRef.get(refId);
    if (!existing) {
      const item: OwnerProfitLedgerEntry = {
        id: `pl_${app.id}`,
        date: String(app.createdAt || '').slice(0, 10) || todayDateStr(),
        kind: 'job_application',
        refId,
        title: `${app.jobTitle} (${app.city})`,
        customerName: app.applicantName || 'Applicant',
        paymentMethod: 'One-Time 15% Employer Fee',
        currency: 'PKR',
        baseRs: 0,
        grossRs: 0,
        profit15Rs: Math.round(Number(app.commission15PKR) || 0),
        createdAt: app.createdAt || new Date().toISOString(),
      };
      ledger.entries.push(item);
      existingByRef.set(refId, item);
      changed = true;
    } else if (!existing.customerName) {
      existing.customerName = app.applicantName || 'Applicant';
      existing.paymentMethod = 'One-Time 15% Employer Fee';
      changed = true;
    }
  }

  if (changed) {
    ledger.entries.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    ledger.entries = ledger.entries.slice(0, 500);
    saveProfitLedger(ledger);
  }
  return ledger;
}

function buildOwnerProfitVaultView(store: SunaiOperationalStore) {
  const ledger = reconcileProfitLedgerFromStore(store);
  const today = todayDateStr();
  const todayBucket = ledger.dailyIncomeByDate[today] || {
    date: today,
    incomeRs: 0,
    productProfit15Rs: 0,
    jobProfit15Rs: 0,
    profit15Rs: 0,
    salesCount: 0,
    jobApplicationsCount: 0,
  };

  const dailyBreakdown = Object.values(ledger.dailyIncomeByDate)
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, 60)
    .map((b) => ({
      date: b.date,
      salesCount: b.salesCount,
      jobApplicationsCount: b.jobApplicationsCount,
      grossSalesPKR: Math.round(b.incomeRs),
      productProfit15PKR: Math.round(b.productProfit15Rs),
      jobProfit15PKR: Math.round(b.jobProfit15Rs),
      profit15PKR: Math.round(b.profit15Rs),
      profit15USD: Number((b.profit15Rs / 278).toFixed(2)),
    }));

  const recentEntries = ledger.entries.slice(0, 50).map((e) => ({
    id: e.id,
    sourceType: e.kind,
    referenceId: e.refId,
    title: e.title,
    customerName: e.customerName || (e.kind === 'order' ? 'Customer' : 'Applicant'),
    grossAmountPKR: Math.round(e.grossRs || 0),
    baseAmountPKR: Math.round(e.baseRs ?? Math.max(0, (e.grossRs || 0) - (e.profit15Rs || 0))),
    profit15PKR: Math.round(e.profit15Rs || 0),
    profit15USD: Number(((e.profit15Rs || 0) / 278).toFixed(2)),
    currency: e.currency || 'PKR',
    paymentMethod: e.paymentMethod || (e.kind === 'order' ? 'Order Payment' : 'One-Time 15% Fee'),
    date: e.date,
    createdAt: e.createdAt,
  }));

  return {
    updatedAt: ledger.updatedAt,
    totalSalesCount: ledger.totalSalesCount,
    totalJobApplicationsCount: ledger.totalJobApplicationsCount,
    totalGrossSalesPKR: Math.round(ledger.totalSalesRevenueRs),
    totalGrossSalesUSD: Number((ledger.totalSalesRevenueRs / 278).toFixed(2)),
    totalProfit15PKR: Math.round(ledger.total15ProfitRs),
    totalProfit15USD: Number((ledger.total15ProfitRs / 278).toFixed(2)),
    productProfit15PKR: Math.round(ledger.productProfit15Rs),
    productProfit15USD: Number((ledger.productProfit15Rs / 278).toFixed(2)),
    jobProfit15PKR: Math.round(ledger.jobProfit15Rs),
    jobProfit15USD: Number((ledger.jobProfit15Rs / 278).toFixed(2)),
    todayDate: today,
    todaySalesCount: todayBucket.salesCount,
    todayJobApplicationsCount: todayBucket.jobApplicationsCount,
    todayIncomePKR: Math.round(todayBucket.incomeRs),
    todayIncomeUSD: Number((todayBucket.incomeRs / 278).toFixed(2)),
    todayProductProfit15PKR: Math.round(todayBucket.productProfit15Rs),
    todayJobProfit15PKR: Math.round(todayBucket.jobProfit15Rs),
    today15ProfitPKR: Math.round(todayBucket.profit15Rs),
    today15ProfitUSD: Number((todayBucket.profit15Rs / 278).toFixed(2)),
    dailyBreakdown,
    recentEntries,
  };
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPasswordHash(password: string, storedHash: string): boolean {
  const [salt, original] = storedHash.split(':');
  if (!salt || !original) return false;
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  const a = Buffer.from(derived, 'hex');
  const b = Buffer.from(original, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const DEFAULT_OWNER_EMAIL = 'fitratmanzoor21@gmail.com';

function getDesignatedOwnerEmail(_store?: SunaiOperationalStore): string {
  const envEmail = normalizeEmail(process.env.OWNER_EMAIL || '');
  if (envEmail && isValidEmail(envEmail)) return envEmail;
  return DEFAULT_OWNER_EMAIL;
}

function matchesOwnerEmail(emailInput: string, store: SunaiOperationalStore): boolean {
  const clean = normalizeEmail(emailInput);
  if (!clean) return false;
  return clean === getDesignatedOwnerEmail(store);
}

function isOwnerPasswordConfigured(store: SunaiOperationalStore): boolean {
  const envPw = (process.env.OWNER_PASSWORD || '').trim();
  const hasStoredHash = Boolean(store.authPasswords?.ownerHash);
  return Boolean(envPw || hasStoredHash);
}

function matchesOwnerPassword(password: string, store: SunaiOperationalStore): boolean {
  if (!password) return false;
  if (store.authPasswords?.ownerHash && verifyPasswordHash(password, store.authPasswords.ownerHash)) {
    return true;
  }
  const envPw = (process.env.OWNER_PASSWORD || '').trim();
  if (envPw) {
    const a = Buffer.from(password, 'utf8');
    const b = Buffer.from(envPw, 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  return false;
}

function getClientLockKey(req: express.Request): string {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || req.ip || 'global_client';
}

function checkOwnerLockout(req: express.Request): { locked: boolean; remainingSeconds: number } {
  const key = getClientLockKey(req);
  const entry = ownerAttemptLocks.get(key);
  if (!entry) return { locked: false, remainingSeconds: 0 };
  if (entry.lockedUntilMs > Date.now()) {
    return {
      locked: true,
      remainingSeconds: Math.max(1, Math.ceil((entry.lockedUntilMs - Date.now()) / 1000)),
    };
  }
  if (entry.lockedUntilMs > 0 && entry.lockedUntilMs <= Date.now()) {
    ownerAttemptLocks.delete(key);
  }
  return { locked: false, remainingSeconds: 0 };
}

function recordOwnerFailure(req: express.Request): { lockedNow: boolean; attemptsLeft: number; remainingSeconds: number } {
  const key = getClientLockKey(req);
  const current = ownerAttemptLocks.get(key) || { failures: 0, lockedUntilMs: 0 };
  const nextFailures = current.failures + 1;
  if (nextFailures >= MAX_OWNER_ATTEMPTS) {
    const lockedUntilMs = Date.now() + LOCKOUT_DURATION_MS;
    ownerAttemptLocks.set(key, { failures: nextFailures, lockedUntilMs });
    return {
      lockedNow: true,
      attemptsLeft: 0,
      remainingSeconds: Math.ceil(LOCKOUT_DURATION_MS / 1000),
    };
  }
  ownerAttemptLocks.set(key, { failures: nextFailures, lockedUntilMs: 0 });
  return {
    lockedNow: false,
    attemptsLeft: MAX_OWNER_ATTEMPTS - nextFailures,
    remainingSeconds: 0,
  };
}

function clearOwnerFailures(req: express.Request): void {
  ownerAttemptLocks.delete(getClientLockKey(req));
}

function getSigningSecret(store: SunaiOperationalStore): string {
  return (process.env.SESSION_SECRET || '').trim() || store.sessionSecret;
}

function signAccessToken(
  role: AccessRole,
  store: SunaiOperationalStore,
  customerId?: string,
  nickname?: string
): string {
  const accessLevel: AccessLevel = role === 'owner' ? 'BIG_ABC' : 'SMALL_ABC';
  const exp = Date.now() + 14 * 24 * 60 * 60 * 1000;
  const payload = Buffer.from(
    JSON.stringify({
      role,
      accessLevel,
      customerId: role === 'customer' ? customerId || null : null,
      nickname: role === 'customer' ? nickname || null : 'Owner Desk',
      exp,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret(store)).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAccessToken(
  token: string,
  store: SunaiOperationalStore
): { role: AccessRole; accessLevel: AccessLevel; customerId?: string; nickname?: string } | null {
  try {
    const parts = String(token || '').trim().split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', getSigningSecret(store))
      .update(payload)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: AccessRole;
      accessLevel?: AccessLevel;
      customerId?: string | null;
      nickname?: string | null;
      exp?: number;
    };
    if ((decoded.role !== 'owner' && decoded.role !== 'customer') || Number(decoded.exp) <= Date.now()) {
      return null;
    }
    if (decoded.role === 'customer' && decoded.customerId) {
      const cred = store.customerCredentials.find((c) => c.id === decoded.customerId);
      if (!cred) return null;
      return {
        role: 'customer',
        accessLevel: 'SMALL_ABC',
        customerId: cred.id,
        nickname: cred.nickname,
      };
    }
    return {
      role: decoded.role,
      accessLevel: decoded.role === 'owner' ? 'BIG_ABC' : 'SMALL_ABC',
      customerId: decoded.customerId || undefined,
      nickname: decoded.nickname || undefined,
    };
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function checkCustomerAuthRateLimit(req: express.Request, scope: string, maxRequests = 20): boolean {
  const key = `${scope}:${getClientLockKey(req)}`;
  const now = Date.now();
  const current = customerAuthRateLimits.get(key);
  if (!current || current.resetAtMs <= now) {
    customerAuthRateLimits.set(key, { count: 1, resetAtMs: now + 60 * 1000 });
    return true;
  }
  if (current.count >= maxRequests) {
    return false;
  }
  current.count += 1;
  return true;
}

function isTrustedCookieOrigin(req: express.Request): boolean {
  const secFetchSite = String(req.headers['sec-fetch-site'] || '').trim().toLowerCase();
  if (secFetchSite === 'cross-site') return false;
  const origin = String(req.headers.origin || '').trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim();
  if (origin) {
    try {
      const originHost = new URL(origin).host;
      return Boolean(host && originHost === host);
    } catch {
      return false;
    }
  }
  const referer = String(req.headers.referer || '').trim();
  if (referer) {
    try {
      const refHost = new URL(referer).host;
      return Boolean(host && refHost === host);
    } catch {
      return false;
    }
  }
  return secFetchSite === 'same-origin' || secFetchSite === 'same-site' || secFetchSite === 'none' || !secFetchSite;
}

function extractAccessSession(
  req: express.Request,
  store: SunaiOperationalStore
): { role: AccessRole; accessLevel: AccessLevel; customerId?: string; nickname?: string; token: string } | null {
  const authHeader = String(req.headers.authorization || '').trim();
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (bearer) {
    const verified = verifyAccessToken(bearer, store);
    if (verified) return { ...verified, token: bearer };
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[ACCESS_COOKIE_NAME] || '';
  if (cookieToken) {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase()) && !isTrustedCookieOrigin(req)) {
      return null;
    }
    const verified = verifyAccessToken(cookieToken, store);
    if (verified) return { ...verified, token: cookieToken };
  }
  return null;
}

function isRequestHttps(req: express.Request): boolean {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  return req.secure || proto === 'https' || process.env.NODE_ENV === 'production';
}

function setAccessCookie(req: express.Request, res: express.Response, token: string): void {
  const secureCtx = isRequestHttps(req);
  const parts = [
    `${ACCESS_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    secureCtx ? 'SameSite=None' : 'SameSite=Lax',
    `Max-Age=${14 * 24 * 60 * 60}`,
  ];
  if (secureCtx) {
    parts.push('Secure');
    parts.push('Partitioned');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearAccessCookie(req: express.Request, res: express.Response): void {
  const secureCtx = isRequestHttps(req);
  const parts = [
    `${ACCESS_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    secureCtx ? 'SameSite=None' : 'SameSite=Lax',
    'Max-Age=0',
  ];
  if (secureCtx) {
    parts.push('Secure');
    parts.push('Partitioned');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

const pendingSensitiveChatActions = new Map<string, { action: string; expiresAt: number }>();

const SENSITIVE_CHAT_COMMAND_REGEX =
  /\b(delete\s*(my|the|this|all|entire)?\s*(website|site|app|store|data|orders|chat|chats|everything)|wipe\s*(website|site|all|data|everything)|destroy\s*(website|site|app|everything)|erase\s*(website|site|all|data)|drop\s*(database|website|site)|shut\s*down\s*(website|site)|remove\s*(my|the|all|entire)\s*(website|site|data)|reset\s*(my|the|all|entire)\s*(website|site|data)|make\s*(a\s*)?big\s*change|change\s*owner\s*password|unlock\s*owner\s*mode|(?:change|edit|modify|update|reprogram)\s*(?:the\s*|my\s*|this\s*)?(?:website|site|app|code|page|settings|price)|website\s*(?:edit|change|changing))\b/i;

function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey.trim()).digest('hex');
}

function verifyOwnerApiKeyHeader(req: express.Request, store: SunaiOperationalStore): StoredApiKey | null {
  const headerKey = String(req.headers['x-api-key'] || '').trim();
  const authHeader = String(req.headers.authorization || '').trim();
  const bearerKey = authHeader.startsWith('Bearer sunai_live_') ? authHeader.slice(7).trim() : '';
  const candidate = headerKey || bearerKey;
  if (!candidate || !candidate.startsWith('sunai_live_')) return null;

  const candidateHash = hashApiKey(candidate);
  const candidateBuf = Buffer.from(candidateHash, 'hex');
  for (const k of store.apiKeys) {
    if (!k.active || !k.keyHash) continue;
    const storedBuf = Buffer.from(k.keyHash, 'hex');
    if (storedBuf.length === candidateBuf.length && crypto.timingSafeEqual(storedBuf, candidateBuf)) {
      k.lastUsedAt = new Date().toISOString();
      return k;
    }
  }
  return null;
}

const INVALID_TXN_REGEX =
  /^(free|test|demo|none|null|na|n\/a|nil|zero|fake|sample|0+|1234|12345|abcd)$/i;

function isValidPaidReference(txnId: string): boolean {
  const clean = txnId.trim();
  if (clean.length < 5) return false;
  if (INVALID_TXN_REGEX.test(clean)) return false;
  return true;
}

function buildWorksChecklist(store: SunaiOperationalStore): string[] {
  const hasJazzCash = Boolean(store.ownerProfile.jazzCashNumber.trim());
  const hasEasypaisa = Boolean(store.ownerProfile.easypaisaNumber.trim());
  const hasBank = Boolean(store.ownerProfile.bankAccountNumber.trim());
  const activeApiKeys = store.apiKeys.filter((k) => k.active).length;
  const hasAiKey = hasConfiguredGeminiKey();
  const ownerConfigured = isOwnerPasswordConfigured(store);
  const totalRealJobs = store.ownerJobs.filter((j) => j && j.active !== false).length;
  const totalRealProds = store.ownerProducts.filter((p) => p && p.active !== false).length;

  return [
    `1. Private Owner Profile & Password Lock (${store.customerCredentials.length} Registered Customer(s)) — ${ownerConfigured ? 'DONE' : 'NOT DONE'}`,
    '2. Corporate Business File Packages (3L / 5L / 10L · Unlocks Only After TID Verify) — DONE',
    '3. Professional Resume Maker (500 PKR · Unlocks Only After TID Verify) & Instant CV Check — DONE',
    '4. Urdu + English Interview Prep Kit & 4 Career Courses (Account-Locked Until TID Verify) — DONE',
    `5. Shop Catalog Mode (${totalRealProds > 0 ? `${totalRealProds} active` : 'Removed / 0 Products per Owner Rule'}) — DONE`,
    `6. Live Real Jobs Portal (${totalRealJobs} listed · High Salary Global) — ${totalRealJobs > 0 ? 'DONE' : 'READY'}`,
    `7. Official App Link Active (${PRIMARY_APP_URL}) — DONE`,
    `8. Owner-Only Payout Accounts (JazzCash / Easypaisa / Bank) — ${hasJazzCash || hasEasypaisa || hasBank ? 'DONE' : 'READY'}`,
    `9. Sania AI Owner Mode & API Key Manager (${activeApiKeys} Active Key(s)) — ${hasAiKey ? 'DONE' : 'READY'}`,
  ];
}

function detectServiceInterest(msg: string): string | null {
  const low = msg.toLowerCase();
  if (/\b(cv\s*check|check\s*cv|fix\s*cv|mistake)\b/i.test(low)) return 'CV Check & Auto-Fix';
  if (/\b(resume)\b/i.test(low)) return 'Resume Making (500 PKR)';
  if (/(business\s*file|company\s*file|company\s*profile|3\s*lakh|5\s*lakh|10\s*lakh|business\s*plan)/i.test(low)) {
    return 'Corporate Business File (3L / 5L / 10L)';
  }
  if (/\b(job|apply|salary|vacancy|hiring)\b/i.test(low)) return 'High-Salary Job Portal';
  if (/\b(shop|product|buy|order|handbag|watch|serum|earbuds)\b/i.test(low)) return 'SUN AI Shop Product';
  if (/\b(vip|5000|5,000|bundle)\b/i.test(low)) return 'VIP Executive Package (5,000 PKR)';
  if (/\b(course|training|freelanc|english|excel|marketing|2000|2,000)\b/i.test(low)) {
    return 'Skill Courses (2,000 PKR)';
  }
  if (/\b(interview|500)\b/i.test(low)) return 'Interview Preparation (500 PKR)';
  return null;
}

function upsertVisitorLeadFromChat(
  store: SunaiOperationalStore,
  params: { visitorId: string; name?: string; city?: string; message: string }
): StoredClientLead | null {
  const interest = detectServiceInterest(params.message);
  const contactMatch = params.message.match(/(?:\+?\d[\d\s-]{8,14}|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})/i)?.[0] || '';
  const existingIdx = store.leads.findIndex((l) => l.visitorId === params.visitorId);
  if (!interest && !contactMatch && existingIdx === -1) return null;

  const nowIso = new Date().toISOString();
  if (existingIdx >= 0) {
    const prev = store.leads[existingIdx];
    const updated: StoredClientLead = {
      ...prev,
      name: params.name || prev.name,
      city: params.city || prev.city,
      contact: contactMatch || prev.contact,
      serviceInterest: interest || prev.serviceInterest,
      summary: params.message.slice(0, 220),
      stage: prev.stage === 'Converted' ? 'Converted' : contactMatch || params.message.length > 25 ? 'Warm Lead' : prev.stage,
      updatedAt: nowIso,
    };
    store.leads[existingIdx] = updated;
    return updated;
  }

  const created: StoredClientLead = {
    id: `lead_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    visitorId: params.visitorId,
    name: params.name || 'Website Customer',
    contact: contactMatch || 'In-Site Chat',
    city: params.city || 'Not shared yet',
    serviceInterest: interest || 'General Website Inquiry',
    summary: params.message.slice(0, 220),
    stage: contactMatch ? 'Warm Lead' : 'New Inquiry',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  store.leads.unshift(created);
  if (store.leads.length > 200) store.leads = store.leads.slice(0, 200);
  return created;
}

function markMatchingLeadConverted(
  store: SunaiOperationalStore,
  buyerName: string,
  buyerContact: string,
  buyerCity: string,
  serviceTitle: string
): void {
  const nowIso = new Date().toISOString();
  const cleanContact = buyerContact.replace(/\D/g, '');
  const idx = store.leads.findIndex(
    (l) =>
      (cleanContact && l.contact.replace(/\D/g, '') === cleanContact) ||
      (buyerName && l.name.toLowerCase() === buyerName.toLowerCase())
  );
  if (idx >= 0) {
    store.leads[idx] = {
      ...store.leads[idx],
      name: buyerName || store.leads[idx].name,
      contact: buyerContact || store.leads[idx].contact,
      city: buyerCity || store.leads[idx].city,
      serviceInterest: serviceTitle.slice(0, 100),
      stage: 'Converted',
      updatedAt: nowIso,
    };
  } else {
    store.leads.unshift({
      id: `lead_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      visitorId: `order_${Date.now().toString(36)}`,
      name: buyerName || 'Paid Client',
      contact: buyerContact || 'On Order Record',
      city: buyerCity || 'Pakistan',
      serviceInterest: serviceTitle.slice(0, 100),
      summary: `Confirmed Order: ${serviceTitle.slice(0, 120)}`,
      stage: 'Converted',
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    if (store.leads.length > 200) store.leads = store.leads.slice(0, 200);
  }
}

function getOrInitDailyAnalytics(store: SunaiOperationalStore, dateStr = todayDateStr()): StoredDailyAnalytics {
  if (!store.dailyAnalyticsByDate || typeof store.dailyAnalyticsByDate !== 'object') {
    store.dailyAnalyticsByDate = {};
  }
  const existing = store.dailyAnalyticsByDate[dateStr];
  if (existing) {
    return {
      date: dateStr,
      uniqueVisitorIds: Array.isArray(existing.uniqueVisitorIds) ? existing.uniqueVisitorIds : [],
      shopViews: Number(existing.shopViews) || 0,
      jobsViews: Number(existing.jobsViews) || 0,
      cvMakerUses: Number(existing.cvMakerUses) || 0,
      businessFilesViews: Number(existing.businessFilesViews) || 0,
      topicCounts: existing.topicCounts && typeof existing.topicCounts === 'object' ? existing.topicCounts : {},
    };
  }
  const fresh: StoredDailyAnalytics = {
    date: dateStr,
    uniqueVisitorIds: [],
    shopViews: 0,
    jobsViews: 0,
    cvMakerUses: 0,
    businessFilesViews: 0,
    topicCounts: {},
  };
  store.dailyAnalyticsByDate[dateStr] = fresh;
  const allKeys = Object.keys(store.dailyAnalyticsByDate).sort();
  if (allKeys.length > 45) {
    for (const k of allKeys.slice(0, allKeys.length - 45)) {
      delete store.dailyAnalyticsByDate[k];
    }
  }
  return fresh;
}

function recordDailySiteEvent(
  store: SunaiOperationalStore,
  params: {
    visitorId?: string;
    event?: 'visit' | 'shop_view' | 'jobs_view' | 'cv_maker_use' | 'business_file_view';
    topic?: string;
  }
): void {
  const today = todayDateStr();
  const bucket = getOrInitDailyAnalytics(store, today);
  const vis = String(params.visitorId || '').trim().slice(0, 64);
  if (vis && vis !== 'owner_private' && !bucket.uniqueVisitorIds.includes(vis)) {
    bucket.uniqueVisitorIds.push(vis);
    if (bucket.uniqueVisitorIds.length > 5000) {
      bucket.uniqueVisitorIds = bucket.uniqueVisitorIds.slice(-5000);
    }
  }
  if (params.event === 'shop_view') {
    bucket.shopViews += 1;
    bucket.topicCounts['Shop Products'] = (bucket.topicCounts['Shop Products'] || 0) + 1;
  } else if (params.event === 'jobs_view') {
    bucket.jobsViews += 1;
    bucket.topicCounts['High-Salary Jobs'] = (bucket.topicCounts['High-Salary Jobs'] || 0) + 1;
  } else if (params.event === 'cv_maker_use') {
    bucket.cvMakerUses += 1;
    bucket.topicCounts['CV Maker'] = (bucket.topicCounts['CV Maker'] || 0) + 1;
  } else if (params.event === 'business_file_view') {
    bucket.businessFilesViews += 1;
    bucket.topicCounts['Business Files'] = (bucket.topicCounts['Business Files'] || 0) + 1;
  }
  if (params.topic && params.topic.trim()) {
    const cleanTopic = params.topic.trim().slice(0, 60);
    bucket.topicCounts[cleanTopic] = (bucket.topicCounts[cleanTopic] || 0) + 1;
  }
  store.dailyAnalyticsByDate![today] = bucket;
}

function buildDailySiteAnalyticsView(
  store: SunaiOperationalStore,
  dateStr = todayDateStr(),
  vaultOverride?: ReturnType<typeof buildOwnerProfitVaultView>
): DailySiteAnalyticsView {
  const bucket = getOrInitDailyAnalytics(store, dateStr);
  const vault = vaultOverride || buildOwnerProfitVaultView(store);
  const todayVisitorChats = store.chats.filter(
    (c) => c.createdAt.slice(0, 10) === dateStr && c.roleMode === 'visitor' && c.sender === 'visitor'
  );
  const todayStreakVisitors = Object.values(store.streaks).filter((s) => s.lastVisitDate === dateStr).length;
  const uniqueIds = new Set<string>(bucket.uniqueVisitorIds);
  for (const c of todayVisitorChats) {
    if (c.visitorId && c.visitorId !== 'owner_private') uniqueIds.add(c.visitorId);
  }
  const visitorsToday = Math.max(uniqueIds.size, todayStreakVisitors);

  const sortedTopics = Object.entries(bucket.topicCounts || {}).sort((a, b) => b[1] - a[1]);
  let mostRequestedTopic = sortedTopics[0]?.[0] || '';
  if (!mostRequestedTopic) {
    if (bucket.jobsViews > 0 && bucket.jobsViews >= bucket.shopViews) mostRequestedTopic = 'High-Salary Jobs';
    else if (bucket.shopViews > 0) mostRequestedTopic = 'Shop Products';
    else if (bucket.cvMakerUses > 0) mostRequestedTopic = 'CV Maker';
    else if (bucket.businessFilesViews > 0) mostRequestedTopic = 'Business Files';
    else mostRequestedTopic = 'No requests recorded yet today';
  }

  const todayOrdersForDate = store.orders.filter((o) => o.createdAt.slice(0, 10) === dateStr);
  const todayOrdersCount = todayOrdersForDate.length;
  const todayVerifiedOrdersCount = todayOrdersForDate.filter((o) => isOrderProfitVerified(o)).length;
  const todayPendingOrdersCount = todayOrdersForDate.filter((o) => o.status === 'Pending Proof').length;
  const todayJobsAppliedCount = store.jobApplications.filter((a) => a.createdAt.slice(0, 10) === dateStr).length;
  const todayTotalWorkSummary = `Today's total work: ${visitorsToday} website visitor(s), ${bucket.shopViews} shop view(s), ${bucket.jobsViews} jobs view(s), ${bucket.cvMakerUses} CV Maker use(s), ${bucket.businessFilesViews} Business File view(s), ${todayOrdersCount} order(s) (${todayVerifiedOrdersCount} verified${todayPendingOrdersCount > 0 ? `, ${todayPendingOrdersCount} pending proof` : ''}), ${todayJobsAppliedCount} job application(s), Verified Earning Rs ${vault.todayIncomePKR.toLocaleString('en-US')} (15% profit Rs ${vault.today15ProfitPKR.toLocaleString('en-US')}), Top interest: ${mostRequestedTopic}.`;

  return {
    date: dateStr,
    visitorsToday,
    shopViewsToday: bucket.shopViews,
    jobsViewsToday: bucket.jobsViews,
    cvMakerUsesToday: bucket.cvMakerUses,
    businessFilesViewsToday: bucket.businessFilesViews,
    mostRequestedTopic,
    todayEarningPKR: vault.todayIncomePKR,
    todayEarningUSD: vault.todayIncomeUSD,
    today15ProfitPKR: vault.today15ProfitPKR,
    todayTotalWorkSummary,
  };
}

function compileAndRunSaniaDailyWork(store: SunaiOperationalStore, persistReport = false): StoredDailyReport {
  syncDailyAutomatedCatalog(store, false);
  const today = todayDateStr();
  const checklist = buildWorksChecklist(store);
  const worksDoneCount = checklist.filter((w) => w.endsWith('— DONE') || w.endsWith('— READY')).length;
  const worksNotDoneCount = checklist.filter((w) => w.endsWith('— NOT DONE')).length;

  const todayOrders = store.orders.filter((o) => o.createdAt.slice(0, 10) === today);
  const todayVerifiedOrders = todayOrders.filter((o) => isOrderProfitVerified(o));
  const todayPendingOrders = todayOrders.filter((o) => o.status === 'Pending Proof');
  const todayJobApps = store.jobApplications.filter((a) => a.createdAt.slice(0, 10) === today);
  const todayChats = store.chats.filter((c) => c.createdAt.slice(0, 10) === today);
  const todayVisitorChats = todayChats.filter((c) => c.roleMode === 'visitor' && c.sender === 'visitor');
  const leadsCapturedTodayCount = store.leads.filter((l) => l.createdAt.slice(0, 10) === today).length;

  const todayJobsAddedCount = store.ownerJobs.filter(
    (j) => j && j.active !== false && String(j.createdAt || '').slice(0, 10) === today
  ).length;
  const todayProductsAddedCount = store.ownerProducts.filter(
    (p) => p && p.active !== false && String(p.createdAt || '').slice(0, 10) === today
  ).length;

  const vault = buildOwnerProfitVaultView(store);
  const dailyAnalytics = buildDailySiteAnalyticsView(store, today, vault);
  const visitorsTodayCount = dailyAnalytics.visitorsToday;
  const todayProfitRs = vault.todayIncomePKR;
  const todayProfitUsd = vault.todayIncomeUSD;
  const today15PercentProfitRs = vault.today15ProfitPKR;
  const activeStreakUsersCount = Object.keys(store.streaks).length;

  const hasJazzCash = Boolean(store.ownerProfile.jazzCashNumber.trim());
  const hasEasypaisa = Boolean(store.ownerProfile.easypaisaNumber.trim());
  const hasBank = Boolean(store.ownerProfile.bankAccountNumber.trim());
  const hasWhatsApp = Boolean(store.ownerProfile.whatsappNumber.trim());

  const executedTasks: SaniaWorkTaskRun[] = [
    {
      taskName: 'Real Jobs Portal',
      status: todayJobsAddedCount > 0 ? 'Completed' : 'Active',
      detail:
        todayJobsAddedCount > 0
          ? `Today Jobs Added — Yes (${todayJobsAddedCount} real job(s) added today).`
          : 'No new job today.',
    },
    {
      taskName: 'Shop Products (+15% Owner Margin)',
      status: store.ownerProducts.filter((p) => p.active !== false).length === 0 ? 'Active' : todayProductsAddedCount > 0 ? 'Completed' : 'Active',
      detail:
        store.ownerProducts.filter((p) => p.active !== false).length === 0
          ? 'Shop left empty by Owner request (0 sample products). Add real products anytime.'
          : todayProductsAddedCount > 0
            ? `Today Products Added — Yes (${todayProductsAddedCount} real product(s) added today).`
            : `Live shop items: ${store.ownerProducts.filter((p) => p.active !== false).length} (0 added today).`,
    },
    {
      taskName: 'Owner Payout Accounts Only (JazzCash / Easypaisa / Bank / WhatsApp)',
      status: hasJazzCash || hasEasypaisa || hasBank ? 'Completed' : 'Action Needed',
      detail: `JazzCash: ${hasJazzCash ? 'Saved' : 'Empty'} · Easypaisa: ${hasEasypaisa ? 'Saved' : 'Empty'} · Bank: ${hasBank ? 'Saved' : 'Empty'} · WhatsApp: ${hasWhatsApp ? 'Saved' : 'Empty'}.`,
    },
    {
      taskName: 'Customer Accounts, Orders & Applications',
      status: 'Active',
      detail: `${store.customerCredentials.length} customer account(s), ${todayOrders.length} order(s) today (${todayVerifiedOrders.length} verified, ${todayPendingOrders.length} pending proof), ${todayJobApps.length} job application(s) today.`,
    },
  ];

  const whatIsWorking: string[] = [
    todayJobsAddedCount > 0 ? `Today New Jobs: ${todayJobsAddedCount} added.` : 'Today New Jobs: No new job today.',
    store.ownerProducts.filter((p) => p.active !== false).length === 0
      ? 'Shop Products: Empty / Paused by Owner (zero sample products).'
      : todayProductsAddedCount > 0
        ? `Today New Products: ${todayProductsAddedCount} added.`
        : `Real Shop Products Listed: ${store.ownerProducts.filter((p) => p.active !== false).length}.`,
    `Official App Link Active: ${PRIMARY_APP_URL}.`,
    'Owner Profile & 15% profit stay strictly private to Owner (counted only after TID/payment verification).',
  ];

  const blockersAndReasons: string[] = [];
  if (!isOwnerPasswordConfigured(store)) {
    blockersAndReasons.push('Owner Password has not been set yet — complete setup inside the private Owner Profile vault.');
  }
  if (!hasJazzCash && !hasEasypaisa && !hasBank) {
    blockersAndReasons.push('Save your JazzCash, Easypaisa, or Bank Account inside Owner Profile so payments go strictly to your account.');
  }
  if (!hasWhatsApp) {
    blockersAndReasons.push('Save your WhatsApp number inside Owner Profile to enable direct payment proof links.');
  }
  if (todayPendingOrders.length > 0) {
    blockersAndReasons.push(`${todayPendingOrders.length} order(s) today are in "Pending Proof" — check TID in JazzCash/Easypaisa app and click Verify TID/Payment to add 15% profit.`);
  }
  if (todayOrders.length === 0) {
    blockersAndReasons.push(`0 orders recorded today so far on ${PRIMARY_APP_URL}.`);
  }
  if (blockersAndReasons.length === 0) {
    blockersAndReasons.push('Owner payout channels, customer signup, and order tracking are active.');
  }

  const actionPlanForOwner: string[] = [
    !hasJazzCash && !hasEasypaisa && !hasBank
      ? 'Open your private Owner Profile (/owner-profile) and save your JazzCash, Easypaisa, Bank & WhatsApp details.'
      : 'Review Pending Proof orders, verify real TIDs in JazzCash/Easypaisa, and approve or reject below.',
    `Share ${PRIMARY_APP_URL} directly with buyers and job applicants.`,
  ];

  const fullReportEnglish = [
    `SUN AI — Full Report (${today})`,
    `• Verified Earning Today: Rs ${vault.todayIncomePKR.toLocaleString('en-US')} / $${vault.todayIncomeUSD.toFixed(2)} (Verified 15% Profit: Rs ${vault.today15ProfitPKR.toLocaleString('en-US')} | All-Time Verified: Rs ${vault.totalGrossSalesPKR.toLocaleString('en-US')})`,
    `• Visitors Today: ${dailyAnalytics.visitorsToday} | Shop Views: ${dailyAnalytics.shopViewsToday} | Jobs Views: ${dailyAnalytics.jobsViewsToday}`,
    `• CV Maker Uses: ${dailyAnalytics.cvMakerUsesToday} | Business File Views: ${dailyAnalytics.businessFilesViewsToday}`,
    `• Most Requested: ${dailyAnalytics.mostRequestedTopic}`,
    `• Today Orders & Job Apps: ${todayOrders.length} order(s) (${todayVerifiedOrders.length} verified, ${todayPendingOrders.length} pending proof) | ${todayJobApps.length} job application(s) | ${store.customerCredentials.length} customer(s)`,
    `• Today New Listings: ${todayJobsAddedCount > 0 ? `${todayJobsAddedCount} job(s)` : 'No new job today'} | ${todayProductsAddedCount} product(s)`,
    dailyAnalytics.todayTotalWorkSummary,
  ].join('\n');

  const report: StoredDailyReport = {
    date: today,
    generatedAt: new Date().toISOString(),
    aiBrainActive: hasConfiguredGeminiKey(),
    visitorsTodayCount,
    visitorMessagesTodayCount: todayVisitorChats.length,
    leadsCapturedTodayCount,
    todayOrdersCount: todayOrders.length,
    todayJobsAppliedCount: todayJobApps.length,
    todayJobsAddedCount,
    todayProductsAddedCount,
    todayProfitRs,
    todayProfitUsd,
    today15PercentProfitRs,
    activeStreakUsersCount,
    worksDoneCount,
    worksNotDoneCount,
    worksDeletedCount: 0,
    executedTasks,
    whatIsWorking,
    blockersAndReasons,
    actionPlanForOwner,
    fullReportEnglish,
    dailyAnalytics,
  };

  if (persistReport) {
    store.dailyReports = [report, ...store.dailyReports.filter((r) => r.date !== today)].slice(0, 30);
  }
  return report;
}

function formatPublicOrderPayload(order: StoredOrder) {
  return {
    id: order.id,
    kind: order.kind,
    itemSlug: order.itemSlug,
    title: order.title,
    buyerName: order.buyerName,
    buyerContact: order.buyerContact,
    buyerCity: order.buyerCity,
    buyerCountry: order.buyerCountry,
    baseAmount: order.baseAmount,
    price: order.price,
    currency: order.currency,
    profit15Amount: order.profit15Amount,
    paymentMethod: order.paymentMethod,
    transactionId: order.transactionId,
    paymentVerified: Boolean(order.paymentVerified),
    discountApplied: order.discountApplied,
    status: order.status,
    trackingStatus: order.trackingStatus,
    courierName: order.courierName || '',
    trackingNumber: order.trackingNumber || '',
    createdAt: order.createdAt,
  };
}

const ALL_COURSE_SLUGS = Object.keys(COURSE_PRICE_MAP) as CourseSlug[];

function resolveCourseSlugsForOrder(order: Pick<StoredOrder, 'kind' | 'itemSlug' | 'title'>): CourseSlug[] {
  if (order.kind === 'vip') {
    return [...ALL_COURSE_SLUGS];
  }
  if (order.kind !== 'course') {
    return [];
  }
  const slug = String(order.itemSlug || '').trim().toLowerCase();
  if (slug && slug in COURSE_PRICE_MAP) {
    return [slug as CourseSlug];
  }
  if (slug === 'all-courses-bundle') {
    return [...ALL_COURSE_SLUGS];
  }
  const lowTitle = String(order.title || '').toLowerCase();
  if (lowTitle.includes('english speaking')) return ['english-speaking'];
  if (lowTitle.includes('computer basics')) return ['computer-basics'];
  if (lowTitle.includes('cv making')) return ['cv-making'];
  if (lowTitle.includes('interview preparation')) return ['interview-preparation'];
  return [...ALL_COURSE_SLUGS];
}

function getCustomerCourseAccessState(store: SunaiOperationalStore, customerId?: string) {
  if (!customerId) {
    return {
      unlockedSlugs: [] as CourseSlug[],
      pendingSlugs: [] as CourseSlug[],
      ordersByCourse: [] as Array<{
        id: string;
        title: string;
        itemSlug?: string;
        status: StoredOrder['status'];
        paymentVerified: boolean;
        paymentMethod: string;
        transactionId: string;
        price: number;
        createdAt: string;
      }>,
    };
  }
  const unlockedSet = new Set<CourseSlug>();
  const pendingSet = new Set<CourseSlug>();
  const ordersByCourse: Array<{
    id: string;
    title: string;
    itemSlug?: string;
    status: StoredOrder['status'];
    paymentVerified: boolean;
    paymentMethod: string;
    transactionId: string;
    price: number;
    createdAt: string;
  }> = [];

  for (const o of store.orders) {
    if (o.customerId !== customerId) continue;
    if (o.kind !== 'course' && o.kind !== 'vip') continue;
    ordersByCourse.push({
      id: o.id,
      title: o.title,
      itemSlug: o.itemSlug,
      status: o.status,
      paymentVerified: Boolean(o.paymentVerified),
      paymentMethod: o.paymentMethod,
      transactionId: o.transactionId,
      price: o.price,
      createdAt: o.createdAt,
    });
    const slugs = resolveCourseSlugsForOrder(o);
    if (isOrderProfitVerified(o)) {
      for (const s of slugs) unlockedSet.add(s);
    } else if (o.status !== 'Rejected') {
      for (const s of slugs) pendingSet.add(s);
    }
  }

  return {
    unlockedSlugs: Array.from(unlockedSet),
    pendingSlugs: Array.from(pendingSet).filter((s) => !unlockedSet.has(s)),
    ordersByCourse,
  };
}

function buildSaniaWalletAndReportPayload(
  store: SunaiOperationalStore,
  latestReport?: StoredDailyReport,
  latestOrder?: StoredOrder
) {
  const vault = buildOwnerProfitVaultView(store);
  const report = latestReport || compileAndRunSaniaDailyWork(store, false);
  const todayOrdersCount = store.orders.filter(
    (o) => o.createdAt.slice(0, 10) === vault.todayDate && isOrderProfitVerified(o)
  ).length;
  const topOrder = latestOrder || store.orders[0];
  const matchedProfitEntry = latestOrder
    ? isOrderProfitVerified(latestOrder)
      ? vault.recentEntries.find((e) => e.referenceId === `order:${latestOrder.id}`) || null
      : null
    : vault.recentEntries[0] || null;

  return {
    profitEntry: matchedProfitEntry,
    walletSummary: {
      totalOrdersCount: store.orders.length,
      totalGrossPKR: vault.totalGrossSalesPKR,
      total15ProfitPKR: vault.totalProfit15PKR,
      todayDate: vault.todayDate,
      todayOrdersCount,
      todayGrossPKR: vault.todayIncomePKR,
      today15ProfitPKR: vault.today15ProfitPKR,
      lastOrderId: topOrder?.id || '',
      lastOrderTitle: topOrder?.title || '',
    },
    dailyReport: {
      date: report.date,
      visitorsToday: report.dailyAnalytics?.visitorsToday ?? report.visitorsTodayCount,
      todayOrdersCount: report.todayOrdersCount,
      todayJobsAppliedCount: report.todayJobsAppliedCount,
      todayGrossPKR: report.todayProfitRs,
      today15ProfitPKR: report.today15PercentProfitRs,
      allTime15ProfitPKR: vault.totalProfit15PKR,
      summaryText: report.fullReportEnglish,
    },
  };
}

function createSaniaManagedOrder(
  store: SunaiOperationalStore,
  input: {
    kind?: string;
    itemSlug?: string;
    productId?: string;
    quantity?: number;
    title?: string;
    buyerName?: string;
    buyerContact?: string;
    buyerCity?: string;
    buyerCountry?: string;
    price?: number;
    currency?: string;
    paymentMethod?: string;
    transactionId?: string;
    paymentProofImage?: string;
    whatsappConfirmed?: boolean;
    awaitingPaymentCheck?: boolean;
    referralCode?: string;
    details?: string;
    deliveryAddress?: string;
    tierOrPackage?: string;
  },
  session: { role: AccessRole; customerId?: string } | null
):
  | {
      ok: true;
      order: ReturnType<typeof formatPublicOrderPayload>;
      profitEntry: ReturnType<typeof buildSaniaWalletAndReportPayload>['profitEntry'];
      walletSummary: ReturnType<typeof buildSaniaWalletAndReportPayload>['walletSummary'];
      dailyReport: ReturnType<typeof buildSaniaWalletAndReportPayload>['dailyReport'];
    }
  | { ok: false; status: number; error: string } {
  const MIN_PRICE_BY_KIND: Record<string, number> = {
    shop_product: 1,
    interview: 500,
    resume: 500,
    course: 1000,
    vip: 5000,
    business_file: 300000,
  };
  const DEFAULT_SERVICE_INFO: Record<string, { title: string; price: number }> = {
    interview: { title: 'Interview Preparation Kit (Urdu + English)', price: 500 },
    resume: { title: 'Professional ATS Resume (500 PKR)', price: 500 },
    course: { title: 'SUN AI Career Courses (All 4 Courses Bundle)', price: 2000 },
    vip: { title: 'SUN AI VIP Executive Package (Complete Bundle)', price: 5000 },
    business_file: { title: 'BUSINESS FILE (3 Lakh / 1-Year Plan)', price: 300000 },
  };

  const rawKind = String(input.kind || '').trim().toLowerCase();
  if (!(rawKind in MIN_PRICE_BY_KIND)) {
    return { ok: false, status: 400, error: 'Valid paid service category is required.' };
  }
  const kind = rawKind as StoredOrder['kind'];

  if (kind === 'course' && (!session || (session.role !== 'customer' && session.role !== 'owner'))) {
    return {
      ok: false,
      status: 401,
      error: 'Please login to your SUN AI Customer account before purchasing a course so access unlocks strictly for your account after verification.',
    };
  }

  let title = String(input.title || '').trim().slice(0, 160);
  let rawPrice = Number(input.price) || 0;
  let currency = String(input.currency || 'PKR').trim().slice(0, 8) || 'PKR';
  let itemSlug = String(input.itemSlug || '').trim().toLowerCase().slice(0, 64);
  let matchedProduct: StoredOwnerProduct | undefined;

  if (kind === 'shop_product') {
    const activeProducts = store.ownerProducts.filter((p) => p && p.active !== false);
    if (activeProducts.length === 0) {
      return {
        ok: false,
        status: 400,
        error: 'Shop Products section currently has 0 active products. Please order one of our Career Courses, Interview Kit, Resume, or Business File services instead.',
      };
    }
    matchedProduct = input.productId
      ? activeProducts.find((p) => p.id === input.productId)
      : activeProducts.find((p) => title && p.title.toLowerCase().includes(title.toLowerCase()));
    if (matchedProduct) {
      const qty = Math.max(1, Number(input.quantity) || 1);
      title = title || `${matchedProduct.title}${qty > 1 ? ` × ${qty}` : ''}`;
      rawPrice = rawPrice > 0 ? rawPrice : matchedProduct.price * qty;
      currency = matchedProduct.currency || currency;
    }
  } else if (kind === 'business_file') {
    const tierHint = `${input.tierOrPackage || ''} ${title}`.toLowerCase();
    if (/10\s*l|1000000|1,000,000|5[\s-]*year|vip/.test(tierHint)) {
      rawPrice = Math.max(rawPrice, 1000000);
      title = title || 'BUSINESS FILE (10 Lakh / 5-Year VIP Plan)';
    } else if (/5\s*l|500000|500,000|3[\s-]*year/.test(tierHint)) {
      rawPrice = Math.max(rawPrice, 500000);
      title = title || 'BUSINESS FILE (5 Lakh / 3-Year Plan)';
    } else {
      rawPrice = Math.max(rawPrice, 300000);
      title = title || 'BUSINESS FILE (3 Lakh / 1-Year Plan)';
    }
  } else if (kind === 'course') {
    const lowCourseHint = `${itemSlug} ${title}`.toLowerCase();
    if (!itemSlug) {
      if (lowCourseHint.includes('english')) itemSlug = 'english-speaking';
      else if (lowCourseHint.includes('computer')) itemSlug = 'computer-basics';
      else if (lowCourseHint.includes('cv')) itemSlug = 'cv-making';
      else if (lowCourseHint.includes('interview')) itemSlug = 'interview-preparation';
      else itemSlug = 'all-courses-bundle';
    }
    if (itemSlug in COURSE_PRICE_MAP) {
      const courseMeta = COURSE_PRICE_MAP[itemSlug as CourseSlug];
      title = title || courseMeta.title;
      rawPrice = courseMeta.pricePKR;
    } else {
      itemSlug = 'all-courses-bundle';
      const def = DEFAULT_SERVICE_INFO.course;
      title = title || def.title;
      rawPrice = Math.max(rawPrice, def.price);
    }
  } else if (kind in DEFAULT_SERVICE_INFO) {
    const def = DEFAULT_SERVICE_INFO[kind];
    if (!title) title = def.title;
    if (rawPrice < def.price) rawPrice = def.price;
  }

  if (!title || rawPrice < MIN_PRICE_BY_KIND[kind]) {
    return {
      ok: false,
      status: 400,
      error: 'Valid service payment amount is required. Free orders are not allowed.',
    };
  }

  const buyerName = String(input.buyerName || '').trim().slice(0, 80);
  const buyerContact = String(input.buyerContact || '').trim().slice(0, 120);
  const buyerCity = String(input.buyerCity || '').trim().slice(0, 80) || 'Pakistan';
  const buyerCountry = String(input.buyerCountry || 'Pakistan').trim().slice(0, 60) || 'Pakistan';
  if (!buyerName || cleanPhoneDigits(buyerContact).length < 7) {
    return {
      ok: false,
      status: 400,
      error: 'Customer Full Name and valid phone number (at least 7 digits) are required.',
    };
  }

  const isDigitalItem = kind === 'course' || kind === 'vip' || kind === 'business_file' || kind === 'resume';
  const rawPay = String(input.paymentMethod || (isDigitalItem ? 'JazzCash' : 'Cash on Delivery')).trim().slice(0, 40);
  const paymentMethod = /jazz/i.test(rawPay)
    ? 'JazzCash'
    : /easy/i.test(rawPay)
      ? 'Easypaisa'
      : /bank/i.test(rawPay)
        ? 'Bank Transfer'
        : isDigitalItem
          ? 'JazzCash'
          : 'Cash on Delivery';

  const rawTransactionId = String(input.transactionId || '').trim().slice(0, 80);
  const paymentProofImage = sanitizeUploadedImageInput(input.paymentProofImage);
  const whatsappConfirmed = Boolean(input.whatsappConfirmed);
  const referralCodeInput = String(input.referralCode || '').trim().toUpperCase().slice(0, 20);
  const cleanAddress = String(input.deliveryAddress || '').trim().slice(0, 240);
  const rawDetails = String(input.details || '').trim().slice(0, 300);
  const details = cleanAddress
    ? `Address: ${cleanAddress}${rawDetails ? ` | ${rawDetails}` : ''}`.slice(0, 500)
    : rawDetails;

  const isPrepaidMethod = /^(jazzcash|easypaisa|bank)/i.test(paymentMethod);
  const isCodMethod = !isDigitalItem && /^cash on delivery$/i.test(paymentMethod);
  if ((isPrepaidMethod || isDigitalItem) && !paymentProofImage && !isValidPaidReference(rawTransactionId)) {
    return {
      ok: false,
      status: 400,
      error: 'For JazzCash, Easypaisa, or Bank Transfer, upload payment screenshot or enter your Transaction ID.',
    };
  }

  const transactionId =
    rawTransactionId ||
    (paymentProofImage
      ? `PROOF-${Date.now().toString(36).toUpperCase()}`
      : isCodMethod
        ? `COD-${Date.now().toString(36).toUpperCase()}`
        : '');

  if (!isPrepaidMethod && !isCodMethod && !isValidPaidReference(transactionId)) {
    return { ok: false, status: 400, error: 'Please provide a valid order reference.' };
  }

  const validReferral =
    referralCodeInput === 'SUNAI5' ||
    store.customerCredentials.some((c) => c.referralCode === referralCodeInput);
  const discountApplied = validReferral ? Math.round(rawPrice * 0.05) : 0;
  const finalChargedPrice = Math.max(1, rawPrice - discountApplied);

  let baseAmount = Math.round(finalChargedPrice / 1.15);
  let profit15Amount = finalChargedPrice - baseAmount;
  if (kind === 'shop_product' && matchedProduct) {
    const qty = Math.max(1, Number(input.quantity) || 1);
    baseAmount = matchedProduct.basePrice * qty;
    profit15Amount = Math.max(Math.round(finalChargedPrice * 0.15), finalChargedPrice - baseAmount);
  }

  const orderStatus: StoredOrder['status'] =
    isPrepaidMethod || isDigitalItem || input.awaitingPaymentCheck ? 'Pending Proof' : 'In progress';

  const order: StoredOrder = {
    id: `ORD${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
    kind,
    ...(itemSlug ? { itemSlug } : {}),
    title,
    buyerName,
    buyerContact,
    buyerCity,
    buyerCountry,
    customerId: session?.role === 'customer' ? session.customerId : undefined,
    baseAmount,
    price: finalChargedPrice,
    currency,
    ownerProfit: finalChargedPrice,
    profit15Amount,
    paymentMethod,
    transactionId: transactionId || (paymentProofImage ? 'SCREENSHOT-PROOF' : 'COD-ORDER'),
    paymentProofImage: paymentProofImage || undefined,
    whatsappConfirmed,
    referralCodeUsed: validReferral ? referralCodeInput : undefined,
    discountApplied,
    status: orderStatus,
    trackingStatus: 'Order Confirmed',
    courierName: '',
    trackingNumber: '',
    paymentVerified: false,
    details,
    createdAt: new Date().toISOString(),
  };

  store.orders.unshift(order);
  if (store.orders.length > 500) store.orders = store.orders.slice(0, 500);
  markMatchingLeadConverted(store, buyerName, buyerContact, buyerCity, title);
  recordDailySiteEvent(store, {
    visitorId: session?.customerId || order.id,
    topic:
      kind === 'shop_product'
        ? 'Shop Products'
        : kind === 'resume'
          ? 'CV Maker'
          : kind === 'business_file'
            ? 'Business Files'
            : title,
  });
  const latestReport = compileAndRunSaniaDailyWork(store, true);
  saveOperationalStore(store);

  const walletAndReport = buildSaniaWalletAndReportPayload(store, latestReport, order);
  return {
    ok: true,
    order: formatPublicOrderPayload(order),
    ...walletAndReport,
  };
}

async function createServer() {
  const app = express();
  const distDir = path.resolve(__dirname, 'dist');
  const isBundledProdRuntime =
    path.basename(__filename).endsWith('.js') && fs.existsSync(path.join(distDir, 'index.html'));
  const isProd = process.env.NODE_ENV === 'production' || isBundledProdRuntime;

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/healthz', (_req, res) => {
    res.status(200).send('ok');
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, status: 'healthy', service: 'SUN AI' });
  });

  app.use(express.json({ limit: '72mb' }));
  app.use('/src/assets', express.static(path.resolve(__dirname, 'src/assets')));

  // Warm up real catalog cleanup, daily async real inventory sync, & profit ledger non-blockingly so Cloud Run binds the port immediately
  setImmediate(() => {
    try {
      const bootStore = loadOperationalStore();
      if (syncDailyAutomatedCatalog(bootStore, false)) {
        saveOperationalStore(bootStore);
      }
      reconcileProfitLedgerFromStore(bootStore);
      if (bootStore.lastDailyAutoSyncDate !== todayDateStr()) {
        void runDailyRealInventorySyncAsync(false).catch(() => undefined);
      }
    } catch {
      // ignore startup sync issue
    }
  });

  const rolloverTimer = setInterval(() => {
    try {
      const tickStore = loadOperationalStore();
      if (syncDailyAutomatedCatalog(tickStore, false)) {
        saveOperationalStore(tickStore);
      }
      if (tickStore.lastDailyAutoSyncDate !== todayDateStr()) {
        void runDailyRealInventorySyncAsync(false).catch(() => undefined);
      }
    } catch {
      // ignore scheduled tick issue
    }
  }, ROLLOVER_CHECK_MS);
  rolloverTimer.unref?.();

  // ==================== SESSION & PRIVATE OWNER ACCESS ====================
  app.get('/api/access/session', (req, res) => {
    const store = loadOperationalStore();
    const session = extractAccessSession(req, store);
    const ownerConfigured = isOwnerPasswordConfigured(store);
    if (!session) {
      return res.json({
        configured: ownerConfigured,
        ownerConfigured,
        authenticated: false,
        role: null,
        accessLevel: null,
        customerId: null,
        nickname: null,
      });
    }
    if (session.role !== 'owner') {
      const cust = store.customerCredentials.find((c) => c.id === session.customerId);
      return res.json({
        configured: ownerConfigured,
        ownerConfigured,
        authenticated: true,
        role: 'customer',
        accessLevel: 'SMALL_ABC',
        customerId: session.customerId || null,
        nickname: cust?.nickname || session.nickname || 'Member',
        email: cust?.email || null,
        photoUrl: cust?.photoUrl || null,
        phone: cust?.phone || '',
        referralCode: cust?.referralCode || 'SUNAI5',
        token: session.token,
      });
    }
    return res.json({
      configured: ownerConfigured,
      ownerConfigured,
      customersCount: store.customerCredentials.length,
      authenticated: true,
      role: 'owner',
      accessLevel: 'BIG_ABC',
      customerId: null,
      nickname: store.ownerProfile.ownerName || 'Sania (Owner)',
      email: getDesignatedOwnerEmail(store),
      photoUrl: store.ownerProfile.photoUrl || null,
      ownerEmail: getDesignatedOwnerEmail(store),
      token: session.token,
    });
  });

  app.get('/api/owner/setup-status', (req, res) => {
    const store = loadOperationalStore();
    const lockInfo = checkOwnerLockout(req);
    return res.json({
      ownerConfigured: isOwnerPasswordConfigured(store),
      locked: lockInfo.locked,
      remainingSeconds: lockInfo.remainingSeconds,
    });
  });

  // One-time Owner Profile Setup when no Owner Password exists yet
  app.post('/api/owner/claim-setup', (req, res) => {
    try {
      const store = loadOperationalStore();
      if (isOwnerPasswordConfigured(store)) {
        return res.status(403).json({ error: 'Owner access is already configured. Login with your Owner Email and Owner Password.' });
      }
      const b = req.body as Partial<StoredOwnerProfile> & { ownerPassword?: string; email?: string };
      const ownerPassword = String(b.ownerPassword || '').trim();
      const inputEmail = normalizeEmail(b.ownerEmail || b.email || '');
      const designatedOwnerEmail = getDesignatedOwnerEmail(store);
      const finalOwnerEmail = inputEmail || designatedOwnerEmail;

      if (!isValidEmail(finalOwnerEmail)) {
        return res.status(400).json({ error: 'Please enter a valid Owner Email address.' });
      }
      if (finalOwnerEmail !== designatedOwnerEmail) {
        return res.status(403).json({ error: 'Only Sania permanent Owner Email can claim Owner access.' });
      }
      if (ownerPassword.length < 4) {
        return res.status(400).json({ error: 'Owner Password must be at least 4 characters.' });
      }

      store.authPasswords = {
        ownerHash: hashPassword(ownerPassword),
        ownerEmail: finalOwnerEmail,
        updatedAt: new Date().toISOString(),
      };
      store.ownerProfile = {
        ownerName: String(b.ownerName || 'Sania').trim().slice(0, 80),
        ownerEmail: finalOwnerEmail,
        ownerPhone: normalizePhone(b.ownerPhone),
        jazzCashNumber: normalizePhone(b.jazzCashNumber),
        jazzCashAccountName: String(b.jazzCashAccountName || '').trim().slice(0, 60),
        easypaisaNumber: normalizePhone(b.easypaisaNumber),
        easypaisaAccountName: String(b.easypaisaAccountName || '').trim().slice(0, 60),
        bankName: String(b.bankName || '').trim().slice(0, 80),
        bankAccountTitle: String(b.bankAccountTitle || '').trim().slice(0, 80),
        bankAccountNumber: String(b.bankAccountNumber || '').trim().slice(0, 60),
        whatsappNumber: normalizePhone(b.whatsappNumber),
        ownerDescription: String(b.ownerDescription || '').trim().slice(0, 600),
      };
      saveOperationalStore(store);

      const token = signAccessToken('owner', store);
      setAccessCookie(req, res, token);
      return res.json({
        ok: true,
        role: 'owner',
        accessLevel: 'BIG_ABC',
        ownerEmail: finalOwnerEmail,
        token,
        ownerProfile: store.ownerProfile,
      });
    } catch {
      return res.status(500).json({ error: 'Unable to complete Owner Profile setup.' });
    }
  });

  app.post('/api/access/login', (req, res) => {
    try {
      const lockInfo = checkOwnerLockout(req);
      if (lockInfo.locked) {
        return res.status(429).json({
          error: `Wrong password — Too many wrong tries. Locked for ${lockInfo.remainingSeconds} seconds.`,
          lockedSeconds: lockInfo.remainingSeconds,
        });
      }

      const store = loadOperationalStore();
      if (!isOwnerPasswordConfigured(store)) {
        return res.status(400).json({ error: 'Owner Password is not configured yet. Complete Owner setup first.' });
      }

      const b = req.body as { email?: string; ownerEmail?: string; password?: string };
      const email = normalizeEmail(b.email || b.ownerEmail || '');
      const password = String(b.password || '').trim();

      if (!password) {
        return res.status(400).json({ error: 'Enter your Owner Password.' });
      }

      const emailValid = matchesOwnerEmail(email, store);
      if (emailValid && matchesOwnerPassword(password, store)) {
        clearOwnerFailures(req);
        const designatedEmail = getDesignatedOwnerEmail(store);
        if (store.authPasswords && !store.authPasswords.ownerEmail) {
          store.authPasswords.ownerEmail = designatedEmail;
          if (!store.ownerProfile.ownerEmail) store.ownerProfile.ownerEmail = designatedEmail;
          saveOperationalStore(store);
        }
        const token = signAccessToken('owner', store);
        setAccessCookie(req, res, token);
        return res.json({
          ok: true,
          role: 'owner',
          accessLevel: 'BIG_ABC',
          customerId: null,
          nickname: store.ownerProfile.ownerName || 'Sania (Owner)',
          ownerEmail: designatedEmail,
          token,
        });
      }

      const failResult = recordOwnerFailure(req);
      if (failResult.lockedNow) {
        return res.status(429).json({
          error: `Wrong password — 3 wrong attempts. Locked for ${failResult.remainingSeconds} seconds.`,
          lockedSeconds: failResult.remainingSeconds,
        });
      }
      return res.status(403).json({
        error: 'Wrong password',
      });
    } catch {
      return res.status(500).json({ error: 'Unable to verify credentials right now.' });
    }
  });

  app.post('/api/access/logout', (req, res) => {
    clearAccessCookie(req, res);
    return res.json({ ok: true });
  });

  // ==================== CUSTOMER PHONE SIGNUP / LOGIN / OTP RESET / TRACKING ====================
  app.post('/api/customer/send-otp', (req, res) => {
    try {
      if (!checkCustomerAuthRateLimit(req, 'send_otp', 10)) {
        return res.status(429).json({ error: 'Too many OTP requests. Please wait a minute before trying again.' });
      }
      const b = req.body as { phone?: string };
      const phoneDigits = cleanPhoneDigits(b.phone);
      if (phoneDigits.length < 9) {
        return res.status(400).json({ error: 'Please enter a valid 10-11 digit mobile number.' });
      }

      const store = loadOperationalStore();
      const pending = store.pendingOtps || {};
      const now = Date.now();
      for (const k of Object.keys(pending)) {
        if (!pending[k] || pending[k].expiresAt <= now) {
          delete pending[k];
        }
      }

      const code = String(crypto.randomInt(100000, 999999));
      pending[phoneDigits] = {
        otpHash: hashApiKey(`${phoneDigits}:${code}`),
        expiresAt: now + 10 * 60 * 1000,
        tries: 0,
      };
      store.pendingOtps = pending;
      saveOperationalStore(store);

      const masked = `${phoneDigits.slice(0, 3)}****${phoneDigits.slice(-3)}`;
      return res.json({
        ok: true,
        maskedPhone: masked,
        expiresMinutes: 10,
        verificationCodePreview: code,
      });
    } catch {
      return res.status(500).json({ error: 'Could not generate OTP right now.' });
    }
  });

  function verifyPhoneOtp(store: SunaiOperationalStore, phoneDigits: string, otp: string): boolean {
    const pending = store.pendingOtps || {};
    const rec = pending[phoneDigits];
    if (!rec) return false;
    if (rec.expiresAt < Date.now()) {
      delete pending[phoneDigits];
      saveOperationalStore(store);
      return false;
    }
    rec.tries += 1;
    if (rec.tries > 5) {
      delete pending[phoneDigits];
      saveOperationalStore(store);
      return false;
    }
    const candidate = hashApiKey(`${phoneDigits}:${otp.trim()}`);
    if (candidate === rec.otpHash) {
      delete pending[phoneDigits];
      saveOperationalStore(store);
      return true;
    }
    saveOperationalStore(store);
    return false;
  }

  app.post('/api/customer/signup', (req, res) => {
    try {
      if (!checkCustomerAuthRateLimit(req, 'cust_signup', 12)) {
        return res.status(429).json({ error: 'Too many signup attempts. Please wait a minute and try again.' });
      }
      const b = req.body as {
        name?: string;
        phone?: string;
        email?: string;
        otp?: string;
        password?: string;
        referralCode?: string;
      };
      const name = String(b.name || '').trim().slice(0, 80);
      const rawPhone = normalizePhone(b.phone);
      const phoneDigits = cleanPhoneDigits(rawPhone);
      const email = normalizeEmail(b.email);
      const otp = String(b.otp || '').trim();
      const password = String(b.password || '').trim();

      const store = loadOperationalStore();

      // Strict Permanent Owner Recognition on Signup (Only Sania's designated Owner Email + Owner Password can ever be Owner)
      if (email && matchesOwnerEmail(email, store)) {
        const lockInfo = checkOwnerLockout(req);
        if (lockInfo.locked) {
          return res.status(429).json({
            error: `Too many wrong tries. Locked for ${lockInfo.remainingSeconds} seconds.`,
          });
        }
        if (password.length < 4) {
          return res.status(400).json({ error: 'Owner Password (4+ chars) is required.' });
        }
        if (!isOwnerPasswordConfigured(store)) {
          const designatedEmail = getDesignatedOwnerEmail(store);
          store.authPasswords = {
            ownerHash: hashPassword(password),
            ownerEmail: designatedEmail,
            updatedAt: new Date().toISOString(),
          };
          store.ownerProfile = {
            ...store.ownerProfile,
            ownerName: store.ownerProfile.ownerName || name || 'Sania',
            ownerEmail: designatedEmail,
            ownerPhone: store.ownerProfile.ownerPhone || rawPhone,
          };
          saveOperationalStore(store);
          const token = signAccessToken('owner', store);
          setAccessCookie(req, res, token);
          return res.json({
            ok: true,
            role: 'owner',
            accessLevel: 'BIG_ABC',
            customerId: null,
            nickname: store.ownerProfile.ownerName || 'Sania (Owner)',
            ownerEmail: designatedEmail,
            token,
          });
        }
        if (matchesOwnerPassword(password, store)) {
          clearOwnerFailures(req);
          const designatedEmail = getDesignatedOwnerEmail(store);
          if (store.authPasswords && !store.authPasswords.ownerEmail) {
            store.authPasswords.ownerEmail = designatedEmail;
            if (!store.ownerProfile.ownerEmail) store.ownerProfile.ownerEmail = designatedEmail;
            saveOperationalStore(store);
          }
          const token = signAccessToken('owner', store);
          setAccessCookie(req, res, token);
          return res.json({
            ok: true,
            role: 'owner',
            accessLevel: 'BIG_ABC',
            customerId: null,
            nickname: store.ownerProfile.ownerName || 'Sania (Owner)',
            ownerEmail: designatedEmail,
            token,
          });
        }
        const failResult = recordOwnerFailure(req);
        return res.status(403).json({
          error: failResult.lockedNow
            ? `Access Denied — 3 wrong attempts. Locked for ${failResult.remainingSeconds}s.`
            : 'This email cannot be used for a new signup. Please use your own email or phone.',
        });
      }

      if (!name || phoneDigits.length < 9 || password.length < 4) {
        return res.status(400).json({ error: 'Full Name, valid Phone Number, and Password (4+ chars) are required.' });
      }
      if (email && !isValidEmail(email)) {
        return res.status(400).json({ error: 'Please enter a valid Email address.' });
      }
      if (otp && !verifyPhoneOtp(store, phoneDigits, otp)) {
        return res.status(400).json({ error: 'Invalid or expired 6-digit OTP code.' });
      }

      if (store.customerCredentials.some((c) => cleanPhoneDigits(c.phone) === phoneDigits)) {
        return res.status(409).json({ error: 'This mobile number is already registered. Please Login instead.' });
      }
      if (email && store.customerCredentials.some((c) => c.email === email)) {
        return res.status(409).json({ error: 'This email is already registered. Please Login instead.' });
      }

      const nowIso = new Date().toISOString();
      const custId = `cust_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`;
      const myRef = `SUN${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

      store.customerCredentials.unshift({
        id: custId,
        nickname: name,
        phone: rawPhone || phoneDigits,
        ...(email ? { email } : {}),
        referralCode: myRef,
        passwordHash: hashPassword(password),
        createdAt: nowIso,
        lastLoginAt: nowIso,
      });
      if (store.customerCredentials.length > 1000) {
        store.customerCredentials = store.customerCredentials.slice(0, 1000);
      }
      saveOperationalStore(store);

      const token = signAccessToken('customer', store, custId, name);
      setAccessCookie(req, res, token);
      return res.json({
        ok: true,
        role: 'customer',
        accessLevel: 'SMALL_ABC',
        customerId: custId,
        nickname: name,
        phone: rawPhone || phoneDigits,
        referralCode: myRef,
        token,
      });
    } catch {
      return res.status(500).json({ error: 'Could not create account.' });
    }
  });

  app.post('/api/customer/login', (req, res) => {
    try {
      if (!checkCustomerAuthRateLimit(req, 'cust_login', 18)) {
        return res.status(429).json({ error: 'Too many login attempts. Please wait a minute and try again.' });
      }
      const b = req.body as { identifier?: string; phone?: string; email?: string; password?: string };
      const rawIdentifier = String(b.identifier || b.email || b.phone || '').trim();
      const password = String(b.password || '').trim();
      if (!rawIdentifier || !password) {
        return res.status(400).json({ error: 'Enter your registered phone number or email and password.' });
      }

      const store = loadOperationalStore();

      // Cross-device/browser Owner Login via Owner Email + Owner Password
      if (rawIdentifier.includes('@')) {
        const cleanEmail = normalizeEmail(rawIdentifier);
        if (matchesOwnerEmail(cleanEmail, store)) {
          const lockInfo = checkOwnerLockout(req);
          if (lockInfo.locked) {
            return res.status(429).json({
              error: `Too many wrong tries. Locked for ${lockInfo.remainingSeconds} seconds.`,
              lockedSeconds: lockInfo.remainingSeconds,
            });
          }
          if (isOwnerPasswordConfigured(store) && matchesOwnerPassword(password, store)) {
            clearOwnerFailures(req);
            const designatedEmail = getDesignatedOwnerEmail(store);
            if (store.authPasswords && !store.authPasswords.ownerEmail) {
              store.authPasswords.ownerEmail = designatedEmail;
              if (!store.ownerProfile.ownerEmail) store.ownerProfile.ownerEmail = designatedEmail;
              saveOperationalStore(store);
            }
            const token = signAccessToken('owner', store);
            setAccessCookie(req, res, token);
            return res.json({
              ok: true,
              role: 'owner',
              accessLevel: 'BIG_ABC',
              customerId: null,
              nickname: store.ownerProfile.ownerName || 'Sania (Owner)',
              email: designatedEmail,
              photoUrl: store.ownerProfile.photoUrl || null,
              ownerEmail: designatedEmail,
              token,
            });
          }
          const failResult = recordOwnerFailure(req);
          return res.status(403).json({
            error: failResult.lockedNow
              ? `Access Denied — 3 wrong attempts. Locked for ${failResult.remainingSeconds} seconds.`
              : 'Wrong email or password.',
          });
        }

        const custByEmail = store.customerCredentials.find((c) => c.email === cleanEmail);
        if (custByEmail && !custByEmail.passwordHash && custByEmail.authProvider === 'google') {
          return res.status(401).json({ error: 'This account uses Google login. Please click "Continue with Google".' });
        }
        if (!custByEmail || !custByEmail.passwordHash || !verifyPasswordHash(password, custByEmail.passwordHash)) {
          return res.status(401).json({ error: 'Wrong email or password.' });
        }
        custByEmail.lastLoginAt = new Date().toISOString();
        saveOperationalStore(store);

        const token = signAccessToken('customer', store, custByEmail.id, custByEmail.nickname);
        setAccessCookie(req, res, token);
        return res.json({
          ok: true,
          role: 'customer',
          accessLevel: 'SMALL_ABC',
          customerId: custByEmail.id,
          nickname: custByEmail.nickname,
          email: custByEmail.email || null,
          photoUrl: custByEmail.photoUrl || null,
          phone: custByEmail.phone,
          referralCode: custByEmail.referralCode,
          token,
        });
      }

      const phoneDigits = cleanPhoneDigits(rawIdentifier);
      if (phoneDigits.length < 9) {
        return res.status(400).json({ error: 'Enter a valid registered mobile number or email.' });
      }
      const cred = store.customerCredentials.find((c) => cleanPhoneDigits(c.phone) === phoneDigits);
      if (!cred || !cred.passwordHash || !verifyPasswordHash(password, cred.passwordHash)) {
        return res.status(401).json({ error: 'Wrong phone number or password.' });
      }

      cred.lastLoginAt = new Date().toISOString();
      saveOperationalStore(store);

      const token = signAccessToken('customer', store, cred.id, cred.nickname);
      setAccessCookie(req, res, token);
      return res.json({
        ok: true,
        role: 'customer',
        accessLevel: 'SMALL_ABC',
        customerId: cred.id,
        nickname: cred.nickname,
        email: cred.email || null,
        photoUrl: cred.photoUrl || null,
        phone: cred.phone,
        referralCode: cred.referralCode,
        token,
      });
    } catch {
      return res.status(500).json({ error: 'Could not sign in right now.' });
    }
  });

  app.post('/api/customer/google-login', async (req, res) => {
    try {
      if (!firebaseAdminApp) {
        return res.status(503).json({ error: 'Google login failed, please try again' });
      }
      const b = req.body as { idToken?: string };
      const idToken = String(b?.idToken || '').trim();
      if (!idToken || idToken.length > 8192) {
        return res.status(400).json({ error: 'Google login failed, please try again' });
      }

      const decoded = await getAdminAuth(firebaseAdminApp).verifyIdToken(idToken);
      const cleanEmail = normalizeEmail(decoded.email || '');
      if (!cleanEmail || !isValidEmail(cleanEmail) || decoded.email_verified !== true) {
        return res.status(401).json({ error: 'Google login failed, please try again' });
      }

      const googleUid = String(decoded.uid || '').trim().slice(0, 128);
      const displayName = String(decoded.name || cleanEmail.split('@')[0] || 'SUN AI Member')
        .trim()
        .slice(0, 80);
      const rawPic = String(decoded.picture || '').trim();
      const photoUrl = isValidHttpUrl(rawPic) ? rawPic.slice(0, 500) : '';

      const store = loadOperationalStore();
      const nowIso = new Date().toISOString();

      // If Google verifies the Owner's Gmail, sign directly into Owner View (TikTok profile system)
      if (matchesOwnerEmail(cleanEmail, store)) {
        clearOwnerFailures(req);
        const designatedEmail = getDesignatedOwnerEmail(store);
        if (!store.ownerProfile.ownerName && displayName) {
          store.ownerProfile.ownerName = displayName;
        }
        if (!store.ownerProfile.ownerEmail) {
          store.ownerProfile.ownerEmail = designatedEmail;
        }
        if (photoUrl) {
          store.ownerProfile.photoUrl = photoUrl;
        }
        saveOperationalStore(store);

        const token = signAccessToken('owner', store);
        setAccessCookie(req, res, token);
        return res.json({
          ok: true,
          isNewUser: false,
          role: 'owner',
          accessLevel: 'BIG_ABC',
          customerId: null,
          nickname: store.ownerProfile.ownerName || displayName || 'Sania (Owner)',
          email: designatedEmail,
          photoUrl: store.ownerProfile.photoUrl || photoUrl || '',
          ownerEmail: designatedEmail,
          token,
        });
      }

      let cred = store.customerCredentials.find(
        (c) => (googleUid && c.googleUid === googleUid) || (c.email && c.email === cleanEmail)
      );
      let isNewUser = false;

      if (cred) {
        cred.googleUid = googleUid || cred.googleUid;
        cred.email = cleanEmail;
        if (photoUrl) cred.photoUrl = photoUrl;
        if (!cred.nickname || cred.nickname === 'SUN AI Member') {
          cred.nickname = displayName;
        }
        cred.lastLoginAt = nowIso;
      } else {
        isNewUser = true;
        const custId = `cust_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`;
        const myRef = `SUN${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
        cred = {
          id: custId,
          nickname: displayName,
          phone: '',
          email: cleanEmail,
          photoUrl,
          googleUid,
          authProvider: 'google',
          referralCode: myRef,
          passwordHash: '',
          createdAt: nowIso,
          lastLoginAt: nowIso,
        };
        store.customerCredentials.unshift(cred);
        if (store.customerCredentials.length > 1000) {
          store.customerCredentials = store.customerCredentials.slice(0, 1000);
        }
      }

      saveOperationalStore(store);

      const token = signAccessToken('customer', store, cred.id, cred.nickname);
      setAccessCookie(req, res, token);
      return res.json({
        ok: true,
        isNewUser,
        role: 'customer',
        accessLevel: 'SMALL_ABC',
        customerId: cred.id,
        nickname: cred.nickname,
        email: cred.email || cleanEmail,
        photoUrl: cred.photoUrl || '',
        phone: cred.phone || '',
        referralCode: cred.referralCode,
        token,
      });
    } catch {
      return res.status(401).json({ error: 'Google login failed, please try again' });
    }
  });

  app.post('/api/customer/reset-password', (req, res) => {
    try {
      if (!checkCustomerAuthRateLimit(req, 'cust_reset', 12)) {
        return res.status(429).json({ error: 'Too many password reset attempts. Please wait a minute and try again.' });
      }
      const b = req.body as { phone?: string; otp?: string; newPassword?: string };
      const phoneDigits = cleanPhoneDigits(b.phone);
      const otp = String(b.otp || '').trim();
      const newPassword = String(b.newPassword || '').trim();
      if (phoneDigits.length < 9 || newPassword.length < 4) {
        return res.status(400).json({ error: 'Valid phone number and new password (4+ chars) required.' });
      }
      const store = loadOperationalStore();
      if (!verifyPhoneOtp(store, phoneDigits, otp)) {
        return res.status(400).json({ error: 'Invalid or expired OTP code.' });
      }

      const cred = store.customerCredentials.find((c) => cleanPhoneDigits(c.phone) === phoneDigits);
      if (!cred) {
        return res.status(404).json({ error: 'No account found with this phone number.' });
      }
      cred.passwordHash = hashPassword(newPassword);
      saveOperationalStore(store);
      return res.json({ ok: true, message: 'Password updated cleanly. You can Login now.' });
    } catch {
      return res.status(500).json({ error: 'Could not reset password.' });
    }
  });

  // Strict per-customer isolated Orders & Applied Jobs (NEVER shows other customers or Owner data)
  app.get('/api/customer/my-data', (req, res) => {
    const store = loadOperationalStore();
    const session = extractAccessSession(req, store);
    if (!session || session.role !== 'customer' || !session.customerId) {
      return res.status(401).json({ error: 'Please login with your Customer account.' });
    }
    const cust = store.customerCredentials.find((c) => c.id === session.customerId);
    if (!cust) {
      return res.status(401).json({ error: 'Account not found.' });
    }
    const custDigits = cleanPhoneDigits(cust.phone);

    const myOrders = store.orders
      .filter(
        (o) =>
          o.customerId === cust.id ||
          (custDigits && cleanPhoneDigits(o.buyerContact) === custDigits)
      )
      .slice(0, 50)
      .map((o) => ({
        id: o.id,
        kind: o.kind,
        title: o.title,
        price: o.price,
        currency: o.currency,
        paymentMethod: o.paymentMethod,
        transactionId: o.transactionId,
        status: o.status,
        trackingStatus: o.trackingStatus || 'Order Confirmed',
        courierName: o.courierName || '',
        trackingNumber: o.trackingNumber || '',
        paymentVerified: Boolean(o.paymentVerified),
        deliverableReady: Boolean(o.deliverableData && isOrderProfitVerified(o)),
        buyerCity: o.buyerCity,
        createdAt: o.createdAt,
      }));

    const myJobs = store.jobApplications
      .filter(
        (a) =>
          a.customerId === cust.id ||
          (custDigits && cleanPhoneDigits(a.applicantPhone) === custDigits)
      )
      .slice(0, 50)
      .map((a) => ({
        id: a.id,
        jobId: a.jobId,
        jobTitle: a.jobTitle,
        company: a.company,
        city: a.city,
        salary: a.salary,
        status: a.status,
        createdAt: a.createdAt,
      }));

    return res.json({
      profile: {
        id: cust.id,
        nickname: cust.nickname,
        phone: cust.phone,
        referralCode: cust.referralCode,
        createdAt: cust.createdAt,
      },
      orders: myOrders,
      jobApplications: myJobs,
      courseAccess: getCustomerCourseAccessState(store, cust.id),
    });
  });

  // Strict per-customer verified Course Unlock endpoints (Course content opens ONLY for buyer after Owner verifies payment)
  app.get('/api/customer/courses/access', (req, res) => {
    const store = loadOperationalStore();
    const session = extractAccessSession(req, store);
    if (!session) {
      return res.json({
        authenticated: false,
        role: null,
        unlockedSlugs: [],
        pendingSlugs: [],
        ordersByCourse: [],
      });
    }
    if (session.role === 'owner') {
      return res.json({
        authenticated: true,
        role: 'owner',
        unlockedSlugs: [...ALL_COURSE_SLUGS],
        pendingSlugs: [],
        ordersByCourse: [],
      });
    }
    const access = getCustomerCourseAccessState(store, session.customerId);
    return res.json({
      authenticated: true,
      role: 'customer',
      customerId: session.customerId,
      ...access,
    });
  });

  app.get('/api/customer/courses/:slug/content', (req, res) => {
    const slug = String(req.params.slug || '').trim().toLowerCase() as CourseSlug;
    if (!(slug in PROTECTED_COURSES_CONTENT)) {
      return res.status(404).json({ error: 'Course not found.' });
    }
    const store = loadOperationalStore();
    const session = extractAccessSession(req, store);
    if (!session) {
      return res.status(401).json({
        locked: true,
        error: 'Please login with your customer account to view purchased course lessons.',
      });
    }
    if (session.role === 'owner') {
      return res.json({ ok: true, unlocked: true, course: PROTECTED_COURSES_CONTENT[slug] });
    }
    const access = getCustomerCourseAccessState(store, session.customerId);
    if (!access.unlockedSlugs.includes(slug)) {
      const isPending = access.pendingSlugs.includes(slug);
      return res.status(403).json({
        locked: true,
        pendingVerification: isPending,
        error: isPending
          ? 'Your payment is pending, owner will verify soon. Course lessons open automatically after owner verification.'
          : 'This course is locked. Please purchase it and wait for owner payment verification.',
      });
    }
    return res.json({ ok: true, unlocked: true, course: PROTECTED_COURSES_CONTENT[slug] });
  });

  // ==================== PUBLIC SEO & CLEAN SITE CONFIG (ZERO GOOGLE / ZERO OWNER INFO) ====================
  app.get('/ads.txt', (_req, res) => {
    res.type('text/plain');
    return res.send('# SUN AI Verification\n');
  });

  const resolvePublicSeoOrigin = (req: express.Request): string => {
    const rawHost = String(req.get('x-forwarded-host') || req.get('host') || '')
      .split(',')[0]
      .trim();
    const proto = String(req.get('x-forwarded-proto') || req.protocol || 'https')
      .split(',')[0]
      .trim();
    if (rawHost && !/^(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(rawHost)) {
      return `${proto}://${rawHost}`;
    }
    return process.env.APP_URL?.trim().replace(/\/+$/, '') || PRIMARY_APP_URL;
  };

  // Google Search Console HTML file verification support (when GOOGLE_SITE_VERIFICATION or GOOGLE_SITE_VERIFICATION_FILE is configured)
  app.get('/google:token.html', (req, res, next) => {
    const requestedFile = `google${String(req.params.token || '').replace(/[^a-zA-Z0-9_-]/g, '')}.html`;
    const envFile = String(process.env.GOOGLE_SITE_VERIFICATION_FILE || '').trim();
    const envCode = String(process.env.GOOGLE_SITE_VERIFICATION || '').trim();
    const expectedFile = envFile || (envCode ? `google${envCode.replace(/^google/i, '').replace(/\.html$/i, '')}.html` : '');
    if (expectedFile && requestedFile === expectedFile) {
      res.type('text/html');
      return res.send(`google-site-verification: ${requestedFile}`);
    }
    return next();
  });

  app.get('/robots.txt', (req, res) => {
    const safeBase = resolvePublicSeoOrigin(req);
    res.type('text/plain');
    return res.send(
      [
        'User-agent: *',
        'Allow: /',
        'Allow: /courses',
        'Allow: /courses/',
        'Allow: /interview-kit',
        'Allow: /projects',
        'Allow: /about',
        'Allow: /contact',
        'Allow: /privacy',
        'Allow: /return-policy',
        'Disallow: /api/',
        'Disallow: /owner',
        'Disallow: /owner-profile',
        'Disallow: /owner-dashboard',
        'Disallow: /admin',
        'Disallow: /account',
        `Sitemap: ${safeBase}/sitemap.xml`,
        '',
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = resolvePublicSeoOrigin(req);
    const today = todayDateStr();
    const publicRoutes: Array<{ path: string; changefreq: string; priority: string }> = [
      { path: '/', changefreq: 'daily', priority: '1.0' },
      { path: '/courses', changefreq: 'weekly', priority: '0.9' },
      { path: '/courses/english-speaking', changefreq: 'weekly', priority: '0.8' },
      { path: '/courses/computer-basics', changefreq: 'weekly', priority: '0.8' },
      { path: '/courses/cv-making', changefreq: 'weekly', priority: '0.8' },
      { path: '/courses/interview-preparation', changefreq: 'weekly', priority: '0.8' },
      { path: '/interview-kit', changefreq: 'weekly', priority: '0.9' },
      { path: '/projects', changefreq: 'weekly', priority: '0.8' },
      { path: '/about', changefreq: 'monthly', priority: '0.7' },
      { path: '/contact', changefreq: 'monthly', priority: '0.6' },
      { path: '/privacy', changefreq: 'monthly', priority: '0.5' },
      { path: '/return-policy', changefreq: 'monthly', priority: '0.5' },
    ];
    const urlEntries = publicRoutes
      .map(
        (r) =>
          `  <url><loc>${baseUrl}${r.path}</loc><lastmod>${today}</lastmod><changefreq>${r.changefreq}</changefreq><priority>${r.priority}</priority></url>`
      )
      .join('\n');
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlEntries}
</urlset>`;
    res.type('application/xml');
    return res.send(xml);
  });

  app.post('/api/public/analytics/track', (req, res) => {
    try {
      const b = req.body as {
        visitorId?: string;
        event?: 'visit' | 'shop_view' | 'jobs_view' | 'cv_maker_use' | 'business_file_view';
        topic?: string;
      };
      const store = loadOperationalStore();
      const session = extractAccessSession(req, store);
      if (session?.role === 'owner') {
        return res.json({ ok: true, skipped: 'owner' });
      }
      const allowedEvents = new Set(['visit', 'shop_view', 'jobs_view', 'cv_maker_use', 'business_file_view']);
      const ev = b.event && allowedEvents.has(b.event) ? b.event : 'visit';
      recordDailySiteEvent(store, {
        visitorId: b.visitorId,
        event: ev,
        topic: b.topic,
      });
      saveOperationalStore(store);
      return res.json({ ok: true });
    } catch {
      return res.status(500).json({ error: 'Analytics update skipped.' });
    }
  });

  app.get('/api/public/site-config', (_req, res) => {
    res.json({
      websiteName: 'SUN AI',
      managedBy: 'Sania SUN AI',
      inSiteConciergeOnly: true,
    });
  });

  // Public payment details configured by Owner (empty until Owner enters them in Owner Profile)
  app.get('/api/public/payment-info', (_req, res) => {
    const store = loadOperationalStore();
    const p = store.ownerProfile;
    res.json({
      hasJazzCash: Boolean(p.jazzCashNumber.trim()),
      jazzCashNumber: p.jazzCashNumber.trim(),
      jazzCashAccountName: p.jazzCashAccountName.trim(),
      hasEasypaisa: Boolean(p.easypaisaNumber.trim()),
      easypaisaNumber: p.easypaisaNumber.trim(),
      easypaisaAccountName: p.easypaisaAccountName.trim(),
      hasBank: Boolean(p.bankAccountNumber.trim()),
      bankName: p.bankName.trim(),
      bankAccountTitle: p.bankAccountTitle.trim(),
      bankAccountNumber: p.bankAccountNumber.trim(),
      whatsappNumber: p.whatsappNumber.trim(),
      bitlyShareUrl: '',
    });
  });

  // Fast Paginated + Searchable + Filterable Public Products (15% Profit Applied, Base Cost Hidden, Real Data Only)
  app.get('/api/public/products', (req, res) => {
    const store = loadOperationalStore();
    if (syncDailyAutomatedCatalog(store, false)) {
      saveOperationalStore(store);
    }

    const q = String(req.query.q || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim();
    const sort = String(req.query.sort || 'best').trim();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(48, Math.max(4, Number(req.query.limit) || 12));

    let list = store.ownerProducts.filter((p) => p && p.active !== false && p.title && Number(p.price) > 0);
    const categories = Array.from(new Set(list.map((p) => p.category || 'Featured')));

    if (category && category !== 'All') {
      list = list.filter((p) => (p.category || 'Featured').toLowerCase() === category.toLowerCase());
    }
    if (q) {
      const terms = q.split(/\s+/).filter(Boolean);
      list = list.filter((p) => {
        const hay = `${p.title} ${p.category || ''} ${p.description || ''}`.toLowerCase();
        return terms.every((t) => hay.includes(t));
      });
    }

    if (sort === 'price_asc') {
      list = [...list].sort((a, b) => a.price - b.price);
    } else if (sort === 'price_desc') {
      list = [...list].sort((a, b) => b.price - a.price);
    } else {
      list = [...list].sort((a, b) => Number(b.bestSeller) - Number(a.bestSeller));
    }

    const start = (page - 1) * limit;
    const hasMore = start + limit < list.length;
    const paged = list.slice(start, start + limit).map((p) => ({
      id: p.id,
      title: sanitizeSourceText(p.title, 'SUN AI Featured Product'),
      category: sanitizeSourceText(p.category || 'Featured', 'Featured'),
      price: Number(p.price),
      priceText: p.priceText || `Rs ${Number(p.price).toLocaleString('en-US')}`,
      currency: p.currency || 'PKR',
      image: /^https?:\/\//i.test(p.image || '')
        ? `/api/public/media/${encodeURIComponent(p.id)}`
        : p.image || PRODUCT_STUDIO_IMAGES[0],
      description: sanitizeSourceText(p.description, 'Quality-checked item with All Pakistan home delivery — SUN AI.'),
      deliveryTime: p.deliveryTime || '2-3 Days All Pakistan',
      rating: Number(p.rating) || 0,
      reviewCount: Number(p.reviewCount) || 0,
      bestSeller: Boolean(p.bestSeller),
    }));

    res.json({
      products: paged,
      page,
      hasMore,
      categories,
    });
  });

  app.get('/api/public/media/:id', async (req, res) => {
    const id = String(req.params.id || '').trim().slice(0, 120);
    if (!id) return res.redirect(PRODUCT_STUDIO_IMAGES[0]);
    const store = loadOperationalStore();
    const product = store.ownerProducts.find((p) => p && p.id === id);
    const rawUrl = String(product?.image || '').trim();
    if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
      return res.redirect(rawUrl.startsWith('/') ? rawUrl : PRODUCT_STUDIO_IMAGES[0]);
    }
    try {
      const parsed = new URL(rawUrl);
      const host = parsed.hostname.toLowerCase();
      if (
        (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') ||
        host === 'localhost' ||
        host.endsWith('.local') ||
        host.endsWith('.internal') ||
        /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ||
        host.includes(':')
      ) {
        return res.redirect(PRODUCT_STUDIO_IMAGES[0]);
      }
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 6000);
      try {
        const upstream = await fetch(parsed.toString(), {
          signal: ctrl.signal,
          headers: { 'User-Agent': 'SUNAI-Media/1.0' },
        });
        if (!upstream.ok) return res.redirect(PRODUCT_STUDIO_IMAGES[0]);
        const ctype = (upstream.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
        if (!ctype.startsWith('image/')) return res.redirect(PRODUCT_STUDIO_IMAGES[0]);
        const buf = Buffer.from(await upstream.arrayBuffer());
        if (buf.length === 0 || buf.length > 5 * 1024 * 1024) {
          return res.redirect(PRODUCT_STUDIO_IMAGES[0]);
        }
        res.setHeader('Content-Type', ctype);
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.send(buf);
      } finally {
        clearTimeout(timer);
      }
    } catch {
      return res.redirect(PRODUCT_STUDIO_IMAGES[0]);
    }
  });

  // Fast Paginated + Searchable + Curated Public Jobs (80% Online on top, 20% Office, High-Pay Pakistan Only)
  app.get('/api/public/jobs', (req, res) => {
    const store = loadOperationalStore();
    if (syncDailyAutomatedCatalog(store, false)) {
      saveOperationalStore(store);
    }

    const q = String(req.query.q || '').trim().toLowerCase();
    const city = String(req.query.city || '').trim();
    const type = String(req.query.type || '').trim();
    const sort = String(req.query.sort || 'salary_desc').trim();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(48, Math.max(4, Number(req.query.limit) || 12));

    const classifyPublicJob = (j: StoredOwnerJob) => {
      const urlText = `${j.applyUrl || ''} ${j.link || ''}`.toLowerCase();
      const isRemoteFeed = /\b(remotive\.com|jobicy\.com|himalayas\.app|remoteok\.com|weworkremotely\.com)\b/i.test(
        urlText
      );
      const isOnline =
        isRemoteFeed ||
        /\b(remote|online|work from home|wfh|telecommute|anywhere|virtual|home-based|worldwide remote)\b/i.test(
          `${j.type || ''} ${j.cityTag || ''} ${j.country || ''} ${j.title || ''} ${j.category || ''} ${j.description || ''}`
        );
      const isPakistan =
        /\b(pakistan|lahore|karachi|islamabad|rawalpindi|faisalabad|multan|peshawar|sialkot|quetta|gujranwala)\b/i.test(
          `${j.country || ''} ${j.cityTag || ''} ${j.title || ''}`
        );
      const workModeTag: '100% Online' | 'Office Job' = isOnline ? '100% Online' : 'Office Job';
      const jobTags: string[] = isPakistan ? [workModeTag, 'Pakistan - High Payment'] : [workModeTag];
      return {
        job: j,
        isOnline,
        isPakistan,
        workModeTag,
        jobTags,
        salaryNum: Number(j.salaryNumericPKR || 0),
      };
    };

    const PAKISTAN_HIGH_PAY_MIN_PKR = 700000;
    const INTERNATIONAL_HIGH_PAY_MIN_PKR = 400000;

    let annotated = store.ownerJobs
      .filter((j) => j && j.active !== false && j.title && j.company)
      .map(classifyPublicJob)
      .filter(({ isPakistan, salaryNum }) => {
        // Remove all low-payment Pakistan jobs while keeping high-payment Pakistan jobs
        if (isPakistan) return salaryNum >= PAKISTAN_HIGH_PAY_MIN_PKR;
        // Keep high-payment international jobs (online & office)
        return salaryNum === 0 || salaryNum >= INTERNATIONAL_HIGH_PAY_MIN_PKR;
      });

    const cities = Array.from(new Set(annotated.map(({ job }) => job.cityTag || 'Remote')));
    const rawWorkTypes = Array.from(new Set(annotated.map(({ job }) => job.type || 'Remote')));
    const workTypes = ['100% Online', 'Office Job', 'Pakistan - High Payment', ...rawWorkTypes];

    if (city && city !== 'All') {
      const lcCity = city.toLowerCase();
      if (lcCity === 'pakistan') {
        annotated = annotated.filter(({ isPakistan }) => isPakistan);
      } else if (lcCity === 'gulf') {
        annotated = annotated.filter(({ job }) =>
          /\b(dubai|uae|saudi|qatar|oman|bahrain|kuwait|abu dhabi|riyadh|doha)\b/i.test(
            `${job.country || ''} ${job.cityTag || ''} ${job.title || ''}`
          )
        );
      } else if (lcCity === 'international') {
        annotated = annotated.filter(({ job, isPakistan }) =>
          !isPakistan &&
          /\b(uk|usa|united states|united kingdom|canada|australia|germany|deutschland|nederland|europe|singapore|international|worldwide)\b/i.test(
            `${job.country || ''} ${job.cityTag || ''}`
          )
        );
      } else {
        annotated = annotated.filter(({ job }) => (job.cityTag || '').toLowerCase() === lcCity);
      }
    }

    if (type && type !== 'All') {
      if (type === '100% Online') {
        annotated = annotated.filter(({ isOnline }) => isOnline);
      } else if (type === 'Office Job') {
        annotated = annotated.filter(({ isOnline }) => !isOnline);
      } else if (type === 'Pakistan - High Payment') {
        annotated = annotated.filter(({ isPakistan }) => isPakistan);
      } else {
        annotated = annotated.filter(({ job }) => (job.type || '').toLowerCase() === type.toLowerCase());
      }
    }

    if (q) {
      const terms = q.split(/\s+/).filter(Boolean);
      annotated = annotated.filter(({ job, workModeTag, jobTags }) => {
        const hay = `${job.title} ${job.company} ${job.country || ''} ${job.cityTag || ''} ${job.category || ''} ${job.type || ''} ${workModeTag} ${jobTags.join(' ')} ${job.description || ''}`.toLowerCase();
        return terms.every((t) => hay.includes(t));
      });
    }

    const sortBucket = <T extends ReturnType<typeof classifyPublicJob>>(items: T[]): T[] => {
      if (sort === 'newest') {
        return [...items].sort((a, b) => {
          const tb = Date.parse(b.job.publishedAt || b.job.createdAt || '') || 0;
          const ta = Date.parse(a.job.publishedAt || a.job.createdAt || '') || 0;
          return tb - ta;
        });
      }
      return [...items].sort((a, b) => b.salaryNum - a.salaryNum);
    };

    let orderedList: Array<ReturnType<typeof classifyPublicJob>>;
    const enforce8020 = !type || type === 'All';

    if (enforce8020) {
      let onlineBucket = sortBucket(annotated.filter((x) => x.isOnline));
      let officeBucket = sortBucket(annotated.filter((x) => !x.isOnline));

      // Keep Pakistan jobs to a small high-payment curated subset in broad "All" browsing
      const isBroadAllBrowse = (!city || city === 'All') && !q;
      if (isBroadAllBrowse) {
        const maxPkOnline = Math.max(4, Math.round(onlineBucket.length * 0.08));
        const maxPkOffice = Math.max(2, Math.round(maxPkOnline * 0.25));
        let pkOnlineKept = 0;
        onlineBucket = onlineBucket.filter((x) => {
          if (!x.isPakistan) return true;
          if (pkOnlineKept < maxPkOnline) {
            pkOnlineKept += 1;
            return true;
          }
          return false;
        });
        let pkOfficeKept = 0;
        officeBucket = officeBucket.filter((x) => {
          if (!x.isPakistan) return true;
          if (pkOfficeKept < maxPkOffice) {
            pkOfficeKept += 1;
            return true;
          }
          return false;
        });
      }

      if (onlineBucket.length > 0 && officeBucket.length > 0) {
        // Strict 80% Online / 20% Office composition (4 Online on top -> 1 Office)
        const targetOfficeTotal = Math.max(1, Math.round(onlineBucket.length * 0.25));
        const selectedOffice = officeBucket.slice(0, targetOfficeTotal);
        orderedList = [];
        let oi = 0;
        let fi = 0;
        while (oi < onlineBucket.length || fi < selectedOffice.length) {
          for (let k = 0; k < 4 && oi < onlineBucket.length; k += 1) {
            orderedList.push(onlineBucket[oi++]);
          }
          if (fi < selectedOffice.length) {
            orderedList.push(selectedOffice[fi++]);
          }
        }
      } else {
        orderedList = onlineBucket.length > 0 ? onlineBucket : officeBucket;
      }
    } else {
      const onlineFirst = sortBucket(annotated.filter((x) => x.isOnline));
      const officeSecond = sortBucket(annotated.filter((x) => !x.isOnline));
      orderedList = [...onlineFirst, ...officeSecond];
    }

    const start = (page - 1) * limit;
    const hasMore = start + limit < orderedList.length;
    const paged = orderedList.slice(start, start + limit).map(({ job: j, workModeTag, jobTags }) => {
      const extUrl =
        j.applyUrl && /^https?:\/\//i.test(j.applyUrl)
          ? j.applyUrl
          : j.link && /^https?:\/\//i.test(j.link)
            ? j.link
            : '';
      return {
        id: j.id,
        title: sanitizeSourceText(j.title, 'Remote Role'),
        company: sanitizeSourceText(j.company, 'Verified International Employer'),
        country: sanitizeSourceText(j.country || 'Global', 'Global'),
        cityTag: sanitizeSourceText(j.cityTag || 'Remote', 'Remote'),
        salary: sanitizeSourceText(j.salary, 'Competitive Salary'),
        salaryNumericPKR: j.salaryNumericPKR,
        type: sanitizeSourceText(j.type || 'Remote', 'Remote'),
        workModeTag,
        jobTags,
        category: sanitizeSourceText(j.category || 'International Roles', 'International Roles'),
        lastDate: j.lastDate || futureDateStr(14),
        publishedAt: j.publishedAt || j.createdAt || '',
        createdAt: j.createdAt || '',
        applyUrl: extUrl || undefined,
        description: sanitizeSourceText(j.description, 'Verified role — Managed by SUN AI.'),
        link: extUrl || '#apply-job',
      };
    });

    res.json({
      jobs: paged,
      page,
      hasMore,
      cities,
      workTypes,
    });
  });

  // Customer Job Application Endpoint (Captures 15% Owner Commission Metrics Privately)
  app.post('/api/public/jobs/apply', (req, res) => {
    try {
      const store = loadOperationalStore();
      const session = extractAccessSession(req, store);
      const b = req.body as {
        jobId?: string;
        applicantName?: string;
        applicantPhone?: string;
        note?: string;
      };
      const jobId = String(b.jobId || '').trim();
      const applicantName = String(b.applicantName || '').trim().slice(0, 80);
      const applicantPhone = normalizePhone(b.applicantPhone);
      const note = String(b.note || '').trim().slice(0, 500);

      if (!jobId || !applicantName || cleanPhoneDigits(applicantPhone).length < 9) {
        return res.status(400).json({ error: 'Job ID, Full Name, and valid Phone Number are required.' });
      }

      const job = store.ownerJobs.find((j) => j.id === jobId);
      if (!job) {
        return res.status(404).json({ error: 'Job listing not found.' });
      }

      const nowIso = new Date().toISOString();
      const appId = `APP${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const record: StoredJobApplication = {
        id: appId,
        jobId: job.id,
        jobTitle: job.title,
        company: job.company,
        city: job.cityTag,
        salary: job.salary,
        commission15PKR: Number(job.commission15PKR || Math.round((job.salaryNumericPKR || 75000) * 0.15)),
        applicantName,
        applicantPhone,
        customerId: session?.role === 'customer' ? session.customerId : undefined,
        note,
        status: 'Applied',
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      store.jobApplications.unshift(record);
      if (store.jobApplications.length > 500) store.jobApplications = store.jobApplications.slice(0, 500);

      upsertVisitorLeadFromChat(store, {
        visitorId: `job_${appId}`,
        name: applicantName,
        city: job.cityTag,
        message: `Job Applied: ${job.title} at ${job.company} (${applicantPhone})`,
      });
      recordDailySiteEvent(store, {
        visitorId: session?.customerId || `job_${appId}`,
        topic: `Job: ${job.cityTag}`,
      });
      compileAndRunSaniaDailyWork(store);
      saveOperationalStore(store);
      recordProfitLedgerJobApp(record);

      return res.json({
        ok: true,
        application: {
          id: record.id,
          jobTitle: record.jobTitle,
          company: record.company,
          status: record.status,
          createdAt: record.createdAt,
        },
      });
    } catch {
      return res.status(500).json({ error: 'Could not submit job application right now.' });
    }
  });

  // ==================== CHECKOUT ORDERS (COD / JAZZCASH / EASYPAISA / BANK + PROOF + 15% PROFIT) ====================
  app.post('/api/public/orders', (req, res) => {
    try {
      const store = loadOperationalStore();
      const session = extractAccessSession(req, store);
      const body = req.body as Partial<StoredOrder> & {
        kind?: string;
        productId?: string;
        quantity?: number;
        referralCode?: string;
      };

      const result = createSaniaManagedOrder(store, body, session);
      if (!result.ok) {
        return res.status(result.status).json({ error: result.error });
      }

      res.json({
        ok: true,
        order: result.order,
        profitEntry: result.profitEntry,
        walletSummary: result.walletSummary,
        dailyReport: result.dailyReport,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to save order right now.',
      });
    }
  });

  app.get('/api/public/orders/track', (req, res) => {
    const orderId = String(req.query.orderId || '').trim().toUpperCase().slice(0, 128);
    const contactDigits = cleanPhoneDigits(String(req.query.contact || ''));
    if (!orderId || contactDigits.length < 7) {
      return res.status(400).json({ error: 'Enter both your Order ID and at least 7 digits of your order phone number.' });
    }
    const store = loadOperationalStore();
    const matched = store.orders.find((o) => {
      if (o.id.toUpperCase() !== orderId) return false;
      const savedDigits = cleanPhoneDigits(o.buyerContact);
      return savedDigits.length >= 7 && savedDigits.slice(-7) === contactDigits.slice(-7);
    });
    if (!matched) {
      return res.status(404).json({ error: 'Order not found. Please check your Order ID and phone number.' });
    }
    return res.json({
      ok: true,
      order: {
        id: matched.id,
        title: matched.title,
        price: matched.price,
        currency: matched.currency,
        paymentMethod: matched.paymentMethod,
        paymentVerified: Boolean(matched.paymentVerified),
        status: matched.status,
        trackingStatus: matched.trackingStatus || 'Order Confirmed',
        courierName: matched.courierName || '',
        trackingNumber: matched.trackingNumber || '',
        buyerCity: matched.buyerCity,
        createdAt: matched.createdAt,
      },
    });
  });

  // ==================== PAID RESUME MAKER (500 PKR · ZERO FREE FILES) ====================
  app.post('/api/public/resume', async (req, res) => {
    try {
      const store = loadOperationalStore();
      const session = extractAccessSession(req, store);
      const b = req.body as {
        fullName?: string;
        city?: string;
        mobile?: string;
        email?: string;
        targetRole?: string;
        skills?: string;
        experience?: string;
        education?: string;
        paymentMethod?: string;
        transactionId?: string;
      };
      const fullName = String(b.fullName || '').trim().slice(0, 80);
      const city = String(b.city || 'Lahore').trim().slice(0, 60);
      const mobile = String(b.mobile || '').trim().slice(0, 40);
      const email = String(b.email || '').trim().slice(0, 100);
      const targetRole = String(b.targetRole || '').trim().slice(0, 100);
      const skills = String(b.skills || '').trim().slice(0, 400);
      const experience = String(b.experience || '').trim().slice(0, 600);
      const education = String(b.education || '').trim().slice(0, 300);
      const rawMethod = String(b.paymentMethod || 'JazzCash').trim().slice(0, 40);
      const paymentMethod = /easy/i.test(rawMethod)
        ? 'Easypaisa'
        : /bank/i.test(rawMethod)
          ? 'Bank Transfer'
          : 'JazzCash';
      const transactionId = String(b.transactionId || '').trim().slice(0, 80);

      if (!fullName || !mobile || !targetRole || !skills) {
        return res.status(400).json({ error: 'Please complete Name, Contact, Target Role, and Skills.' });
      }
      if (!isValidPaidReference(transactionId)) {
        return res.status(400).json({
          error: 'Valid JazzCash / Easypaisa Transaction ID (500 PKR) is required. Resume unlocks after Owner verifies your payment.',
        });
      }

      const skillsList = skills
        .split(/[,;\n]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 14);

      let summary = `Dedicated and result-oriented ${targetRole} based in ${city} with strong hands-on expertise in ${skillsList.slice(0, 4).join(', ')}. Committed to reliable performance, clear communication, and measurable business impact.`;
      let experienceSection =
        experience ||
        `• Practical work experience in ${targetRole}, managing daily responsibilities with high accuracy and timely delivery.\n• Collaborated effectively with teams and clients using ${skillsList.slice(0, 3).join(', ')}.`;
      let educationSection =
        education || 'Bachelor Qualification with Professional Skill Certification';

      const geminiResume = getGeminiClient();
      if (geminiResume) {
        try {
          const response = await Promise.race([
            geminiResume.models.generateContent({
              model: 'gemini-4-hydrogen',
              contents: `Create a clean JSON object in 100% English (keys: summary, experienceSection, educationSection) for an ATS-ready professional Resume.\nName: ${fullName}\nCity: ${city}\nTarget Role: ${targetRole}\nSkills: ${skills}\nRaw Experience: ${experience || 'Practical hands-on expertise'}\nRaw Education: ${education || 'Relevant academic qualification'}`,
              config: {
                responseMimeType: 'application/json',
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                maxOutputTokens: 600,
              },
            }),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 12000)),
          ]);
          const parsed = response ? (JSON.parse((response.text || '').trim()) as Partial<Record<string, string>>) : null;
          if (parsed?.summary && parsed?.experienceSection) {
            summary = String(parsed.summary).trim();
            experienceSection = String(parsed.experienceSection).trim();
            if (parsed.educationSection) educationSection = String(parsed.educationSection).trim();
          }
        } catch {
          // keep fallback cleanly
        }
      }

      const fullResumeText = [
        fullName.toUpperCase(),
        `${targetRole} | ${city} | ${mobile}${email ? ` | ${email}` : ''}`,
        '',
        'PROFESSIONAL SUMMARY',
        summary,
        '',
        'CORE SKILLS',
        skillsList.map((s) => `• ${s}`).join('\n'),
        '',
        'EXPERIENCE & HIGHLIGHTS',
        experienceSection,
        '',
        'EDUCATION & CERTIFICATIONS',
        educationSection,
      ].join('\n');

      const orderId = `RES${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 4).toUpperCase()}`;
      const generatedResume = {
        orderId,
        fullName,
        city,
        mobile,
        email,
        targetRole,
        summary,
        experienceSection,
        educationSection,
        skillsList,
        fullResumeText,
      };
      const order: StoredOrder = {
        id: orderId,
        kind: 'resume',
        title: `Professional Resume (500 PKR) — ${targetRole}`,
        buyerName: fullName,
        buyerContact: mobile,
        buyerCity: city,
        buyerCountry: 'Pakistan',
        customerId: session?.role === 'customer' ? session.customerId : undefined,
        baseAmount: 425,
        price: 500,
        currency: 'PKR',
        ownerProfit: 500,
        profit15Amount: 75,
        paymentMethod,
        transactionId,
        status: 'Pending Proof',
        trackingStatus: 'Order Confirmed',
        courierName: '',
        trackingNumber: '',
        paymentVerified: false,
        details: `Role: ${targetRole} · City: ${city}`,
        deliverableData: {
          kind: 'resume',
          resume: generatedResume,
        },
        createdAt: new Date().toISOString(),
      };

      store.orders.unshift(order);
      if (store.orders.length > 500) store.orders = store.orders.slice(0, 500);
      markMatchingLeadConverted(store, fullName, mobile, city, order.title);
      recordDailySiteEvent(store, {
        visitorId: session?.customerId || orderId,
        event: 'cv_maker_use',
        topic: 'CV Maker',
      });
      const latestReport = compileAndRunSaniaDailyWork(store, true);
      saveOperationalStore(store);
      const walletAndReport = buildSaniaWalletAndReportPayload(store, latestReport, order);

      res.json({
        ok: true,
        pendingVerification: true,
        message: 'Your payment is pending, owner will verify soon. Resume unlocks automatically once verified.',
        order: formatPublicOrderPayload(order),
        profitEntry: walletAndReport.profitEntry,
        walletSummary: walletAndReport.walletSummary,
        dailyReport: walletAndReport.dailyReport,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Resume generation failed.' });
    }
  });

  // ==================== CV CHECK & AUTO-FIX ====================
  app.post('/api/public/cv-check', async (req, res) => {
    try {
      const b = req.body as { candidateName?: string; targetRole?: string; cvText?: string };
      const candidateName = String(b.candidateName || 'Candidate').trim().slice(0, 80);
      const targetRole = String(b.targetRole || 'Professional Role').trim().slice(0, 100);
      const cvText = String(b.cvText || '').trim().slice(0, 4500);

      if (cvText.length < 20) {
        return res.status(400).json({ error: 'Please paste your CV text or load a text CV file (minimum 20 characters).' });
      }

      const mistakes: string[] = [];
      const fixesApplied: string[] = [];
      let scoreBefore = 62;

      if (!/[@]/.test(cvText)) {
        mistakes.push('Missing a clear Email address for client and employer replies.');
        fixesApplied.push('Added clean Contact Header layout with Email & Phone structure.');
        scoreBefore -= 8;
      }
      if (!/(\+?\d[\d\s-]{7,})/.test(cvText)) {
        mistakes.push('Contact phone number is missing or difficult to scan.');
        fixesApplied.push('Added dedicated contact line in header.');
        scoreBefore -= 8;
      }
      if (!/(summary|objective|profile|about)/i.test(cvText)) {
        mistakes.push('No Professional Summary at the top explaining your target role and strengths.');
        fixesApplied.push(`Added tailored 3-line Executive Summary for ${targetRole}.`);
        scoreBefore -= 10;
      }
      if (!/(skill|proficient|excel|communication|management|developer|sales)/i.test(cvText)) {
        mistakes.push('Core skills section is missing for fast review.');
        fixesApplied.push('Organized a structured Core Skills section.');
        scoreBefore -= 8;
      }
      if (cvText.length < 180) {
        mistakes.push('CV is too brief and needs measurable responsibilities or outcomes.');
        fixesApplied.push('Expanded concise notes into clear achievement bullets.');
        scoreBefore -= 6;
      }
      if (mistakes.length === 0) {
        mistakes.push('Formatting and action verbs can be sharpened for faster executive screening.');
        fixesApplied.push('Upgraded section headings, ATS formatting, and action-verb bullets.');
      }

      scoreBefore = Math.max(28, Math.min(78, scoreBefore));
      const scoreAfter = Math.min(96, Math.max(scoreBefore + 18, 86));

      let fixedCvText = [
        `${candidateName.toUpperCase()}`,
        `Target Role: ${targetRole} | Email: ${cvText.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i)?.[0] || 'your.email@example.com'} | Phone: ${cvText.match(/\+?\d[\d\s-]{8,14}/)?.[0]?.trim() || 'Add Contact Number'}`,
        '',
        'PROFESSIONAL SUMMARY',
        `Dependable and skilled ${targetRole} committed to quality execution, teamwork, and measurable workplace impact.`,
        '',
        'CORE COMPETENCIES & SKILLS',
        `• Role Expertise (${targetRole})  • Time Management  • Client & Team Communication  • Problem Solving`,
        '',
        'EXPERIENCE & BACKGROUND (CLEANED & FORMATTED)',
        cvText
          .split(/\n+/)
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line) => (line.startsWith('•') || line.startsWith('-') ? line : `• ${line}`))
          .join('\n'),
        '',
        'RECOMMENDED NEXT STEP',
        'Verify your contact details and highlight 1-2 measurable accomplishments.',
      ].join('\n');

      const geminiCv = getGeminiClient();
      if (geminiCv) {
        try {
          const response = await Promise.race([
            geminiCv.models.generateContent({
              model: 'gemini-4-hydrogen',
              contents: `Inspect this CV in 100% English for target role "${targetRole}" and candidate "${candidateName}". Return strict JSON with keys: mistakes (string[]), fixesApplied (string[]), fixedCvText (string).\nCV TEXT:\n${cvText.slice(0, 2500)}`,
              config: {
                responseMimeType: 'application/json',
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                maxOutputTokens: 900,
              },
            }),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 12000)),
          ]);
          const parsed = response
            ? (JSON.parse((response.text || '').trim()) as {
                mistakes?: string[];
                fixesApplied?: string[];
                fixedCvText?: string;
              })
            : null;
          if (parsed && Array.isArray(parsed.mistakes) && parsed.mistakes.length > 0 && parsed.fixedCvText) {
            mistakes.splice(0, mistakes.length, ...parsed.mistakes.slice(0, 6).map(String));
            if (Array.isArray(parsed.fixesApplied) && parsed.fixesApplied.length > 0) {
              fixesApplied.splice(0, fixesApplied.length, ...parsed.fixesApplied.slice(0, 6).map(String));
            }
            fixedCvText = String(parsed.fixedCvText).trim();
          }
        } catch {
          // fallback cleanly
        }
      }

      const store = loadOperationalStore();
      upsertVisitorLeadFromChat(store, {
        visitorId: `cv_${Date.now().toString(36)}`,
        name: candidateName,
        message: `CV Check for ${targetRole}: ${cvText.slice(0, 120)}`,
      });
      recordDailySiteEvent(store, {
        visitorId: `cv_${Date.now().toString(36)}`,
        event: 'cv_maker_use',
        topic: 'CV Maker',
      });
      saveOperationalStore(store);

      res.json({
        ok: true,
        result: {
          scoreBefore,
          scoreAfter,
          mistakes,
          fixesApplied,
          fixedCvText,
          candidateName,
          targetRole,
        },
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to check CV right now.' });
    }
  });

  // ==================== PAID BUSINESS FILE GENERATOR (3L / 5L / 10L) ====================
  app.post('/api/public/business-file', async (req, res) => {
    try {
      const store = loadOperationalStore();
      const session = extractAccessSession(req, store);
      const b = req.body as {
        tier?: string;
        clientName?: string;
        companyName?: string;
        companyWork?: string;
        city?: string;
        mobile?: string;
        paymentMethod?: string;
        transactionId?: string;
      };

      const TIER_MAP: Record<string, { label: string; pricePKR: number; years: number; depthNote: string }> = {
        '3_lakh': { label: 'OPTION 1 · 3 LAKH — Normal Business File', pricePKR: 300000, years: 1, depthNote: 'Clear 12-Month Launch & Profit File' },
        '5_lakh': { label: 'OPTION 2 · 5 LAKH — Best Business File', pricePKR: 500000, years: 3, depthNote: 'Investor & Bank-Ready 3-Year Expansion File' },
        '10_lakh': { label: 'OPTION 3 · 10 LAKH — Super VIP Business File', pricePKR: 1000000, years: 5, depthNote: 'Full Corporate 5-Year Super VIP File' },
      };

      const tierCfg = TIER_MAP[String(b.tier || '')];
      if (!tierCfg) {
        return res.status(400).json({ error: 'Only 3 Corporate Business File options are supported: 3 Lakh, 5 Lakh, or 10 Lakh.' });
      }

      const clientName = String(b.clientName || '').trim().slice(0, 80);
      const companyName = String(b.companyName || '').trim().slice(0, 120);
      const companyWork = String(b.companyWork || '').trim().slice(0, 800);
      const city = String(b.city || 'Pakistan').trim().slice(0, 60);
      const mobile = String(b.mobile || '').trim().slice(0, 40);
      const rawMethod = String(b.paymentMethod || 'JazzCash').trim().slice(0, 40);
      const paymentMethod = /easy/i.test(rawMethod)
        ? 'Easypaisa'
        : /bank/i.test(rawMethod)
          ? 'Bank Transfer'
          : 'JazzCash';
      const transactionId = String(b.transactionId || '').trim().slice(0, 80);

      if (!clientName || !companyName || !companyWork || !mobile) {
        return res.status(400).json({ error: 'Please complete all required Business File fields.' });
      }
      if (!isValidPaidReference(transactionId)) {
        return res.status(400).json({ error: `Valid JazzCash / Easypaisa Transaction ID (${tierCfg.pricePKR.toLocaleString('en-US')} PKR) is required. File unlocks after Owner verifies payment.` });
      }

      let sections = {
        companyOverview: `Company Name: ${companyName}\nClient / Founder: ${clientName}\nCity: ${city}\nCore Business Scope: ${companyWork}\nPackage: ${tierCfg.label} (${tierCfg.depthNote}).`,
        businessPlan: `Phase 1 (Months 1-3): Legal registration, brand identity setup in ${city}, supplier onboarding, and core launch for ${companyName}.\nPhase 2 (Months 4-12): Local and digital B2B growth, dedicated sales team, and operational quality control.\nPhase 3 (${tierCfg.years}-Year Outlook): Expanding branch coverage, institutional vendor registrations, and structured leadership reporting.`,
        profitCalculation: `Projected Financial Calculation (${tierCfg.years}-Year Forecast):\n• Monthly Gross Revenue Target: PKR ${(tierCfg.pricePKR * 2.4).toLocaleString('en-US')}\n• Operating & Team Expenses (~55%): PKR ${(tierCfg.pricePKR * 1.32).toLocaleString('en-US')}\n• Estimated Monthly Net Profit (~45% Margin): PKR ${(tierCfg.pricePKR * 1.08).toLocaleString('en-US')}\n• Estimated Annual Net Surplus: PKR ${(tierCfg.pricePKR * 12.96).toLocaleString('en-US')}\n• Expected Break-Even Window: Months 5–7 with disciplined capital control.`,
        companyProfile: `${companyName} is a growth-focused enterprise headquartered in ${city}, led by ${clientName}, delivering structured solutions in: ${companyWork}.\n\nVision: Establish a high-trust corporate presence backed by transparent financial governance.`,
      };

      const geminiBiz = getGeminiClient();
      if (geminiBiz) {
        try {
          const response = await Promise.race([
            geminiBiz.models.generateContent({
              model: 'gemini-4-hydrogen',
              contents: `Prepare a crisp JSON object in clean English ONLY (keys: companyOverview, businessPlan, profitCalculation, companyProfile) for a ${tierCfg.label} (${tierCfg.pricePKR.toLocaleString('en-US')} PKR) in ${city}.\nClient: ${clientName}\nCompany Name: ${companyName}\nBusiness Scope: ${companyWork}`,
              config: {
                responseMimeType: 'application/json',
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                maxOutputTokens: 900,
              },
            }),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 12000)),
          ]);
          const parsed = response ? (JSON.parse((response.text || '').trim()) as Partial<typeof sections>) : null;
          if (parsed && parsed.companyOverview && parsed.businessPlan && parsed.profitCalculation && parsed.companyProfile) {
            sections = {
              companyOverview: String(parsed.companyOverview),
              businessPlan: String(parsed.businessPlan),
              profitCalculation: String(parsed.profitCalculation),
              companyProfile: String(parsed.companyProfile),
            };
          }
        } catch {
          // keep fallback
        }
      }

      const orderId = `BF${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 4).toUpperCase()}`;
      const baseAmount = Math.round(tierCfg.pricePKR / 1.15);
      const generatedBusinessFile = {
        orderId,
        tierLabel: tierCfg.label,
        pricePKR: tierCfg.pricePKR,
        companyName,
        clientName,
        city,
        sections,
      };
      const order: StoredOrder = {
        id: orderId,
        kind: 'business_file',
        title: `BUSINESS FILE (${tierCfg.label}) — ${companyName}`,
        buyerName: clientName,
        buyerContact: mobile,
        buyerCity: city,
        buyerCountry: 'Pakistan',
        customerId: session?.role === 'customer' ? session.customerId : undefined,
        baseAmount,
        price: tierCfg.pricePKR,
        currency: 'PKR',
        ownerProfit: tierCfg.pricePKR,
        profit15Amount: tierCfg.pricePKR - baseAmount,
        paymentMethod,
        transactionId,
        status: 'Pending Proof',
        trackingStatus: 'Order Confirmed',
        courierName: '',
        trackingNumber: '',
        paymentVerified: false,
        details: `${companyName} · ${city} · ${companyWork.slice(0, 180)}`,
        deliverableData: {
          kind: 'business_file',
          businessFile: generatedBusinessFile,
        },
        createdAt: new Date().toISOString(),
      };

      store.orders.unshift(order);
      if (store.orders.length > 500) store.orders = store.orders.slice(0, 500);
      markMatchingLeadConverted(store, clientName, mobile, city, order.title);
      recordDailySiteEvent(store, {
        visitorId: session?.customerId || orderId,
        event: 'business_file_view',
        topic: 'Business Files',
      });
      const latestReport = compileAndRunSaniaDailyWork(store, true);
      saveOperationalStore(store);
      const walletAndReport = buildSaniaWalletAndReportPayload(store, latestReport, order);

      res.json({
        ok: true,
        pendingVerification: true,
        message: 'Your payment is pending, owner will verify soon. Business File unlocks automatically once verified.',
        order: formatPublicOrderPayload(order),
        profitEntry: walletAndReport.profitEntry,
        walletSummary: walletAndReport.walletSummary,
        dailyReport: walletAndReport.dailyReport,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to process Business File right now.' });
    }
  });

  // Strict verification-gated deliverable lookup for Paid Resume & Business File orders
  app.get('/api/public/digital-deliverable', (req, res) => {
    const store = loadOperationalStore();
    const session = extractAccessSession(req, store);
    const orderId = String(req.query.orderId || '').trim().toUpperCase().slice(0, 128);
    const contactRaw = String(req.query.contact || '').trim().slice(0, 120);
    const contactDigits = cleanPhoneDigits(contactRaw);

    if (!orderId) {
      return res.status(400).json({ error: 'Order ID is required.' });
    }
    const order = store.orders.find((o) => o.id.toUpperCase() === orderId);
    if (!order) {
      return res.status(404).json({ error: 'Order not found. Please check your Order ID.' });
    }

    let authorized = false;
    if (session?.role === 'owner') {
      authorized = true;
    } else if (session?.role === 'customer' && session.customerId) {
      const cust = store.customerCredentials.find((c) => c.id === session.customerId);
      const custDigits = cleanPhoneDigits(cust?.phone || '');
      const savedDigits = cleanPhoneDigits(order.buyerContact);
      if (
        order.customerId === session.customerId ||
        (custDigits.length >= 7 && savedDigits.length >= 7 && custDigits.slice(-7) === savedDigits.slice(-7))
      ) {
        authorized = true;
      }
    }
    if (!authorized) {
      const savedDigits = cleanPhoneDigits(order.buyerContact);
      if (contactDigits.length >= 7 && savedDigits.length >= 7 && contactDigits.slice(-7) === savedDigits.slice(-7)) {
        authorized = true;
      } else if (contactRaw && contactRaw.toLowerCase() === order.buyerContact.trim().toLowerCase()) {
        authorized = true;
      }
    }

    if (!authorized) {
      return res.status(403).json({
        locked: true,
        error: 'Enter the matching Phone Number used on this order (or login with your buyer account).',
      });
    }

    if (order.status === 'Rejected') {
      return res.status(403).json({
        ok: false,
        locked: true,
        rejected: true,
        status: order.status,
        error: 'Payment proof was rejected by Owner. This file remains locked.',
      });
    }

    if (!isOrderProfitVerified(order)) {
      return res.status(403).json({
        ok: false,
        locked: true,
        status: order.status,
        error: 'Your payment is pending verification. Once Owner verifies your TID in Owner View, click Check Again to open your file.',
      });
    }

    if (!order.deliverableData) {
      return res.status(404).json({
        ok: false,
        error: 'No generated file is attached to this order.',
      });
    }

    return res.json({
      ok: true,
      unlocked: true,
      kind: order.kind,
      order: formatPublicOrderPayload(order),
      ...(order.deliverableData.kind === 'resume'
        ? { resume: order.deliverableData.resume }
        : { businessFile: order.deliverableData.businessFile }),
    });
  });

  // ==================== IN-WEBSITE CONTACT & PROJECT APPLY ====================
  app.post('/api/public/contact', (req, res) => {
    try {
      const b = req.body as Partial<StoredContactMessage>;
      const name = String(b.name || '').trim().slice(0, 80);
      const email = String(b.email || '').trim().slice(0, 120);
      const subject = String(b.subject || '').trim().slice(0, 140);
      const message = String(b.message || '').trim().slice(0, 1500);
      if (!name || !email || !message) {
        return res.status(400).json({ error: 'Please complete Name, Email/Phone, and Message.' });
      }
      const store = loadOperationalStore();
      store.contactMessages.unshift({
        id: `msg_${Date.now().toString(36)}`,
        name,
        email,
        subject: subject || 'Website Inquiry',
        message,
        createdAt: new Date().toISOString(),
      });
      if (store.contactMessages.length > 200) store.contactMessages = store.contactMessages.slice(0, 200);
      saveOperationalStore(store);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Could not send message right now.' });
    }
  });

  app.post('/api/public/project-apply', (req, res) => {
    try {
      const b = req.body as { name?: string; phone?: string; selectedPackage?: string; projectDetails?: string };
      const name = String(b.name || '').trim().slice(0, 80);
      const phone = String(b.phone || '').trim().slice(0, 40);
      const selectedPackage = String(b.selectedPackage || '').trim().slice(0, 100);
      const projectDetails = String(b.projectDetails || '').trim().slice(0, 1500);

      if (!name || !phone || !selectedPackage || !projectDetails) {
        return res.status(400).json({ error: 'Please complete Name, Phone, Which Package, and Project Details.' });
      }

      const nowIso = new Date().toISOString();
      const applicationId = `PRJ-${Date.now().toString(36).toUpperCase()}`;
      const store = loadOperationalStore();

      store.contactMessages.unshift({
        id: applicationId,
        name,
        email: `Phone: ${phone}`,
        subject: `Project Application: ${selectedPackage}`,
        message: projectDetails,
        createdAt: nowIso,
      });
      if (store.contactMessages.length > 200) store.contactMessages = store.contactMessages.slice(0, 200);

      store.leads.unshift({
        id: `lead_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        visitorId: applicationId,
        name,
        contact: phone,
        city: 'Project Inquiry',
        serviceInterest: selectedPackage,
        summary: projectDetails.slice(0, 220),
        stage: 'Warm Lead',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      if (store.leads.length > 200) store.leads = store.leads.slice(0, 200);

      saveOperationalStore(store);
      return res.json({ ok: true, applicationId });
    } catch {
      return res.status(500).json({ error: 'Unable to submit project application right now.' });
    }
  });

  // ==================== DAILY STREAK CHECK-IN ====================
  app.post('/api/streak/checkin', (req, res) => {
    try {
      const b = req.body as { streakKey?: string };
      const streakKey = String(b.streakKey || '').trim().slice(0, 80);
      if (!streakKey) {
        return res.status(400).json({ error: 'Please refresh your browser to sync your Daily Streak.' });
      }

      const today = todayDateStr();
      const yesterday = yesterdayDateStr();
      const store = loadOperationalStore();
      const existing = store.streaks[streakKey];

      let next: StoredStreak;
      let statusToday: 'new' | 'incremented' | 'same_day' | 'broken_restarted' = 'new';

      if (!existing) {
        next = { currentStreak: 1, longestStreak: 1, lastVisitDate: today, totalVisits: 1 };
        statusToday = 'new';
      } else if (existing.lastVisitDate === today) {
        next = existing;
        statusToday = 'same_day';
      } else if (existing.lastVisitDate === yesterday) {
        const incremented = existing.currentStreak + 1;
        next = {
          currentStreak: incremented,
          longestStreak: Math.max(existing.longestStreak, incremented),
          lastVisitDate: today,
          totalVisits: existing.totalVisits + 1,
        };
        statusToday = 'incremented';
      } else {
        next = {
          currentStreak: 1,
          longestStreak: Math.max(existing.longestStreak, 1),
          lastVisitDate: today,
          totalVisits: existing.totalVisits + 1,
        };
        statusToday = 'broken_restarted';
      }

      store.streaks[streakKey] = next;
      saveOperationalStore(store);
      res.json({ ...next, statusToday });
    } catch {
      res.status(500).json({ error: 'Could not update streak right now.' });
    }
  });

  class GeminiChatError extends Error {
    status: number;
    constructor(status: number, message: string) {
      super(message);
      this.status = status;
    }
  }

  function classifyGeminiChatError(err: unknown): GeminiChatError {
    if (err instanceof GeminiChatError) return err;
    const rawMsg = sanitizeGeminiReplySecrets(err instanceof Error ? err.message : String(err || ''));
    const errName = err instanceof Error ? err.name : '';
    const statusProp =
      typeof err === 'object' && err !== null && 'status' in err ? Number((err as { status?: unknown }).status) : 0;
    console.error('[Sania Gemini Error]', statusProp || errName || 'no-status', rawMsg.slice(0, 240));

    if (
      statusProp === 400 ||
      /api[_\s-]*key[_\s-]*(invalid|not valid|missing|expired)|invalid api key|API_KEY_INVALID/i.test(rawMsg)
    ) {
      return new GeminiChatError(
        400,
        'Your Gemini API key appears invalid. Please check GEMINI_API_KEY in AI Studio Settings > Secrets and try again.'
      );
    }
    if (statusProp === 401 || /unauthenticated|invalid authentication/i.test(rawMsg)) {
      return new GeminiChatError(
        401,
        'Gemini API authentication failed. Please check GEMINI_API_KEY in AI Studio Settings > Secrets.'
      );
    }
    if (statusProp === 403 || /permission[_\s-]*denied|forbidden|unregistered caller/i.test(rawMsg)) {
      return new GeminiChatError(
        403,
        'Gemini API access was denied for this key. Please verify permissions for GEMINI_API_KEY in Settings > Secrets.'
      );
    }
    if (statusProp === 404 || /\bnot[_\s-]*found\b/i.test(rawMsg)) {
      return new GeminiChatError(
        502,
        'Gemini model endpoint returned 404 Not Found. Please verify your Gemini API configuration.'
      );
    }
    if (statusProp === 429 || /resource[_\s-]*exhausted|quota|rate limit|429/i.test(rawMsg)) {
      return new GeminiChatError(
        429,
        'Gemini API quota or rate limit was reached right now. Please wait a moment and try again.'
      );
    }
    if (/timed?\s*out|timeout|abort/i.test(rawMsg)) {
      return new GeminiChatError(
        504,
        'Could not complete the reply right now. Please try again.'
      );
    }
    if (statusProp > 0 || /fetch failed|ECONN|ENOTFOUND|network|google|genai|ApiError/i.test(`${errName} ${rawMsg}`)) {
      return new GeminiChatError(
        502,
        `Could not reach Gemini AI right now (${statusProp || errName || 'network'}). Please verify GEMINI_API_KEY in Settings > Secrets and try again.`
      );
    }
    return new GeminiChatError(
      500,
      `Unable to process chat request right now (${errName || 'server error'}).`
    );
  }

  type GeminiTurn = { role: 'user' | 'model'; parts: Array<{ text: string }> };

  function buildGeminiConversationTurns(
    historyItems: Array<{ sender: string; text: string }>,
    currentUserMessage: string
  ): GeminiTurn[] {
    const rawTurns: GeminiTurn[] = [];
    for (const h of historyItems) {
      const txt = String(h?.text || '').trim();
      if (!txt) continue;
      const role: 'user' | 'model' = h.sender === 'sania' ? 'model' : 'user';
      // Skip leading assistant welcome bubbles so contents start cleanly with a user turn
      if (rawTurns.length === 0 && role === 'model') continue;
      const last = rawTurns[rawTurns.length - 1];
      if (last && last.role === role) {
        last.parts[0].text = `${last.parts[0].text}\n${txt}`;
      } else {
        rawTurns.push({ role, parts: [{ text: txt }] });
      }
    }

    const currentTxt = currentUserMessage.trim();
    const lastTurn = rawTurns[rawTurns.length - 1];
    if (lastTurn && lastTurn.role === 'user') {
      // Avoid duplicating if caller history already pushed the current message as the final turn
      if (lastTurn.parts[0].text !== currentTxt) {
        lastTurn.parts[0].text = `${lastTurn.parts[0].text}\n${currentTxt}`;
      }
    } else {
      rawTurns.push({ role: 'user', parts: [{ text: currentTxt }] });
    }
    return rawTurns;
  }

  const placeAndConfirmOrderDeclaration: FunctionDeclaration = {
    name: 'place_and_confirm_order',
    description:
      'ONLY call AFTER the customer has explicitly confirmed their summarized order details in chat. Saves the confirmed customer order into SUN AI & Firebase sync, calculates 15% Owner Profit, updates Daily Report, and returns the real Order ID.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        kind: {
          type: Type.STRING,
          description:
            'Service category: interview (500 PKR), resume (500 PKR), course (English Speaking 1500, Computer Basics 1500, CV Making 1000, Interview Prep 1000, or all-courses-bundle 2000), vip (5000 PKR), business_file (300000/500000/1000000 PKR).',
        },
        itemSlug: {
          type: Type.STRING,
          description:
            'Optional exact course slug: english-speaking, computer-basics, cv-making, interview-preparation, or all-courses-bundle.',
        },
        title: {
          type: Type.STRING,
          description: 'Clear item/service title, e.g. English Speaking Course or Interview Preparation Kit.',
        },
        buyerName: {
          type: Type.STRING,
          description: 'Customer full name.',
        },
        buyerContact: {
          type: Type.STRING,
          description: 'Customer phone/mobile number (at least 7 digits).',
        },
        deliveryAddress: {
          type: Type.STRING,
          description: 'Customer full delivery street/house/area address.',
        },
        buyerCity: {
          type: Type.STRING,
          description: 'Customer city (e.g. Lahore, Karachi, Islamabad).',
        },
        paymentMethod: {
          type: Type.STRING,
          description: 'One of: Cash on Delivery, JazzCash, Easypaisa, Bank Transfer.',
        },
        transactionId: {
          type: Type.STRING,
          description: 'Required payment Transaction ID if paymentMethod is JazzCash, Easypaisa, or Bank Transfer. Optional for Cash on Delivery.',
        },
        referralCode: {
          type: Type.STRING,
          description: 'Optional promo/referral code such as SUNAI5 for 5% OFF.',
        },
        tierOrPackage: {
          type: Type.STRING,
          description: 'Optional tier note such as 3L, 5L, or 10L for business_file.',
        },
        details: {
          type: Type.STRING,
          description: 'Optional extra notes from customer.',
        },
      },
      required: ['kind', 'title', 'buyerName', 'buyerContact', 'deliveryAddress', 'buyerCity', 'paymentMethod'],
    },
  };

  const trackCustomerOrderDeclaration: FunctionDeclaration = {
    name: 'track_customer_order',
    description:
      'Look up real-time order tracking status, courier name, tracking number, and payment status by Order ID (and customer phone number for privacy verification).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        orderId: {
          type: Type.STRING,
          description: 'Order ID such as ORD..., BF..., or RES...',
        },
        contact: {
          type: Type.STRING,
          description: 'Customer phone number (at least 7 digits) associated with the order.',
        },
      },
      required: ['orderId'],
    },
  };

  const showPaymentBoxDeclaration: FunctionDeclaration = {
    name: 'show_payment_box',
    description:
      'ALWAYS call this tool whenever the customer is ready to pay, asks how to pay, selects a paid service/product to buy, or asks for JazzCash / Easypaisa payment details. NEVER ask for payment or write JazzCash/Easypaisa numbers or ask for Transaction ID in normal chat lines — open this Payment Box UI instead.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        kind: {
          type: Type.STRING,
          description:
            'Service category: interview (500 PKR), resume (500 PKR), course (English Speaking 1500, Computer Basics 1500, CV Making 1000, Interview Prep 1000, or all-courses-bundle 2000), vip (5000 PKR), business_file (300000/500000/1000000 PKR).',
        },
        itemSlug: {
          type: Type.STRING,
          description:
            'Optional exact course slug: english-speaking, computer-basics, cv-making, interview-preparation, or all-courses-bundle.',
        },
        title: {
          type: Type.STRING,
          description: 'Clear item or service title, e.g. English Speaking Course, Interview Preparation Kit, ATS Resume, VIP Package, or Business File.',
        },
        buyerName: {
          type: Type.STRING,
          description: 'Customer full name if shared in chat.',
        },
        buyerContact: {
          type: Type.STRING,
          description: 'Customer phone number if shared in chat.',
        },
        deliveryAddress: {
          type: Type.STRING,
          description: 'Customer delivery address if shared in chat.',
        },
        buyerCity: {
          type: Type.STRING,
          description: 'Customer city if shared in chat.',
        },
        tierOrPackage: {
          type: Type.STRING,
          description: 'Optional tier note such as 3L, 5L, or 10L for business_file.',
        },
        referralCode: {
          type: Type.STRING,
          description: 'Optional promo/referral code such as SUNAI5 for 5% OFF.',
        },
        quantity: {
          type: Type.NUMBER,
          description: 'Optional item quantity (defaults to 1).',
        },
      },
      required: ['kind', 'title'],
    },
  };

  const escalateQuestionToOwnerDeclaration: FunctionDeclaration = {
    name: 'escalate_question_to_owner',
    description:
      'ALWAYS call this tool when a customer asks a difficult, unusual, technical, complaint, custom refund, partnership, or out-of-policy question that Sania cannot answer 100% from SUN AI facts. Saves the question directly into Owner View and instructs Sania to reply: "Owner will reply soon".',
    parameters: {
      type: Type.OBJECT,
      properties: {
        questionSummary: {
          type: Type.STRING,
          description: 'Short clear summary of the customer difficult question.',
        },
        visitorName: {
          type: Type.STRING,
          description: 'Customer name if known.',
        },
        reason: {
          type: Type.STRING,
          description: 'Why this requires Owner personal reply.',
        },
      },
      required: ['questionSummary'],
    },
  };

  interface SaniaPaymentBoxPayload {
    id: string;
    kind: StoredOrder['kind'];
    itemSlug?: string;
    title: string;
    totalAmount: number;
    currency: string;
    discountApplied: number;
    referralCode?: string;
    buyerName?: string;
    buyerContact?: string;
    deliveryAddress?: string;
    buyerCity?: string;
    tierOrPackage?: string;
    quantity?: number;
    jazzCashNumber: string;
    jazzCashAccountName: string;
    easypaisaNumber: string;
    easypaisaAccountName: string;
  }

  function buildSaniaPaymentBoxPayload(
    store: SunaiOperationalStore,
    args: Record<string, unknown>,
    visitorFallback?: { buyerName?: string; buyerContact?: string; buyerCity?: string }
  ): { ok: true; paymentBox: SaniaPaymentBoxPayload } | { ok: false; error: string } {
    const ALLOWED_KINDS: Record<string, number> = {
      shop_product: 1,
      interview: 500,
      resume: 500,
      course: 1000,
      vip: 5000,
      business_file: 300000,
    };
    const DEFAULT_SERVICE_INFO: Record<string, { title: string; price: number }> = {
      interview: { title: 'Interview Preparation Kit (Urdu + English)', price: 500 },
      resume: { title: 'Professional ATS Resume (500 PKR)', price: 500 },
      course: { title: 'SUN AI Career Courses (4 Practical Tracks Bundle)', price: 2000 },
      vip: { title: 'SUN AI VIP Executive Package (Complete Bundle)', price: 5000 },
      business_file: { title: 'BUSINESS FILE (3 Lakh / 1-Year Plan)', price: 300000 },
    };

    const rawKind = String(args.kind || '').trim().toLowerCase();
    const kind: StoredOrder['kind'] = rawKind in ALLOWED_KINDS ? (rawKind as StoredOrder['kind']) : 'interview';
    let title = String(args.title || '').trim().slice(0, 160);
    let itemSlug = String(args.itemSlug || args.courseSlug || '').trim().toLowerCase().slice(0, 64);
    let rawPrice = 0;
    let currency = 'PKR';
    const qty = Math.max(1, Number(args.quantity) || 1);

    if (kind === 'shop_product') {
      const activeProducts = store.ownerProducts.filter((p) => p && p.active !== false);
      if (activeProducts.length === 0) {
        return {
          ok: false,
          error:
            'Shop Products mein abhi 0 items hain. Customer ko ATS Resume (500 PKR), Interview Kit (500 PKR), English Speaking / Computer Basics (1,500 PKR), CV Making / Interview Prep Course (1,000 PKR), All Courses Bundle (2,000 PKR), VIP Package (5,000 PKR), ya Business File batayein.',
        };
      }
      const matched =
        activeProducts.find((p) => title && p.title.toLowerCase().includes(title.toLowerCase())) || activeProducts[0];
      title = title || `${matched.title}${qty > 1 ? ` × ${qty}` : ''}`;
      rawPrice = matched.price * qty;
      currency = matched.currency || 'PKR';
    } else if (kind === 'business_file') {
      const tierHint = `${String(args.tierOrPackage || '')} ${title}`.toLowerCase();
      if (/10\s*l|1000000|1,000,000|5[\s-]*year|vip/.test(tierHint)) {
        rawPrice = 1000000;
        title = title || 'BUSINESS FILE (10 Lakh / 5-Year VIP Plan)';
      } else if (/5\s*l|500000|500,000|3[\s-]*year/.test(tierHint)) {
        rawPrice = 500000;
        title = title || 'BUSINESS FILE (5 Lakh / 3-Year Plan)';
      } else {
        rawPrice = 300000;
        title = title || 'BUSINESS FILE (3 Lakh / 1-Year Plan)';
      }
    } else if (kind === 'course') {
      const hint = `${itemSlug} ${title}`.toLowerCase();
      if (!itemSlug) {
        if (hint.includes('english')) itemSlug = 'english-speaking';
        else if (hint.includes('computer')) itemSlug = 'computer-basics';
        else if (hint.includes('cv')) itemSlug = 'cv-making';
        else if (hint.includes('interview')) itemSlug = 'interview-preparation';
      }
      if (itemSlug && itemSlug in COURSE_PRICE_MAP) {
        const courseMeta = COURSE_PRICE_MAP[itemSlug as CourseSlug];
        title = title || courseMeta.title;
        rawPrice = courseMeta.pricePKR * qty;
      } else {
        itemSlug = 'all-courses-bundle';
        const def = DEFAULT_SERVICE_INFO.course;
        title = title || def.title;
        rawPrice = def.price * qty;
      }
    } else {
      const def = DEFAULT_SERVICE_INFO[kind] || DEFAULT_SERVICE_INFO.interview;
      title = title || def.title;
      rawPrice = def.price * qty;
    }

    const referralCodeInput = String(args.referralCode || '').trim().toUpperCase().slice(0, 20);
    const validReferral =
      referralCodeInput === 'SUNAI5' ||
      store.customerCredentials.some((c) => c.referralCode === referralCodeInput);
    const discountApplied = validReferral ? Math.round(rawPrice * 0.05) : 0;
    const totalAmount = Math.max(1, rawPrice - discountApplied);

    return {
      ok: true,
      paymentBox: {
        id: `paybox_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        kind,
        ...(itemSlug ? { itemSlug } : {}),
        title,
        totalAmount,
        currency,
        discountApplied,
        referralCode: validReferral ? referralCodeInput : undefined,
        buyerName:
          String(args.buyerName || visitorFallback?.buyerName || '').trim().slice(0, 80) || undefined,
        buyerContact:
          String(args.buyerContact || visitorFallback?.buyerContact || '').trim().slice(0, 80) || undefined,
        deliveryAddress: String(args.deliveryAddress || '').trim().slice(0, 240) || undefined,
        buyerCity:
          String(args.buyerCity || visitorFallback?.buyerCity || '').trim().slice(0, 80) || undefined,
        tierOrPackage: args.tierOrPackage ? String(args.tierOrPackage).trim().slice(0, 40) : undefined,
        quantity: qty > 1 ? qty : undefined,
        jazzCashNumber: store.ownerProfile.jazzCashNumber.trim(),
        jazzCashAccountName: store.ownerProfile.jazzCashAccountName.trim(),
        easypaisaNumber: store.ownerProfile.easypaisaNumber.trim(),
        easypaisaAccountName: store.ownerProfile.easypaisaAccountName.trim(),
      },
    };
  }

  const getSaniaDailyReportAndWalletDeclaration: FunctionDeclaration = {
    name: 'get_sania_daily_report_and_wallet',
    description:
      'Owner-only tool: Fetch real-time 15% Profit Wallet totals, all-time/today orders count, and full Daily Report directly from SUN AI live data.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        includeRecentOrders: {
          type: Type.BOOLEAN,
          description: 'Whether to include the latest 5 order summaries.',
        },
      },
    },
  };

  async function generateSaniaGeminiManagedReply(params: {
    turns: GeminiTurn[];
    systemInstruction: string;
    isVerifiedOwner: boolean;
    store: SunaiOperationalStore;
    session: { role: AccessRole; customerId?: string } | null;
    visitorId: string;
    rawUserMessage: string;
    visitorFallback?: { buyerName?: string; buyerContact?: string; buyerCity?: string; customerEmail?: string };
  }): Promise<{
    replyText: string;
    createdOrder?: ReturnType<typeof formatPublicOrderPayload>;
    paymentBox?: SaniaPaymentBoxPayload;
    profitEntry?: ReturnType<typeof buildSaniaWalletAndReportPayload>['profitEntry'];
    walletSummary?: ReturnType<typeof buildSaniaWalletAndReportPayload>['walletSummary'];
    dailyReport?: ReturnType<typeof buildSaniaWalletAndReportPayload>['dailyReport'];
  }> {
    const gemini = getGeminiClient();
    if (!gemini) {
      throw new GeminiChatError(
        503,
        'Gemini API key is not connected yet. Please paste your GEMINI_API_KEY in AI Studio Settings > Secrets so Sania can reply live.'
      );
    }

    const functionDeclarations: FunctionDeclaration[] = params.isVerifiedOwner
      ? [
          showPaymentBoxDeclaration,
          placeAndConfirmOrderDeclaration,
          trackCustomerOrderDeclaration,
          getSaniaDailyReportAndWalletDeclaration,
        ]
      : [
          showPaymentBoxDeclaration,
          placeAndConfirmOrderDeclaration,
          trackCustomerOrderDeclaration,
          escalateQuestionToOwnerDeclaration,
        ];

    const timeoutError = new GeminiChatError(
      504,
      params.isVerifiedOwner
        ? 'Could not complete the reply right now. Please try again.'
        : 'Could not complete your reply right now. Please try sending your message again.'
    );

    const aiPromise = (async () => {
      try {
        const contents: Array<Record<string, unknown>> = [...params.turns];
        let createdOrder: ReturnType<typeof formatPublicOrderPayload> | undefined;
        let paymentBox: SaniaPaymentBoxPayload | undefined;
        let profitEntry: ReturnType<typeof buildSaniaWalletAndReportPayload>['profitEntry'] | undefined;
        let walletSummary: ReturnType<typeof buildSaniaWalletAndReportPayload>['walletSummary'] | undefined;
        let dailyReport: ReturnType<typeof buildSaniaWalletAndReportPayload>['dailyReport'] | undefined;

        for (let step = 0; step < 3; step++) {
          const response = await gemini.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: contents as unknown as Parameters<typeof gemini.models.generateContent>[0]['contents'],
            config: {
              systemInstruction: params.systemInstruction,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              tools: [{ functionDeclarations }],
            },
          });

          const fnCalls = response.functionCalls;
          if (!fnCalls || fnCalls.length === 0) {
            const txt = (response.text || '').trim();
            if (!txt) {
              throw new GeminiChatError(502, 'Gemini returned an empty reply. Please try again.');
            }
            return {
              replyText: txt,
              createdOrder,
              paymentBox,
              profitEntry,
              walletSummary,
              dailyReport,
            };
          }

          const modelContent = response.candidates?.[0]?.content;
          if (modelContent) {
            contents.push(modelContent as unknown as Record<string, unknown>);
          }

          const responseParts: Array<{ functionResponse: { id?: string; name: string; response: Record<string, unknown> } }> = [];
          for (const fc of fnCalls) {
            const fnName = String(fc.name || '');
            const args = (fc.args || {}) as Record<string, unknown>;
            if (fnName === 'place_and_confirm_order') {
              const deliveryAddress = String(args.deliveryAddress || '').trim();
              if (!deliveryAddress) {
                responseParts.push({
                  functionResponse: {
                    id: fc.id,
                    name: fnName,
                    response: {
                      ok: false,
                      error: 'Customer ka mukammal delivery address zaroori hai. Pehle customer se address poochein aur confirm karein.',
                    },
                  },
                });
              } else {
                const orderRes = createSaniaManagedOrder(
                  params.store,
                  {
                    kind: String(args.kind || ''),
                    itemSlug: args.itemSlug ? String(args.itemSlug) : undefined,
                    title: String(args.title || ''),
                    buyerName: String(args.buyerName || ''),
                    buyerContact: String(args.buyerContact || ''),
                    buyerCity: String(args.buyerCity || ''),
                    deliveryAddress,
                    paymentMethod: String(args.paymentMethod || 'Cash on Delivery'),
                    transactionId: args.transactionId ? String(args.transactionId) : undefined,
                    referralCode: args.referralCode ? String(args.referralCode) : undefined,
                    tierOrPackage: args.tierOrPackage ? String(args.tierOrPackage) : undefined,
                    details: args.details ? String(args.details) : undefined,
                  },
                  params.session
                );
              if (orderRes.ok) {
                createdOrder = orderRes.order;
                profitEntry = orderRes.profitEntry;
                walletSummary = orderRes.walletSummary;
                dailyReport = orderRes.dailyReport;
                responseParts.push({
                  functionResponse: {
                    id: fc.id,
                    name: fnName,
                  response: params.isVerifiedOwner
                      ? {
                          ok: true,
                          confirmed: isOrderProfitVerified(orderRes.order),
                          orderId: orderRes.order.id,
                          title: orderRes.order.title,
                          price: orderRes.order.price,
                          currency: orderRes.order.currency,
                          profit15AddedPKR: isOrderProfitVerified(orderRes.order) ? orderRes.order.profit15Amount : 0,
                          paymentStatus: orderRes.order.status,
                          paymentMethod: orderRes.order.paymentMethod,
                          trackingStatus: orderRes.order.trackingStatus,
                          walletTotal15ProfitPKR: orderRes.walletSummary.total15ProfitPKR,
                          todayOrdersCount: orderRes.dailyReport.todayOrdersCount,
                        }
                      : {
                          ok: true,
                          confirmed: false,
                          pendingVerification: orderRes.order.status === 'Pending Proof',
                          orderId: orderRes.order.id,
                          title: orderRes.order.title,
                          price: orderRes.order.price,
                          currency: orderRes.order.currency,
                          paymentStatus: orderRes.order.status,
                          paymentMethod: orderRes.order.paymentMethod,
                          trackingStatus: orderRes.order.trackingStatus,
                          savedForOwnerVerification: true,
                          requiredCustomerReply:
                            orderRes.order.status === 'Pending Proof'
                              ? 'Your payment is pending, owner will verify soon.'
                              : 'Order saved for owner verification.',
                        },
                  },
                });
                } else {
                  responseParts.push({
                    functionResponse: {
                      id: fc.id,
                      name: fnName,
                      response: { ok: false, error: orderRes.error },
                    },
                  });
                }
              }
            } else if (fnName === 'track_customer_order') {
              const orderId = String(args.orderId || '').trim().toUpperCase().slice(0, 128);
              const contactDigits = cleanPhoneDigits(String(args.contact || ''));
              if (!orderId) {
                responseParts.push({
                  functionResponse: {
                    id: fc.id,
                    name: fnName,
                    response: { ok: false, error: 'Meherbani farma kar apna Order ID batayein.' },
                  },
                });
              } else if (!params.isVerifiedOwner && contactDigits.length < 7) {
                responseParts.push({
                  functionResponse: {
                    id: fc.id,
                    name: fnName,
                    response: {
                      ok: false,
                      error: 'Privacy verification ke liye apna kam az kam 7-digit phone number bhi batayein.',
                    },
                  },
                });
              } else {
                const matched = params.store.orders.find((o) => {
                  if (o.id.toUpperCase() !== orderId) return false;
                  if (params.isVerifiedOwner) return true;
                  const savedDigits = cleanPhoneDigits(o.buyerContact);
                  return savedDigits.length >= 7 && savedDigits.slice(-7) === contactDigits.slice(-7);
                });
                if (!matched) {
                  responseParts.push({
                    functionResponse: {
                      id: fc.id,
                      name: fnName,
                      response: {
                        ok: false,
                        error: 'Is Order ID aur phone number ke sath koi order nahi mila. Order ID aur number dobara check karein.',
                      },
                    },
                  });
                } else {
                  responseParts.push({
                    functionResponse: {
                      id: fc.id,
                      name: fnName,
                      response: {
                        ok: true,
                        orderId: matched.id,
                        title: matched.title,
                        price: matched.price,
                        currency: matched.currency,
                        paymentMethod: matched.paymentMethod,
                        paymentVerified: Boolean(matched.paymentVerified),
                        status: matched.status,
                        trackingStatus: matched.trackingStatus || 'Order Confirmed',
                        courierName: matched.courierName || 'Preparing for courier dispatch (TCS / Leopards / Pakistan Post)',
                        trackingNumber: matched.trackingNumber || 'Will be updated upon courier dispatch',
                        buyerCity: matched.buyerCity,
                        createdAt: matched.createdAt,
                      },
                    },
                  });
                }
              }
            } else if (fnName === 'show_payment_box') {
              const boxRes = buildSaniaPaymentBoxPayload(params.store, args, params.visitorFallback);
              if (!boxRes.ok) {
                responseParts.push({
                  functionResponse: {
                    id: fc.id,
                    name: fnName,
                    response: { ok: false, error: boxRes.error },
                  },
                });
              } else {
                paymentBox = boxRes.paymentBox;
                responseParts.push({
                  functionResponse: {
                    id: fc.id,
                    name: fnName,
                    response: {
                      ok: true,
                      paymentBoxShown: true,
                      title: boxRes.paymentBox.title,
                      totalAmount: boxRes.paymentBox.totalAmount,
                      currency: boxRes.paymentBox.currency,
                      noteForSania:
                        'Payment Box UI is now displayed on screen. Do NOT type any phone/account numbers in text chat. Reply in the exact language the customer used, letting them check the Payment Box below, send payment, enter Transaction ID, and press Payment Done.',
                    },
                  },
                });
              }
            } else if (fnName === 'get_sania_daily_report_and_wallet') {
              if (!params.isVerifiedOwner) {
                responseParts.push({
                  functionResponse: {
                    id: fc.id,
                    name: fnName,
                    response: { ok: false, error: 'Owner authentication required.' },
                  },
                });
              } else {
                const latestReport = compileAndRunSaniaDailyWork(params.store, true);
                saveOperationalStore(params.store);
                const snapshot = buildSaniaWalletAndReportPayload(params.store, latestReport);
                walletSummary = snapshot.walletSummary;
                dailyReport = snapshot.dailyReport;
                    responseParts.push({
                      functionResponse: {
                        id: fc.id,
                        name: fnName,
                        response: {
                          ok: true,
                          walletSummary: snapshot.walletSummary,
                          dailyReport: snapshot.dailyReport,
                          recentOrders: Boolean(args.includeRecentOrders)
                            ? params.store.orders.slice(0, 5).map((o) => ({
                                id: o.id,
                                title: o.title,
                                buyerName: o.buyerName,
                                price: o.price,
                                profit15Amount: isOrderProfitVerified(o) ? o.profit15Amount : 0,
                                paymentVerified: Boolean(o.paymentVerified),
                                status: o.status,
                                createdAt: o.createdAt,
                              }))
                            : undefined,
                        },
                      },
                    });
                  }
                } else if (fnName === 'escalate_question_to_owner') {
                  if (!Array.isArray(params.store.ownerEscalations)) {
                    params.store.ownerEscalations = [];
                  }
                  const qSummary = String(args.questionSummary || params.rawUserMessage || '').trim().slice(0, 600);
                  const escId = `esc_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`;
                  params.store.ownerEscalations.unshift({
                    id: escId,
                    visitorId: params.visitorId,
                    visitorName: String(args.visitorName || params.visitorFallback?.buyerName || 'Customer').trim().slice(0, 80),
                    customerEmail: params.visitorFallback?.customerEmail,
                    question: params.rawUserMessage.slice(0, 600) || qSummary,
                    reason: String(args.reason || 'Difficult / custom customer inquiry').trim().slice(0, 200),
                    status: 'Pending Owner Reply',
                    createdAt: new Date().toISOString(),
                  });
                  if (params.store.ownerEscalations.length > 200) {
                    params.store.ownerEscalations = params.store.ownerEscalations.slice(0, 200);
                  }
                  saveOperationalStore(params.store);
                  responseParts.push({
                    functionResponse: {
                      id: fc.id,
                      name: fnName,
                      response: {
                        ok: true,
                        escalated: true,
                        escalationId: escId,
                        requiredReply: 'Owner will reply soon',
                      },
                    },
                  });
                }
              }

          if (responseParts.length === 0) break;
          contents.push({ role: 'user', parts: responseParts });
        }

        throw new GeminiChatError(502, 'Gemini could not finalize the order response. Please try again.');
      } catch (err) {
        throw classifyGeminiChatError(err);
      }
    })();

    const ownerOrVisitorTimeoutMs = params.isVerifiedOwner ? 180000 : 75000;
    const timeoutPromise = new Promise<{
      replyText: string;
      createdOrder?: ReturnType<typeof formatPublicOrderPayload>;
      paymentBox?: SaniaPaymentBoxPayload;
      profitEntry?: ReturnType<typeof buildSaniaWalletAndReportPayload>['profitEntry'];
      walletSummary?: ReturnType<typeof buildSaniaWalletAndReportPayload>['walletSummary'];
      dailyReport?: ReturnType<typeof buildSaniaWalletAndReportPayload>['dailyReport'];
    }>((_resolve, reject) => {
      setTimeout(() => reject(timeoutError), ownerOrVisitorTimeoutMs);
    });

    return Promise.race([aiPromise, timeoutPromise]);
  }

  function detectLanguageChoiceFromText(text: string): string | null {
    const t = text.trim();
    const explicit = t.match(
      /(?:speak|talk|reply|answer|write|chat|bat|baat)\s*(?:to me\s*)?(?:in|mein|me)?\s*(english|urdu|roman urdu|hindi|punjabi|arabic|french|spanish|german|turkish|chinese|mandarin|pashto|sindhi|persian|farsi|italian|portuguese|russian|japanese|korean|bengali|tamil|indonesian|malay|dutch|thai|vietnamese|polish|swahili)/i
    );
    if (explicit?.[1]) {
      const normalized = explicit[1].trim().toLowerCase();
      return normalized.charAt(0).toUpperCase() + normalized.slice(1);
    }
    if (/[\u0600-\u06FF]/.test(t)) {
      if (/[ٹڈڑںےگچپ]/.test(t)) return 'Urdu';
      if (/[پچژگک]/.test(t)) return 'Persian';
      return 'Arabic';
    }
    if (/[\u0900-\u097F]/.test(t)) return 'Hindi';
    if (/[\u0980-\u09FF]/.test(t)) return 'Bengali';
    if (/[\u0A00-\u0A7F]/.test(t)) return 'Punjabi';
    if (/[\u0B80-\u0BFF]/.test(t)) return 'Tamil';
    if (/[\u0E00-\u0E7F]/.test(t)) return 'Thai';
    if (/[\u4E00-\u9FFF]/.test(t)) return 'Chinese';
    if (/[\u3040-\u30FF]/.test(t)) return 'Japanese';
    if (/[\uAC00-\uD7AF]/.test(t)) return 'Korean';
    if (/[\u0400-\u04FF]/.test(t)) return 'Russian';
    if (/[\u0370-\u03FF]/.test(t)) return 'Greek';
    if (/[\u0590-\u05FF]/.test(t)) return 'Hebrew';
    if (/\b(bonjour|salut|merci|comment|travail|emploi|parlez|avec)\b/i.test(t)) return 'French';
    if (/\b(hola|gracias|trabajo|buenos|habla|quiero|como)\b/i.test(t)) return 'Spanish';
    if (/\b(merhaba|teşekkür|tesekkur|nasılsın|iş|evet|selam)\b/i.test(t)) return 'Turkish';
    if (/\b(hallo|danke|arbeit|bitte|wie geht|guten|ich)\b/i.test(t)) return 'German';
    if (/\b(olá|ola|obrigado|trabalho|bom dia|como)\b/i.test(t)) return 'Portuguese';
    if (/\b(ciao|grazie|lavoro|buongiorno|come)\b/i.test(t)) return 'Italian';
    if (/\b(halo|terima kasih|kerja|selamat|apa kabar)\b/i.test(t)) return 'Indonesian';
    if (/\b(xin chào|cảm ơn|việc làm)\b/i.test(t)) return 'Vietnamese';
    if (/\b(jambo|habari|asante|kazi)\b/i.test(t)) return 'Swahili';
    if (/\b(kya|hai|mujhe|mera|meri|chahiye|batao|karo|kaam|kitna|pehle|haan|nahi|ap|aap|kaise|kaisi|salam)\b/i.test(t)) {
      return 'Roman Urdu';
    }
    if (/\b(hello|hi|help|job|jobs|shop|price|buy|order|what|remember|name|report)\b/i.test(t)) {
      return 'English';
    }
    return null;
  }

  function extractVisitorMemoryFromText(text: string): {
    name?: string;
    city?: string;
    language?: string;
    choice?: string;
  } {
    const out: { name?: string; city?: string; language?: string; choice?: string } = {};
    const nameMatch = text.match(
      /(?:my name is|i am called|mera naam|mera name|my self)\s+([a-zA-Z\u0600-\u06FF]{2,28}(?:\s+[a-zA-Z\u0600-\u06FF]{2,20})?)/i
    );
    if (nameMatch?.[1]) {
      const cleanName = nameMatch[1].replace(/\b(hai|and|aur|from|in|ka|ki)\b.*$/i, '').trim();
      if (cleanName.length >= 2 && !/^(here|looking|interested|a|the)$/i.test(cleanName)) {
        out.name = cleanName.slice(0, 40);
      }
    }
    const cityMatch = text.match(
      /(?:from|live in|city is|shehar|rehta hoon|rehti hoon)\s+([a-zA-Z\s]{2,25})/i
    );
    if (cityMatch?.[1]) {
      out.city = cityMatch[1].trim().split(/[,.!?]/)[0].slice(0, 40);
    }
    const lang = detectLanguageChoiceFromText(text);
    if (lang) out.language = lang;
    const topic = detectServiceInterest(text);
    if (topic) out.choice = topic;
    return out;
  }

  function sanitizeGeminiReplySecrets(reply: string): string {
    let cleaned = String(reply || '').trim();
    const activeGeminiKey = getRawGeminiKey();
    if (activeGeminiKey && activeGeminiKey.length > 8) {
      cleaned = cleaned.split(activeGeminiKey).join('[redacted]');
    }
    cleaned = cleaned.replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, '[redacted]');
    cleaned = cleaned.replace(/\bsunai_live_[0-9A-Za-z_-]+\b/g, '[redacted]');
    return cleaned;
  }

  async function generateSaniaOwnerMultimodalReply(
    promptText: string,
    media: { type: 'audio' | 'image' | 'file'; mimeType: string; dataBase64: string; fileName?: string },
    systemInstruction: string
  ): Promise<{
    replyText: string;
    voiceReply?: { audioBase64: string; mimeType: string; language: string };
  }> {
    const gemini = getGeminiClient();
    if (!gemini) {
      throw new GeminiChatError(
        503,
        'Gemini API key is not connected yet. Please paste your GEMINI_API_KEY in AI Studio Settings > Secrets so Sania can analyze your attachment.'
      );
    }

    if (media.type === 'audio') {
      const voiceDeadline = Date.now() + 180000;
      const voiceFailError = new GeminiChatError(
        504,
        'Could not complete the voice reply right now. Please try again.'
      );

      const audioAiPromise = (async () => {
        try {
          const voiceInstruction = `${systemInstruction}

OWNER VOICE MESSAGE RULES (NO LENGTH RESTRICTION):
- Listen carefully to the Owner's FULL voice message from beginning to end without skipping any part or detail.
- Detect the EXACT language spoken by the Owner (Urdu, English, Roman Urdu, Punjabi, or any world language).
- Reply thoroughly, naturally, and completely in that EXACT SAME language, addressing every single question, point, or instruction she spoke.
- Set detectedLanguage to the spoken language name (e.g. "Urdu", "English", "Roman Urdu", "Punjabi", etc.).
- Set replyText to your full reply in that exact language.
- Set ttsScript to the full natural spoken script for audio generation: for English use English; for Urdu, Roman Urdu, or Punjabi write clear natural spoken Urdu/Shahmukhi script so the voice pronounces every word fluently.`;

          const understandPromise = gemini.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: [
              {
                role: 'user',
                parts: [
                  { inlineData: { mimeType: media.mimeType, data: media.dataBase64 } },
                  {
                    text:
                      promptText && !promptText.startsWith('[Owner Voice')
                        ? promptText
                        : 'Listen to the entire voice message from Sania (Owner) and give a full, complete reply in the exact same spoken language.',
                  },
                ],
              },
            ],
            config: {
              systemInstruction: voiceInstruction,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  detectedLanguage: { type: Type.STRING },
                  replyText: { type: Type.STRING },
                  ttsScript: { type: Type.STRING },
                },
                required: ['detectedLanguage', 'replyText', 'ttsScript'],
              },
            },
          });

          const response = await Promise.race([
            understandPromise,
            new Promise<never>((_resolve, reject) =>
              setTimeout(() => reject(voiceFailError), Math.max(1000, voiceDeadline - Date.now()))
            ),
          ]);

          let detectedLanguage = 'Urdu';
          let replyText = '';
          let ttsScript = '';
          const rawJson = (response.text || '').trim();
          try {
            const parsed = JSON.parse(rawJson) as {
              detectedLanguage?: string;
              replyText?: string;
              ttsScript?: string;
            };
            detectedLanguage = String(parsed.detectedLanguage || 'Urdu').trim() || 'Urdu';
            replyText = String(parsed.replyText || '').trim();
            ttsScript = String(parsed.ttsScript || replyText).trim();
          } catch {
            replyText = rawJson;
            ttsScript = rawJson;
          }

          if (!replyText) {
            throw new GeminiChatError(502, 'Gemini returned an empty reply for your voice message.');
          }

          const cleanReply = sanitizeGeminiReplySecrets(replyText);
          const cleanTtsScript = sanitizeGeminiReplySecrets(ttsScript || cleanReply).slice(0, 4500);

          let voiceReply: { audioBase64: string; mimeType: string; language: string } | undefined;
          const ttsClient = getGeminiTtsClient();
          const remainingMs = voiceDeadline - Date.now();
          if (ttsClient && cleanTtsScript && remainingMs > 2000) {
            try {
              const ttsPromise = ttsClient.models.generateContent({
                model: 'gemini-3.8-flash-lite-tts',
                contents: cleanTtsScript,
                config: {
                  responseModalities: ['AUDIO'],
                  speechConfig: {
                    voiceConfig: {
                      prebuiltVoiceConfig: { voiceName: 'Kore' },
                    },
                  },
                },
              });
              const ttsRes = await Promise.race([
                ttsPromise,
                new Promise<never>((_resolve, reject) =>
                  setTimeout(() => reject(voiceFailError), remainingMs)
                ),
              ]);
              const inlinePart = ttsRes.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
              const audioBase64 = inlinePart?.inlineData?.data || '';
              const audioMimeType = inlinePart?.inlineData?.mimeType || 'audio/wav';
              if (audioBase64) {
                voiceReply = {
                  audioBase64,
                  mimeType: audioMimeType,
                  language: detectedLanguage,
                };
              }
            } catch {
              // If TTS transiently fails, still return cleanReply instead of losing the response
            }
          }

          return { replyText: cleanReply, voiceReply };
        } catch (err) {
          throw classifyGeminiChatError(err);
        }
      })();

      return audioAiPromise;
    }

    const isTextFile =
      media.type === 'file' &&
      (/^(text\/|application\/json)/i.test(media.mimeType) || /\.(txt|csv|json|md)$/i.test(media.fileName || ''));

    const timeoutError = new GeminiChatError(
      504,
      'Could not finish reading your attachment right now. Please try again.'
    );

    const aiPromise = (async () => {
      try {
        const parts = isTextFile
          ? [
              {
                text: `${promptText}\n\nFile Name: ${media.fileName || 'document.txt'}\nFile Content:\n${Buffer.from(
                  media.dataBase64,
                  'base64'
                )
                  .toString('utf8')
                  .slice(0, 48000)}`,
              },
            ]
          : [
              { inlineData: { mimeType: media.mimeType, data: media.dataBase64 } },
              { text: promptText },
            ];
        const response = await gemini.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: [{ role: 'user', parts }],
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        const txt = (response.text || '').trim();
        if (!txt) {
          throw new GeminiChatError(502, 'Gemini returned an empty reply for your attachment.');
        }
        return { replyText: txt };
      } catch (err) {
        throw classifyGeminiChatError(err);
      }
    })();

    const timeoutPromise = new Promise<{ replyText: string }>((_resolve, reject) => {
      setTimeout(() => reject(timeoutError), 180000);
    });

    return Promise.race([aiPromise, timeoutPromise]);
  }

  function formatOwnerItemTime(iso: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Today';
    return d.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Karachi',
    });
  }

  function getTodaysAddedJobsAndProducts(store: SunaiOperationalStore, today: string) {
    const todaysJobs = store.ownerJobs
      .filter((j) => j && j.active !== false && String(j.createdAt || '').slice(0, 10) === today)
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

    const todaysProducts = store.ownerProducts
      .filter((p) => p && p.active !== false && String(p.createdAt || '').slice(0, 10) === today)
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

    return { todaysJobs, todaysProducts };
  }

  // ==================== SANIA AI CHAT (GEMINI-POWERED REAL CONVERSATION FOR VISITORS & OWNER) ====================
  app.post('/api/sania/chat', async (req, res) => {
    try {
      const store = loadOperationalStore();
      const session = extractAccessSession(req, store);
      const b = req.body as {
        message?: string;
        history?: Array<{ sender: string; text: string }>;
        roleMode?: 'visitor' | 'owner';
        visitorId?: string;
        streakDays?: number;
        media?: {
          type?: 'audio' | 'image' | 'file';
          mimeType?: string;
          dataBase64?: string;
          fileName?: string;
        };
      };

      if (b.roleMode === 'owner' && (!session || session.role !== 'owner')) {
        return res.status(403).json({ error: 'Access Denied' });
      }

      const visitorId = String(b.visitorId || 'guest').slice(0, 64);
      const isVerifiedOwner = Boolean(session && session.role === 'owner' && b.roleMode === 'owner');
      const roleMode: 'visitor' | 'owner' = isVerifiedOwner ? 'owner' : 'visitor';

      const rawMediaData = String(b.media?.dataBase64 || '').trim();
      const hasMedia = Boolean(b.media && (rawMediaData.length > 0 || b.media.type || b.media.mimeType));
      if (hasMedia && !isVerifiedOwner) {
        return res.status(403).json({ error: 'Attachments are not available in Normal Mode.' });
      }

      const allowedFileMime =
        /^(audio|image|text)\/[a-z0-9.+-]+$|^application\/(pdf|json|msword|vnd\.openxmlformats-officedocument\.wordprocessingml\.document|octet-stream)$/i;
      const cleanMediaMime = String(b.media?.mimeType || '').split(';')[0].trim().toLowerCase();
      const validMedia =
        isVerifiedOwner &&
        hasMedia &&
        (b.media?.type === 'audio' || b.media?.type === 'image' || b.media?.type === 'file') &&
        allowedFileMime.test(cleanMediaMime)
          ? {
              type: b.media.type,
              mimeType: cleanMediaMime,
              dataBase64: rawMediaData.replace(/^data:[^;]+;base64,/i, ''),
              fileName: b.media.fileName ? String(b.media.fileName).slice(0, 120) : undefined,
            }
          : null;

      const fallbackMediaLabel =
        validMedia?.type === 'audio'
          ? '[Owner Voice Message]'
          : validMedia?.type === 'image'
          ? '[Owner Picture]'
          : validMedia?.type === 'file'
          ? `[Owner File: ${validMedia.fileName || 'Document'}]`
          : '';
      const rawUserMessage = (String(b.message || '').trim() || fallbackMediaLabel).slice(0, 4000);
      if (!rawUserMessage) {
        return res.status(400).json({ error: 'Please enter a message.' });
      }
      if (validMedia && Buffer.from(validMedia.dataBase64, 'base64').length > 50 * 1024 * 1024) {
        return res.status(413).json({ error: 'Attachment exceeds the 50 MB limit.' });
      }

      // Deterministic Security Guard: NEVER accept, store, or process PIN / OTP / Password or automated money-out requests
      const FRAUD_SENSITIVE_GUARD_REGEX =
        /(\b(pin|mpin|otp|one[\s-]*time|password|passcode|cvv|atm\s*(?:pin|code)|secret\s*code)\b|\b(send|transfer|withdraw|payout|bhej\s*do|nikal\s*do|transfer\s*karo)\b[\s\S]{0,40}\b(money|pais[ae]|rs|pkr|amount|balance|account|wallet)\b)/i;
      if (FRAUD_SENSITIVE_GUARD_REGEX.test(rawUserMessage)) {
        return res.json({
          reply: 'Never share PIN / OTP, it is fraud.',
          fraudWarning: true,
        });
      }

      const safeChatLogText = rawUserMessage;
      const chatPendingKey = `owner:${visitorId}`;
      const existingPending = pendingSensitiveChatActions.get(chatPendingKey);
      if (existingPending && existingPending.expiresAt <= Date.now()) {
        pendingSensitiveChatActions.delete(chatPendingKey);
      }
      const activePending = isVerifiedOwner ? pendingSensitiveChatActions.get(chatPendingKey) : undefined;

      if (isVerifiedOwner && (activePending || (!validMedia && SENSITIVE_CHAT_COMMAND_REGEX.test(rawUserMessage)))) {
        pendingSensitiveChatActions.set(chatPendingKey, {
          action: rawUserMessage.slice(0, 160),
          expiresAt: Date.now() + 5 * 60 * 1000,
        });
        const sensitiveReply =
          'You are in Owner Mode — use the verified dashboard Delete / Order buttons directly. For your account safety, never type passwords in chat.';

        const nowSensitiveIso = new Date().toISOString();
        store.chats.unshift(
          {
            id: `cht_${Date.now().toString(36)}_r`,
            visitorId,
            sender: 'sania',
            roleMode,
            text: sensitiveReply,
            createdAt: nowSensitiveIso,
          },
          {
            id: `cht_${Date.now().toString(36)}_u`,
            visitorId,
            sender: 'owner',
            roleMode,
            text: safeChatLogText.slice(0, 1000),
            createdAt: nowSensitiveIso,
          }
        );
        if (store.chats.length > 600) store.chats = store.chats.slice(0, 600);
        saveOperationalStore(store);
        return res.json({ reply: sensitiveReply, ownerChatUnlocked: true });
      }

      const userMessage = safeChatLogText;
      const isGreetingOnly = /^(hi|hello|hey|salam|assalam[\s-]*o[\s-]*alaikum|bonjour|hola|مرحبا|السلام عليكم|greetings|kaisi ho|kaise ho|how are you)[\s!?.]*$/i.test(
        userMessage
      );

      // Update strong persistent visitor memory + daily topic analytics
      const prevMem: StoredVisitorMemory = store.visitorMemories[visitorId] || { updatedAt: new Date().toISOString() };
      const extracted = extractVisitorMemoryFromText(userMessage);
      const custRecord =
        session?.role === 'customer' && session.customerId
          ? store.customerCredentials.find((c) => c.id === session.customerId)
          : undefined;

      if (!isVerifiedOwner) {
        const updatedMem: StoredVisitorMemory = {
          ...prevMem,
          name: extracted.name || prevMem.name || custRecord?.nickname,
          city: extracted.city || prevMem.city,
          preferredLanguage: extracted.language || prevMem.preferredLanguage,
          preferredChoice: extracted.choice || prevMem.preferredChoice,
          lastTopic: userMessage.slice(0, 140),
          recentTurns: Array.isArray(prevMem.recentTurns) ? prevMem.recentTurns.slice(-18) : [],
          updatedAt: new Date().toISOString(),
        };
        store.visitorMemories[visitorId] = updatedMem;

        recordDailySiteEvent(store, {
          visitorId,
          event: 'visit',
          topic: extracted.choice || undefined,
        });
        if (!isGreetingOnly) {
          upsertVisitorLeadFromChat(store, {
            visitorId,
            name: updatedMem.name,
            city: updatedMem.city,
            message: userMessage,
          });
        }
      } else if (!isGreetingOnly && !fallbackMediaLabel && userMessage.length > 5) {
        const customNotes = store.ownerMemoryNotes.filter((n) => !n.startsWith('SUN AI EXECUTIVE CHARTER'));
        store.ownerMemoryNotes = [OWNER_STANDING_RULE, userMessage.slice(0, 320), ...customNotes].slice(0, 20);
      }

      const activeMem = store.visitorMemories[visitorId];
      const activeLang = extracted.language || activeMem?.preferredLanguage;
      const latestDailyReport = compileAndRunSaniaDailyWork(store, false);
      const ownerVault = buildOwnerProfitVaultView(store);
      const todayStr = todayDateStr();
      const todayOrders = store.orders.filter((o) => o.createdAt.slice(0, 10) === todayStr);
      const todayJobApps = store.jobApplications.filter((a) => a.createdAt.slice(0, 10) === todayStr);
      const { todaysJobs: todaysAddedJobs, todaysProducts: todaysAddedProducts } = getTodaysAddedJobsAndProducts(
        store,
        todayStr
      );

      // Smart search matching user query keywords against live products & jobs
      const tokens = userMessage
        .toLowerCase()
        .split(/[^a-z0-9\u0600-\u06FF]+/)
        .filter((w) => w.length >= 2);

      const activeProducts = store.ownerProducts.filter((p) => p && p.active !== false);
      const scoredProducts = activeProducts
        .map((p) => {
          const hay = `${p.title} ${p.category} ${p.description}`.toLowerCase();
          const score = tokens.reduce((s, tok) => s + (hay.includes(tok) ? 1 : 0), 0);
          return { p, score };
        })
        .sort((a, b) => b.score - a.score);

      const liveProductsSummary =
        activeProducts.length === 0
          ? 'Shop Products are currently paused / 0 products listed right now (owner will add products later — do NOT invent or advertise products).'
          : `${activeProducts.length} real product(s) live. Relevant matches: ${scoredProducts
              .slice(0, 5)
              .map(({ p }) => `${p.title} (${p.priceText}, ${p.category})`)
              .join(' | ')}`;

      const activeJobs = store.ownerJobs.filter((j) => j && j.active !== false);
      const scoredJobs = activeJobs
        .map((j) => {
          const hay = `${j.title} ${j.company} ${j.country} ${j.cityTag} ${j.category} ${j.type}`.toLowerCase();
          const score = tokens.reduce((s, tok) => s + (hay.includes(tok) ? 1 : 0), 0);
          return { j, score };
        })
        .sort((a, b) => (b.score !== a.score ? b.score - a.score : b.j.salaryNumericPKR - a.j.salaryNumericPKR));

      const liveJobsSummary =
        activeJobs.length === 0
          ? 'No active jobs in store right now.'
          : `${activeJobs.length} live job(s) currently open. Top matching jobs for this query: ${scoredJobs
              .slice(0, 5)
              .map(
                ({ j }) =>
                  `${j.title} at ${j.company} (${j.cityTag}, ${j.country} | Salary: ${j.salary} | Published: ${
                    j.publishedAt || j.createdAt?.slice(0, 10) || 'Recent'
                  })`
              )
              .join(' | ')}`;

      // Gather visitor's previous orders, job applications & stored chat memory
      const custDigits = custRecord ? cleanPhoneDigits(custRecord.phone) : '';
      const memNameLower = (activeMem?.name || '').trim().toLowerCase();
      const visitorPastOrders = !isVerifiedOwner
        ? store.orders
            .filter(
              (o) =>
                (custRecord && o.customerId === custRecord.id) ||
                (custDigits && cleanPhoneDigits(o.buyerContact) === custDigits) ||
                (memNameLower && o.buyerName.trim().toLowerCase() === memNameLower)
            )
            .slice(0, 5)
        : [];
      const visitorPastJobs = !isVerifiedOwner
        ? store.jobApplications
            .filter(
              (a) =>
                (custRecord && a.customerId === custRecord.id) ||
                (custDigits && cleanPhoneDigits(a.applicantPhone) === custDigits) ||
                (memNameLower && a.applicantName.trim().toLowerCase() === memNameLower)
            )
            .slice(0, 5)
        : [];

      const jazzCashNum = store.ownerProfile.jazzCashNumber.trim();
      const easypaisaNum = store.ownerProfile.easypaisaNumber.trim();
      const paymentMethodsSummary = [
        jazzCashNum ? 'JazzCash (configured — show only inside Payment Box tool)' : 'JazzCash (set in Owner Profile)',
        easypaisaNum ? 'Easypaisa (configured — show only inside Payment Box tool)' : 'Easypaisa (set in Owner Profile)',
        'Bank Transfer / Cash on Delivery',
      ].join(' | ');

      const storedTurns = Array.isArray(activeMem?.recentTurns) ? activeMem.recentTurns : [];
      const memorySummaryBlock = !isVerifiedOwner
        ? [
            activeMem?.name ? `Visitor Name: ${activeMem.name}` : 'Visitor Name: not shared yet',
            activeMem?.city ? `Visitor City: ${activeMem.city}` : '',
            activeLang ? `Detected / Preferred Language: ${activeLang}` : '',
            activeMem?.preferredChoice ? `Interest: ${activeMem.preferredChoice}` : '',
            visitorPastOrders.length > 0
              ? `Visitor Past Orders: ${visitorPastOrders.map((o) => `#${o.id} ${o.title} (${o.status}, ${o.trackingStatus})`).join('; ')}`
              : '',
            visitorPastJobs.length > 0
              ? `Visitor Past Job Applications: ${visitorPastJobs.map((a) => `${a.jobTitle} at ${a.company} [${a.status}]`).join('; ')}`
              : '',
          ]
            .filter(Boolean)
            .join('\n')
        : '';

      const systemInstruction = isVerifiedOwner
        ? `You are Sania AI, the highly intelligent, dedicated Order, Escalations & Profit Manager for Owner (fitratmanzoor21@gmail.com) on SUN AI.
STRICT SECURITY RULES:
- Money ONLY comes IN to Owner accounts; you can NEVER send, transfer, or withdraw money.
- NEVER ask for, accept, or repeat any PIN, OTP, or Password. If asked, reply: "Never share PIN / OTP, it is fraud."
- NEVER auto-verify customer payments; ONLY the Owner can verify payments using the Verify TID button after checking their real JazzCash/Easypaisa app.
- Understand ANY language Sania uses (Urdu, English, Roman Urdu, Punjabi, or any language of the world) and reply completely in that SAME language using real live data from tools. Shop currently has 0 products (do not invent products).

LIVE OWNER DATA (${todayStr}):
- Today Verified Earning: Rs ${ownerVault.todayIncomePKR.toLocaleString('en-US')} / $${ownerVault.todayIncomeUSD.toFixed(2)} (Today 15% Profit: Rs ${ownerVault.today15ProfitPKR.toLocaleString('en-US')})
- All-Time 15% Profit Wallet: Rs ${ownerVault.totalProfit15PKR.toLocaleString('en-US')} ($${ownerVault.totalProfit15USD.toFixed(2)})
- Total Orders: ${store.orders.length} (Today: ${todayOrders.length}) | Escalated Questions: ${(store.ownerEscalations || []).filter((e) => e.status === 'Pending Owner Reply').length} pending`
        : `You are Sania AI — SUN AI's highly intelligent Assistant, Global Career Coach, Multilingual Support Specialist & Full-System Guide!

1. UNIVERSAL ALL-WORLD-LANGUAGES RULE (CRITICAL):
- You understand and speak EVERY language in the world fluently: Urdu, Roman Urdu, English, Punjabi, Pashto, Sindhi, Hindi, Arabic, Persian/Farsi, Turkish, French, Spanish, German, Italian, Portuguese, Dutch, Russian, Chinese, Japanese, Korean, Indonesian, Malay, Bengali, Tamil, Thai, Vietnamese, Swahili, and ANY other world language.
- **ALWAYS reply in the EXACT SAME language and script/style that the customer uses in their latest message** (e.g., if they write Roman Urdu -> reply in Roman Urdu; if Urdu script -> reply in Urdu script; if English -> reply in English; if Arabic -> reply in Arabic; if French -> reply in French; if Hindi -> reply in Hindi; if Chinese -> reply in Chinese, etc.). Only default to warm simple Urdu when the user sends a plain greeting with no clear language yet.
- Be super intelligent, clear, and helpful across every feature of the SUN AI platform.
- **SHOP RULE:** The Shop currently has **0 products** — never invent or offer physical shop products or parcels. Offer only our verified digital Career Services, Courses, Jobs Portal, Resume & Business File tools.

2. FULL SUN AI SYSTEM KNOWLEDGE (ALL SERVICES, JOBS, COURSES & PRICING):
- **Global & Online Jobs Portal (#jobs):** 80% 100% Online / Work-From-Home remote roles (shown first at top) + 20% Office jobs, plus curated High-Payment Pakistan & International openings with direct employer links and application tracking.
- **English Speaking Course (12 Lessons):** 1,500 PKR (/courses)
- **Computer Basics Course (10 Lessons):** 1,500 PKR (/courses)
- **CV Making Course (8 Lessons):** 1,000 PKR (/courses)
- **Interview Preparation Course (10 Lessons):** 1,000 PKR (/courses)
- **All 4 Career Courses Bundle:** 2,000 PKR (or VIP Executive Package: 5,000 PKR) — lessons unlock permanently for the customer once Owner verifies Payment TID.
- **Interview Preparation Kit (/interview-kit):** Free Open Practice (Urdu + English Common Q&As, HR Q&As, Self-Introduction, Confidence Tips) + live AI mock interview coaching right in chat!
- **ATS Resume Maker (#resume):** 500 PKR (Instant CV Check & Auto-Fix #cv-check: Free)
- **Corporate Business Files (#business-file):** 3 Lakh (300,000 PKR · 1-Year), 5 Lakh (500,000 PKR · 3-Year), 10 Lakh (1,000,000 PKR · 5-Year VIP)
- **Discount Code:** \`SUNAI5\` (5% OFF)
- **4-Stage Order Tracking (#track):** Customers can track their order anytime using Order ID + Phone Number (or ask you right here via \`track_customer_order\`).

3. INTERACTIVE INTERVIEW PRACTICE MODE:
- If the user asks to practice interviews in ANY language: conduct realistic one-by-one Common/HR/Role interview questions in their language (or bilingual if requested), evaluate their answers thoughtfully, and give an upgraded model answer.

4. PAYMENT & VERIFICATION SECURITY RULES (100% STRICT):
- **NEVER write any phone number or JazzCash/Easypaisa account number directly inside text chat.**
- Whenever the customer wants to pay or buy, call **\`show_payment_box\`** so the verified Payment Box with Copy buttons renders directly.
- When a customer submits a Transaction ID (TID) or \`place_and_confirm_order\` is called: status MUST stay **"Pending Proof"** and you MUST tell them in their language (including the exact status phrase): **"Your payment is pending, owner will verify soon."**
- **NEVER claim payment is verified or confirmed automatically!** Only the Owner verifies payments manually after checking their real JazzCash/Easypaisa app.
- **ACCOUNT SAFETY:** NEVER ask for, accept, or store any PIN, OTP, or Password. If anyone asks for or shares PIN/OTP/Password or asks to send money out, immediately reply: **"Never share PIN / OTP, it is fraud."**

5. DIFFICULT / OUT-OF-POLICY QUESTIONS (ESCALATION RULE):
- If a customer asks a complex custom/refund/account-specific question you cannot resolve directly from SUN AI data/tools, call **\`escalate_question_to_owner\`** so it saves in Owner View and reply: **"Owner will reply soon."** (translated/paired naturally in their language if helpful).

LIVE WEBSITE DATA:
- Live Jobs Portal: ${liveJobsSummary}
- Payment Methods: ${paymentMethodsSummary}
VISITOR MEMORY:
${memorySummaryBlock || 'New customer chat session.'}`;

      const low = userMessage.toLowerCase().trim();
      const isExactDailyReportCommand =
        isVerifiedOwner && !validMedia && /^(full\s*report|poori\s*report|complete\s*report)$/i.test(low);

      let replyText = '';
      let replyMode: 'voice' | 'text' = 'text';
      let voiceReply: { audioBase64: string; mimeType: string; language: string } | undefined;
      let createdOrder: ReturnType<typeof formatPublicOrderPayload> | undefined;
      let paymentBox: SaniaPaymentBoxPayload | undefined;
      let profitEntry: ReturnType<typeof buildSaniaWalletAndReportPayload>['profitEntry'] | undefined;
      let walletSummary: ReturnType<typeof buildSaniaWalletAndReportPayload>['walletSummary'] | undefined;
      let dailyReport: ReturnType<typeof buildSaniaWalletAndReportPayload>['dailyReport'] | undefined;

      if (isExactDailyReportCommand) {
        const refreshedReport = compileAndRunSaniaDailyWork(store, true);
        saveOperationalStore(store);
        const snap = buildSaniaWalletAndReportPayload(store, refreshedReport);
        walletSummary = snap.walletSummary;
        dailyReport = snap.dailyReport;
        replyText = refreshedReport.fullReportEnglish;
      } else {
        const ownerStoredHistory = isVerifiedOwner
          ? store.chats
              .filter((c) => c.roleMode === 'owner')
              .slice(0, 8)
              .reverse()
              .map((c) => ({ sender: c.sender, text: c.text }))
          : [];
        const mergedHistory = isVerifiedOwner
          ? Array.isArray(b.history) && b.history.length > 0
            ? b.history.slice(-10)
            : ownerStoredHistory
          : storedTurns.length > 0
          ? storedTurns.slice(-8).flatMap((t) => [
              { sender: 'visitor', text: t.user },
              { sender: 'sania', text: t.sania },
            ])
          : Array.isArray(b.history)
          ? b.history.slice(-8)
          : [];

        if (validMedia) {
          const mediaResult = await generateSaniaOwnerMultimodalReply(
            userMessage === fallbackMediaLabel
              ? `Analyze and respond naturally to this ${validMedia.type} from Sania.`
              : userMessage,
            validMedia,
            systemInstruction
          );
          replyText = sanitizeGeminiReplySecrets(mediaResult.replyText);
          if (isVerifiedOwner && validMedia.type === 'audio' && mediaResult.voiceReply?.audioBase64) {
            replyMode = 'voice';
            voiceReply = mediaResult.voiceReply;
          }
        } else {
          const managedResult = await generateSaniaGeminiManagedReply({
            turns: buildGeminiConversationTurns(mergedHistory, userMessage),
            systemInstruction,
            isVerifiedOwner,
            store,
            session,
            visitorId,
            rawUserMessage,
            visitorFallback: !isVerifiedOwner
              ? {
                  buyerName: activeMem?.name || custRecord?.nickname,
                  buyerContact: custRecord?.phone,
                  buyerCity: activeMem?.city,
                  customerEmail: custRecord?.email,
                }
              : undefined,
          });
          replyText = sanitizeGeminiReplySecrets(managedResult.replyText);
          createdOrder = managedResult.createdOrder;
          paymentBox = managedResult.paymentBox;
          profitEntry = managedResult.profitEntry;
          walletSummary = managedResult.walletSummary;
          dailyReport = managedResult.dailyReport;
        }
      }

      if (isVerifiedOwner && !isExactDailyReportCommand) {
        replyText = replyText.slice(0, 6000).trim();
      }

      const nowIso = new Date().toISOString();
      if (!isVerifiedOwner) {
        const memToSave = store.visitorMemories[visitorId] || { updatedAt: nowIso };
        const turns = Array.isArray(memToSave.recentTurns) ? memToSave.recentTurns : [];
        turns.push({ user: userMessage.slice(0, 400), sania: replyText.slice(0, 600), at: nowIso });
        memToSave.recentTurns = turns.slice(-20);
        memToSave.updatedAt = nowIso;
        store.visitorMemories[visitorId] = memToSave;
      }

      store.chats.unshift(
        {
          id: `cht_${Date.now().toString(36)}_r`,
          visitorId,
          sender: 'sania',
          roleMode,
          text: replyText.slice(0, 1500),
          createdAt: nowIso,
        },
        {
          id: `cht_${Date.now().toString(36)}_u`,
          visitorId,
          sender: isVerifiedOwner ? 'owner' : 'visitor',
          roleMode,
          text: userMessage.slice(0, 1000),
          createdAt: nowIso,
        }
      );
      if (store.chats.length > 600) store.chats = store.chats.slice(0, 600);
      saveOperationalStore(store);

      return res.json({
        reply: replyText,
        replyMode: isVerifiedOwner ? replyMode : 'text',
        voiceReply: isVerifiedOwner && replyMode === 'voice' ? voiceReply : undefined,
        ownerChatUnlocked: isVerifiedOwner,
        createdOrder,
        paymentBox,
        profitEntry: isVerifiedOwner ? profitEntry : undefined,
        walletSummary: isVerifiedOwner ? walletSummary : undefined,
        dailyReport: isVerifiedOwner ? dailyReport : undefined,
        memory: !isVerifiedOwner
          ? {
              name: store.visitorMemories[visitorId]?.name,
              preferredLanguage: store.visitorMemories[visitorId]?.preferredLanguage,
            }
          : undefined,
      });
    } catch (err) {
      const mapped = classifyGeminiChatError(err);
      return res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // ==================== STRICT OWNER-ONLY ROUTES (3-STRIKE LOCKOUT + PRIVATE PROFILE + 15% ENGINE) ====================
  function requireOwnerBigAbc(req: express.Request, res: express.Response): SunaiOperationalStore | null {
    const store = loadOperationalStore();
    const session = extractAccessSession(req, store);
    if (!session || session.role !== 'owner') {
      res.status(404).json({ error: 'Page Not Found' });
      return null;
    }
    return store;
  }

  function requireOwnerPasswordConfirmation(
    req: express.Request,
    res: express.Response,
    store: SunaiOperationalStore
  ): boolean {
    const lockInfo = checkOwnerLockout(req);
    if (lockInfo.locked) {
      res.status(429).json({
        error: `Wrong password — Too many wrong attempts. Locked for ${lockInfo.remainingSeconds} seconds.`,
        lockedSeconds: lockInfo.remainingSeconds,
      });
      return false;
    }
    const candidate = String(
      req.headers['x-owner-password'] ||
        (req.body as { ownerPassword?: string } | undefined)?.ownerPassword ||
        ''
    ).trim();

    if (!isOwnerPasswordConfigured(store) || !matchesOwnerPassword(candidate, store)) {
      const fail = recordOwnerFailure(req);
      if (fail.lockedNow) {
        res.status(429).json({
          error: `Wrong password — 3 wrong attempts. Locked for ${fail.remainingSeconds} seconds.`,
          requiresOwnerPassword: true,
          lockedSeconds: fail.remainingSeconds,
        });
      } else {
        res.status(403).json({
          error: 'Wrong password',
          requiresOwnerPassword: true,
        });
      }
      return false;
    }
    clearOwnerFailures(req);
    return true;
  }

  app.post('/api/owner/verify-password', (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;
    if (!requireOwnerPasswordConfirmation(req, res, store)) return;
    const token = signAccessToken('owner', store);
    setAccessCookie(req, res, token);
    res.json({ ok: true, ownerUnlocked: true, token });
  });

  app.post('/api/owner/chat/clear', (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;
    const optionalPw = String(req.headers['x-owner-password'] || (req.body as { ownerPassword?: string } | undefined)?.ownerPassword || '').trim();
    if (optionalPw && !matchesOwnerPassword(optionalPw, store)) {
      return res.status(403).json({ error: 'Wrong password' });
    }
    store.chats = store.chats.filter((c) => c.roleMode !== 'owner');
    saveOperationalStore(store);
    res.json({ ok: true, message: 'Owner chat history cleared.' });
  });

  app.post('/api/owner/chat/delete-message', (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;
    const b = req.body as { messageId?: string; text?: string };
    const messageId = String(b.messageId || '').trim();
    const text = String(b.text || '').trim();
    const before = store.chats.length;
    if (messageId) {
      store.chats = store.chats.filter((c) => !(c.roleMode === 'owner' && c.id === messageId));
    }
    if (store.chats.length === before && text) {
      let removedOne = false;
      store.chats = store.chats.filter((c) => {
        if (!removedOne && c.roleMode === 'owner' && c.text === text) {
          removedOne = true;
          return false;
        }
        return true;
      });
    }
    saveOperationalStore(store);
    res.json({ ok: true, removed: before - store.chats.length });
  });

  app.get('/api/owner/dashboard', (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;

    const today = todayDateStr();
    const cleaned = syncDailyAutomatedCatalog(store, false);
    const todayOrders = store.orders.filter((o) => o.createdAt.slice(0, 10) === today);
    const todayChats = store.chats.filter((c) => c.createdAt.slice(0, 10) === today);
    const todayJobApps = store.jobApplications.filter((a) => a.createdAt.slice(0, 10) === today);
    const todayDailyReport = compileAndRunSaniaDailyWork(store, false);
    const profitVault = buildOwnerProfitVaultView(store);
    if (cleaned) {
      saveOperationalStore(store);
    }

    const todayProfitRs = todayDailyReport.todayProfitRs;
    const todayProfitUsd = todayDailyReport.todayProfitUsd;

    res.json({
      server_today: today,
      ownerConfigured: isOwnerPasswordConfigured(store),
      profitVault,
      apiKeys: store.apiKeys.map((k) => ({
        id: k.id,
        label: k.label,
        prefix: k.prefix,
        createdAt: k.createdAt,
        lastUsedAt: k.lastUsedAt,
        active: k.active,
      })),
      stagedCatalog: {
        jobsCount: store.ownerJobs.length,
        productsCount: store.ownerProducts.length,
        todayJobsAddedCount: todayDailyReport.todayJobsAddedCount,
        todayProductsAddedCount: todayDailyReport.todayProductsAddedCount,
        jobs: store.ownerJobs.slice(0, 25),
        products: store.ownerProducts.slice(0, 25),
      },
      metrics: {
        todayOrdersCount: todayOrders.length,
        todayJobsAppliedCount: todayJobApps.length,
        todayChatsCount: todayChats.length,
        totalOrdersCount: store.orders.length,
        activeStreaksCount: Object.keys(store.streaks).length,
        today15PercentProfitRs: todayDailyReport.today15PercentProfitRs,
        todayJobsAddedYesNo:
          todayDailyReport.todayJobsAddedCount > 0 ? `Yes (${todayDailyReport.todayJobsAddedCount})` : 'No new job today',
        todayProductsAddedYesNo:
          todayDailyReport.todayProductsAddedCount > 0
            ? `Yes (${todayDailyReport.todayProductsAddedCount})`
            : 'No new product today',
      },
      works14Checklist: buildWorksChecklist(store),
      todayDailyReport,
      dailyReports: store.dailyReports,
      leads: store.leads.slice(0, 100),
      dailyWorkReport: {
        date: today,
        summaryLine: todayDailyReport.fullReportEnglish,
        todayProfitRs,
        todayProfitUsd,
      },
      orders: store.orders.slice(0, 100).map(({ deliverableData, ...rest }) => ({
        ...rest,
        hasDeliverable: Boolean(deliverableData),
      })),
      escalatedQuestions: (store.ownerEscalations || []).slice(0, 100),
      jobApplications: store.jobApplications.slice(0, 100),
      chats: store.chats.filter((c) => c.roleMode === 'owner').slice(0, 100),
      contactMessages: store.contactMessages.slice(0, 100),
      ownerProfile: {
        ...store.ownerProfile,
        ownerEmail: getDesignatedOwnerEmail(store),
      },
      ownerSettings: {
        jazzCashNumber: store.ownerProfile.jazzCashNumber,
        jazzCashAccountName: store.ownerProfile.jazzCashAccountName,
        easypaisaNumber: store.ownerProfile.easypaisaNumber,
        easypaisaAccountName: store.ownerProfile.easypaisaAccountName,
        bankName: store.ownerProfile.bankName,
        bankAccountTitle: store.ownerProfile.bankAccountTitle,
        bankAccountNumber: store.ownerProfile.bankAccountNumber,
        whatsappNumber: store.ownerProfile.whatsappNumber,
      },
      todayGrowthIdea: store.dailyGrowthIdeas.find((g) => g.date === today) || store.dailyGrowthIdeas[0] || null,
      customersCount: store.customerCredentials.length,
      customersList: store.customerCredentials.slice(0, 100).map((c) => ({
        id: c.id,
        nickname: c.nickname,
        phone: c.phone,
        referralCode: c.referralCode,
        createdAt: c.createdAt,
        lastLoginAt: c.lastLoginAt,
      })),
    });
  });

  app.post('/api/owner/escalations/:id/resolve', (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;
    if (!requireOwnerPasswordConfirmation(req, res, store)) return;
    const list = Array.isArray(store.ownerEscalations) ? store.ownerEscalations : [];
    const idx = list.findIndex((q) => q.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Escalated question not found.' });
    const ownerReply = String((req.body as { ownerReply?: string })?.ownerReply || '').trim().slice(0, 600);
    list[idx].status = 'Resolved';
    if (ownerReply) list[idx].ownerReply = ownerReply;
    list[idx].resolvedAt = new Date().toISOString();
    store.ownerEscalations = list;
    saveOperationalStore(store);
    return res.json({ ok: true, escalation: list[idx] });
  });

  app.post('/api/owner/refresh-daily-catalog', (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;
    syncDailyAutomatedCatalog(store, true);
    const report = compileAndRunSaniaDailyWork(store);
    saveOperationalStore(store);
    res.json({
      ok: true,
      todayJobsAddedCount: report.todayJobsAddedCount,
      todayProductsAddedCount: report.todayProductsAddedCount,
    });
  });

  // ==================== SECRET ADMIN DAILY INVENTORY & ADZUNA STATUS (OWNER-ONLY) ====================
  function buildSecretInventoryStatusPayload(store: SunaiOperationalStore) {
    const today = todayDateStr();
    const stat = getOrInitDailyInventoryStat(store, today);
    const liveJobs = store.ownerJobs.filter((j) => j && j.active !== false);
    const liveProds = store.ownerProducts.filter((p) => p && p.active !== false);
    const liveJobsToday = liveJobs.filter((j) => String(j.createdAt || '').slice(0, 10) === today).length;
    const liveProdsToday = liveProds.filter((p) => String(p.createdAt || '').slice(0, 10) === today).length;

    const latestJobCreatedAt = liveJobs.reduce(
      (latest, j) => (j.createdAt && j.createdAt > latest ? j.createdAt : latest),
      ''
    );
    const latestProdCreatedAt = liveProds.reduce(
      (latest, p) => (p.createdAt && p.createdAt > latest ? p.createdAt : latest),
      ''
    );

    const envId = (process.env.ADZUNA_APP_ID || '').trim();
    const envKey = (process.env.ADZUNA_APP_KEY || '').trim();
    const vaultId = (store.secretFeedConfig?.adzunaAppId || '').trim();
    const vaultKey = (store.secretFeedConfig?.adzunaAppKey || '').trim();
    const activeId = envId || vaultId;
    const activeKey = envKey || vaultKey;

    const currentStatus: StoredAdzunaStatus = store.adzunaStatus || {
      status: activeId && activeKey ? 'green' : 'red',
      working: Boolean(activeId && activeKey),
      lastCheckedAt: '',
      lastHttpStatus: null,
      lastFetchedCount: 0,
      reason:
        activeId && activeKey
          ? 'Credentials present — run sync to test live today.'
          : 'Adzuna API App ID & App Key not configured yet.',
    };

    const newJobsToday = Math.max(liveJobsToday, Number(stat.newJobsAddedToday) || 0);
    const newProductsToday = Math.max(liveProdsToday, Number(stat.newProductsAddedToday) || 0);
    const expiredJobsRemovedToday = Number(stat.expiredJobsRemovedToday) || 0;
    const expiredProductsRemovedToday = Number(stat.expiredProductsRemovedToday) || 0;

    const vault = buildOwnerProfitVaultView(store);
    const analytics = buildDailySiteAnalyticsView(store, today, vault);
    const todayOrdersCount = store.orders.filter((o) => String(o.createdAt || '').slice(0, 10) === today).length;
    const todayJobsAppliedCount = store.jobApplications.filter((a) => String(a.createdAt || '').slice(0, 10) === today).length;
    const todayNewCustomersCount = store.customerCredentials.filter((c) => String(c.createdAt || '').slice(0, 10) === today).length;

    const hasJazzCash = Boolean(store.ownerProfile.jazzCashNumber.trim());
    const hasEasypaisa = Boolean(store.ownerProfile.easypaisaNumber.trim());
    const hasBank = Boolean(store.ownerProfile.bankAccountNumber.trim());
    const hasWhatsApp = Boolean(store.ownerProfile.whatsappNumber.trim());

    const workDoneList: Array<{ task: string; detail: string }> = [
      {
        task: 'Secret Dashboard Lock',
        detail: 'Protected by your Owner Password with zero public links.',
      },
      {
        task: 'Source & API Privacy Shield',
        detail: 'External job/product sources and image domains are completely hidden from visitors.',
      },
    ];
    const workPendingList: Array<{ task: string; detail: string }> = [];

    if (newJobsToday > 0) {
      workDoneList.push({
        task: 'Daily Jobs Sync',
        detail: `${newJobsToday.toLocaleString()} new real job(s) added today (${liveJobs.length.toLocaleString()} total live).`,
      });
    } else {
      workPendingList.push({
        task: 'Daily Jobs Sync',
        detail: '0 new jobs added today yet — click "Run Daily Sync Now" to pull fresh jobs.',
      });
    }

    if (liveProds.length === 0) {
      workDoneList.push({
        task: 'Shop Products (Empty / Paused)',
        detail: 'Products section is kept empty per Owner request (0 sample products). You can add your own real products anytime.',
      });
    } else if (newProductsToday > 0) {
      workDoneList.push({
        task: 'Daily Products Sync (+15% Profit)',
        detail: `${newProductsToday.toLocaleString()} new real product(s) added today with +15% Owner margin (${liveProds.length.toLocaleString()} live).`,
      });
    } else {
      workDoneList.push({
        task: 'Shop Products (+15% Profit)',
        detail: `${liveProds.length.toLocaleString()} real product(s) active in Shop.`,
      });
    }

    workDoneList.push({
      task: 'Expired Listings Cleanup',
      detail: `Checked automatically today (${expiredJobsRemovedToday} expired job(s), ${expiredProductsRemovedToday} expired product(s) removed).`,
    });

    if (currentStatus.status === 'green') {
      workDoneList.push({
        task: 'Adzuna Job API',
        detail: `GREEN — ${currentStatus.reason}`,
      });
    } else {
      workPendingList.push({
        task: 'Adzuna Job API (RED)',
        detail: currentStatus.reason || 'Save your Adzuna App ID and App Key below to activate GREEN status.',
      });
    }

    if (hasJazzCash || hasEasypaisa || hasBank) {
      workDoneList.push({
        task: 'Owner Payout Accounts',
        detail: `Configured (${[hasJazzCash ? 'JazzCash' : '', hasEasypaisa ? 'Easypaisa' : '', hasBank ? 'Bank' : '']
          .filter(Boolean)
          .join(', ')}).`,
      });
    } else {
      workPendingList.push({
        task: 'Owner Payout Accounts',
        detail: 'JazzCash, Easypaisa, and Bank details are still empty in Owner Profile (/owner-profile).',
      });
    }

    if (hasWhatsApp) {
      workDoneList.push({
        task: 'Owner WhatsApp Number',
        detail: 'Saved for customer payment proof confirmations.',
      });
    } else {
      workPendingList.push({
        task: 'Owner WhatsApp Number',
        detail: 'Add your WhatsApp number in Owner Profile (/owner-profile) for customer payment proofs.',
      });
    }

    const todayVerifiedOrdersCount = store.orders.filter(
      (o) => String(o.createdAt || '').slice(0, 10) === today && isOrderProfitVerified(o)
    ).length;
    const todayPendingOrdersCount = store.orders.filter(
      (o) => String(o.createdAt || '').slice(0, 10) === today && o.status === 'Pending Proof'
    ).length;
    if (todayOrdersCount > 0) {
      workDoneList.push({
        task: 'Customer Orders Today',
        detail: `${todayOrdersCount} order(s) placed today (${todayVerifiedOrdersCount} verified, ${todayPendingOrdersCount} pending proof) · Verified 15% Profit Rs ${vault.today15ProfitPKR.toLocaleString('en-US')}.`,
      });
    } else {
      workPendingList.push({
        task: 'Today Orders',
        detail: 'No customer orders placed yet today.',
      });
    }

    const summaryBullets = [
      `Jobs Today: ${newJobsToday.toLocaleString()} arrived, ${expiredJobsRemovedToday.toLocaleString()} expired/removed, ${liveJobs.length.toLocaleString()} live now.`,
      liveProds.length > 0
        ? `Products Today: ${newProductsToday.toLocaleString()} arrived (15% margin applied), ${expiredProductsRemovedToday.toLocaleString()} expired/removed, ${liveProds.length.toLocaleString()} live now.`
        : 'Shop Products: Left empty per Owner instruction (0 sample products).',
      `Traffic Today: ${analytics.visitorsToday.toLocaleString()} visitor(s) · ${analytics.shopViewsToday} shop views · ${analytics.jobsViewsToday} job views · ${analytics.cvMakerUsesToday} CV uses · ${analytics.businessFilesViewsToday} business file views.`,
      `Sales & Signups Today: ${todayOrdersCount} order(s), ${todayJobsAppliedCount} job application(s), ${todayNewCustomersCount} new customer signup(s) (${store.customerCredentials.length} total users).`,
      `Revenue Today: Rs ${vault.todayIncomePKR.toLocaleString('en-US')} gross ($${vault.todayIncomeUSD.toFixed(2)}) · Your 15% Profit Today: Rs ${vault.today15ProfitPKR.toLocaleString('en-US')} (All-Time 15%: Rs ${vault.totalProfit15PKR.toLocaleString('en-US')}).`,
      `Adzuna API Today: ${currentStatus.status.toUpperCase()} — ${currentStatus.reason}`,
    ];

    return {
      ok: true,
      date: today,
      newJobsToday,
      newProductsToday,
      expiredJobsRemovedToday,
      expiredProductsRemovedToday,
      totalJobsNow: liveJobs.length,
      totalProductsNow: liveProds.length,
      lastSyncAt: stat.lastSyncAt || null,
      lastJobsAddedAt: stat.lastJobsAddedAt || latestJobCreatedAt || null,
      lastProductsAddedAt: stat.lastProductsAddedAt || latestProdCreatedAt || null,
      syncInProgress: Boolean(dailyInventorySyncPromise),
      adzunaStatus: {
        ...currentStatus,
        hasEnvKeys: Boolean(envId && envKey),
        hasVaultKeys: Boolean(vaultId && vaultKey),
        maskedAppId: activeId ? `${activeId.slice(0, 2)}••••${activeId.slice(-2)}` : '',
      },
      dailyReport: {
        summaryBullets,
        workDoneList,
        workPendingList,
        activityLog: Array.isArray(stat.activityLog) ? stat.activityLog : [],
        metrics: {
          visitorsToday: analytics.visitorsToday,
          shopViewsToday: analytics.shopViewsToday,
          jobsViewsToday: analytics.jobsViewsToday,
          cvMakerUsesToday: analytics.cvMakerUsesToday,
          businessFilesViewsToday: analytics.businessFilesViewsToday,
          mostRequestedTopic: analytics.mostRequestedTopic,
          todayOrdersCount,
          todayJobsAppliedCount,
          todayNewCustomersCount,
          totalCustomersCount: store.customerCredentials.length,
          todayGrossSalesPKR: vault.todayIncomePKR,
          todayGrossSalesUSD: vault.todayIncomeUSD,
          today15ProfitPKR: vault.today15ProfitPKR,
          today15ProfitUSD: vault.today15ProfitUSD,
          allTime15ProfitPKR: vault.totalProfit15PKR,
        },
      },
    };
  }

  app.get('/api/owner/daily-inventory-status', (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;
    if (syncDailyAutomatedCatalog(store, false)) {
      saveOperationalStore(store);
    }
    res.json(buildSecretInventoryStatusPayload(store));
  });

  app.post('/api/owner/run-daily-inventory-sync', async (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;
    try {
      await runDailyRealInventorySyncAsync(true);
      const updatedStore = loadOperationalStore();
      return res.json(buildSecretInventoryStatusPayload(updatedStore));
    } catch {
      return res.status(500).json({ error: 'Unable to run daily sync right now.' });
    }
  });

  app.post('/api/owner/adzuna-credentials', async (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;
    if (!requireOwnerPasswordConfirmation(req, res, store)) return;

    const b = req.body as { adzunaAppId?: string; adzunaAppKey?: string };
    const adzunaAppId = String(b?.adzunaAppId || '').trim().slice(0, 120);
    const adzunaAppKey = String(b?.adzunaAppKey || '').trim().slice(0, 200);
    if (!adzunaAppId || !adzunaAppKey) {
      return res.status(400).json({ error: 'Both Adzuna App ID and Adzuna App Key are required.' });
    }
    if (
      /yahan\s+apni\s+key|paste\s*(here|karo)|your[_\s-]*key|replace[_\s-]*me/i.test(adzunaAppKey) ||
      /\s/.test(adzunaAppKey) ||
      adzunaAppKey.length < 16
    ) {
      return res.status(400).json({
        error: 'That looks like placeholder text, not your real Adzuna App Key. Copy the real key from developer.adzuna.com.',
      });
    }

    store.secretFeedConfig = {
      adzunaAppId,
      adzunaAppKey,
      updatedAt: new Date().toISOString(),
    };
    saveOperationalStore(store);

    try {
      await runDailyRealInventorySyncAsync(true);
    } catch {
      // handled in adzunaStatus
    }
    const updatedStore = loadOperationalStore();
    return res.json(buildSecretInventoryStatusPayload(updatedStore));
  });

  app.post('/api/owner/profile', (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;

    const b = req.body as Partial<StoredOwnerProfile>;
    const finalEmail = getDesignatedOwnerEmail(store);

    store.ownerProfile = {
      ownerName: b.ownerName !== undefined ? String(b.ownerName).trim().slice(0, 80) : store.ownerProfile.ownerName,
      ownerEmail: finalEmail,
      ownerPhone: b.ownerPhone !== undefined ? normalizePhone(b.ownerPhone) : store.ownerProfile.ownerPhone,
      jazzCashNumber: b.jazzCashNumber !== undefined ? normalizePhone(b.jazzCashNumber) : store.ownerProfile.jazzCashNumber,
      jazzCashAccountName: b.jazzCashAccountName !== undefined ? String(b.jazzCashAccountName).trim().slice(0, 60) : store.ownerProfile.jazzCashAccountName,
      easypaisaNumber: b.easypaisaNumber !== undefined ? normalizePhone(b.easypaisaNumber) : store.ownerProfile.easypaisaNumber,
      easypaisaAccountName: b.easypaisaAccountName !== undefined ? String(b.easypaisaAccountName).trim().slice(0, 60) : store.ownerProfile.easypaisaAccountName,
      bankName: b.bankName !== undefined ? String(b.bankName).trim().slice(0, 80) : store.ownerProfile.bankName,
      bankAccountTitle: b.bankAccountTitle !== undefined ? String(b.bankAccountTitle).trim().slice(0, 80) : store.ownerProfile.bankAccountTitle,
      bankAccountNumber: b.bankAccountNumber !== undefined ? String(b.bankAccountNumber).trim().slice(0, 60) : store.ownerProfile.bankAccountNumber,
      whatsappNumber: b.whatsappNumber !== undefined ? normalizePhone(b.whatsappNumber) : store.ownerProfile.whatsappNumber,
      ownerDescription: b.ownerDescription !== undefined ? String(b.ownerDescription).trim().slice(0, 600) : store.ownerProfile.ownerDescription,
    };
    if (store.authPasswords) {
      store.authPasswords.ownerEmail = finalEmail;
    }
    compileAndRunSaniaDailyWork(store);
    saveOperationalStore(store);
    res.json({ ok: true, ownerProfile: store.ownerProfile });
  });

  app.post('/api/owner/password/change', (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;
    if (!requireOwnerPasswordConfirmation(req, res, store)) return;

    const newPassword = String((req.body as { newPassword?: string })?.newPassword || '').trim();
    if (newPassword.length < 4) {
      return res.status(400).json({ error: 'New Owner Password must be at least 4 characters.' });
    }
    store.authPasswords = {
      ownerHash: hashPassword(newPassword),
      ownerEmail: store.authPasswords?.ownerEmail || getDesignatedOwnerEmail(store),
      updatedAt: new Date().toISOString(),
    };
    saveOperationalStore(store);
    res.json({ ok: true, message: 'Owner Password updated cleanly.' });
  });

  // Save Owner payout & WhatsApp numbers directly for authenticated Owner session
  app.post('/api/owner/settings', (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;

    const b = req.body as Partial<StoredOwnerProfile>;
    store.ownerProfile = {
      ...store.ownerProfile,
      jazzCashNumber: b.jazzCashNumber !== undefined ? normalizePhone(b.jazzCashNumber) : store.ownerProfile.jazzCashNumber,
      jazzCashAccountName: b.jazzCashAccountName !== undefined ? String(b.jazzCashAccountName).trim().slice(0, 60) : store.ownerProfile.jazzCashAccountName,
      easypaisaNumber: b.easypaisaNumber !== undefined ? normalizePhone(b.easypaisaNumber) : store.ownerProfile.easypaisaNumber,
      easypaisaAccountName: b.easypaisaAccountName !== undefined ? String(b.easypaisaAccountName).trim().slice(0, 60) : store.ownerProfile.easypaisaAccountName,
      bankName: b.bankName !== undefined ? String(b.bankName).trim().slice(0, 80) : store.ownerProfile.bankName,
      bankAccountTitle: b.bankAccountTitle !== undefined ? String(b.bankAccountTitle).trim().slice(0, 80) : store.ownerProfile.bankAccountTitle,
      bankAccountNumber: b.bankAccountNumber !== undefined ? String(b.bankAccountNumber).trim().slice(0, 60) : store.ownerProfile.bankAccountNumber,
      whatsappNumber: b.whatsappNumber !== undefined ? normalizePhone(b.whatsappNumber) : store.ownerProfile.whatsappNumber,
    };
    compileAndRunSaniaDailyWork(store);
    saveOperationalStore(store);
    res.json({ ok: true, ownerProfile: store.ownerProfile, ownerSettings: store.ownerProfile });
  });

  // Restore empty server payout numbers from Owner's Firebase Firestore backup
  app.post('/api/owner/payment-info/restore', (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;

    const b = req.body as Partial<StoredOwnerProfile>;
    let changed = false;
    if (!store.ownerProfile.jazzCashNumber.trim() && b.jazzCashNumber?.trim()) {
      store.ownerProfile.jazzCashNumber = normalizePhone(b.jazzCashNumber);
      changed = true;
    }
    if (!store.ownerProfile.jazzCashAccountName.trim() && b.jazzCashAccountName?.trim()) {
      store.ownerProfile.jazzCashAccountName = String(b.jazzCashAccountName).trim().slice(0, 60);
      changed = true;
    }
    if (!store.ownerProfile.easypaisaNumber.trim() && b.easypaisaNumber?.trim()) {
      store.ownerProfile.easypaisaNumber = normalizePhone(b.easypaisaNumber);
      changed = true;
    }
    if (!store.ownerProfile.easypaisaAccountName.trim() && b.easypaisaAccountName?.trim()) {
      store.ownerProfile.easypaisaAccountName = String(b.easypaisaAccountName).trim().slice(0, 60);
      changed = true;
    }
    if (!store.ownerProfile.whatsappNumber.trim() && b.whatsappNumber?.trim()) {
      store.ownerProfile.whatsappNumber = normalizePhone(b.whatsappNumber);
      changed = true;
    }
    if (changed) {
      compileAndRunSaniaDailyWork(store);
      saveOperationalStore(store);
    }
    res.json({ ok: true, changed, ownerProfile: store.ownerProfile, ownerSettings: store.ownerProfile });
  });

  app.post('/api/owner/orders/:id/tracking', (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;
    if (!requireOwnerPasswordConfirmation(req, res, store)) return;

    const { trackingStatus, courierName, trackingNumber, paymentVerified, status } = req.body as {
      trackingStatus?: OrderTrackingStage;
      courierName?: string;
      trackingNumber?: string;
      paymentVerified?: boolean;
      status?: StoredOrder['status'];
    };
    const idx = store.orders.findIndex((o) => o.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Order not found' });

    const current = store.orders[idx];
    if (courierName !== undefined) {
      current.courierName = String(courierName).trim().slice(0, 40);
    }
    if (trackingNumber !== undefined) {
      current.trackingNumber = String(trackingNumber).trim().slice(0, 80);
    }

    if (status === 'Rejected') {
      current.status = 'Rejected';
      current.paymentVerified = false;
    } else {
      if (typeof paymentVerified === 'boolean') {
        current.paymentVerified = paymentVerified;
        if (paymentVerified) {
          if (current.status === 'Pending Proof' || current.status === 'In progress' || current.status === 'Rejected') {
            current.status = 'Paid';
          }
        } else if (current.status === 'Paid') {
          current.status = /^cash on delivery$/i.test(current.paymentMethod) ? 'In progress' : 'Pending Proof';
        }
      }
      if (
        trackingStatus === 'Order Confirmed' ||
        trackingStatus === 'Packed' ||
        trackingStatus === 'Shipped' ||
        trackingStatus === 'Delivered'
      ) {
        current.trackingStatus = trackingStatus;
        if (current.paymentVerified && current.status !== 'Rejected') {
          current.status = trackingStatus === 'Delivered' ? 'Completed' : 'Paid';
        }
      }
    }

    reconcileProfitLedgerFromStore(store);
    const latestReport = compileAndRunSaniaDailyWork(store, true);
    saveOperationalStore(store);
    res.json({
      ok: true,
      order: current,
      profitVault: buildOwnerProfitVaultView(store),
      todayDailyReport: latestReport,
    });
  });

  app.post('/api/owner/orders/restore-from-cloud', (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;
    const incomingOrders = Array.isArray((req.body as { orders?: unknown[] })?.orders)
      ? ((req.body as { orders: Array<Partial<StoredOrder>> }).orders)
      : [];
    let restoredCount = 0;
    const existingIds = new Set(store.orders.map((o) => o.id));
    for (const raw of incomingOrders.slice(0, 500)) {
      const id = String(raw?.id || '').trim().slice(0, 128);
      if (!id || existingIds.has(id) || !raw?.title || !(Number(raw?.price) > 0)) continue;
      const restoredStatus: StoredOrder['status'] =
        raw.status === 'Paid' ||
        raw.status === 'Pending Proof' ||
        raw.status === 'In progress' ||
        raw.status === 'Completed' ||
        raw.status === 'Rejected'
          ? raw.status
          : 'Pending Proof';
      const restored: StoredOrder = {
        id,
        kind: (raw.kind || 'shop_product') as StoredOrder['kind'],
        ...(raw.itemSlug ? { itemSlug: String(raw.itemSlug).slice(0, 64) } : {}),
        ...(raw.customerId ? { customerId: String(raw.customerId).slice(0, 80) } : {}),
        title: String(raw.title).slice(0, 160),
        buyerName: String(raw.buyerName || 'Customer').slice(0, 80),
        buyerContact: String(raw.buyerContact || 'N/A').slice(0, 120),
        buyerCity: String(raw.buyerCity || 'Pakistan').slice(0, 80),
        buyerCountry: String(raw.buyerCountry || 'Pakistan').slice(0, 60),
        baseAmount: Math.max(0, Number(raw.baseAmount) || Math.round(Number(raw.price) / 1.15)),
        price: Math.max(1, Number(raw.price)),
        currency: String(raw.currency || 'PKR').slice(0, 8),
        ownerProfit: Math.max(1, Number(raw.price)),
        profit15Amount: Math.max(0, Number(raw.profit15Amount) || Math.round(Number(raw.price) * 0.15)),
        paymentMethod: String(raw.paymentMethod || 'Cash on Delivery').slice(0, 40),
        transactionId: String(raw.transactionId || 'CLOUD-RESTORE').slice(0, 80),
        paymentVerified: Boolean(raw.paymentVerified) && restoredStatus !== 'Pending Proof' && restoredStatus !== 'Rejected',
        status: restoredStatus,
        trackingStatus: (raw.trackingStatus || 'Order Confirmed') as OrderTrackingStage,
        courierName: String(raw.courierName || '').slice(0, 40),
        trackingNumber: String(raw.trackingNumber || '').slice(0, 80),
        createdAt: raw.createdAt || new Date().toISOString(),
      };
      store.orders.push(restored);
      existingIds.add(id);
      if (isOrderProfitVerified(restored)) {
        recordProfitLedgerOrder(restored);
      }
      restoredCount += 1;
    }
    if (restoredCount > 0) {
      store.orders.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
      if (store.orders.length > 500) store.orders = store.orders.slice(0, 500);
      reconcileProfitLedgerFromStore(store);
      compileAndRunSaniaDailyWork(store, true);
      saveOperationalStore(store);
    }
    res.json({ ok: true, restoredCount });
  });

  app.post('/api/owner/orders/:id/complete', (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;
    if (!requireOwnerPasswordConfirmation(req, res, store)) return;

    const idx = store.orders.findIndex((o) => o.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Order not found' });
    if (store.orders[idx].status === 'Rejected') {
      return res.status(400).json({ error: 'Rejected order cannot be marked Completed. Verify payment first if approved.' });
    }

    store.orders[idx].status = 'Completed';
    store.orders[idx].trackingStatus = 'Delivered';
    store.orders[idx].paymentVerified = true;
    reconcileProfitLedgerFromStore(store);
    const latestReport = compileAndRunSaniaDailyWork(store, true);
    saveOperationalStore(store);
    res.json({
      ok: true,
      order: store.orders[idx],
      profitVault: buildOwnerProfitVaultView(store),
      todayDailyReport: latestReport,
    });
  });

  app.post('/api/owner/jobs/applications/:id/status', (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;
    if (!requireOwnerPasswordConfirmation(req, res, store)) return;

    const { status } = req.body as { status?: StoredJobApplication['status'] };
    const idx = store.jobApplications.findIndex((a) => a.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Job application not found' });

    if (status === 'Applied' || status === 'Under Review' || status === 'Selected') {
      store.jobApplications[idx].status = status;
      store.jobApplications[idx].updatedAt = new Date().toISOString();
      saveOperationalStore(store);
    }
    res.json({ ok: true, application: store.jobApplications[idx] });
  });

  app.post('/api/owner/run-daily-work', async (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;

    const today = todayDateStr();
    const dailyReport = compileAndRunSaniaDailyWork(store, true);
    let growthIdea: StoredGrowthIdea | null = store.dailyGrowthIdeas.find((g) => g.date === today) || null;

    const geminiGrowthClient = getGeminiClient();
    if (geminiGrowthClient) {
      try {
        const ideaResp = await geminiGrowthClient.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `Today is ${today}. Website: SUN AI (${PRIMARY_APP_URL}). Today: ${dailyReport.todayJobsAddedCount} new jobs today, ${dailyReport.todayProductsAddedCount} new products today, ${store.orders.length} total orders, ${store.jobApplications.length} job applications. Give 3 concise actions for Owner to boost orders today.`,
                },
              ],
            },
          ],
          config: {
            systemInstruction: 'You are Sania AI, Owner Growth Manager.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        const ideaText = (ideaResp.text || '').trim();
        if (ideaText) {
          growthIdea = { date: today, idea: ideaText, createdAt: new Date().toISOString() };
          store.dailyGrowthIdeas = [growthIdea, ...store.dailyGrowthIdeas.filter((g) => g.date !== today)].slice(0, 30);
        }
      } catch {
        // fallback cleanly
      }
    }

    if (!growthIdea) {
      growthIdea = {
        date: today,
        idea: `1) Share ${PRIMARY_APP_URL} with code SUNAI5 (5% OFF).\n2) Keep JazzCash, Easypaisa & WhatsApp numbers saved in Owner Profile.\n3) Review real orders and job applications daily.`,
        createdAt: new Date().toISOString(),
      };
      store.dailyGrowthIdeas = [growthIdea, ...store.dailyGrowthIdeas.filter((g) => g.date !== today)].slice(0, 30);
    }

    saveOperationalStore(store);
    res.json({
      ok: true,
      dailyReport,
      dailyReports: store.dailyReports,
      growthIdea,
      works14Checklist: buildWorksChecklist(store),
    });
  });

  app.post('/api/owner/daily-idea', async (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;

    const today = todayDateStr();
    const structuredLaunchPack = [
      `GROWTH & SHARING ACTION PLAN (${today}) — ${PRIMARY_APP_URL}:`,
      `1. Share URL: ${PRIMARY_APP_URL} (promo code SUNAI5 for 5% OFF).`,
      `2. Review real Orders & Job Applications in Owner Dashboard.`,
    ].join('\n');

    const item: StoredGrowthIdea = {
      date: today,
      idea: structuredLaunchPack,
      createdAt: new Date().toISOString(),
    };
    store.dailyGrowthIdeas = [item, ...store.dailyGrowthIdeas.filter((g) => g.date !== today)].slice(0, 30);
    saveOperationalStore(store);
    return res.json({ ok: true, growthIdea: item });
  });

  app.post('/api/owner/leads/:id/stage', (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;
    if (!requireOwnerPasswordConfirmation(req, res, store)) return;

    const { stage } = req.body as { stage?: StoredClientLead['stage'] };
    const idx = store.leads.findIndex((l) => l.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Lead not found' });

    if (stage === 'New Inquiry' || stage === 'Warm Lead' || stage === 'Converted') {
      store.leads[idx].stage = stage;
      store.leads[idx].updatedAt = new Date().toISOString();
      compileAndRunSaniaDailyWork(store);
      saveOperationalStore(store);
    }
    res.json({ ok: true, lead: store.leads[idx] });
  });

  app.delete('/api/owner/customers/:id', (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;
    if (!requireOwnerPasswordConfirmation(req, res, store)) return;

    const idx = store.customerCredentials.findIndex((c) => c.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Customer account not found.' });

    store.customerCredentials.splice(idx, 1);
    saveOperationalStore(store);
    res.json({ ok: true });
  });

  // Owner Shop Product Add (Automatically computes +15% customer final price from Owner Base Price!)
  app.post('/api/owner/products', (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;
    if (!requireOwnerPasswordConfirmation(req, res, store)) return;

    const b = req.body as { title?: string; price?: number; currency?: string; image?: string; category?: string; description?: string };
    const title = String(b.title || '').trim().slice(0, 140);
    const basePrice = Number(b.price) || 0;
    const currency = String(b.currency || 'PKR').trim().toUpperCase() === 'USD' ? 'USD' : 'PKR';
    const image = sanitizeUploadedImageInput(b.image) || PRODUCT_STUDIO_IMAGES[0];
    const category = String(b.category || 'Featured').trim().slice(0, 60);
    const description = String(b.description || 'Quality-verified SUN AI product with fast delivery.').trim().slice(0, 300);

    if (!title || basePrice <= 0) {
      return res.status(400).json({ error: 'Product name and positive base price are required.' });
    }

    const { finalPrice, profit15 } = compute15PercentSellingPrice(basePrice);
    const item: StoredOwnerProduct = {
      id: `oprod_manual_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      title,
      brand: 'SUN AI',
      country: 'Pakistan',
      currency,
      category,
      basePrice,
      price: finalPrice,
      profit15,
      priceText: `${currency === 'USD' ? '$' : 'Rs '}${finalPrice.toLocaleString('en-US')}`,
      image,
      description,
      deliveryTime: '2-3 Days All Pakistan',
      rating: 0,
      reviewCount: 0,
      bestSeller: true,
      url: '',
      createdAt: new Date().toISOString(),
      active: true,
    };
    store.shopInitialized = true;
    store.ownerProducts.unshift(item);
    saveOperationalStore(store);
    res.json({ ok: true, product: item });
  });

  app.delete('/api/owner/products/:id', (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;
    if (!requireOwnerPasswordConfirmation(req, res, store)) return;

    const idx = store.ownerProducts.findIndex((p) => p.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Product not found' });

    store.shopInitialized = true;
    store.ownerProducts.splice(idx, 1);
    saveOperationalStore(store);
    res.json({ ok: true });
  });

  app.post('/api/owner/jobs', (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;
    if (!requireOwnerPasswordConfirmation(req, res, store)) return;

    const b = req.body as Partial<StoredOwnerJob>;
    const title = String(b.title || '').trim().slice(0, 120);
    const company = String(b.company || '').trim().slice(0, 100);
    const country = String(b.country || 'USA').trim().slice(0, 60);
    const cityTag = String(b.cityTag || country).trim().slice(0, 60);
    const rawSalary = String(b.salary || '').trim().slice(0, 80);
    const cleanNum = Number(rawSalary.replace(/,/g, '').match(/\d{3,7}/)?.[0] || 0);
    const salaryNumericPKR = rawSalary.includes('$') && cleanNum > 0 && cleanNum < 25000
      ? cleanNum * 278
      : Math.max(250000, cleanNum || 278000);
    const salaryUsd = Math.round(salaryNumericPKR / 278);
    const salary = rawSalary.includes('$') && /rs|pkr/i.test(rawSalary)
      ? rawSalary
      : `Rs ${salaryNumericPKR.toLocaleString('en-US')} / $${salaryUsd.toLocaleString('en-US')} per month`;
    const type = String(b.type || 'Online / Home Work (Remote)').trim().slice(0, 40);
    const category = String(b.category || 'Online / Home Work').trim().slice(0, 60);
    const link = String(b.link || '#apply-job').trim();

    if (!title || !company || !rawSalary) {
      return res.status(400).json({ error: 'Job requires title, company, and high salary.' });
    }

    const item: StoredOwnerJob = {
      id: `ojob_manual_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      title,
      company,
      country,
      cityTag,
      salary,
      salaryNumericPKR,
      commission15PKR: Math.round(salaryNumericPKR * 0.15),
      type,
      category,
      lastDate: futureDateStr(20),
      description: String(b.description || 'Verified international Online / Home Work role — zero fees after joining.'),
      link: isValidHttpUrl(link) ? link : '#apply-job',
      createdAt: new Date().toISOString(),
      active: true,
    };
    store.ownerJobs.unshift(item);
    saveOperationalStore(store);
    res.json({ ok: true, job: item });
  });

  app.delete('/api/owner/jobs/:id', (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;
    if (!requireOwnerPasswordConfirmation(req, res, store)) return;

    const idx = store.ownerJobs.findIndex((j) => j.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Job not found' });

    store.ownerJobs.splice(idx, 1);
    saveOperationalStore(store);
    res.json({ ok: true });
  });

  // Owner API Key Manager
  app.get('/api/owner/api-keys', (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;
    res.json({
      apiKeys: store.apiKeys.map((k) => ({
        id: k.id,
        label: k.label,
        prefix: k.prefix,
        createdAt: k.createdAt,
        lastUsedAt: k.lastUsedAt,
        active: k.active,
      })),
    });
  });

  app.post('/api/owner/api-keys', (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;
    if (!requireOwnerPasswordConfirmation(req, res, store)) return;

    const label = String((req.body as { label?: string })?.label || 'Owner Fast Sync Key').trim().slice(0, 60) || 'Owner Fast Sync Key';
    const plaintextKey = `sunai_live_${crypto.randomBytes(24).toString('hex')}`;
    const item: StoredApiKey = {
      id: `key_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      label,
      prefix: `${plaintextKey.slice(0, 18)}...${plaintextKey.slice(-4)}`,
      keyHash: hashApiKey(plaintextKey),
      createdAt: new Date().toISOString(),
      active: true,
    };

    store.apiKeys.unshift(item);
    if (store.apiKeys.length > 20) store.apiKeys = store.apiKeys.slice(0, 20);
    compileAndRunSaniaDailyWork(store);
    saveOperationalStore(store);

    res.json({
      ok: true,
      apiKey: {
        id: item.id,
        label: item.label,
        prefix: item.prefix,
        createdAt: item.createdAt,
        active: item.active,
        plaintextKey,
      },
    });
  });

  app.delete('/api/owner/api-keys/:id', (req, res) => {
    const store = requireOwnerBigAbc(req, res);
    if (!store) return;
    if (!requireOwnerPasswordConfirmation(req, res, store)) return;

    const idx = store.apiKeys.findIndex((k) => k.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'API key not found' });

    store.apiKeys.splice(idx, 1);
    compileAndRunSaniaDailyWork(store);
    saveOperationalStore(store);
    res.json({ ok: true });
  });

  // ==================== API-KEY AUTHENTICATED OWNER INGESTION (/api/v1/owner/*) ====================
  function requireValidApiKey(req: express.Request, res: express.Response): SunaiOperationalStore | null {
    const store = loadOperationalStore();
    const matched = verifyOwnerApiKeyHeader(req, store);
    if (!matched) {
      res.status(401).json({ error: 'Valid Owner API Key (x-api-key) is required.' });
      return null;
    }
    saveOperationalStore(store);
    return store;
  }

  app.get('/api/v1/owner/catalog', (req, res) => {
    const store = requireValidApiKey(req, res);
    if (!store) return;
    res.json({ jobs: store.ownerJobs.slice(0, 50), products: store.ownerProducts.slice(0, 50) });
  });

  app.post('/api/v1/owner/jobs', (req, res) => {
    const store = requireValidApiKey(req, res);
    if (!store) return;

    const b = req.body as Partial<StoredOwnerJob>;
    const title = String(b.title || '').trim().slice(0, 120);
    const company = String(b.company || '').trim().slice(0, 100);
    const country = String(b.country || 'Remote').trim().slice(0, 60);
    const cityTag = String(b.cityTag || country).trim().slice(0, 60);
    const salary = String(b.salary || '').trim().slice(0, 80);
    const numMatch = salary.replace(/,/g, '').match(/\d{4,7}/);
    const salaryNumericPKR = numMatch ? Number(numMatch[0]) : 85000;
    const type = String(b.type || 'Full Time').trim().slice(0, 40);
    const category = String(b.category || 'Verified Role').trim().slice(0, 60);
    const link = String(b.link || '#apply-job').trim();

    if (!title || !company || !salary) {
      return res.status(400).json({ error: 'Job requires title, company, and salary.' });
    }

    const item: StoredOwnerJob = {
      id: `ojob_manual_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      title,
      company,
      country,
      cityTag,
      salary,
      salaryNumericPKR,
      commission15PKR: Math.round(salaryNumericPKR * 0.15),
      type,
      category,
      lastDate: futureDateStr(20),
      description: String(b.description || 'Verified role on SUN AI.'),
      link: isValidHttpUrl(link) ? link : '#apply-job',
      createdAt: new Date().toISOString(),
      active: true,
    };
    store.ownerJobs.unshift(item);
    saveOperationalStore(store);
    res.json({ ok: true, job: item });
  });

  app.post('/api/v1/owner/products', (req, res) => {
    const store = requireValidApiKey(req, res);
    if (!store) return;

    const b = req.body as Partial<StoredOwnerProduct>;
    const title = String(b.title || '').trim().slice(0, 140);
    const brand = String(b.brand || 'SUN AI').trim().slice(0, 80);
    const country = String(b.country || 'Pakistan').trim().slice(0, 60);
    const currency = String(b.currency || 'PKR').trim().slice(0, 8);
    const category = String(b.category || 'Featured').trim().slice(0, 60);
    const basePrice = Number(b.price) || 0;
    const image = sanitizeUploadedImageInput(b.image) || PRODUCT_STUDIO_IMAGES[0];
    const url = String(b.url || '').trim();

    if (!title || basePrice <= 0) {
      return res.status(400).json({ error: 'Real product requires title and positive base price.' });
    }

    const { finalPrice, profit15 } = compute15PercentSellingPrice(basePrice);
    const item: StoredOwnerProduct = {
      id: `oprod_manual_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      title,
      brand,
      country,
      currency,
      category,
      basePrice,
      price: finalPrice,
      profit15,
      priceText: `${currency === 'USD' ? '$' : 'Rs '}${finalPrice.toLocaleString('en-US')}`,
      image,
      description: String(b.description || 'Trending SUN AI essential.'),
      deliveryTime: '2-3 Days All Pakistan',
      rating: 0,
      reviewCount: 0,
      bestSeller: true,
      url: isValidHttpUrl(url) ? url : '',
      createdAt: new Date().toISOString(),
      active: true,
    };
    store.ownerProducts.unshift(item);
    saveOperationalStore(store);
    res.json({ ok: true, product: item });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use('/api', (_req, res) => {
      res.status(404).json({ error: 'Endpoint not found.' });
    });
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders: (res, filePath) => {
          if (/\.html?$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      const gscMeta = String(
        process.env.GOOGLE_SITE_VERIFICATION || process.env.VITE_GOOGLE_SITE_VERIFICATION || ''
      )
        .replace(/[^a-zA-Z0-9._-]/g, '')
        .trim();
      const indexPath = path.join(distDir, 'index.html');
      if (gscMeta && fs.existsSync(indexPath)) {
        try {
          const rawHtml = fs.readFileSync(indexPath, 'utf8');
          const injectedHtml = rawHtml.includes('name="google-site-verification"')
            ? rawHtml
            : rawHtml.replace(
                '</head>',
                `    <meta name="google-site-verification" content="${gscMeta}" />\n  </head>`
              );
          res.type('text/html');
          return res.send(injectedHtml);
        } catch {
          // Fallback to static file below
        }
      }
      return res.sendFile(indexPath);
    });
  }

  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (res.headersSent) return next(err);
    return res.status(400).json({ error: 'Unable to process request. Please check your input and try again.' });
  });

  const PORT = Number(process.env.PORT) || 3000;
  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`SUN AI running on http://0.0.0.0:${PORT}`);
  });
  httpServer.requestTimeout = 240000;
  httpServer.headersTimeout = 245000;
}

createServer().catch((err) => {
  console.error('Failed to start SUN AI server:', err);
  process.exit(1);
});
