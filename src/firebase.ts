import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type { SunaiDailyReportRecord, SunaiProfitWalletSummary } from './types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function syncGoogleUserProfile(user: User): Promise<void> {
  if (!user?.uid || !user.email || !user.emailVerified) return;
  const displayName = (user.displayName || user.email.split('@')[0] || 'SUN AI Member').trim().slice(0, 80);
  const publicPath = `users/${user.uid}/public/profile`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'public', 'profile'), {
      uid: user.uid,
      displayName,
      country: 'Global',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, publicPath);
  }

  const privatePath = `users/${user.uid}/private/info`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'private', 'info'), {
      uid: user.uid,
      email: user.email.trim().slice(0, 160),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }
}

export interface FirestoreSunaiOrderPayload {
  id: string;
  kind: 'shop_product' | 'business_file' | 'resume' | 'interview' | 'course' | 'vip';
  title: string;
  buyerName: string;
  buyerContact: string;
  buyerCity: string;
  buyerCountry: string;
  baseAmount: number;
  price: number;
  currency: string;
  profit15Amount: number;
  paymentMethod: 'Cash on Delivery' | 'JazzCash' | 'Easypaisa' | 'Bank Transfer' | 'Paid Reference';
  transactionId: string;
  paymentVerified?: boolean;
  status: 'Paid' | 'Pending Proof' | 'In progress' | 'Completed' | 'Rejected';
  trackingStatus: 'Order Confirmed' | 'Packed' | 'Shipped' | 'Delivered';
  courierName?: string;
  trackingNumber?: string;
  createdAt?: string;
}

const ALLOWED_METHODS = new Set([
  'Cash on Delivery',
  'JazzCash',
  'Easypaisa',
  'Bank Transfer',
  'Paid Reference',
]);

function extractFirestoreIsoTimestamp(value: unknown): string | undefined {
  if (!value) return undefined;
  if (typeof value === 'object' && typeof (value as { toDate?: () => Date }).toDate === 'function') {
    try {
      return (value as { toDate: () => Date }).toDate().toISOString();
    } catch {
      return undefined;
    }
  }
  if (typeof value === 'string' && value.trim()) {
    return value.trim();
  }
  return undefined;
}

