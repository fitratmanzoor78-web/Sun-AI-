import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ImagePlus,
  Keyboard,
  LayoutDashboard,
  Mic,
  Minimize2,
  Paperclip,
  Send,
  Share2,
  Smile,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { ASSETS, getActiveSiteUrl } from '../data/seedCatalog';
import { useMarketplace } from '../context/MarketplaceContext';
import { safeFetchJson } from '../utils/safeFetch';
import { FirestoreSunaiOrderPayload, syncSunaiOrderToFirestore } from '../firebase';
import { SaniaOwnerBadge } from './SaniaOwnerBadge';
import type { PublicPaymentInfo, SunaiDailyReportRecord, SunaiProfitWalletSummary } from '../types';

interface PendingMedia {
  type: 'audio' | 'image' | 'file';
  mimeType: string;
  dataBase64: string;
  label: string;
  fileName?: string;
  previewUrl?: string;
}

interface PaymentBoxPayload {
  id: string;
  kind: string;
  itemSlug?: string;
  title: string;
  totalAmount: number;
  currency: string;
  discountApplied?: number;
  referralCode?: string;
  buyerName?: string;
  buyerContact?: string;
  deliveryAddress?: string;
  buyerCity?: string;
  tierOrPackage?: string;
  quantity?: number;
  jazzCashNumber: string;
  jazzCashAccountName?: string;
  easypaisaNumber: string;
  easypaisaAccountName?: string;
}

interface ChatBubble {
  id: string;
  sender: 'sania' | 'visitor';
  text: string;
  mediaTag?: 'audio' | 'image' | 'file';
  mediaPreviewUrl?: string;
  replyMode?: 'voice' | 'text';
  voiceAudioUrl?: string;
  voiceLanguage?: string;
  voiceAudioFailed?: boolean;
  paymentBox?: PaymentBoxPayload;
  paymentSubmitted?: {
    orderId: string;
    txnId: string;
    paymentMethod: string;
  };
  confirmedOrder?: {
    id: string;
    title: string;
    price: number;
    currency: string;
    paymentMethod: string;
    trackingStatus: string;
    firebaseSaved?: boolean;
    awaitingPaymentCheck?: boolean;
  };
  walletReportCard?: {
    wallet?: SunaiProfitWalletSummary;
    report?: SunaiDailyReportRecord;
  };
}

const VISITOR_ID_KEY = 'sunai_visitor_id';
const CHAT_MEMORY_KEY = 'sunai_chat_history_v4';
const OWNER_CHAT_MEMORY_KEY = 'sunai_owner_chat_v3';

const OWNER_QUICK_EMOJIS = ['😊', '🙏', '👍', '❤️', '🔥', '💼', '📄', '✅'] as const;

const VISITOR_WELCOME_BUBBLE: ChatBubble = {
  id: 'welcome_sunai',
  sender: 'sania',
  text: 'Assalam o Alaikum! Main Sania AI hoon (SUN AI). Main aap ko hamari services aur courses (English Speaking 1,500 PKR, Computer Basics 1,500 PKR, CV Making 1,000 PKR, Interview Preparation 1,000 PKR, Interview Kit 500 PKR, ATS Resume 500 PKR), JazzCash/Easypaisa payment method, aur order karne ka tariqa bata sakti hoon — ya Interview Practice start karein!',
};

const OWNER_WELCOME_BUBBLE: ChatBubble = {
  id: 'welcome_owner_manager',
  sender: 'sania',
  text: 'Hi Sania! I am Sania AI — ask me anything, or click Full Report to view today’s full summary.',
};