export async function syncSunaiOrderToFirestore(order: FirestoreSunaiOrderPayload): Promise<boolean> {
  const user = auth.currentUser;
  if (!user?.uid || !user.emailVerified) return false;

  const cleanId = String(order.id || '').trim().replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  if (!cleanId) return false;

  const isOwnerUser = (user.email || '').toLowerCase() === 'fitratmanzoor21@gmail.com';
  const orderPath = `sunaiOrders/${cleanId}`;
  const orderRef = doc(db, 'sunaiOrders', cleanId);

  try {
    const existingSnap = await getDoc(orderRef);
    const safeMethod = ALLOWED_METHODS.has(order.paymentMethod) ? order.paymentMethod : 'Paid Reference';

    if (existingSnap.exists()) {
      if (!isOwnerUser) return true;
      await updateDoc(orderRef, {
        status: order.status,
        trackingStatus: order.trackingStatus,
        courierName: String(order.courierName || '').slice(0, 40),
        trackingNumber: String(order.trackingNumber || '').slice(0, 80),
        paymentVerified: Boolean(order.paymentVerified),
        updatedAt: serverTimestamp(),
      });
      return true;
    }

    await setDoc(orderRef, {
      id: cleanId,
      kind: order.kind,
      title: String(order.title || '').trim().slice(0, 160) || 'SUN AI Order',
      buyerUid: user.uid,
      buyerName: String(order.buyerName || '').trim().slice(0, 80) || 'Customer',
      buyerContact: String(order.buyerContact || '').trim().slice(0, 60) || 'N/A',
      buyerCity: String(order.buyerCity || '').trim().slice(0, 80) || 'Pakistan',
      buyerCountry: String(order.buyerCountry || '').trim().slice(0, 60) || 'Pakistan',
      baseAmount: Math.max(0, Number(order.baseAmount) || 0),
      price: Math.max(1, Number(order.price) || 1),
      currency: String(order.currency || '').trim().slice(0, 10) || 'PKR',
      profit15Amount: Math.max(0, Number(order.profit15Amount) || 0),
      paymentMethod: safeMethod,
      transactionId: String(order.transactionId || '').trim().slice(0, 80) || 'ORDER-REF',
      paymentVerified: isOwnerUser ? Boolean(order.paymentVerified) : false,
      status: isOwnerUser
        ? order.status
        : order.status === 'In progress'
          ? 'In progress'
          : 'Pending Proof',
      trackingStatus: isOwnerUser ? order.trackingStatus : 'Order Confirmed',
      courierName: isOwnerUser ? String(order.courierName || '').slice(0, 40) : '',
      trackingNumber: isOwnerUser ? String(order.trackingNumber || '').slice(0, 80) : '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, orderPath);
  }
}

export async function syncSunaiProfitEntryToFirestore(entry: {
  id: string;
  sourceType: 'order' | 'job_application';
  referenceId: string;
  title: string;
  customerName: string;
  paymentMethod: string;
  currency: string;
  baseAmountPKR: number;
  grossAmountPKR: number;
  profit15PKR: number;
  date: string;
}): Promise<boolean> {
  const user = auth.currentUser;
  if (!user?.uid || !user.emailVerified) return false;
  if ((user.email || '').toLowerCase() !== 'fitratmanzoor21@gmail.com') return false;

  const cleanId = String(entry.id || '').replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  if (!cleanId) return false;
  const path = `sunaiProfitVault/${cleanId}`;
  const ref = doc(db, 'sunaiProfitVault', cleanId);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) return true;
    await setDoc(ref, {
      id: cleanId,
      sourceType: entry.sourceType,
      referenceId: String(entry.referenceId || cleanId).slice(0, 128),
      title: String(entry.title || 'SUN AI Entry').slice(0, 160),
      customerName: String(entry.customerName || 'Customer').slice(0, 80),
      paymentMethod: String(entry.paymentMethod || 'Cash on Delivery').slice(0, 60),
      currency: String(entry.currency || 'PKR').slice(0, 10),
      baseAmountPKR: Math.max(0, Number(entry.baseAmountPKR) || 0),
      grossAmountPKR: Math.max(0, Number(entry.grossAmountPKR) || 0),
      profit15PKR: Math.max(0, Number(entry.profit15PKR) || 0),
      date: String(entry.date || new Date().toISOString().slice(0, 10)).slice(0, 20),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSunaiProfitEntryFromFirestore(entryId: string): Promise<boolean> {
  const user = auth.currentUser;
  if (!user?.uid || !user.emailVerified) return false;
  if ((user.email || '').toLowerCase() !== 'fitratmanzoor21@gmail.com') return false;

  const cleanId = String(entryId || '').replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  if (!cleanId) return false;
  const path = `sunaiProfitVault/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'sunaiProfitVault', cleanId));
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchOrdersFromFirestoreForAdmin(): Promise<FirestoreSunaiOrderPayload[]> {
  const user = auth.currentUser;
  if (!user?.uid || !user.emailVerified) return [];
  if ((user.email || '').toLowerCase() !== 'fitratmanzoor21@gmail.com') return [];

  try {
    const q = query(collection(db, 'sunaiOrders'), orderBy('createdAt', 'desc'), limit(250));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        kind: (data.kind || 'shop_product') as FirestoreSunaiOrderPayload['kind'],
        title: String(data.title || ''),
        buyerName: String(data.buyerName || ''),
        buyerContact: String(data.buyerContact || ''),
        buyerCity: String(data.buyerCity || ''),
        buyerCountry: String(data.buyerCountry || ''),
        baseAmount: Number(data.baseAmount || 0),
        price: Number(data.price || 0),
        currency: String(data.currency || 'PKR'),
        profit15Amount: Number(data.profit15Amount || 0),
        paymentMethod: (data.paymentMethod || 'Cash on Delivery') as FirestoreSunaiOrderPayload['paymentMethod'],
        transactionId: String(data.transactionId || ''),
        paymentVerified: Boolean(data.paymentVerified),
        status: (data.status || 'Paid') as FirestoreSunaiOrderPayload['status'],
        trackingStatus: (data.trackingStatus || 'Order Confirmed') as FirestoreSunaiOrderPayload['trackingStatus'],
        courierName: String(data.courierName || ''),
        trackingNumber: String(data.trackingNumber || ''),
        createdAt: extractFirestoreIsoTimestamp(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'sunaiOrders');
  }
}

export async function fetchProfitVaultFromFirestoreForAdmin(): Promise<
  Array<{
    id: string;
    sourceType: 'order' | 'job_application';
    referenceId: string;
    title: string;
    customerName: string;
    paymentMethod: string;
    currency: string;
    baseAmountPKR: number;
    grossAmountPKR: number;
    profit15PKR: number;
    date: string;
  }>
> {
  const user = auth.currentUser;
  if (!user?.uid || !user.emailVerified) return [];
  if ((user.email || '').toLowerCase() !== 'fitratmanzoor21@gmail.com') return [];

  try {
    const snap = await getDocs(collection(db, 'sunaiProfitVault'));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        sourceType: data.sourceType === 'job_application' ? 'job_application' : 'order',
        referenceId: String(data.referenceId || ''),
        title: String(data.title || ''),
        customerName: String(data.customerName || ''),
        paymentMethod: String(data.paymentMethod || ''),
        currency: String(data.currency || 'PKR'),
        baseAmountPKR: Number(data.baseAmountPKR || 0),
        grossAmountPKR: Number(data.grossAmountPKR || 0),
        profit15PKR: Number(data.profit15PKR || 0),
        date: String(data.date || ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'sunaiProfitVault');
  }
}

export async function fetchMyOrdersFromFirestore(): Promise<FirestoreSunaiOrderPayload[]> {
  const user = auth.currentUser;
  if (!user?.uid || !user.emailVerified) return [];
  try {
    const q = query(collection(db, 'sunaiOrders'), where('buyerUid', '==', user.uid));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        kind: (data.kind || 'shop_product') as FirestoreSunaiOrderPayload['kind'],
        title: String(data.title || ''),
        buyerName: String(data.buyerName || ''),
        buyerContact: String(data.buyerContact || ''),
        buyerCity: String(data.buyerCity || ''),
        buyerCountry: String(data.buyerCountry || ''),
        baseAmount: Number(data.baseAmount || 0),
        price: Number(data.price || 0),
        currency: String(data.currency || 'PKR'),
        profit15Amount: Number(data.profit15Amount || 0),
        paymentMethod: (data.paymentMethod || 'Cash on Delivery') as FirestoreSunaiOrderPayload['paymentMethod'],
        transactionId: String(data.transactionId || ''),
        paymentVerified: Boolean(data.paymentVerified),
        status: (data.status || 'Paid') as FirestoreSunaiOrderPayload['status'],
        trackingStatus: (data.trackingStatus || 'Order Confirmed') as FirestoreSunaiOrderPayload['trackingStatus'],
        courierName: String(data.courierName || ''),
        trackingNumber: String(data.trackingNumber || ''),
        createdAt: extractFirestoreIsoTimestamp(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'sunaiOrders');
  }
}

export interface FirestoreSunaiPaymentConfig {
  id: 'paymentInfo';
  jazzCashNumber: string;
  jazzCashAccountName: string;
  easypaisaNumber: string;
  easypaisaAccountName: string;
  whatsappNumber: string;
}

export async function syncPublicPaymentConfigToFirestore(
  config: Omit<FirestoreSunaiPaymentConfig, 'id'>
): Promise<boolean> {
  const user = auth.currentUser;
  if (!user?.uid || !user.emailVerified) return false;
  if ((user.email || '').toLowerCase() !== 'fitratmanzoor21@gmail.com') return false;

  const docPath = 'sunaiPublicConfig/paymentInfo';
  const ref = doc(db, 'sunaiPublicConfig', 'paymentInfo');

  try {
    const snap = await getDoc(ref);
    const payload = {
      jazzCashNumber: String(config.jazzCashNumber || '').trim().slice(0, 40),
      jazzCashAccountName: String(config.jazzCashAccountName || '').trim().slice(0, 60),
      easypaisaNumber: String(config.easypaisaNumber || '').trim().slice(0, 40),
      easypaisaAccountName: String(config.easypaisaAccountName || '').trim().slice(0, 60),
      whatsappNumber: String(config.whatsappNumber || '').trim().slice(0, 40),
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        id: 'paymentInfo',
        ...payload,
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function fetchPublicPaymentConfigFromFirestore(): Promise<FirestoreSunaiPaymentConfig | null> {
  const docPath = 'sunaiPublicConfig/paymentInfo';
  try {
    const snap = await getDoc(doc(db, 'sunaiPublicConfig', 'paymentInfo'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: 'paymentInfo',
      jazzCashNumber: String(data.jazzCashNumber || '').trim(),
      jazzCashAccountName: String(data.jazzCashAccountName || '').trim(),
      easypaisaNumber: String(data.easypaisaNumber || '').trim(),
      easypaisaAccountName: String(data.easypaisaAccountName || '').trim(),
      whatsappNumber: String(data.whatsappNumber || '').trim(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}

export async function syncSunaiProfitWalletToFirestore(
  wallet: Omit<SunaiProfitWalletSummary, 'id' | 'updatedAt'>
): Promise<boolean> {
  const user = auth.currentUser;
  if (!user?.uid || !user.emailVerified) return false;
  if ((user.email || '').toLowerCase() !== 'fitratmanzoor21@gmail.com') return false;

  const docPath = 'sunaiProfitWallet/summary';
  const ref = doc(db, 'sunaiProfitWallet', 'summary');
  const todayStr = String(wallet.todayDate || new Date().toISOString().slice(0, 10)).slice(0, 20);

  const mutableFields = {
    totalOrdersCount: Math.max(0, Math.round(Number(wallet.totalOrdersCount) || 0)),
    totalGrossPKR: Math.min(1000000000, Math.max(0, Math.round(Number(wallet.totalGrossPKR) || 0))),
    total15ProfitPKR: Math.min(1000000000, Math.max(0, Math.round(Number(wallet.total15ProfitPKR) || 0))),
    todayDate: todayStr.length >= 8 ? todayStr : new Date().toISOString().slice(0, 10),
    todayOrdersCount: Math.max(0, Math.round(Number(wallet.todayOrdersCount) || 0)),
    todayGrossPKR: Math.min(1000000000, Math.max(0, Math.round(Number(wallet.todayGrossPKR) || 0))),
    today15ProfitPKR: Math.min(1000000000, Math.max(0, Math.round(Number(wallet.today15ProfitPKR) || 0))),
    lastOrderId: String(wallet.lastOrderId || '').slice(0, 128),
    lastOrderTitle: String(wallet.lastOrderTitle || '').slice(0, 160),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, mutableFields);
    } else {
      await setDoc(ref, {
        id: 'summary',
        ...mutableFields,
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function fetchSunaiProfitWalletFromFirestore(): Promise<SunaiProfitWalletSummary | null> {
  const user = auth.currentUser;
  if (!user?.uid || !user.emailVerified) return null;
  if ((user.email || '').toLowerCase() !== 'fitratmanzoor21@gmail.com') return null;

  const docPath = 'sunaiProfitWallet/summary';
  try {
    const snap = await getDoc(doc(db, 'sunaiProfitWallet', 'summary'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: 'summary',
      totalOrdersCount: Number(data.totalOrdersCount || 0),
      totalGrossPKR: Number(data.totalGrossPKR || 0),
      total15ProfitPKR: Number(data.total15ProfitPKR || 0),
      todayDate: String(data.todayDate || ''),
      todayOrdersCount: Number(data.todayOrdersCount || 0),
      todayGrossPKR: Number(data.todayGrossPKR || 0),
      today15ProfitPKR: Number(data.today15ProfitPKR || 0),
      lastOrderId: String(data.lastOrderId || ''),
      lastOrderTitle: String(data.lastOrderTitle || ''),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}

export async function syncSunaiDailyReportToFirestore(
  report: Omit<SunaiDailyReportRecord, 'id' | 'updatedAt'>
): Promise<boolean> {
  const user = auth.currentUser;
  if (!user?.uid || !user.emailVerified) return false;
  if ((user.email || '').toLowerCase() !== 'fitratmanzoor21@gmail.com') return false;

  const cleanDate = String(report.date || new Date().toISOString().slice(0, 10))
    .replace(/[^a-zA-Z0-9_\-]/g, '-')
    .slice(0, 20);
  if (cleanDate.length < 8) return false;

  const docPath = `sunaiDailyReports/${cleanDate}`;
  const ref = doc(db, 'sunaiDailyReports', cleanDate);
  const summary = String(report.summaryText || `SUN AI Daily Report (${cleanDate})`).trim().slice(0, 2500) || `SUN AI Daily Report (${cleanDate})`;

  const mutableFields = {
    visitorsToday: Math.max(0, Math.round(Number(report.visitorsToday) || 0)),
    todayOrdersCount: Math.max(0, Math.round(Number(report.todayOrdersCount) || 0)),
    todayJobsAppliedCount: Math.max(0, Math.round(Number(report.todayJobsAppliedCount) || 0)),
    todayGrossPKR: Math.min(1000000000, Math.max(0, Math.round(Number(report.todayGrossPKR) || 0))),
    today15ProfitPKR: Math.min(1000000000, Math.max(0, Math.round(Number(report.today15ProfitPKR) || 0))),
    allTime15ProfitPKR: Math.min(1000000000, Math.max(0, Math.round(Number(report.allTime15ProfitPKR) || 0))),
    summaryText: summary,
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, mutableFields);
    } else {
      await setDoc(ref, {
        id: cleanDate,
        date: cleanDate,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function fetchSunaiDailyReportsFromFirestore(): Promise<SunaiDailyReportRecord[]> {
  const user = auth.currentUser;
  if (!user?.uid || !user.emailVerified) return [];
  if ((user.email || '').toLowerCase() !== 'fitratmanzoor21@gmail.com') return [];

  try {
    const q = query(collection(db, 'sunaiDailyReports'), orderBy('date', 'desc'), limit(14));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        date: String(data.date || d.id),
        visitorsToday: Number(data.visitorsToday || 0),
        todayOrdersCount: Number(data.todayOrdersCount || 0),
        todayJobsAppliedCount: Number(data.todayJobsAppliedCount || 0),
        todayGrossPKR: Number(data.todayGrossPKR || 0),
        today15ProfitPKR: Number(data.today15ProfitPKR || 0),
        allTime15ProfitPKR: Number(data.allTime15ProfitPKR || 0),
        summaryText: String(data.summaryText || ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'sunaiDailyReports');
  }
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

testConnection();