function getOrMakeVisitorId(): string {
  try {
    const existing = localStorage.getItem(VISITOR_ID_KEY);
    if (existing) return existing;
    const created = `vis_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    localStorage.setItem(VISITOR_ID_KEY, created);
    return created;
  } catch {
    return 'vis_guest';
  }
}

function loadSavedChat(isOwnerMode: boolean): ChatBubble[] {
  const storageKey = isOwnerMode ? OWNER_CHAT_MEMORY_KEY : CHAT_MEMORY_KEY;
  const fallbackWelcome = isOwnerMode ? OWNER_WELCOME_BUBBLE : VISITOR_WELCOME_BUBBLE;
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [fallbackWelcome];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.slice(-30) as ChatBubble[];
    }
  } catch {
    // ignore storage errors
  }
  return [fallbackWelcome];
}

function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

function fileToBase64(file: Blob): Promise<string> {
  return fileToDataUrl(file).then((result) => {
    const idx = result.indexOf(',');
    return idx >= 0 ? result.slice(idx + 1) : result;
  });
}

async function imageFileToCompactDataUrl(
  file: File
): Promise<{ dataUrl: string; dataBase64: string; mimeType: string }> {
  const rawDataUrl = await fileToDataUrl(file);
  if (rawDataUrl.length < 220_000) {
    const comma = rawDataUrl.indexOf(',');
    return {
      dataUrl: rawDataUrl,
      dataBase64: comma >= 0 ? rawDataUrl.slice(comma + 1) : rawDataUrl,
      mimeType: file.type || 'image/jpeg',
    };
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 960;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('no ctx');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        const comma = compressed.indexOf(',');
        resolve({
          dataUrl: compressed,
          dataBase64: comma >= 0 ? compressed.slice(comma + 1) : compressed,
          mimeType: 'image/jpeg',
        });
      } catch {
        const comma = rawDataUrl.indexOf(',');
        resolve({
          dataUrl: rawDataUrl,
          dataBase64: comma >= 0 ? rawDataUrl.slice(comma + 1) : rawDataUrl,
          mimeType: file.type || 'image/jpeg',
        });
      }
    };
    img.onerror = () => {
      const comma = rawDataUrl.indexOf(',');
      resolve({
        dataUrl: rawDataUrl,
        dataBase64: comma >= 0 ? rawDataUrl.slice(comma + 1) : rawDataUrl,
        mimeType: file.type || 'image/jpeg',
      });
    };
    img.src = rawDataUrl;
  });
}

function formatRecordingTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

interface SaniaPaymentBoxCardProps {
  box: PaymentBoxPayload;
  bubbleId: string;
  publicPaymentInfo: PublicPaymentInfo;
  defaultBuyerName?: string;
  defaultBuyerContact?: string;
  accessToken?: string | null;
  submittedInfo?: {
    orderId: string;
    txnId: string;
    paymentMethod: string;
  };
  onNotify: (msg: string, kind?: 'success' | 'error' | 'info') => void;
  onPaymentSubmitted: (
    bubbleId: string,
    order: FirestoreSunaiOrderPayload,
    txnId: string,
    paymentMethod: string
  ) => Promise<void>;
}

const SaniaPaymentBoxCard: React.FC<SaniaPaymentBoxCardProps> = ({
  box,
  bubbleId,
  publicPaymentInfo,
  defaultBuyerName,
  defaultBuyerContact,
  accessToken,
  submittedInfo,
  onNotify,
  onPaymentSubmitted,
}) => {
  const jazzNumber = publicPaymentInfo.jazzCashNumber?.trim() || box.jazzCashNumber?.trim() || '';
  const jazzName = publicPaymentInfo.jazzCashAccountName?.trim() || box.jazzCashAccountName?.trim() || '';
  const easyNumber = publicPaymentInfo.easypaisaNumber?.trim() || box.easypaisaNumber?.trim() || '';
  const easyName = publicPaymentInfo.easypaisaAccountName?.trim() || box.easypaisaAccountName?.trim() || '';

  const [selectedMethod, setSelectedMethod] = useState<'JazzCash' | 'Easypaisa'>(
    jazzNumber ? 'JazzCash' : 'Easypaisa'
  );
  const [copiedWhich, setCopiedWhich] = useState<'jazzcash' | 'easypaisa' | null>(null);
  const [txnId, setTxnId] = useState(submittedInfo?.txnId || '');
  const [buyerName, setBuyerName] = useState(box.buyerName || defaultBuyerName || '');
  const [buyerContact, setBuyerContact] = useState(box.buyerContact || defaultBuyerContact || '');
  const [deliveryAddress, setDeliveryAddress] = useState(box.deliveryAddress || '');
  const [submitting, setSubmitting] = useState(false);
  const [errorText, setErrorText] = useState('');

  useEffect(() => {
    if (!jazzNumber && easyNumber) {
      setSelectedMethod('Easypaisa');
    } else if (jazzNumber && !easyNumber) {
      setSelectedMethod('JazzCash');
    }
  }, [jazzNumber, easyNumber]);

  const missingInitialCustomerInfo =
    !(box.buyerName || defaultBuyerName || '').trim() ||
    (box.buyerContact || defaultBuyerContact || '').replace(/\D/g, '').length < 7;

  const formattedTotal =
    box.currency === 'USD'
      ? `$${Number(box.totalAmount || 0).toLocaleString('en-US')}`
      : `Rs ${Number(box.totalAmount || 0).toLocaleString('en-US')}`;

  async function handleCopyNumber(which: 'jazzcash' | 'easypaisa', num: string) {
    if (!num) return;
    try {
      await navigator.clipboard?.writeText(num);
    } catch {
      // ignore clipboard errors
    }
    setSelectedMethod(which === 'jazzcash' ? 'JazzCash' : 'Easypaisa');
    setCopiedWhich(which);
    onNotify(`${which === 'jazzcash' ? 'JazzCash' : 'Easypaisa'} number copied: ${num}`, 'success');
    window.setTimeout(() => {
      setCopiedWhich((prev) => (prev === which ? null : prev));
    }, 2000);
  }

  async function handleSubmitPayment(e: React.FormEvent) {
    e.preventDefault();
    if (submittedInfo || submitting) return;
    setErrorText('');

    const cleanName = buyerName.trim();
    const cleanPhone = buyerContact.trim();
    const cleanAddress = deliveryAddress.trim();
    const cleanTxn = txnId.trim();

    if (!cleanName || cleanPhone.replace(/\D/g, '').length < 7) {
      setErrorText('Meherbani farma kar apna poora Naam aur Phone Number likhen.');
      return;
    }
    if (cleanTxn.length < 5) {
      setErrorText('Meherbani farma kar sahi Transaction ID likhen (kam az kam 5 haroof/digits).');
      return;
    }

    setSubmitting(true);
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
            kind: box.kind,
            ...(box.itemSlug ? { itemSlug: box.itemSlug } : {}),
            title: box.title,
            price: box.totalAmount,
            currency: box.currency || 'PKR',
            buyerName: cleanName,
            buyerContact: cleanPhone,
            deliveryAddress: cleanAddress || undefined,
            buyerCity: box.buyerCity || 'Pakistan',
            paymentMethod: selectedMethod,
            transactionId: cleanTxn,
            awaitingPaymentCheck: true,
            referralCode: box.referralCode,
            tierOrPackage: box.tierOrPackage,
            quantity: box.quantity,
          }),
        },
        'Payment submit nahi ho saki. Dobara koshish karein.'
      );

      if (!res.ok || !res.data?.order) {
        setErrorText(res.errorText || 'Meherbani farma kar sahi Transaction ID check karke dobara dabayein.');
        return;
      }

      await onPaymentSubmitted(bubbleId, res.data.order, cleanTxn, selectedMethod);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={(e) => void handleSubmitPayment(e)}
      aria-label="Sania Payment Box"
      className="mt-2.5 w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 text-zinc-100"
    >
      {/* 1. Total Amount Clearly */}
      <div className="flex items-baseline justify-between gap-2 border-b border-zinc-800 pb-2">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-zinc-400">Total Amount</p>
          <p className="truncate text-[11px] text-zinc-300">{box.title}</p>
        </div>
        <p className="shrink-0 font-mono text-base font-bold tabular-nums text-emerald-300">
          {formattedTotal}
        </p>
      </div>

      {/* 2. JazzCash & Easypaisa Numbers with Copy Buttons */}
      <div className="mt-2.5 space-y-2">
        <div
          onClick={() => setSelectedMethod('JazzCash')}
          className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-2 transition-colors ${
            selectedMethod === 'JazzCash'
              ? 'border-pink-500 bg-pink-500/10'
              : 'border-zinc-800 bg-zinc-900 hover:border-zinc-700'
          }`}
        >
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-zinc-300">
              JazzCash{jazzName ? ` · ${jazzName}` : ''}
              {selectedMethod === 'JazzCash' ? ' · Selected' : ''}
            </p>
            <p className="truncate font-mono text-xs font-bold tabular-nums text-white">
              {jazzNumber || 'Owner number abhi set nahi'}
            </p>
          </div>
          <button
            type="button"
            disabled={!jazzNumber}
            onClick={(e) => {
              e.stopPropagation();
              void handleCopyNumber('jazzcash', jazzNumber);
            }}
            className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-zinc-700 bg-zinc-950 px-2.5 text-[11px] font-semibold text-white hover:border-pink-400 disabled:opacity-40"
          >
            {copiedWhich === 'jazzcash' ? (
              <>
                <Check className="h-3 w-3 text-emerald-400" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3 text-pink-300" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>

        <div
          onClick={() => setSelectedMethod('Easypaisa')}
          className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-2 transition-colors ${
            selectedMethod === 'Easypaisa'
              ? 'border-emerald-500 bg-emerald-500/10'
              : 'border-zinc-800 bg-zinc-900 hover:border-zinc-700'
          }`}
        >
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-zinc-300">
              Easypaisa{easyName ? ` · ${easyName}` : ''}
              {selectedMethod === 'Easypaisa' ? ' · Selected' : ''}
            </p>
            <p className="truncate font-mono text-xs font-bold tabular-nums text-white">
              {easyNumber || 'Owner number abhi set nahi'}
            </p>
          </div>
          <button
            type="button"
            disabled={!easyNumber}
            onClick={(e) => {
              e.stopPropagation();
              void handleCopyNumber('easypaisa', easyNumber);
            }}
            className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-zinc-700 bg-zinc-950 px-2.5 text-[11px] font-semibold text-white hover:border-emerald-400 disabled:opacity-40"
          >
            {copiedWhich === 'easypaisa' ? (
              <>
                <Check className="h-3 w-3 text-emerald-400" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3 text-emerald-300" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Conditional Customer Fields ONLY when not yet captured in chat */}
      {!submittedInfo && missingInitialCustomerInfo && (
        <div className="mt-2.5 grid grid-cols-1 gap-1.5 border-t border-zinc-800 pt-2">
          <input
            type="text"
            value={buyerName}
            onChange={(e) => setBuyerName(e.target.value)}
            maxLength={80}
            placeholder="Apna Poora Naam"
            aria-label="Apna Poora Naam"
            className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-400 outline-none focus:border-pink-500"
          />
          <input
            type="tel"
            value={buyerContact}
            onChange={(e) => setBuyerContact(e.target.value)}
            maxLength={32}
            placeholder="Enter Phone Number"
            aria-label="Phone Number"
            className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-400 outline-none focus:border-pink-500"
          />
          <input
            type="text"
            value={deliveryAddress}
            onChange={(e) => setDeliveryAddress(e.target.value)}
            maxLength={200}
            placeholder="Delivery Address (agar zaroori ho)"
            aria-label="Delivery Address"
            className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-400 outline-none focus:border-pink-500"
          />
        </div>
      )}

      {/* 3. One Box: "Transaction ID likhen" & 4. One Button: "Payment Done" */}
      <div className="mt-2.5 space-y-2 border-t border-zinc-800 pt-2.5">
        <input
          type="text"
          value={txnId}
          disabled={Boolean(submittedInfo) || submitting}
          onChange={(e) => {
            setTxnId(e.target.value);
            if (errorText) setErrorText('');
          }}
          maxLength={80}
          placeholder="Transaction ID likhen"
          aria-label="Transaction ID likhen"
          className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-400 outline-none focus:border-pink-500 disabled:opacity-60"
        />

        {errorText && <p className="text-[11px] font-medium text-rose-400">{errorText}</p>}

        {submittedInfo ? (
          <div className="flex items-center justify-between rounded-lg border border-emerald-500/40 bg-emerald-950/35 px-3 py-2 text-[11px] font-semibold text-emerald-200">
            <span>Payment Submitted · #{submittedInfo.orderId}</span>
            <span className="font-mono">{submittedInfo.txnId}</span>
          </div>
        ) : (
          <button
            type="submit"
            disabled={submitting}
            className="flex h-10 w-full items-center justify-center rounded-lg bg-pink-600 px-4 text-xs font-bold text-white transition-colors hover:bg-pink-500 disabled:opacity-50"
          >
            {submitting ? 'Submitting...' : 'Payment Done'}
          </button>
        )}
      </div>
    </form>
  );
};

export const SaniaChatWidget: React.FC = () => {
  const {
    notify,
    navigateTo,
    streak,
    isAuthenticatedOwner,
    isOwnerActive,
    accessToken,
    publicPaymentInfo,
    customerNickname,
    customerPhone,
    syncSaniaFirebaseManager,
  } = useMarketplace();
  const [isOpen, setIsOpen] = useState<boolean>(() => {
    try {
      const dismissed = sessionStorage.getItem('sunai_chat_minimized');
      if (dismissed === '1') return false;
    } catch {
      // ignore storage restrictions
    }
    return true;
  });
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const isOwnerMode = isOwnerActive;

  // Strictly isolated: Owner chat history is never loaded or exposed to customers/visitors
  const [ownerMessages, setOwnerMessages] = useState<ChatBubble[]>([OWNER_WELCOME_BUBBLE]);
  const [customerMessages, setCustomerMessages] = useState<ChatBubble[]>(() => loadSavedChat(false));
  const messages = isOwnerMode ? ownerMessages : customerMessages;

  // Owner-only Voice, Gallery Pic, File, Emoji, Single/Full Delete Chat
  const [pendingMedia, setPendingMedia] = useState<PendingMedia | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [lightboxImageUrl, setLightboxImageUrl] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Owner-only 1-click inline confirmation for Delete All Chat & per-message Delete/Delete Pic
  const [clearingChat, setClearingChat] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [deletingMsgId, setDeletingMsgId] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const voiceActionOnStopRef = useRef<'send' | 'cancel'>('send');
  const recordingTimerRef = useRef<number | null>(null);
  const recordingStartTimeRef = useRef<number>(0);
  const textInputRef = useRef<HTMLInputElement | null>(null);
  const voiceFileInputRef = useRef<HTMLInputElement | null>(null);
  const galleryPicInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const sendMessageRef = useRef<((rawText: string) => Promise<void>) | null>(null);

  const visitorId = useMemo(() => getOrMakeVisitorId(), []);

  useEffect(() => {
    const onOpenChat = () => {
      setIsOpen(true);
      try {
        sessionStorage.removeItem('sunai_chat_minimized');
      } catch {
        // ignore
      }
      window.setTimeout(() => textInputRef.current?.focus(), 100);
    };
    const onInterviewPractice = (ev: Event) => {
      const detail = (ev as CustomEvent<{ topic?: string }>).detail;
      setIsOpen(true);
      try {
        sessionStorage.removeItem('sunai_chat_minimized');
      } catch {
        // ignore
      }
      const topicPrompt = detail?.topic
        ? `Assalam o Alaikum Sania! Mujhe "${detail.topic}" par Urdu + English mein Interview Practice karwayein.`
        : 'Assalam o Alaikum Sania! Mujhe job interview ki practice shuru karwayein — ek sawal poochein.';
      window.setTimeout(() => {
        void sendMessageRef.current?.(topicPrompt);
      }, 120);
    };
    window.addEventListener('sunai:open-chat', onOpenChat);
    window.addEventListener('sunai:open-interview-practice', onInterviewPractice);
    return () => {
      window.removeEventListener('sunai:open-chat', onOpenChat);
      window.removeEventListener('sunai:open-interview-practice', onInterviewPractice);
    };
  }, []);

  useEffect(() => {
    const onOrderConfirmed = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{
          order?: {
            id: string;
            title: string;
            price: number;
            currency: string;
            paymentMethod: string;
            trackingStatus?: string;
          };
        }>
      ).detail;
      const ord = detail?.order;
      if (!ord?.id) return;

      const priceLabel = `${ord.currency === 'USD' ? '$' : 'Rs '}${Number(ord.price || 0).toLocaleString('en-US')}`;
      const confirmBubble: ChatBubble = {
        id: `ord_confirm_${ord.id}`,
        sender: 'sania',
        text: `Order #${ord.id} (${ord.title}, ${priceLabel} via ${ord.paymentMethod}) saved! Your payment is pending, owner will verify soon.`,
        confirmedOrder: {
          id: ord.id,
          title: ord.title,
          price: Number(ord.price || 0),
          currency: ord.currency || 'PKR',
          paymentMethod: ord.paymentMethod,
          trackingStatus: ord.trackingStatus || 'Order Confirmed',
          awaitingPaymentCheck: true,
        },
      };

      const addUnique = (prev: ChatBubble[]) =>
        prev.some((b) => b.id === confirmBubble.id) ? prev : [...prev, confirmBubble];

      if (isOwnerMode && isAuthenticatedOwner) {
        setOwnerMessages(addUnique);
      } else {
        setCustomerMessages(addUnique);
      }
      window.dispatchEvent(new CustomEvent('sunai:owner-dashboard-refresh'));
    };

    window.addEventListener('sunai:order-confirmed', onOrderConfirmed);
    return () => window.removeEventListener('sunai:order-confirmed', onOrderConfirmed);
  }, [isOwnerMode, isAuthenticatedOwner]);

  useEffect(() => {
    if (isAuthenticatedOwner && isOwnerMode) {
      setOwnerMessages(loadSavedChat(true));
      setIsOpen(true);
    } else {
      setPendingMedia(null);
      setIsRecording(false);
      setRecordingSeconds(0);
      setShowEmojiPicker(false);
      setShowClearConfirm(false);
      if (!isAuthenticatedOwner) {
        setOwnerMessages([OWNER_WELCOME_BUBBLE]);
      }
    }
  }, [isAuthenticatedOwner, isOwnerMode]);

  useEffect(() => {
    if (!isOwnerMode) return;
    const onSync = () => {
      setOwnerMessages(loadSavedChat(true));
    };
    window.addEventListener('sunai:owner-chat-sync', onSync);
    return () => window.removeEventListener('sunai:owner-chat-sync', onSync);
  }, [isOwnerMode]);

  useEffect(() => {
    if (!isAuthenticatedOwner || !isOwnerMode) return;
    try {
      const compactForStorage = ownerMessages.slice(-30).map((msg) => ({
        ...msg,
        voiceAudioUrl:
          msg.voiceAudioUrl && msg.voiceAudioUrl.length <= 160000 ? msg.voiceAudioUrl : undefined,
        mediaPreviewUrl:
          msg.mediaPreviewUrl && msg.mediaPreviewUrl.length <= 160000 ? msg.mediaPreviewUrl : undefined,
      }));
      localStorage.setItem(OWNER_CHAT_MEMORY_KEY, JSON.stringify(compactForStorage));
    } catch {
      // ignore quota errors
    }
  }, [ownerMessages, isAuthenticatedOwner, isOwnerMode]);

  useEffect(() => {
    try {
      localStorage.setItem(CHAT_MEMORY_KEY, JSON.stringify(customerMessages.slice(-30)));
    } catch {
      // ignore quota errors
    }
  }, [customerMessages]);

  useEffect(() => {
    if (isOpen && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [isOpen, messages, isOwnerMode]);

  useEffect(() => {
    return () => {
      if (recordingTimerRef.current !== null) {
        window.clearInterval(recordingTimerRef.current);
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        voiceActionOnStopRef.current = 'cancel';
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  function appendMessages(targetOwnerMode: boolean, updater: (prev: ChatBubble[]) => ChatBubble[]) {
    if (targetOwnerMode && isAuthenticatedOwner) {
      setOwnerMessages(updater);
    } else {
      setCustomerMessages(updater);
    }
  }

  async function handleOwnerClearAllChat() {
    if (!isOwnerMode || clearingChat) return;
    setClearingChat(true);
    try {
      const headers: Record<string, string> = {};
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
      const res = await safeFetchJson<{ ok?: boolean; error?: string }>(
        '/api/owner/chat/clear',
        {
          method: 'POST',
          credentials: 'include',
          headers,
        },
        'Could not delete chat history.'
      );
      if (!res.ok) {
        notify(res.errorText || 'Could not delete chat history.', 'error');
        return;
      }
      try {
        localStorage.removeItem(OWNER_CHAT_MEMORY_KEY);
        localStorage.removeItem(CHAT_MEMORY_KEY);
      } catch {
        // ignore
      }
      setOwnerMessages([OWNER_WELCOME_BUBBLE]);
      setCustomerMessages([VISITOR_WELCOME_BUBBLE]);
      setShowEmojiPicker(false);
      setShowClearConfirm(false);
      window.dispatchEvent(new CustomEvent('sunai:owner-chat-sync'));
      notify('Full chat deleted cleanly.', 'success');
    } finally {
      setClearingChat(false);
    }
  }

  async function handleDeleteSingleMessage(bubble: ChatBubble) {
    if (!isOwnerMode || deletingMsgId) return;
    setDeletingMsgId(bubble.id);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
      await safeFetchJson<{ ok?: boolean }>(
        '/api/owner/chat/delete-message',
        {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({ messageId: bubble.id, text: bubble.text }),
        },
        'Could not delete message.'
      );
      setOwnerMessages((prev) => {
        const remaining = prev.filter((item) => item.id !== bubble.id);
        const next = remaining.length > 0 ? remaining : [OWNER_WELCOME_BUBBLE];
        try {
          localStorage.setItem(OWNER_CHAT_MEMORY_KEY, JSON.stringify(next.slice(-30)));
          window.dispatchEvent(new CustomEvent('sunai:owner-chat-sync'));
        } catch {
          // ignore
        }
        return next;
      });
      notify(bubble.mediaTag === 'image' ? 'Picture deleted.' : 'Message deleted.', 'success');
    } finally {
      setDeletingMsgId(null);
    }
  }

  async function handleOwnerPickGalleryImage(e: React.ChangeEvent<HTMLInputElement>) {
    if (!isOwnerMode) return;
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Please choose an image from your Gallery (JPG, PNG, or WebP).', 'error');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      notify('Please keep Gallery images under 50 MB.', 'error');
      return;
    }
    try {
      const compact = await imageFileToCompactDataUrl(file);
      setPendingMedia({
        type: 'image',
        mimeType: compact.mimeType,
        dataBase64: compact.dataBase64,
        label: file.name || 'Gallery Photo',
        previewUrl: compact.dataUrl,
      });
    } catch {
      notify('Could not load the Gallery picture. Please try again.', 'error');
    }
  }

  async function handleOwnerPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    if (!isOwnerMode) return;
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      notify('Please keep documents under 50 MB.', 'error');
      return;
    }
    try {
      const dataBase64 = await fileToBase64(file);
      const mime = file.type || (file.name.endsWith('.pdf') ? 'application/pdf' : 'text/plain');
      setPendingMedia({
        type: 'file',
        mimeType: mime,
        dataBase64,
        label: file.name || 'Owner Document',
        fileName: file.name,
      });
    } catch {
      notify('Could not read the selected file. Please try again.', 'error');
    }
  }

  async function handleOwnerPickAudioFile(e: React.ChangeEvent<HTMLInputElement>) {
    if (!isOwnerMode) return;
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      notify('Please keep voice/audio files under 50 MB.', 'error');
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      const comma = dataUrl.indexOf(',');
      const dataBase64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
      const previewUrl = file.size <= 512 * 1024 ? dataUrl : URL.createObjectURL(file);
      await sendMessage('', {
        type: 'audio',
        mimeType: file.type || 'audio/webm',
        dataBase64,
        label: file.name || 'Voice Message',
        previewUrl,
      });
    } catch {
      notify('Could not read the audio file.', 'error');
    }
  }

  function clearRecordingInterval() {
    if (recordingTimerRef.current !== null) {
      window.clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
  }

  async function startWhatsAppVoiceRecording() {
    if (!isOwnerMode || isRecording) return;
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        voiceFileInputRef.current?.click();
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType });
      audioChunksRef.current = [];
      voiceActionOnStopRef.current = 'send';

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        clearRecordingInterval();
        stream.getTracks().forEach((t) => t.stop());
        const action = voiceActionOnStopRef.current;
        const durationSnapshot = Math.max(
          1,
          Math.round((Date.now() - recordingStartTimeRef.current) / 1000)
        );
        setIsRecording(false);
        setRecordingSeconds(0);

        if (action === 'cancel') {
          audioChunksRef.current = [];
          return;
        }

        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        audioChunksRef.current = [];
        if (blob.size < 200) {
          notify('Voice message was too short — hold or speak a little longer.', 'info');
          return;
        }
        const cleanRecordedMime = mimeType.split(';')[0].trim().toLowerCase() || 'audio/webm';
        const dataUrl = await fileToDataUrl(blob);
        const comma = dataUrl.indexOf(',');
        const dataBase64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
        const previewUrl = blob.size <= 512 * 1024 ? dataUrl : URL.createObjectURL(blob);
        const label = `Voice Message (${formatRecordingTimer(durationSnapshot)})`;
        await sendMessage('', {
          type: 'audio',
          mimeType: cleanRecordedMime,
          dataBase64,
          label,
          previewUrl,
        });
      };

      mediaRecorderRef.current = recorder;
      recordingStartTimeRef.current = Date.now();
      recorder.start();
      setRecordingSeconds(0);
      setIsRecording(true);
      clearRecordingInterval();
      recordingTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch {
      notify('Microphone access unavailable — choose an audio clip to send.', 'info');
      voiceFileInputRef.current?.click();
    }
  }

  function finishWhatsAppVoiceRecording(action: 'send' | 'cancel') {
    if (!mediaRecorderRef.current || mediaRecorderRef.current.state !== 'recording') {
      clearRecordingInterval();
      setIsRecording(false);
      setRecordingSeconds(0);
      return;
    }
    voiceActionOnStopRef.current = action;
    mediaRecorderRef.current.stop();
  }

  async function sendMessage(textToSend: string, directMedia?: PendingMedia) {
    const trimmed = textToSend.trim();
    const targetOwnerMode = isOwnerMode;
    const attachedMedia = targetOwnerMode ? directMedia || pendingMedia : null;
    if ((!trimmed && !attachedMedia) || sending) return;

    const bubbleText =
      trimmed ||
      (attachedMedia?.type === 'audio'
        ? `${attachedMedia.label || 'Voice Message'}`
        : attachedMedia?.type === 'image'
        ? `Gallery Photo: ${attachedMedia.label}`
        : `File: ${attachedMedia?.fileName || attachedMedia?.label || 'Document'}`);

    const userBubble: ChatBubble = {
      id: `u_${Date.now()}`,
      sender: 'visitor',
      text: bubbleText,
      mediaTag: attachedMedia?.type,
      mediaPreviewUrl: attachedMedia?.previewUrl,
    };

    const currentList = targetOwnerMode ? ownerMessages : customerMessages;
    const nextHistory = [...currentList, userBubble];
    appendMessages(targetOwnerMode, () => nextHistory);

    if (!directMedia) {
      setInput('');
      setPendingMedia(null);
    }

    const clientDirectFallback = targetOwnerMode
      ? 'Sania AI could not reply right now. Check that GEMINI_API_KEY is saved in Settings > Secrets and try again.'
      : 'Sania AI could not reply right now. Please try again in a moment.';

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

    setSending(true);
    const controller = new AbortController();
    const timer = window.setTimeout(
      () => controller.abort(),
      targetOwnerMode ? 180000 : 80000
    );
    try {
      const payload: Record<string, unknown> = {
        message: trimmed,
        history: nextHistory.slice(-10).map((m) => ({ sender: m.sender, text: m.text })),
        roleMode: targetOwnerMode ? 'owner' : 'visitor',
        visitorId: targetOwnerMode ? 'owner_private' : visitorId,
        streakDays: streak?.currentStreak || 1,
      };
      if (attachedMedia && targetOwnerMode) {
        payload.media = {
          type: attachedMedia.type,
          mimeType: attachedMedia.mimeType,
          dataBase64: attachedMedia.dataBase64,
          fileName: attachedMedia.fileName,
        };
      }

      const res = await safeFetchJson<{
        reply?: string;
        replyMode?: 'voice' | 'text';
        voiceReply?: { audioBase64: string; mimeType: string; language: string };
        error?: string;
        createdOrder?: FirestoreSunaiOrderPayload;
        paymentBox?: PaymentBoxPayload;
        walletSummary?: SunaiProfitWalletSummary;
        dailyReport?: SunaiDailyReportRecord;
      }>(
        '/api/sania/chat',
        {
          method: 'POST',
          credentials: 'include',
          headers,
          signal: controller.signal,
          body: JSON.stringify(payload),
        },
        clientDirectFallback
      );

      if (!res.ok || !res.data?.reply) {
        appendMessages(targetOwnerMode, (prev) => [
          ...prev,
          {
            id: `s_${Date.now()}`,
            sender: 'sania',
            text: res.errorText || clientDirectFallback,
          },
        ]);
        return;
      }

      const createdOrder = res.data.createdOrder;
      const paymentBox = res.data.paymentBox;
      const hasOwnerVoiceReply = Boolean(
        targetOwnerMode && res.data.replyMode === 'voice' && res.data.voiceReply?.audioBase64
      );
      const voiceAudioUrl = hasOwnerVoiceReply
        ? `data:${res.data.voiceReply!.mimeType || 'audio/wav'};base64,${res.data.voiceReply!.audioBase64}`
        : undefined;
      let firebaseSaved = false;
      if (createdOrder) {
        firebaseSaved = await syncSunaiOrderToFirestore(createdOrder).catch(() => false);
        void syncSaniaFirebaseManager({ silent: true }).catch(() => undefined);
        window.dispatchEvent(new CustomEvent('sunai:owner-dashboard-refresh'));
      } else if (targetOwnerMode && (res.data.walletSummary || res.data.dailyReport)) {
        void syncSaniaFirebaseManager({ silent: true }).catch(() => undefined);
      }

      appendMessages(targetOwnerMode, (prev) => [
        ...prev,
        {
          id: `s_${Date.now()}`,
          sender: 'sania',
          text: res.data!.reply!,
          replyMode: hasOwnerVoiceReply ? 'voice' : 'text',
          voiceAudioUrl,
          voiceLanguage: hasOwnerVoiceReply ? res.data!.voiceReply!.language : undefined,
          paymentBox,
          confirmedOrder: createdOrder
            ? {
                id: createdOrder.id,
                title: createdOrder.title,
                price: createdOrder.price,
                currency: createdOrder.currency,
                paymentMethod: createdOrder.paymentMethod,
                trackingStatus: createdOrder.trackingStatus,
                firebaseSaved,
                awaitingPaymentCheck: !createdOrder.paymentVerified,
              }
            : undefined,
          walletReportCard:
            targetOwnerMode && (res.data?.walletSummary || res.data?.dailyReport)
              ? {
                  wallet: res.data.walletSummary,
                  report: res.data.dailyReport,
                }
              : undefined,
        },
      ]);
    } catch {
      appendMessages(targetOwnerMode, (prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          sender: 'sania',
          text: clientDirectFallback,
        },
      ]);
    } finally {
      window.clearTimeout(timer);
      setSending(false);
    }
  }

  sendMessageRef.current = (rawText: string) => sendMessage(rawText);

  return (
    <>
      <div className="fixed bottom-4 left-4 z-50 flex flex-col items-start">
        {!isOpen ? (
          <div className="flex flex-wrap items-center gap-2">
            {/* Public Left Sania AI Box (Visible to Everyone; Owner Mode elements are 100% hidden when locked) */}
            <button
              type="button"
              onClick={() => setIsOpen(true)}
              aria-label="Sania AI Assistant"
              className="flex items-center gap-2.5 rounded-2xl border-2 border-pink-400 bg-gradient-to-r from-zinc-950 via-pink-950 to-zinc-950 px-4 py-2.5 sm:px-5 sm:py-3.5 text-xs sm:text-sm font-extrabold text-white shadow-[0_14px_38px_rgba(236,72,153,0.35)] transition-transform hover:scale-105"
            >
              <img
                src={ASSETS.emblem}
                alt="SUN AI Logo"
                referrerPolicy="no-referrer"
                className="h-7 w-7 sm:h-8 sm:w-8 rounded-full border-2 border-pink-400 object-cover"
              />
              <div className="flex flex-col items-start leading-none">
                {isOwnerMode ? (
                  <SaniaOwnerBadge variant="bar" />
                ) : (
                  <span className="whitespace-nowrap font-black tracking-wide">Sania SUN AI</span>
                )}
                <span className="mt-1 text-[10px] font-semibold text-pink-200">
                  {isOwnerMode ? 'Voice, Pic, File & Reports' : 'Managed by Sania SUN AI'}
                </span>
              </div>
            </button>
          </div>
        ) : (
          <div
            aria-label="Sania AI Chat Box"
            className="flex w-[calc(100vw-2rem)] max-w-[390px] flex-col overflow-hidden rounded-2xl border-2 border-pink-500/70 bg-zinc-950 shadow-[0_22px_65px_rgba(0,0,0,0.85)]"
          >
            {/* Chat Header */}
            <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-zinc-950 via-pink-900/90 to-pink-700 px-3.5 py-2.5 text-white">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={ASSETS.emblem}
                  alt="SUN AI Logo"
                  referrerPolicy="no-referrer"
                  className="h-9 w-9 shrink-0 rounded-full border-2 border-pink-300/80 object-cover"
                />
                <div className="min-w-0 leading-tight">
                  {isOwnerMode ? (
                    <SaniaOwnerBadge variant="chat" />
                  ) : (
                    <p className="truncate text-sm font-bold tracking-wide">Sania AI · SUN AI</p>
                  )}
                  <p className="truncate text-[11px] text-pink-100">
                    {isOwnerMode
                      ? 'Sania AI · Voice, Pic, File & Full AI'
                      : 'SUN AI'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {isOwnerMode && (
                  <button
                    type="button"
                    disabled={clearingChat}
                    title="Delete Chat"
                    onClick={() => setShowClearConfirm((prev) => !prev)}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-rose-900/90 px-2 py-1 text-[10px] font-bold text-rose-100 hover:bg-rose-800"
                  >
                    <Trash2 className="h-3 w-3 shrink-0" />
                    <span>Delete Chat</span>
                  </button>
                )}

                <button
                  type="button"
                  aria-label="Minimize chat"
                  onClick={() => {
                    setIsOpen(false);
                    try {
                      sessionStorage.setItem('sunai_chat_minimized', '1');
                    } catch {
                      // ignore
                    }
                  }}
                  className="rounded-lg p-1.5 text-pink-100 hover:bg-black/20 hover:text-white"
                >
                  <Minimize2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Customer Quick Assistant & Navigation Bar */}
            {!isOwnerMode && (
              <div className="flex gap-1.5 overflow-x-auto border-b border-zinc-800 bg-zinc-900 px-3 py-2">
                <button
                  type="button"
                  onClick={() => void sendMessage('Assalam o Alaikum, services aur courses ki prices batayein.')}
                  className="shrink-0 whitespace-nowrap rounded-md border border-pink-500/50 bg-pink-500/15 px-2.5 py-1 text-[11px] font-bold text-pink-200 hover:border-pink-400"
                >
                  Courses & Prices
                </button>
                <button
                  type="button"
                  onClick={() => void sendMessage('Mujhe interview practice start karwayein — ek sawal poochein.')}
                  className="shrink-0 whitespace-nowrap rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold text-emerald-200 hover:border-emerald-400"
                >
                  Practice Interview
                </button>
                <button
                  type="button"
                  onClick={() => void sendMessage('Payment box dikhayein, mujhe JazzCash ya Easypaisa se payment karni hai.')}
                  className="shrink-0 whitespace-nowrap rounded-md border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-[11px] font-semibold text-white hover:border-pink-400"
                >
                  Payment Box
                </button>
                <button
                  type="button"
                  onClick={() => void sendMessage('Mujhe apna order track karna hai.')}
                  className="shrink-0 whitespace-nowrap rounded-md border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-[11px] font-semibold text-white hover:border-pink-400"
                >
                  Track Order
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('/courses')}
                  className="shrink-0 whitespace-nowrap rounded-md border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-[11px] font-semibold text-white hover:border-pink-400"
                >
                  Courses
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('/interview-kit')}
                  className="shrink-0 whitespace-nowrap rounded-md border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-[11px] font-semibold text-white hover:border-pink-400"
                >
                  Interview Kit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigateTo('/');
                    window.setTimeout(
                      () => document.getElementById('jobs')?.scrollIntoView({ behavior: 'smooth' }),
                      80
                    );
                  }}
                  className="shrink-0 whitespace-nowrap rounded-md border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-[11px] font-semibold text-white hover:border-pink-400"
                >
                  Jobs
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigateTo('/');
                    window.setTimeout(
                      () => document.getElementById('resume-maker')?.scrollIntoView({ behavior: 'smooth' }),
                      80
                    );
                  }}
                  className="shrink-0 whitespace-nowrap rounded-md border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-[11px] font-semibold text-white hover:border-pink-400"
                >
                  CV Maker
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigateTo('/');
                    window.setTimeout(
                      () => document.getElementById('business-file')?.scrollIntoView({ behavior: 'smooth' }),
                      80
                    );
                  }}
                  className="shrink-0 whitespace-nowrap rounded-md border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-[11px] font-semibold text-white hover:border-pink-400"
                >
                  Business Files
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(getActiveSiteUrl());
                    notify('SUN AI link copied! Use SUNAI5 for 5% OFF.', 'success');
                  }}
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-emerald-400/50 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-200 hover:border-emerald-400"
                >
                  <Share2 className="h-3 w-3" />
                  <span>Share SUN AI</span>
                </button>
              </div>
            )}

            {/* Owner-Only 1-Click Delete Full Chat Confirm Bar */}
            {isOwnerMode && showClearConfirm && (
              <div className="flex items-center justify-between gap-2 border-b border-rose-500/40 bg-rose-950/35 px-3 py-2 text-xs">
                <span className="font-bold text-rose-200">Delete full chat history?</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={clearingChat}
                    onClick={() => void handleOwnerClearAllChat()}
                    className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-500 disabled:opacity-50"
                  >
                    {clearingChat ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                  <button
                    type="button"
                    disabled={clearingChat}
                    onClick={() => setShowClearConfirm(false)}
                    className="rounded-lg border border-zinc-700 px-2 py-1 text-[11px] text-zinc-300 hover:border-zinc-500"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Quick Owner Shortcuts + Owner Control Panel Button */}
            {isOwnerMode && (
              <div className="flex gap-1.5 overflow-x-auto border-b border-zinc-800 bg-zinc-900 px-3 py-2">
                <button
                  type="button"
                  onClick={() => void sendMessage('Full Report')}
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-pink-500/50 bg-pink-500/15 px-2.5 py-1 text-[11px] font-bold text-pink-200 hover:border-pink-400"
                >
                  Full Report
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigateTo('/');
                    window.setTimeout(
                      () =>
                        document
                          .getElementById('private-owner-dashboard')
                          ?.scrollIntoView({ behavior: 'smooth' }),
                      90
                    );
                  }}
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-emerald-500/50 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-200 hover:border-emerald-400"
                >
                  <LayoutDashboard className="h-3 w-3 shrink-0" />
                  <span>Owner Control Panel</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('/owner-profile')}
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-[11px] font-bold text-white hover:border-pink-400"
                >
                  My Owner Profile
                </button>
              </div>
            )}

            {/* Messages Area */}
            <div
              ref={scrollRef}
              className="flex max-h-[300px] min-h-[220px] flex-col gap-2.5 overflow-y-auto p-3.5 text-xs sm:text-sm"
            >
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.sender === 'visitor' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                      m.sender === 'visitor'
                        ? 'bg-pink-600 text-white font-medium rounded-br-sm'
                        : 'bg-zinc-900 text-zinc-100 border border-zinc-800 rounded-bl-sm'
                    }`}
                  >
                    {m.mediaTag === 'image' && m.mediaPreviewUrl && !failedImages[m.id] && (
                      <button
                        type="button"
                        onClick={() => setLightboxImageUrl(m.mediaPreviewUrl || null)}
                        className="mb-2 block w-full overflow-hidden rounded-lg border border-black/20 focus:outline-none"
                        title="Click to enlarge Gallery photo"
                      >
                        <img
                          src={m.mediaPreviewUrl}
                          alt="Gallery upload"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({
                              ...prev,
                              [m.id]: true,
                            }))
                          }
                          className="max-h-36 w-full object-cover"
                        />
                      </button>
                    )}
                    {m.mediaTag === 'image' && failedImages[m.id] && (
                      <div className="mb-2 flex items-center gap-2 rounded-lg border border-black/15 bg-black/10 px-2.5 py-2 text-[11px]">
                        <ImagePlus className="h-3.5 w-3.5 shrink-0" />
                        <span>Gallery image sent</span>
                      </div>
                    )}
                    {m.mediaTag === 'audio' && m.mediaPreviewUrl && (
                      <audio controls src={m.mediaPreviewUrl} className="mb-2 h-8 w-52 max-w-full" />
                    )}
                    {isOwnerMode && m.sender === 'sania' && m.replyMode === 'voice' && m.voiceAudioUrl && !m.voiceAudioFailed ? (
                      <div className="space-y-1.5">
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-pink-300">
                          <Volume2 className="h-3.5 w-3.5 text-pink-400" />
                          <span>Voice Reply{m.voiceLanguage ? ` · ${m.voiceLanguage}` : ''}</span>
                        </div>
                        <audio
                          controls
                          autoPlay
                          src={m.voiceAudioUrl}
                          onError={() => {
                            appendMessages(true, (prev) =>
                              prev.map((item) =>
                                item.id === m.id ? { ...item, voiceAudioFailed: true } : item
                              )
                            );
                          }}
                          className="h-9 w-56 max-w-full"
                        />
                      </div>
                    ) : (
                      <p className="whitespace-pre-wrap">{m.text}</p>
                    )}
                    {m.paymentBox && (
                      <SaniaPaymentBoxCard
                        box={m.paymentBox}
                        bubbleId={m.id}
                        publicPaymentInfo={publicPaymentInfo}
                        defaultBuyerName={customerNickname || undefined}
                        defaultBuyerContact={customerPhone || undefined}
                        accessToken={accessToken}
                        submittedInfo={m.paymentSubmitted}
                        onNotify={notify}
                        onPaymentSubmitted={async (bubbleId, order, txnId, paymentMethod) => {
                          const fbSaved = await syncSunaiOrderToFirestore(order).catch(() => false);
                          void syncSaniaFirebaseManager({ silent: true }).catch(() => undefined);
                          window.dispatchEvent(new CustomEvent('sunai:owner-dashboard-refresh'));

                          const markSubmitted = (prev: ChatBubble[]): ChatBubble[] => [
                            ...prev.map((item) =>
                              item.id === bubbleId
                                ? {
                                    ...item,
                                    paymentSubmitted: {
                                      orderId: order.id,
                                      txnId,
                                      paymentMethod,
                                    },
                                  }
                                : item
                            ),
                            {
                              id: `pay_done_${order.id}`,
                              sender: 'sania',
                              text: 'Shukriya! Your payment is pending, owner will verify soon.',
                              confirmedOrder: {
                                id: order.id,
                                title: order.title,
                                price: order.price,
                                currency: order.currency,
                                paymentMethod: order.paymentMethod,
                                trackingStatus: order.trackingStatus,
                                firebaseSaved: fbSaved,
                                awaitingPaymentCheck: true,
                              },
                            },
                          ];

                          appendMessages(isOwnerMode, markSubmitted);
                        }}
                      />
                    )}
                    {m.confirmedOrder && (
                      <div className="mt-2 rounded-xl border border-emerald-500/40 bg-emerald-950/35 px-2.5 py-2 text-[11px] text-emerald-100">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-bold text-amber-300">
                            {m.confirmedOrder.awaitingPaymentCheck
                              ? `Pending Proof · #${m.confirmedOrder.id}`
                              : `Verified Order · #${m.confirmedOrder.id}`}
                          </p>
                          {m.confirmedOrder.firebaseSaved && (
                            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-200">
                              Firebase Saved
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-zinc-200">
                          {m.confirmedOrder.title} ·{' '}
                          {m.confirmedOrder.currency === 'USD' ? '$' : 'Rs '}
                          {Number(m.confirmedOrder.price || 0).toLocaleString('en-US')} (
                          {m.confirmedOrder.paymentMethod})
                        </p>
                      </div>
                    )}
                    {isOwnerMode && m.walletReportCard?.wallet && (
                      <div className="mt-2 rounded-xl border border-amber-400/40 bg-zinc-950/90 px-2.5 py-2 text-[11px] text-amber-100">
                        <p className="font-bold text-amber-300">
                          Sania 15% Profit Wallet · Live Report ({m.walletReportCard.wallet.todayDate})
                        </p>
                        <p className="mt-0.5 text-zinc-200">
                          Today 15% Profit: Rs{' '}
                          {m.walletReportCard.wallet.today15ProfitPKR.toLocaleString('en-US')} ·
                          All-Time Wallet: Rs{' '}
                          {m.walletReportCard.wallet.total15ProfitPKR.toLocaleString('en-US')}
                        </p>
                        <p className="mt-0.5 text-zinc-400">
                          Orders Today: {m.walletReportCard.wallet.todayOrdersCount} · All-Time:{' '}
                          {m.walletReportCard.wallet.totalOrdersCount}
                        </p>
                      </div>
                    )}
                    {isOwnerMode && (
                      <div className="mt-1.5 flex justify-end border-t border-white/10 pt-1">
                        <button
                          type="button"
                          disabled={deletingMsgId === m.id}
                          onClick={() => void handleDeleteSingleMessage(m)}
                          className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold transition-colors ${
                            m.sender === 'visitor'
                              ? 'text-pink-100 hover:bg-black/25 hover:text-white'
                              : 'text-rose-300 hover:bg-rose-950/60 hover:text-rose-200'
                          }`}
                        >
                          <Trash2 className="h-2.5 w-2.5" />
                          <span>
                            {deletingMsgId === m.id
                              ? '...'
                              : m.mediaTag === 'image'
                              ? 'Delete Pic'
                              : 'Delete'}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {sending && (
                <div className="self-start rounded-xl bg-zinc-900 px-3 py-2 text-xs text-zinc-400">
                  {isOwnerMode ? 'Sania SUN AI Owner Mode is preparing full details...' : 'Sania SUN AI is typing...'}
                </div>
              )}
            </div>

            {/* Owner-Only Pending Gallery Pic / File Bar */}
            {isOwnerMode && pendingMedia && (
              <div className="flex items-center justify-between gap-2 border-t border-zinc-800 bg-zinc-900 px-3 py-2 text-[11px] text-pink-300">
                <div className="flex items-center gap-2 min-w-0">
                  {pendingMedia.type === 'image' && pendingMedia.previewUrl && (
                    <img
                      src={pendingMedia.previewUrl}
                      alt="Gallery preview"
                      referrerPolicy="no-referrer"
                      className="h-9 w-9 rounded object-cover border border-pink-500/40 shrink-0"
                    />
                  )}
                  <span className="truncate font-semibold">
                    {pendingMedia.type === 'audio'
                      ? `Voice Ready: ${pendingMedia.label}`
                      : pendingMedia.type === 'image'
                      ? `Gallery Pic Ready: ${pendingMedia.label}`
                      : `File Ready: ${pendingMedia.fileName || pendingMedia.label}`}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void sendMessage(input)}
                    className="rounded-md bg-pink-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-pink-500"
                  >
                    Send Now
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingMedia(null)}
                    className="rounded p-1 text-zinc-400 hover:text-white"
                    aria-label="Remove attachment"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Owner-Only Emoji Picker */}
            {isOwnerMode && showEmojiPicker && (
              <div className="flex flex-wrap gap-1.5 border-t border-zinc-800 bg-zinc-900 px-3 py-2">
                {OWNER_QUICK_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setInput((prev) => `${prev}${em}`)}
                    className="rounded-md border border-zinc-800 bg-zinc-950 px-2 py-1 text-sm hover:border-pink-500"
                  >
                    {em}
                  </button>
                ))}
              </div>
            )}

            {/* Owner-Only Action Controls: Typing | Voice | Gallery Pic | File | Emoji */}
            {isOwnerMode && (
              <div
                aria-label="Owner Chat Controls"
                className="grid grid-cols-5 gap-1 border-t border-pink-500/35 bg-zinc-900 px-2 py-2"
              >
                <input
                  ref={voiceFileInputRef}
                  type="file"
                  accept="audio/*"
                  onChange={(e) => void handleOwnerPickAudioFile(e)}
                  className="hidden"
                />
                <input
                  ref={galleryPicInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleOwnerPickGalleryImage(e)}
                  className="hidden"
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.txt,.csv,.json,.doc,.docx,application/pdf,text/plain,text/csv,application/json"
                  onChange={(e) => void handleOwnerPickFile(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => textInputRef.current?.focus()}
                  className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-zinc-700 bg-zinc-950 px-1.5 py-1.5 text-[10px] font-bold text-white hover:border-pink-500"
                >
                  <Keyboard className="h-3 w-3 text-pink-400 shrink-0" />
                  <span>Text</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (isRecording) {
                      finishWhatsAppVoiceRecording('send');
                    } else {
                      void startWhatsAppVoiceRecording();
                    }
                  }}
                  className={`inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-lg border px-1.5 py-1.5 text-[10px] font-bold ${
                    isRecording
                      ? 'border-rose-400 bg-rose-600 text-white'
                      : 'border-zinc-700 bg-zinc-950 text-pink-300 hover:border-pink-500'
                  }`}
                >
                  <Mic className="h-3 w-3 shrink-0" />
                  <span>{isRecording ? formatRecordingTimer(recordingSeconds) : 'Send Voice'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => galleryPicInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-zinc-700 bg-zinc-950 px-1.5 py-1.5 text-[10px] font-bold text-pink-300 hover:border-pink-500"
                >
                  <ImagePlus className="h-3 w-3 shrink-0" />
                  <span>Send Pic</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-zinc-700 bg-zinc-950 px-1.5 py-1.5 text-[10px] font-bold text-emerald-300 hover:border-emerald-400"
                >
                  <Paperclip className="h-3 w-3 shrink-0" />
                  <span>Send File</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowEmojiPicker((v) => !v)}
                  className={`inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-lg border px-1.5 py-1.5 text-[10px] font-bold ${
                    showEmojiPicker
                      ? 'border-pink-500 bg-pink-600 text-white'
                      : 'border-zinc-700 bg-zinc-950 text-pink-300 hover:border-pink-500'
                  }`}
                >
                  <Smile className="h-3 w-3 shrink-0" />
                  <span>Emoji</span>
                </button>
              </div>
            )}

            {/* Chat Input */}
            {isOwnerMode && isRecording ? (
              <div
                aria-label="Voice Recording Bar"
                className="flex items-center justify-between gap-2 border-t border-rose-500/40 bg-rose-950/30 px-3 py-2.5"
              >
                <button
                  type="button"
                  aria-label="Cancel voice recording"
                  onClick={() => finishWhatsAppVoiceRecording('cancel')}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-950"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Cancel</span>
                </button>

                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500 animate-pulse" />
                  <span className="font-mono tabular-nums text-rose-200">
                    {formatRecordingTimer(recordingSeconds)}
                  </span>
                  <span className="text-zinc-300">Recording voice...</span>
                </div>

                <button
                  type="button"
                  aria-label="Send voice message"
                  onClick={() => finishWhatsAppVoiceRecording('send')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-pink-600 px-3 text-xs font-bold text-white hover:bg-pink-500"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Send</span>
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendMessage(input);
                }}
                className="flex items-center gap-1.5 border-t border-zinc-800 bg-zinc-950 p-2.5"
              >
                <input
                  ref={textInputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  maxLength={3000}
                  placeholder={
                    isOwnerMode
                      ? 'Speak or type anything in any language — Voice, Pic, File or Full Report...'
                      : 'Ask in ANY language — Urdu, English, Arabic, Hindi, French...'
                  }
                  className="min-w-0 flex-1 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs sm:text-sm text-white placeholder:text-zinc-400 outline-none focus:border-pink-500"
                />
                {isOwnerMode && !input.trim() && !pendingMedia ? (
                  <button
                    type="button"
                    aria-label="Record voice message"
                    onClick={() => void startWhatsAppVoiceRecording()}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-pink-600 text-white hover:bg-pink-500"
                    title="Send Voice message"
                  >
                    <Mic className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={sending || (!input.trim() && !(isOwnerMode && pendingMedia))}
                    aria-label="Send message"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-pink-600 text-white hover:bg-pink-500 disabled:opacity-40"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                )}
              </form>
            )}

          </div>
        )}
      </div>

      {/* Gallery Image Lightbox */}
      {lightboxImageUrl && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxImageUrl(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
        >
          <div className="relative max-h-[85vh] max-w-2xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              aria-label="Close image preview"
              onClick={() => setLightboxImageUrl(null)}
              className="absolute -top-3 -right-3 flex h-8 w-8 items-center justify-center rounded-full border border-zinc-700 bg-zinc-950 text-white hover:bg-zinc-800"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={lightboxImageUrl}
              alt="Enlarged gallery upload"
              referrerPolicy="no-referrer"
              className="max-h-[82vh] max-w-full rounded-xl border border-pink-500/40 object-contain"
            />
          </div>
        </div>
      )}
    </>
  );
};
