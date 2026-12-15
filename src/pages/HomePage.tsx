import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  Briefcase,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  GraduationCap,
  HelpCircle,
  ImagePlus,
  Lock,
  Mail,
  MessageCircle,
  MessageSquare,
  Minus,
  Play,
  Plus,
  RefreshCw,
  Search,
  Send,
  Share2,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Star,
  Trash2,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  ASSETS,
  STUDIO_VIDEOS,
  WORK_GALLERY_ITEMS,
  getActiveSiteUrl,
} from '../data/seedCatalog';
import {
  CONFIDENCE_TIPS_URDU,
  CourseSlug,
  INTERVIEW_KIT_QAS,
  PUBLIC_COURSES,
} from '../data/learningCatalog';
import { GalleryWorkItem, ShopProductItem, StagedOwnerJob } from '../types';
import { safeFetchJson } from '../utils/safeFetch';
import { FirestoreSunaiOrderPayload, syncSunaiOrderToFirestore } from '../firebase';

interface BusinessFileOutput {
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
}

interface ResumeOutput {
  orderId: string;
  fullName: string;
  city: string;
  mobile: string;
  email: string;
  targetRole: string;
  fullResumeText: string;
}

interface CvCheckOutput {
  scoreBefore: number;
  scoreAfter: number;
  mistakes: string[];
  fixesApplied: string[];
  fixedCvText: string;
  candidateName: string;
  targetRole: string;
}

interface OrderReceipt {
  id: string;
  title: string;
  totalText: string;
  paymentMethod: string;
}

export const HomePage: React.FC = () => {
  const {
    navigateTo,
    notify,
    publicPaymentInfo,
    refreshPublicPaymentInfo,
    accessToken,
    isUnlocked,
    isAuthenticatedOwner,
    customerNickname,
    customerPhone,
    openConciergeChat,
    syncSaniaFirebaseManager,
  } = useMarketplace();

  // 1. Storefront Products State (Real Backend Data Only — Paginated, Searchable, Filterable)
  const [products, setProducts] = useState<ShopProductItem[]>([]);
  const [productCategories, setProductCategories] = useState<string[]>([]);
  const [productPage, setProductPage] = useState<number>(1);
  const [productHasMore, setProductHasMore] = useState<boolean>(false);
  const [productQuery, setProductQuery] = useState('');
  const [productCategory, setProductCategory] = useState('All');
  const [productSort, setProductSort] = useState<'best' | 'price_asc' | 'price_desc'>('best');
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Shopping Cart (Add to Cart + Cart Drawer + Checkout)
  const [cartItems, setCartItems] = useState<Array<{ product: ShopProductItem; quantity: number }>>(() => {
    try {
      const saved = localStorage.getItem('sunai_cart_v1');
      if (!saved) return [];
      const parsed = JSON.parse(saved) as Array<{ product: ShopProductItem; quantity: number }>;
      return Array.isArray(parsed) ? parsed.filter((c) => c && c.product && c.product.id) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [checkingOutCart, setCheckingOutCart] = useState(false);

  // Buy Product / Cart Checkout Modal (COD / JazzCash / Easypaisa / Bank + Screenshot Upload + Referral Code)
  const [selectedProduct, setSelectedProduct] = useState<ShopProductItem | null>(null);
  const [buyerName, setBuyerName] = useState('');
  const [buyerContact, setBuyerContact] = useState('');
  const [buyerCity, setBuyerCity] = useState('');
  const [buyerAddress, setBuyerAddress] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState<'Cash on Delivery' | 'JazzCash' | 'Easypaisa' | 'Bank Transfer'>(
    'Cash on Delivery'
  );
  const [transactionId, setTransactionId] = useState('');
  const [paymentProofImage, setPaymentProofImage] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState('');
  const [orderReceipt, setOrderReceipt] = useState<OrderReceipt | null>(null);

  // Public Order Tracking Modal (Order ID + Phone -> Stage, Courier & Tracking Number)
  const [trackOpen, setTrackOpen] = useState(false);
  const [trackOrderId, setTrackOrderId] = useState('');
  const [trackPhone, setTrackPhone] = useState('');
  const [trackBusy, setTrackBusy] = useState(false);
  const [trackError, setTrackError] = useState('');
  const [trackedOrder, setTrackedOrder] = useState<{
    id: string;
    title: string;
    price: number;
    currency: string;
    paymentMethod: string;
    paymentVerified: boolean;
    status: string;
    trackingStatus: string;
    courierName: string;
    trackingNumber: string;
    buyerCity: string;
    createdAt: string;
  } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('sunai_cart_v1', JSON.stringify(cartItems));
    } catch {
      // ignore storage errors
    }
  }, [cartItems]);

  // 2. High-Salary Jobs Board (Paginated, Searchable, Filterable — Zero Counts or Owner Telemetry)
  const [jobs, setJobs] = useState<StagedOwnerJob[]>([]);
  const [jobCities, setJobCities] = useState<string[]>([]);
  const [jobWorkTypes, setJobWorkTypes] = useState<string[]>([]);
  const [jobPage, setJobPage] = useState(1);
  const [jobHasMore, setJobHasMore] = useState(false);
  const [jobQuery, setJobQuery] = useState('');
  const [jobCity, setJobCity] = useState('All');
  const [jobType, setJobType] = useState('All');
  const [jobSort, setJobSort] = useState<'newest' | 'salary_desc'>('newest');
  const [loadingJobs, setLoadingJobs] = useState(true);

  // Job Details & Application Modals
  const [viewingJob, setViewingJob] = useState<StagedOwnerJob | null>(null);
  const [applyingJob, setApplyingJob] = useState<StagedOwnerJob | null>(null);
  const [appName, setAppName] = useState('');
  const [appPhone, setAppPhone] = useState('');
  const [appNote, setAppNote] = useState('');
  const [appBusy, setAppBusy] = useState(false);
  const [appSuccessId, setAppSuccessId] = useState<string | null>(null);

  const openApplyModal = useCallback(
    (job: StagedOwnerJob) => {
      setApplyingJob(job);
      setAppSuccessId(null);
      setAppNote('');
      if (isUnlocked && !isAuthenticatedOwner) {
        if (customerNickname && !appName) setAppName(customerNickname);
        if (customerPhone && !appPhone) setAppPhone(customerPhone);
      }
    },
    [isUnlocked, isAuthenticatedOwner, customerNickname, customerPhone, appName, appPhone]
  );

  // 3. Business File Studio (3 Lakh / 5 Lakh / 10 Lakh)
  const [bfTier, setBfTier] = useState<'3_lakh' | '5_lakh' | '10_lakh'>('3_lakh');
  const [bfClientName, setBfClientName] = useState('');
  const [bfCompanyName, setBfCompanyName] = useState('');
  const [bfCity, setBfCity] = useState('');
  const [bfMobile, setBfMobile] = useState('');
  const [bfScope, setBfScope] = useState('');
  const [bfPaymentMethod, setBfPaymentMethod] = useState<'JazzCash' | 'Easypaisa'>('JazzCash');
  const [bfTxnId, setBfTxnId] = useState('');
  const [bfBusy, setBfBusy] = useState(false);
  const [bfCheckingUnlock, setBfCheckingUnlock] = useState(false);
  const [bfPendingOrder, setBfPendingOrder] = useState<{
    orderId: string;
    mobile: string;
    companyName: string;
    paymentMethod: string;
    status: string;
  } | null>(null);
  const [bfResult, setBfResult] = useState<BusinessFileOutput | null>(null);

  // 4. Resume Maker (500 PKR)
  const [resName, setResName] = useState('');
  const [resCity, setResCity] = useState('');
  const [resMobile, setResMobile] = useState('');
  const [resEmail, setResEmail] = useState('');
  const [resRole, setResRole] = useState('');
  const [resSkills, setResSkills] = useState('');
  const [resExp, setResExp] = useState('');
  const [resEdu, setResEdu] = useState('');
  const [resPaymentMethod, setResPaymentMethod] = useState<'JazzCash' | 'Easypaisa'>('JazzCash');
  const [resTxnId, setResTxnId] = useState('');
  const [resBusy, setResBusy] = useState(false);
  const [resCheckingUnlock, setResCheckingUnlock] = useState(false);
  const [resPendingOrder, setResPendingOrder] = useState<{
    orderId: string;
    mobile: string;
    fullName: string;
    paymentMethod: string;
    status: string;
  } | null>(null);
  const [resResult, setResResult] = useState<ResumeOutput | null>(null);

  // 5. Instant CV Check & Auto-Fix
  const [cvName, setCvName] = useState('');
  const [cvRole, setCvRole] = useState('');
  const [cvText, setCvText] = useState('');
  const [cvBusy, setCvBusy] = useState(false);
  const [cvResult, setCvResult] = useState<CvCheckOutput | null>(null);

  // 6. Paid Service Orders (Interview Prep 500 PKR / Career Courses 2,000 PKR / VIP 5,000 PKR)
  const [svcModalKind, setSvcModalKind] = useState<'interview' | 'course' | 'vip' | null>(null);
  const [svcName, setSvcName] = useState('');
  const [svcContact, setSvcContact] = useState('');
  const [svcCity, setSvcCity] = useState('');
  const [svcPaymentMethod, setSvcPaymentMethod] = useState<'JazzCash' | 'Easypaisa'>('JazzCash');
  const [svcTxnId, setSvcTxnId] = useState('');
  const [svcProofImage, setSvcProofImage] = useState('');
  const [svcReceipt, setSvcReceipt] = useState<OrderReceipt | null>(null);
  const [svcBusy, setSvcBusy] = useState(false);
  const [unlockedServices, setUnlockedServices] = useState<{
    interview: boolean;
    course: boolean;
    vip: boolean;
  }>({ interview: false, course: false, vip: false });
  const [verifiedCourseSlugs, setVerifiedCourseSlugs] = useState<CourseSlug[]>([]);
  const [pendingCourseSlugs, setPendingCourseSlugs] = useState<CourseSlug[]>([]);

  // 7. Work Gallery Lightbox
  const [lightboxItem, setLightboxItem] = useState<GalleryWorkItem | null>(null);

  // 8. In-Site Contact Form
  const [ctName, setCtName] = useState('');
  const [ctEmail, setCtEmail] = useState('');
  const [ctSubject, setCtSubject] = useState('');
  const [ctMessage, setCtMessage] = useState('');
  const [ctBusy, setCtBusy] = useState(false);
  const [ctSent, setCtSent] = useState(false);

  const loadProducts = useCallback(async (pageNum: number) => {
    setLoadingProducts(true);
    const params = new URLSearchParams({
      page: String(pageNum),
      limit: '12',
      sort: productSort,
    });
    if (productQuery.trim()) params.set('q', productQuery.trim());
    if (productCategory !== 'All') params.set('category', productCategory);

    const res = await safeFetchJson<{
      products?: ShopProductItem[];
      page?: number;
      hasMore?: boolean;
      categories?: string[];
    }>(`/api/public/products?${params.toString()}`, { cache: 'no-store' });

    if (res.ok && res.data && Array.isArray(res.data.products)) {
      setProducts(res.data.products);
      setProductPage(res.data.page ?? pageNum);
      setProductHasMore(Boolean(res.data.hasMore));
      if (Array.isArray(res.data.categories)) setProductCategories(res.data.categories);
      if (res.data.products.length === 0 && !productQuery.trim() && productCategory === 'All') {
        setCartItems([]);
      }
    }
    setLoadingProducts(false);
  }, [productSort, productQuery, productCategory]);

  const loadJobs = useCallback(async (pageNum: number) => {
    setLoadingJobs(true);
    const params = new URLSearchParams({
      page: String(pageNum),
      limit: '12',
      sort: jobSort,
    });
    if (jobQuery.trim()) params.set('q', jobQuery.trim());
    if (jobCity !== 'All') params.set('city', jobCity);
    if (jobType !== 'All') params.set('type', jobType);

    const res = await safeFetchJson<{
      jobs?: StagedOwnerJob[];
      page?: number;
      hasMore?: boolean;
      cities?: string[];
      workTypes?: string[];
    }>(`/api/public/jobs?${params.toString()}`, { cache: 'no-store' });

    if (res.ok && res.data && Array.isArray(res.data.jobs)) {
      setJobs(res.data.jobs);
      setJobPage(res.data.page ?? pageNum);
      setJobHasMore(Boolean(res.data.hasMore));
      if (Array.isArray(res.data.cities)) setJobCities(res.data.cities);
      if (Array.isArray(res.data.workTypes)) setJobWorkTypes(res.data.workTypes);
    }
    setLoadingJobs(false);
  }, [jobQuery, jobCity, jobType, jobSort]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadProducts(1);
    }, 150);
    return () => window.clearTimeout(t);
  }, [loadProducts]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadJobs(1);
    }, 150);
    return () => window.clearTimeout(t);
  }, [loadJobs]);

  useEffect(() => {
    if (!isUnlocked) {
      setVerifiedCourseSlugs([]);
      setPendingCourseSlugs([]);
      setUnlockedServices({ interview: false, course: false, vip: false });
      return;
    }
    const headers: Record<string, string> = {};
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    void safeFetchJson<{
      ok?: boolean;
      unlockedSlugs?: CourseSlug[];
      pendingSlugs?: CourseSlug[];
    }>('/api/customer/courses/access', {
      cache: 'no-store',
      credentials: 'include',
      headers,
    }).then((res) => {
      if (res.ok && res.data?.ok) {
        const unlocked = Array.isArray(res.data.unlockedSlugs) ? res.data.unlockedSlugs : [];
        const pending = Array.isArray(res.data.pendingSlugs) ? res.data.pendingSlugs : [];
        setVerifiedCourseSlugs(unlocked);
        setPendingCourseSlugs(pending);
        setUnlockedServices((prev) => ({
          ...prev,
          course: unlocked.length > 0,
          interview: unlocked.includes('interview-preparation'),
          vip: unlocked.length === PUBLIC_COURSES.length,
        }));
      }
    });
  }, [isUnlocked, accessToken, svcReceipt]);

  useEffect(() => {
    const openTracker = () => {
      setTrackError('');
      setTrackedOrder(null);
      setTrackOpen(true);
    };
    window.addEventListener('sunai:open-track-order', openTracker);
    return () => window.removeEventListener('sunai:open-track-order', openTracker);
  }, []);

  useEffect(() => {
    if (isAuthenticatedOwner || typeof IntersectionObserver === 'undefined') return;
    const today = new Date().toISOString().slice(0, 10);
    const visitorId = customerPhone || (() => {
      try {
        return localStorage.getItem('sunai_visitor_id') || 'vis_guest';
      } catch {
        return 'vis_guest';
      }
    })();

    const sectionEvents: Array<{ id: string; event: 'shop_view' | 'jobs_view' | 'cv_maker_use' | 'business_file_view' }> = [
      { id: 'shop', event: 'shop_view' },
      { id: 'jobs', event: 'jobs_view' },
      { id: 'business-file', event: 'business_file_view' },
      { id: 'resume-maker', event: 'cv_maker_use' },
      { id: 'cv-check', event: 'cv_maker_use' },
    ];

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const match = sectionEvents.find((s) => s.id === entry.target.id);
          if (!match) continue;
          const key = `sunai_evt_${match.event}_${today}`;
          try {
            if (sessionStorage.getItem(key)) continue;
            sessionStorage.setItem(key, '1');
          } catch {
            // ignore storage errors
          }
          void safeFetchJson('/api/public/analytics/track', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ event: match.event, visitorId }),
          });
        }
      },
      { threshold: 0.25 }
    );

    for (const s of sectionEvents) {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [isAuthenticatedOwner, customerPhone]);

  const copyPlainText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify(`${label} copied!`, 'success');
    } catch {
      notify('Clipboard unavailable.', 'error');
    }
  };

  const downloadTextFile = (filename: string, content: string, mime = 'text/plain;charset=utf-8') => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleShareBitly = (platform: 'copy' | 'whatsapp' | 'facebook') => {
    const shareUrl = getActiveSiteUrl();
    const msg = `Check out SUN AI — use code SUNAI5 for 5% OFF${shareUrl ? `: ${shareUrl}` : ''}`;
    if (platform === 'whatsapp') {
      window.location.href = `https://wa.me/?text=${encodeURIComponent(msg)}`;
      return;
    }
    if (platform === 'facebook') {
      window.location.href = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;
      return;
    }
    void navigator.clipboard?.writeText(shareUrl);
    notify('SUN AI share link copied! Share & Invite friends for 5% OFF.', 'success');
  };

  // Cart & Product Buy Modal Handlers
  const addToCart = (product: ShopProductItem) => {
    setCartItems((prev) => {
      const idx = prev.findIndex((c) => c.product.id === product.id);
      if (idx >= 0) {
        return prev.map((c, i) => (i === idx ? { ...c, quantity: Math.min(20, c.quantity + 1) } : c));
      }
      return [...prev, { product, quantity: 1 }];
    });
    notify(`${product.title} added to Cart!`, 'success');
  };

  const updateCartQty = (productId: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((c) => (c.product.id === productId ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const removeFromCart = (productId: string) => {
    setCartItems((prev) => prev.filter((c) => c.product.id !== productId));
  };

  const openCartCheckout = () => {
    if (cartItems.length === 0) {
      notify('Your cart is empty. Add a product first.', 'error');
      return;
    }
    setCartOpen(false);
    setSelectedProduct(null);
    setCheckingOutCart(true);
    setPaymentMethod('Cash on Delivery');
    setTransactionId('');
    setPaymentProofImage('');
    setReferralCode('');
    void refreshPublicPaymentInfo();
    if (isUnlocked && !isAuthenticatedOwner) {
      if (customerNickname && !buyerName) setBuyerName(customerNickname);
      if (customerPhone && !buyerContact) setBuyerContact(customerPhone);
    }
    setOrderError('');
    setOrderReceipt(null);
  };

  const openBuyModal = (product: ShopProductItem) => {
    setCheckingOutCart(false);
    setSelectedProduct(product);
    setQuantity(1);
    setPaymentMethod('Cash on Delivery');
    setTransactionId('');
    setPaymentProofImage('');
    setReferralCode('');
    void refreshPublicPaymentInfo();
    if (isUnlocked && !isAuthenticatedOwner) {
      if (customerNickname && !buyerName) setBuyerName(customerNickname);
      if (customerPhone && !buyerContact) setBuyerContact(customerPhone);
    }
    setOrderError('');
    setOrderReceipt(null);
  };

  const closeBuyModal = () => {
    if (submittingOrder) return;
    setSelectedProduct(null);
    setCheckingOutCart(false);
    setOrderError('');
    setOrderReceipt(null);
  };

  const handlePickPaymentProof = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setOrderError('Please upload a payment screenshot image (JPG, PNG, or WebP).');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setOrderError('Screenshot must be under 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPaymentProofImage(String(reader.result || ''));
      setOrderError('');
    };
    reader.readAsDataURL(file);
  };

  const handleConfirmProductOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const isCartOrder = checkingOutCart && cartItems.length > 0;
    if ((!selectedProduct && !isCartOrder) || submittingOrder) return;
    setOrderError('');

    const cleanName = buyerName.trim();
    const cleanContact = buyerContact.trim();
    const cleanCity = buyerCity.trim();
    const cleanAddress = buyerAddress.trim();
    if (!cleanName || !cleanContact || !cleanCity || !cleanAddress) {
      setOrderError('Please complete your full name, phone number, city, and delivery address.');
      return;
    }

    const isPrepaid = paymentMethod !== 'Cash on Delivery';
    if (isPrepaid && !paymentProofImage && transactionId.trim().length < 5) {
      setOrderError('For JazzCash, Easypaisa, or Bank Transfer, upload your payment screenshot OR enter Transaction ID.');
      return;
    }

    const itemsToPlace = isCartOrder
      ? cartItems
      : selectedProduct
        ? [{ product: selectedProduct, quantity: Math.max(1, quantity) }]
        : [];

    setSubmittingOrder(true);
    try {
      const orderRef = isPrepaid
        ? transactionId.trim() || `PROOF-${Date.now().toString(36).toUpperCase()}`
        : `COD-${Date.now().toString(36).toUpperCase()}`;

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

      const placedIds: string[] = [];
      let totalPaid = 0;
      let orderCurrency = itemsToPlace[0]?.product.currency || 'PKR';

      for (const item of itemsToPlace) {
        const unitPrice = Number(item.product.price) || 0;
        const totalAmount = unitPrice * Math.max(1, item.quantity);
        orderCurrency = item.product.currency || orderCurrency;

        const res = await safeFetchJson<{
          ok?: boolean;
          order?: FirestoreSunaiOrderPayload & { discountApplied?: number; createdAt?: string };
        }>(
          '/api/public/orders',
          {
            method: 'POST',
            credentials: 'include',
            headers,
            body: JSON.stringify({
              kind: 'shop_product',
              productId: item.product.id,
              quantity: item.quantity,
              title: `${item.product.title}${item.quantity > 1 ? ` × ${item.quantity}` : ''}`,
              buyerName: cleanName,
              buyerContact: cleanContact,
              buyerCity: cleanCity,
              buyerCountry: 'Pakistan',
              price: totalAmount,
              currency: item.product.currency || 'PKR',
              paymentMethod,
              transactionId: orderRef,
              paymentProofImage: paymentProofImage || undefined,
              referralCode: referralCode.trim() || undefined,
              details: `Address: ${cleanAddress} | Qty: ${item.quantity} | Method: ${paymentMethod}`,
            }),
          },
          'Unable to place order right now.'
        );

        if (!res.ok || !res.data?.order) {
          setOrderError(res.errorText || 'Could not confirm your order.');
          return;
        }
        placedIds.push(res.data.order.id);
        totalPaid += Number(res.data.order.price || 0);
        // Best-effort Firestore backup if buyer is signed in via Google
        void syncSunaiOrderToFirestore(res.data.order).catch(() => undefined);
        window.dispatchEvent(
          new CustomEvent('sunai:order-confirmed', { detail: { order: res.data.order } })
        );
      }

      void syncSaniaFirebaseManager({ silent: true }).catch(() => undefined);

      if (isCartOrder) {
        setCartItems([]);
      }

      const sym = orderCurrency === 'USD' ? '$' : 'Rs ';
      setOrderReceipt({
        id: placedIds.join(', '),
        title:
          itemsToPlace.length > 1
            ? `${itemsToPlace.length} Cart Items (${itemsToPlace.map((i) => `${i.product.title} ×${i.quantity}`).join(', ')})`
            : `${itemsToPlace[0].product.title}${itemsToPlace[0].quantity > 1 ? ` × ${itemsToPlace[0].quantity}` : ''}`,
        totalText: `${sym}${totalPaid.toLocaleString('en-US')}`,
        paymentMethod,
      });
      notify('Order confirmed by Sania! Track status inside Track Order.', 'success');
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleLookupTrackedOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (trackBusy) return;
    setTrackError('');
    setTrackedOrder(null);
    setTrackBusy(true);
    try {
      const qs = new URLSearchParams({
        orderId: trackOrderId.trim(),
        contact: trackPhone.trim(),
      }).toString();
      const res = await safeFetchJson<{ ok?: boolean; order?: typeof trackedOrder; error?: string }>(
        `/api/public/orders/track?${qs}`,
        { cache: 'no-store' },
        'Could not locate that order.'
      );
      if (!res.ok || !res.data?.order) {
        setTrackError(res.errorText || 'Order not found. Check your Order ID and phone number.');
        return;
      }
      setTrackedOrder(res.data.order);
    } finally {
      setTrackBusy(false);
    }
  };

  // Job Application Submit
  const handleSubmitJobApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyingJob || appBusy) return;
    setAppBusy(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

      const res = await safeFetchJson<{ ok?: boolean; application?: { id: string } }>(
        '/api/public/jobs/apply',
        {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({
            jobId: applyingJob.id,
            applicantName: appName.trim(),
            applicantPhone: appPhone.trim(),
            note: appNote.trim(),
          }),
        },
        'Could not submit job application.'
      );
      if (!res.ok || !res.data?.application) {
        notify(res.errorText || 'Please enter your Full Name and 11-digit Phone Number.', 'error');
        return;
      }
      setAppSuccessId(res.data.application.id);
      notify('Job Application submitted successfully!', 'success');
    } finally {
      setAppBusy(false);
    }
  };

  // Business File Handler (Saves Pending Proof until Owner verifies TID)
  const handleGenerateBusinessFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bfBusy) return;
    setBfBusy(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
      const res = await safeFetchJson<{
        ok?: boolean;
        pendingVerification?: boolean;
        message?: string;
        order?: FirestoreSunaiOrderPayload;
      }>(
        '/api/public/business-file',
        {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({
            tier: bfTier,
            clientName: bfClientName,
            companyName: bfCompanyName,
            city: bfCity,
            mobile: bfMobile,
            companyWork: bfScope,
            paymentMethod: bfPaymentMethod,
            transactionId: bfTxnId,
          }),
        },
        'Unable to process Business File.'
      );
      if (!res.ok || !res.data?.order) {
        notify(res.errorText || 'Valid JazzCash / Easypaisa Transaction ID required for Business File.', 'error');
        return;
      }
      void syncSunaiOrderToFirestore(res.data.order).catch(() => undefined);
      void syncSaniaFirebaseManager({ silent: true }).catch(() => undefined);
      window.dispatchEvent(
        new CustomEvent('sunai:order-confirmed', { detail: { order: res.data.order } })
      );
      setBfResult(null);
      setBfPendingOrder({
        orderId: res.data.order.id,
        mobile: bfMobile.trim(),
        companyName: bfCompanyName.trim(),
        paymentMethod: bfPaymentMethod,
        status: res.data.order.status || 'Pending Proof',
      });
      setBfTxnId('');
      notify(
        `Order ${res.data.order.id} saved as Pending Proof! Your Business File unlocks automatically after Owner verifies your TID.`,
        'success'
      );
    } finally {
      setBfBusy(false);
    }
  };

  // Resume Maker Handler (Saves Pending Proof until Owner verifies TID)
  const handleGenerateResume = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resBusy) return;
    setResBusy(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
      const res = await safeFetchJson<{
        ok?: boolean;
        pendingVerification?: boolean;
        message?: string;
        order?: FirestoreSunaiOrderPayload;
      }>(
        '/api/public/resume',
        {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({
            fullName: resName,
            city: resCity,
            mobile: resMobile,
            email: resEmail,
            targetRole: resRole,
            skills: resSkills,
            experience: resExp,
            education: resEdu,
            paymentMethod: resPaymentMethod,
            transactionId: resTxnId,
          }),
        },
        'Unable to submit Resume order.'
      );
      if (!res.ok || !res.data?.order) {
        notify(res.errorText || 'Valid JazzCash / Easypaisa Transaction ID (500 PKR) required.', 'error');
        return;
      }
      void syncSunaiOrderToFirestore(res.data.order).catch(() => undefined);
      void syncSaniaFirebaseManager({ silent: true }).catch(() => undefined);
      window.dispatchEvent(
        new CustomEvent('sunai:order-confirmed', { detail: { order: res.data.order } })
      );
      setResResult(null);
      setResPendingOrder({
        orderId: res.data.order.id,
        mobile: resMobile.trim(),
        fullName: resName.trim(),
        paymentMethod: resPaymentMethod,
        status: res.data.order.status || 'Pending Proof',
      });
      setResTxnId('');
      notify(
        `Order ${res.data.order.id} saved as Pending Proof! Resume unlocks automatically after Owner verifies your TID.`,
        'success'
      );
    } finally {
      setResBusy(false);
    }
  };

  const handleCheckDigitalDeliverable = async (
    kind: 'business_file' | 'resume',
    orderId: string,
    contact: string
  ) => {
    if (!orderId.trim()) return;
    if (kind === 'business_file') setBfCheckingUnlock(true);
    else setResCheckingUnlock(true);
    try {
      const headers: Record<string, string> = {};
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
      const qs = new URLSearchParams({
        orderId: orderId.trim(),
        contact: contact.trim(),
      }).toString();
      const res = await safeFetchJson<{
        ok?: boolean;
        unlocked?: boolean;
        locked?: boolean;
        rejected?: boolean;
        status?: string;
        error?: string;
        businessFile?: BusinessFileOutput;
        resume?: ResumeOutput;
      }>(`/api/public/digital-deliverable?${qs}`, { cache: 'no-store', credentials: 'include', headers });

      if (!res.ok || !res.data?.unlocked) {
        if (res.data?.rejected) {
          if (kind === 'business_file') {
            setBfPendingOrder((p) => (p ? { ...p, status: 'Rejected' } : p));
          } else {
            setResPendingOrder((p) => (p ? { ...p, status: 'Rejected' } : p));
          }
        }
        notify(
          res.data?.error || res.errorText || 'Payment is still pending verification by Owner.',
          res.data?.rejected ? 'error' : 'info'
        );
        return;
      }

      if (kind === 'business_file' && res.data.businessFile) {
        setBfResult(res.data.businessFile);
        setBfPendingOrder(null);
        notify('Payment verified! Your Corporate Business File is unlocked.', 'success');
      } else if (kind === 'resume' && res.data.resume) {
        setResResult(res.data.resume);
        setResPendingOrder(null);
        notify('Payment verified! Your Professional Resume is unlocked.', 'success');
      }
    } finally {
      if (kind === 'business_file') setBfCheckingUnlock(false);
      else setResCheckingUnlock(false);
    }
  };

  // CV Check Handler
  const handleCheckCv = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cvBusy) return;
    setCvBusy(true);
    try {
      const res = await safeFetchJson<{ ok?: boolean; result?: CvCheckOutput }>(
        '/api/public/cv-check',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            candidateName: cvName || 'Candidate',
            targetRole: cvRole || 'Professional Role',
            cvText,
          }),
        },
        'Unable to inspect CV.'
      );
      if (!res.ok || !res.data?.result) {
        notify(res.errorText || 'Please paste at least 20 characters of CV text.', 'error');
        return;
      }
      setCvResult(res.data.result);
      notify('CV audit and auto-fix completed!', 'success');
    } finally {
      setCvBusy(false);
    }
  };

  const handleUploadCvTxt = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCvText(String(reader.result || '').slice(0, 4500));
    reader.readAsText(file);
  };

  const SERVICE_CONFIG = {
    interview: { title: 'Interview Preparation Kit (10 Q&As)', price: 500 },
    course: { title: 'SUN AI Career Courses (4 Practical Tracks)', price: 2000 },
    vip: { title: 'SUN AI VIP Executive Package (Complete Bundle)', price: 5000 },
  } as const;

  const openServiceModal = (kind: 'interview' | 'course' | 'vip') => {
    if (!isUnlocked) {
      notify('Please sign in or create your customer account first so your VIP courses unlock safely after verification.', 'info');
      navigateTo('/auth?mode=login&next=/#vip-package');
      return;
    }
    setSvcModalKind(kind);
    setSvcPaymentMethod('JazzCash');
    setSvcTxnId('');
    setSvcProofImage('');
    void refreshPublicPaymentInfo();
    setSvcReceipt(null);
    if (isUnlocked && !isAuthenticatedOwner) {
      if (customerNickname && !svcName) setSvcName(customerNickname);
      if (customerPhone && !svcContact) setSvcContact(customerPhone);
    }
  };

  const handlePickSvcProof = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 4 * 1024 * 1024) {
      notify('Please pick a JPG/PNG screenshot under 4 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setSvcProofImage(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleConfirmServiceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!svcModalKind || svcBusy) return;
    const cfg = SERVICE_CONFIG[svcModalKind];
    if (!svcProofImage && svcTxnId.trim().length < 5) {
      notify('For JazzCash or Easypaisa, upload payment screenshot or enter Transaction ID.', 'error');
      return;
    }
    setSvcBusy(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
      const orderRef = svcTxnId.trim() || `PROOF-${Date.now().toString(36).toUpperCase()}`;

      const res = await safeFetchJson<{
        ok?: boolean;
        order?: FirestoreSunaiOrderPayload;
      }>(
        '/api/public/orders',
        {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({
            kind: svcModalKind,
            title: cfg.title,
            buyerName: svcName.trim(),
            buyerContact: svcContact.trim(),
            buyerCity: svcCity.trim() || 'Pakistan',
            buyerCountry: 'Pakistan',
            price: cfg.price,
            currency: 'PKR',
            paymentMethod: svcPaymentMethod,
            transactionId: orderRef,
            paymentProofImage: svcProofImage || undefined,
          }),
        },
        'Unable to place service order.'
      );
      if (!res.ok || !res.data?.ok || !res.data.order) {
        notify(res.errorText || 'Could not save service order.', 'error');
        return;
      }
      void syncSunaiOrderToFirestore(res.data.order).catch(() => undefined);
      void syncSaniaFirebaseManager({ silent: true }).catch(() => undefined);
      window.dispatchEvent(
        new CustomEvent('sunai:order-confirmed', { detail: { order: res.data.order } })
      );
      setSvcReceipt({
        id: res.data.order.id,
        title: cfg.title,
        totalText: `Rs ${cfg.price.toLocaleString('en-US')}`,
        paymentMethod: svcPaymentMethod,
      });
      setSvcTxnId('');
      setSvcProofImage('');
      notify(
        `Order ${res.data.order.id} saved! Your payment is pending, owner will verify soon.`,
        'success'
      );
    } finally {
      setSvcBusy(false);
    }
  };

  const handleSendContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ctBusy) return;
    setCtBusy(true);
    try {
      const res = await safeFetchJson<{ ok?: boolean }>(
        '/api/public/contact',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: ctName,
            email: ctEmail,
            subject: ctSubject || 'SUN AI Inquiry',
            message: ctMessage,
          }),
        },
        'Could not send message.'
      );
      if (!res.ok) {
        notify(res.errorText || 'Please complete Name, Email/Phone, and Message.', 'error');
        return;
      }
      setCtSent(true);
      setCtName('');
      setCtEmail('');
      setCtSubject('');
      setCtMessage('');
      notify('Inquiry delivered inside SUN AI!', 'success');
    } finally {
      setCtBusy(false);
    }
  };

  const cleanWaDigits = publicPaymentInfo.whatsappNumber.replace(/\D/g, '');
  const buildWaLink = (text: string) => {
    if (!cleanWaDigits) return '';
    const intl = cleanWaDigits.startsWith('0') ? `92${cleanWaDigits.slice(1)}` : cleanWaDigits;
    return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
  };

  const cartCount = cartItems.reduce((sum, c) => sum + c.quantity, 0);
  const cartSubtotal = cartItems.reduce((sum, c) => sum + Number(c.product.price || 0) * c.quantity, 0);

  const selectedUnit = Number(selectedProduct?.price || 0);
  const selectedGross = checkingOutCart ? cartSubtotal : selectedUnit * quantity;
  const activeCheckoutCurrency = checkingOutCart
    ? cartItems[0]?.product.currency || 'PKR'
    : selectedProduct?.currency || 'PKR';
  const hasRefDiscount = referralCode.trim().toUpperCase() === 'SUNAI5' || /^SUN[A-F0-9]{4}$/i.test(referralCode.trim());
  const selectedNet = hasRefDiscount ? Math.max(1, selectedGross - Math.round(selectedGross * 0.05)) : selectedGross;

  return (
    <div className="space-y-20 pb-20">
      {/* 1. HERO SECTION (WHITE / BLACK / PINK + EASY URDU & ENGLISH MIX + 3 CLEAR CTAs) */}
      <section className="border-b border-pink-100 bg-gradient-to-b from-pink-50/70 via-white to-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:py-16">
          <div className="flex flex-col justify-center lg:col-span-7 space-y-6">
            <p className="inline-flex w-fit items-center gap-2 rounded-lg bg-pink-100 px-3 py-1 text-xs font-extrabold uppercase tracking-[0.18em] text-pink-700">
              <span>SUN AI</span>
            </p>
            <h1 className="font-editorial text-4xl font-bold leading-tight tracking-tight text-zinc-950 sm:text-5xl lg:text-6xl">
              Find High-Salary Global Jobs, Career Courses &amp; Business Growth Tools
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-zinc-600">
              <strong className="text-zinc-950">High-Salary International Online/Home Work Jobs</strong>{' '}
              (USA, UK, Canada, Australia, Dubai, Saudi Arabia, Qatar, Germany &amp; Europe),{' '}
              <strong className="text-zinc-950">Practical Career Courses</strong>,{' '}
              <strong className="text-zinc-950">Urdu + English Interview Kit</strong>, ATS Resume Maker (500 PKR), CV Auto-Fix, and Corporate Business Files (3L / 5L / 10L) — exclusively at{' '}
              <strong className="text-zinc-950">SUN AI</strong>.
            </p>

            {/* Primary Big Action Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => document.getElementById('jobs')?.scrollIntoView({ behavior: 'smooth' })}
                className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-6 py-3.5 text-sm font-extrabold text-white shadow-md transition-colors hover:bg-zinc-800 whitespace-nowrap"
              >
                <Briefcase className="h-4 w-4 text-pink-400" />
                <span>APPLY FOR JOB</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTrackError('');
                  setTrackedOrder(null);
                  setTrackOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-pink-600 px-6 py-3.5 text-sm font-extrabold text-white shadow-md transition-colors hover:bg-pink-500 whitespace-nowrap"
              >
                <Truck className="h-4 w-4" />
                <span>TRACK ORDER</span>
              </button>
              <button
                type="button"
                onClick={() => document.getElementById('resume-maker')?.scrollIntoView({ behavior: 'smooth' })}
                className="inline-flex items-center gap-2 rounded-xl border-2 border-zinc-950 bg-white px-5 py-3 text-sm font-extrabold text-zinc-950 transition-colors hover:border-pink-600 hover:text-pink-600 whitespace-nowrap"
              >
                <Award className="h-4 w-4 text-pink-600" />
                <span>MAKE CV</span>
              </button>
            </div>

            {/* Invite & Earn 5% + Bitly Share Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-pink-200 bg-white p-3.5 shadow-sm">
              <div className="text-xs">
                <p className="font-extrabold text-zinc-950">
                  Invite Friends &amp; Get 5% OFF — Code: <span className="font-mono text-pink-600">SUNAI5</span>
                </p>
                <p className="text-zinc-500">
                  Share SUN AI with friends and save 5% on orders
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleShareBitly('whatsapp')}
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-500"
                >
                  WhatsApp Share
                </button>
                <button
                  type="button"
                  onClick={() => handleShareBitly('facebook')}
                  className="rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-blue-500"
                >
                  Facebook
                </button>
                <button
                  type="button"
                  onClick={() => handleShareBitly('copy')}
                  className="inline-flex items-center gap-1 rounded-lg bg-zinc-950 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-pink-600"
                >
                  <Share2 className="h-3 w-3" />
                  <span>Copy Link</span>
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative h-80 w-full overflow-hidden rounded-3xl border-2 border-pink-200 bg-zinc-950 shadow-xl lg:h-[420px]">
              <img
                src={ASSETS.heroStudio}
                alt="SUN AI Collection"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 flex items-center justify-between gap-2 text-xs text-white">
                <div>
                  <p className="font-bold text-pink-300">Sania AI Guide</p>
                  <p className="text-zinc-200">24/7 Order, Shop &amp; Job Assistance</p>
                </div>
                <button
                  type="button"
                  onClick={openConciergeChat}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-pink-600 px-3.5 py-2 font-bold text-white hover:bg-pink-500 shadow"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Ask Sania AI</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 4-Column Trust & Capability Strip */}
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-4 border-t border-pink-100 px-4 py-6 sm:px-6 lg:grid-cols-4">
          <div className="flex items-center gap-3">
            <GraduationCap className="h-6 w-6 shrink-0 text-pink-600" />
            <div>
              <p className="text-sm font-extrabold text-zinc-950">Courses &amp; Interview Prep</p>
              <p className="text-xs text-zinc-500">Urdu + English Skill Tracks</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-6 w-6 shrink-0 text-pink-600" />
            <div>
              <p className="text-sm font-extrabold text-zinc-950">JazzCash &amp; Easypaisa</p>
              <p className="text-xs text-zinc-500">Owner-Verified Safe Payments</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Briefcase className="h-6 w-6 shrink-0 text-pink-600" />
            <div>
              <p className="text-sm font-extrabold text-zinc-950">
                International High-Salary Jobs
              </p>
              <p className="text-xs text-zinc-500">USA, UK, Canada, UAE, Saudi, Qatar, Germany, Europe · Home Work</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <FileText className="h-6 w-6 shrink-0 text-pink-600" />
            <div>
              <p className="text-sm font-extrabold text-zinc-950">Business Files &amp; CV</p>
              <p className="text-xs text-zinc-500">3L / 5L / 10L · 500 PKR Resume</p>
            </div>
          </div>
        </div>
      </section>

      {/* QUICK SEARCH & ALL FEATURES DIRECTORY STRIP */}
      <section aria-label="Quick Search and All Features" className="mx-auto max-w-7xl px-4 sm:px-6 space-y-5">
        <div className="grid gap-3 rounded-2xl border border-pink-200 bg-white p-4 shadow-sm md:grid-cols-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadJobs(1);
              document.getElementById('jobs')?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-pink-600" />
              <input
                value={jobQuery}
                onChange={(e) => setJobQuery(e.target.value)}
                placeholder="Search Jobs (e.g. Driver, Teacher, Nurse, UK, US...)"
                aria-label="Quick search jobs"
                className="w-full rounded-xl border border-zinc-300 bg-zinc-50 py-2.5 pl-10 pr-3 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-pink-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-pink-500 whitespace-nowrap"
            >
              Search Jobs
            </button>
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setTrackError('');
              setTrackedOrder(null);
              setTrackOpen(true);
            }}
            className="flex items-center justify-between gap-3 rounded-xl border border-pink-100 bg-pink-50/40 px-4 py-2.5"
          >
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-zinc-950 truncate">Already Ordered on SUN AI?</p>
              <p className="text-[11px] text-zinc-600 truncate">Check live courier, payment &amp; delivery stage.</p>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-pink-600 whitespace-nowrap shrink-0"
            >
              <Truck className="h-3.5 w-3.5" />
              <span>Track Order</span>
            </button>
          </form>
        </div>

        {/* All Feature Sections Quick-Jump Boxes */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          <button
            type="button"
            onClick={() => {
              setTrackError('');
              setTrackedOrder(null);
              setTrackOpen(true);
            }}
            className="rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-left shadow-sm transition-colors hover:border-pink-500 hover:bg-pink-50/40"
          >
            <p className="text-xs font-extrabold text-zinc-950 truncate">Track Order</p>
            <p className="text-[11px] font-medium text-pink-600 truncate">Payment &amp; Status</p>
          </button>
          {[
            { id: 'jobs', label: 'Global Jobs', sub: 'Details & Apply' },
            { id: 'business-file', label: 'Business Files', sub: '3L / 5L / 10L' },
            { id: 'resume-maker', label: 'Resume Maker', sub: '500 PKR ATS CV' },
            { id: 'cv-check', label: 'CV Check & Fix', sub: 'Instant Audit' },
            { id: 'interview-prep', label: 'Interview Prep', sub: 'Urdu + English Kit' },
            { id: 'courses', label: 'Career Courses', sub: '4 Skill Tracks' },
            { id: 'vip-package', label: 'VIP Bundle', sub: '5,000 PKR Suite' },
            { id: 'gallery', label: 'Work Gallery', sub: 'Portfolio Samples' },
            { id: 'videos', label: 'Studio Videos', sub: '5 Showcase Reels' },
            { id: 'help', label: 'Support Desk', sub: 'Contact & WhatsApp' },
          ].map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => document.getElementById(sec.id)?.scrollIntoView({ behavior: 'smooth' })}
              className="rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-left shadow-sm transition-colors hover:border-pink-500 hover:bg-pink-50/40"
            >
              <p className="text-xs font-extrabold text-zinc-950 truncate">{sec.label}</p>
              <p className="text-[11px] font-medium text-pink-600 truncate">{sec.sub}</p>
            </button>
          ))}
          <button
            type="button"
            onClick={() => navigateTo('/projects')}
            className="rounded-xl border border-pink-300 bg-pink-50/60 px-3 py-2.5 text-left shadow-sm transition-colors hover:border-pink-600"
          >
            <p className="text-xs font-extrabold text-zinc-950 truncate">Project Packages</p>
            <p className="text-[11px] font-medium text-pink-700 truncate">Website Builds</p>
          </button>
        </div>
      </section>

      {/* 2. SHOP SECTION (#shop — SHOWN ONLY IF OWNER PUBLISHES REAL PRODUCTS; HIDDEN WHEN 0 PRODUCTS) */}
      {(products.length > 0 || Boolean(productQuery) || productCategory !== 'All') && (
      <section id="shop" aria-label="SUN AI Shop" className="mx-auto max-w-7xl px-4 sm:px-6 scroll-mt-24 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-200 pb-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-pink-600">
              SUN AI Shop &amp; Order Tracking
            </p>
            <h2 className="mt-1 font-editorial text-3xl sm:text-4xl font-bold text-zinc-950">
              Shop Products
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setTrackError('');
                setTrackedOrder(null);
                setTrackOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-pink-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-pink-500 transition-colors"
            >
              <Truck className="h-4 w-4" />
              <span>Track Order</span>
            </button>
            {products.length > 0 && (
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-pink-300 bg-pink-50 px-3.5 py-2 text-xs font-extrabold text-pink-700 hover:bg-pink-600 hover:text-white transition-colors"
              >
                <ShoppingCart className="h-4 w-4" />
                <span>Cart ({cartCount})</span>
              </button>
            )}
          </div>
        </div>

        {/* Show Search & Filters ONLY when real products exist */}
        {(products.length > 0 || productQuery || productCategory !== 'All') && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadProducts(1);
            }}
            className="grid gap-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 sm:grid-cols-12"
          >
            <div className="sm:col-span-6 flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                  placeholder="Search Shop Products..."
                  aria-label="Search shop products"
                  className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pl-10 pr-4 text-sm text-zinc-950 outline-none focus:border-pink-500"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-zinc-950 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-pink-600 whitespace-nowrap"
              >
                Search
              </button>
              {(productQuery || productCategory !== 'All') && (
                <button
                  type="button"
                  onClick={() => {
                    setProductQuery('');
                    setProductCategory('All');
                  }}
                  className="rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-xs font-bold text-zinc-700 hover:border-pink-500"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="sm:col-span-3">
              <select
                value={productCategory}
                onChange={(e) => setProductCategory(e.target.value)}
                aria-label="Filter by product category"
                className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-zinc-800 outline-none focus:border-pink-500"
              >
                <option value="All">All Categories</option>
                {productCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3">
              <select
                value={productSort}
                onChange={(e) => setProductSort(e.target.value as 'best' | 'price_asc' | 'price_desc')}
                aria-label="Sort products"
                className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-zinc-800 outline-none focus:border-pink-500"
              >
                <option value="best">Best Selling First</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            </div>
          </form>
        )}

        {loadingProducts ? (
          <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-10 text-center text-sm text-zinc-500">
            Checking shop catalog...
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-pink-200 bg-zinc-50 p-10 text-center space-y-3">
            <ShoppingBag className="mx-auto h-8 w-8 text-pink-500" />
            <p className="text-base font-bold text-zinc-900">
              {productQuery || productCategory !== 'All'
                ? 'No products matched your search.'
                : 'Products space is currently empty — real products coming soon.'}
            </p>
            <p className="mx-auto max-w-md text-xs text-zinc-600">
              You can still apply for High-Salary Global Jobs, order Services (Cash on Delivery, JazzCash, Easypaisa), or track any existing order below.
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={() => {
                  setTrackError('');
                  setTrackedOrder(null);
                  setTrackOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-pink-600 transition-colors"
              >
                <Truck className="h-4 w-4" />
                <span>Track My Order</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((product) => {
              const imgBroken = Boolean(failedImages[product.id]) || !product.image;
              const formattedPrice =
                product.priceText ||
                `${product.currency === 'USD' ? '$' : 'Rs '}${Number(product.price || 0).toLocaleString('en-US')}`;

              return (
                <article
                  key={product.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-pink-400 hover:shadow-md"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-100">
                    {!imgBroken ? (
                      <img
                        src={product.image}
                        alt={product.title}
                        loading="lazy"
                        onError={() =>
                          setFailedImages((prev) => ({
                            ...prev,
                            [product.id]: true,
                          }))
                        }
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center bg-pink-50 p-4 text-center">
                        <ShoppingBag className="h-7 w-7 text-pink-600" />
                        <span className="mt-2 text-xs font-medium text-zinc-600 line-clamp-2">
                          {product.title}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold text-pink-600 truncate">{product.category || 'Luxury Item'}</span>
                        {Number(product.rating) > 0 && Number(product.reviewCount) > 0 && (
                          <span className="inline-flex items-center gap-0.5 font-semibold text-zinc-600 shrink-0">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                            {Number(product.rating).toFixed(1)}
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-bold leading-snug text-zinc-950 line-clamp-2">
                        {product.title}
                      </h3>
                      <p className="text-xs text-zinc-500 line-clamp-2">
                        {product.description || 'Quality verified item with fast All Pakistan home delivery.'}
                      </p>
                    </div>

                    <div className="space-y-2.5 border-t border-zinc-100 pt-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-mono text-base font-extrabold text-zinc-950 tabular-nums">
                          {formattedPrice}
                        </p>
                        <span className="text-[10px] font-semibold text-emerald-700">
                          {product.deliveryTime || '2-3 Days Delivery'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => addToCart(product)}
                          className="inline-flex w-full min-h-[40px] items-center justify-center gap-1 rounded-xl border border-zinc-300 bg-white px-2.5 py-2 text-xs font-extrabold text-zinc-900 transition-colors hover:border-pink-500 hover:text-pink-600 whitespace-nowrap"
                        >
                          <ShoppingCart className="h-3.5 w-3.5" />
                          <span>Add to Cart</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openBuyModal(product)}
                          className="w-full min-h-[40px] rounded-xl bg-zinc-950 px-2.5 py-2 text-xs font-extrabold text-white transition-colors hover:bg-pink-600 whitespace-nowrap"
                        >
                          Buy Now
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Shop Pagination */}
        {(productPage > 1 || productHasMore) && (
          <div className="flex items-center justify-between gap-4 border-t border-zinc-200 pt-4 text-xs">
            <span className="font-semibold text-zinc-500">
              Page {productPage} · Trending Daily Shop
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={productPage <= 1 || loadingProducts}
                onClick={() => void loadProducts(productPage - 1)}
                className="inline-flex items-center gap-1 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 font-bold text-zinc-900 hover:border-pink-500 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                Prev
              </button>
              <button
                type="button"
                disabled={!productHasMore || loadingProducts}
                onClick={() => void loadProducts(productPage + 1)}
                className="inline-flex items-center gap-1 rounded-xl bg-zinc-950 px-3.5 py-2 font-bold text-white hover:bg-pink-600 disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </section>
      )}

      {/* 3. HIGH-SALARY JOBS PORTAL (#jobs — ZERO COUNTS OR SOURCE NAMES) */}
      <section id="jobs" aria-label="High-Salary Jobs Portal" className="mx-auto max-w-7xl px-4 sm:px-6 scroll-mt-24 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-200 pb-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-pink-600">
              High-Salary International Online / Home Work
            </p>
            <h2 className="mt-1 font-editorial text-3xl sm:text-4xl font-bold text-zinc-950">
              Verified High-Salary Global Jobs
            </h2>
            <p className="mt-1 text-xs text-zinc-600">
              USA, UK, Canada, Australia, Dubai (UAE), Saudi Arabia, Qatar, Germany &amp; Europe · Salary in PKR + USD · Zero extra fee after hiring.
            </p>
          </div>
          <span className="font-mono text-xs font-bold text-pink-600">
            SUN AI
          </span>
        </div>

        {/* Quick Pakistan / Global Region Bar + Career Courses Upsell */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'All', label: 'All Jobs' },
              { id: 'pakistan', label: 'Pakistan & Work From Home' },
              { id: 'gulf', label: 'Dubai & Gulf' },
              { id: 'international', label: 'UK / USA / Europe' },
            ].map((tab) => {
              const active = jobCity === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setJobCity(tab.id)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-extrabold transition-colors ${
                    active
                      ? 'bg-zinc-950 text-pink-300 shadow-sm'
                      : 'border border-zinc-200 bg-white text-zinc-700 hover:border-pink-400'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-zinc-500">Sort:</span>
            <button
              type="button"
              onClick={() => setJobSort('newest')}
              className={`rounded-lg px-2.5 py-1.5 font-bold ${
                jobSort === 'newest' ? 'bg-pink-600 text-white' : 'border border-zinc-200 bg-white text-zinc-700'
              }`}
            >
              Newest First
            </button>
            <button
              type="button"
              onClick={() => setJobSort('salary_desc')}
              className={`rounded-lg px-2.5 py-1.5 font-bold ${
                jobSort === 'salary_desc' ? 'bg-pink-600 text-white' : 'border border-zinc-200 bg-white text-zinc-700'
              }`}
            >
              Highest Salary
            </button>
          </div>
        </div>

        {/* Fast Search, Country & Work Mode Filter Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadJobs(1);
          }}
          className="grid gap-3 rounded-2xl border border-pink-100 bg-pink-50/50 p-4 sm:grid-cols-12"
        >
          <div className="sm:col-span-6 flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                value={jobQuery}
                onChange={(e) => setJobQuery(e.target.value)}
                placeholder="Search Jobs (Pakistan, Lahore, Remote, Driver, Nurse...)"
                aria-label="Search jobs"
                className="w-full rounded-xl border border-pink-200 bg-white py-2.5 pl-10 pr-4 text-sm text-zinc-950 outline-none focus:border-pink-500"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-pink-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-pink-500 whitespace-nowrap"
            >
              Search
            </button>
            {(jobQuery || jobCity !== 'All' || jobType !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setJobQuery('');
                  setJobCity('All');
                  setJobType('All');
                }}
                className="rounded-xl border border-pink-200 bg-white px-3 py-2.5 text-xs font-bold text-zinc-700 hover:border-pink-500"
              >
                Clear
              </button>
            )}
          </div>
          <div className="sm:col-span-3">
            <select
              value={jobCity}
              onChange={(e) => setJobCity(e.target.value)}
              aria-label="Filter jobs by country"
              className="w-full rounded-xl border border-pink-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-zinc-800 outline-none focus:border-pink-500"
            >
              <option value="All">All Locations</option>
              <option value="pakistan">Pakistan &amp; Work From Home</option>
              <option value="gulf">Dubai &amp; Gulf</option>
              <option value="international">UK / USA / Europe</option>
              {jobCities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3">
            <select
              value={jobType}
              onChange={(e) => setJobType(e.target.value)}
              aria-label="Filter jobs by work mode"
              className="w-full rounded-xl border border-pink-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-zinc-800 outline-none focus:border-pink-500"
            >
              <option value="All">All Work Modes</option>
              {jobWorkTypes.map((wt) => (
                <option key={wt} value={wt}>
                  {wt}
                </option>
              ))}
            </select>
          </div>
        </form>

        {/* Career Courses Conversion Banner inside Jobs Portal */}
        <div className="flex flex-col gap-4 rounded-2xl border border-pink-500/40 bg-zinc-950 p-5 text-white shadow-lg sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-pink-400">
              <GraduationCap className="h-3.5 w-3.5" />
              Get Hired Faster · SUN AI Career Courses
            </p>
            <h3 className="text-base sm:text-lg font-bold text-white">
              Job Apply Karne Se Pehle Taiyari Karein — English, Computer, CV &amp; Interview Courses
            </h3>
            <p className="text-xs text-zinc-300">
              English Speaking · Computer Basics · CV Making · Interview Preparation — complete step-by-step lessons in simple English &amp; Urdu.
            </p>
          </div>
          <div className="flex flex-wrap shrink-0 gap-2">
            <button
              type="button"
              onClick={() => navigateTo('/courses')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-pink-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-pink-500"
            >
              <GraduationCap className="h-4 w-4" />
              <span>View Career Courses</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => navigateTo('/interview-kit')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2.5 text-xs font-bold text-white hover:border-pink-400"
            >
              <span>Interview Prep Kit</span>
            </button>
          </div>
        </div>

        {loadingJobs ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-44 animate-pulse rounded-2xl border border-zinc-200 bg-zinc-100" />
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-10 text-center">
            <Briefcase className="mx-auto h-8 w-8 text-pink-600" />
            <p className="mt-2 text-sm font-semibold text-zinc-800">
              {jobQuery || jobCity !== 'All' || jobType !== 'All'
                ? 'No matching jobs found. Clear filters to view openings.'
                : 'No new job today'}
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {jobs.map((job) => (
              <article
                key={job.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm hover:border-pink-400 transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(job.jobTags && job.jobTags.length > 0
                        ? job.jobTags
                        : [job.workModeTag || (/remote|online|work from home/i.test(`${job.type} ${job.cityTag}`) ? '100% Online' : 'Office Job')]
                      ).map((tag) => (
                        <span
                          key={tag}
                          className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-extrabold tracking-wide ${
                            tag === '100% Online'
                              ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                              : tag === 'Pakistan - High Payment'
                              ? 'border border-pink-200 bg-pink-50 text-pink-700'
                              : 'border border-zinc-200 bg-zinc-100 text-zinc-700'
                          }`}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                    <span className="inline-flex items-center gap-1 font-mono text-zinc-600">
                      <Calendar className="h-3 w-3 text-pink-600" />
                      {(job.publishedAt || job.createdAt || '').slice(0, 10) || 'Recent'}
                    </span>
                  </div>
                  <p className="text-[11px] font-extrabold text-pink-600">
                    {job.country || job.cityTag} · {job.type}
                  </p>
                  <h3 className="text-base font-bold text-zinc-950 leading-snug">{job.title}</h3>
                  <p className="text-xs font-semibold text-zinc-600">
                    {job.company} · {job.cityTag}
                  </p>
                  <p className="font-mono text-sm font-extrabold text-emerald-700 tabular-nums pt-1">
                    {job.salary}
                  </p>
                  {job.description && (
                    <p className="line-clamp-2 text-xs leading-relaxed text-zinc-600 pt-0.5">
                      {job.description}
                    </p>
                  )}
                  <p className="text-[11px] font-medium text-zinc-500">
                    {job.lastDate ? `Last Date: ${job.lastDate} · ` : ''}Direct Application
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setViewingJob(job)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-xs font-bold text-zinc-900 hover:border-pink-500 hover:text-pink-600"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>Job Details</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openApplyModal(job)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-pink-600 px-3 py-2.5 text-xs font-extrabold text-white hover:bg-pink-500"
                  >
                    <span>Apply Now</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Jobs Pagination (Zero Total Counts) */}
        {(jobPage > 1 || jobHasMore) && (
          <div className="flex items-center justify-between gap-4 border-t border-zinc-200 pt-4 text-xs">
            <span className="font-semibold text-zinc-500">
              Page {jobPage} · Fresh Daily International Openings
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={jobPage <= 1 || loadingJobs}
                onClick={() => void loadJobs(jobPage - 1)}
                className="inline-flex items-center gap-1 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 font-bold text-zinc-900 hover:border-pink-500 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                Prev
              </button>
              <button
                type="button"
                disabled={!jobHasMore || loadingJobs}
                onClick={() => void loadJobs(jobPage + 1)}
                className="inline-flex items-center gap-1 rounded-xl bg-zinc-950 px-3.5 py-2 font-bold text-white hover:bg-pink-600 disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 4. CORPORATE BUSINESS FILE STUDIO (#business-file — STANDALONE SECTION) */}
      <section id="business-file" aria-label="Corporate Business File Studio" className="mx-auto max-w-7xl px-4 sm:px-6 scroll-mt-24 space-y-6">
        <div className="border-b border-zinc-200 pb-4">
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-pink-600">
            Sania SUN AI · Corporate Business Files (3L / 5L / 10L)
          </p>
          <h2 className="mt-1 font-editorial text-3xl sm:text-4xl font-bold text-zinc-950">
            Corporate Business File Studio
          </h2>
          <p className="mt-1 text-xs text-zinc-600">
            Select your Normal (3 Lakh), Best (5 Lakh), or Super VIP (10 Lakh) corporate plan &amp; profile package.
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            {[
              {
                id: '3_lakh' as const,
                title: 'Option 1 · 3 Lakh',
                subtitle: 'Normal Business File',
                price: '300,000 PKR',
                desc: '12-Month Launch Plan, Unit Profit Forecast & Formal Profile.',
              },
              {
                id: '5_lakh' as const,
                title: 'Option 2 · 5 Lakh',
                subtitle: 'Best Business File',
                price: '500,000 PKR',
                desc: '3-Year Expansion Roadmap, Investor & Commercial Bank Ready.',
              },
              {
                id: '10_lakh' as const,
                title: 'Option 3 · 10 Lakh',
                subtitle: 'Super VIP Business File',
                price: '1,000,000 PKR',
                desc: 'Full 5-Year Corporate Strategy, Vendor Onboarding & Profit File.',
              },
            ].map((tier) => {
              const selected = bfTier === tier.id;
              return (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => setBfTier(tier.id)}
                  className={`rounded-2xl border p-4 text-left transition-colors ${
                    selected
                      ? 'border-pink-500 bg-zinc-950 text-white shadow-md'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-950 hover:border-pink-300'
                  }`}
                >
                  <p className={`text-xs font-bold uppercase tracking-wider ${selected ? 'text-pink-400' : 'text-pink-600'}`}>
                    {tier.title}
                  </p>
                  <p className="mt-1 text-lg font-bold">{tier.subtitle}</p>
                  <p className={`mt-1 font-mono text-sm font-extrabold tabular-nums ${selected ? 'text-emerald-300' : 'text-emerald-700'}`}>
                    {tier.price}
                  </p>
                  <p className={`mt-2 text-xs leading-relaxed ${selected ? 'text-zinc-300' : 'text-zinc-500'}`}>
                    {tier.desc}
                  </p>
                </button>
              );
            })}
          </div>

          <form onSubmit={(e) => void handleGenerateBusinessFile(e)} className="grid gap-4 sm:grid-cols-2">
            <input
              required
              value={bfClientName}
              onChange={(e) => setBfClientName(e.target.value)}
              placeholder="Founder / Client Full Name *"
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
            />
            <input
              required
              value={bfCompanyName}
              onChange={(e) => setBfCompanyName(e.target.value)}
              placeholder="Company Name *"
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
            />
            <input
              required
              value={bfCity}
              onChange={(e) => setBfCity(e.target.value)}
              placeholder="City *"
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
            />
            <input
              required
              value={bfMobile}
              onChange={(e) => setBfMobile(e.target.value)}
              placeholder="Your Contact Number *"
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
            />
            <textarea
              required
              rows={3}
              value={bfScope}
              onChange={(e) => setBfScope(e.target.value)}
              placeholder="Describe your company products, services, and goals *"
              className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
            />
            <div className="sm:col-span-2 space-y-2">
              <p className="text-[11px] font-bold text-zinc-600">Select Payment Method (Unlocks After Owner Verifies TID) *</p>
              <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                {(['JazzCash', 'Easypaisa'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setBfPaymentMethod(m);
                      void refreshPublicPaymentInfo();
                    }}
                    className={`rounded-xl border px-3 py-2 text-center transition-colors ${
                      bfPaymentMethod === m
                        ? 'border-pink-600 bg-pink-600 text-white'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-pink-300'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <div className="rounded-xl border border-pink-200 bg-pink-50 px-3.5 py-2.5 text-xs text-zinc-800 space-y-2">
                <p className="font-extrabold text-pink-800">
                  Send Payment via {bfPaymentMethod} to SUN AI Account:
                </p>
                {bfPaymentMethod === 'JazzCash' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono font-semibold text-zinc-950">
                    <span>
                      JazzCash:{' '}
                      {publicPaymentInfo.hasJazzCash
                        ? `${publicPaymentInfo.jazzCashNumber}${publicPaymentInfo.jazzCashAccountName ? ` (${publicPaymentInfo.jazzCashAccountName})` : ''}`
                        : 'Owner has not added JazzCash number yet — check WhatsApp support'}
                    </span>
                    {publicPaymentInfo.hasJazzCash && (
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(publicPaymentInfo.jazzCashNumber);
                          notify('JazzCash number copied!', 'success');
                        }}
                        className="rounded-md border border-pink-300 bg-white px-2 py-0.5 text-[11px] font-bold text-pink-700 hover:bg-pink-100"
                      >
                        Copy Number
                      </button>
                    )}
                  </div>
                )}
                {bfPaymentMethod === 'Easypaisa' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono font-semibold text-zinc-950">
                    <span>
                      Easypaisa:{' '}
                      {publicPaymentInfo.hasEasypaisa
                        ? `${publicPaymentInfo.easypaisaNumber}${publicPaymentInfo.easypaisaAccountName ? ` (${publicPaymentInfo.easypaisaAccountName})` : ''}`
                        : 'Owner has not added Easypaisa number yet — check WhatsApp support'}
                    </span>
                    {publicPaymentInfo.hasEasypaisa && (
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(publicPaymentInfo.easypaisaNumber);
                          notify('Easypaisa number copied!', 'success');
                        }}
                        className="rounded-md border border-pink-300 bg-white px-2 py-0.5 text-[11px] font-bold text-pink-700 hover:bg-pink-100"
                      >
                        Copy Number
                      </button>
                    )}
                  </div>
                )}
                {cleanWaDigits && (
                  <a
                    href={buildWaLink(
                      `Hello SUN AI! I am paying for Corporate Business File via ${bfPaymentMethod}.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-500"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>WhatsApp Proof ({publicPaymentInfo.whatsappNumber})</span>
                  </a>
                )}
              </div>
            </div>
            <input
              required
              value={bfTxnId}
              onChange={(e) => setBfTxnId(e.target.value)}
              placeholder={`${bfPaymentMethod} Transaction ID (TID) *`}
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
            />
            <button
              type="submit"
              disabled={bfBusy}
              className="rounded-xl bg-pink-600 px-5 py-2.5 text-sm font-extrabold text-white hover:bg-pink-500 disabled:opacity-50"
            >
              {bfBusy
                ? 'Saving Order & Preparing File...'
                : `Submit ${bfPaymentMethod} TID for Business File`}
            </button>
          </form>

          {bfPendingOrder && !bfResult && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {bfPendingOrder.status === 'Rejected' ? (
                    <Lock className="h-5 w-5 text-rose-600 shrink-0" />
                  ) : (
                    <Clock className="h-5 w-5 text-amber-600 shrink-0" />
                  )}
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-amber-800">
                      Order {bfPendingOrder.orderId} · {bfPendingOrder.status === 'Rejected' ? 'Payment Rejected' : 'Pending Owner Verification'}
                    </p>
                    <h3 className="text-base font-bold text-zinc-950">{bfPendingOrder.companyName}</h3>
                  </div>
                </div>
                <span className="rounded-lg bg-white border border-amber-200 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                  Locked Until TID Verified
                </span>
              </div>
              <p className="text-xs leading-relaxed text-zinc-700">
                {bfPendingOrder.status === 'Rejected'
                  ? 'Your payment proof was rejected by Owner. Your Business File remains locked.'
                  : 'Your Business File is prepared securely on our server. Owner will check your JazzCash / Easypaisa payment and click Verify TID — then click below to open & download.'}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={bfCheckingUnlock}
                  onClick={() =>
                    void handleCheckDigitalDeliverable(
                      'business_file',
                      bfPendingOrder.orderId,
                      bfPendingOrder.mobile
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-pink-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-pink-500 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${bfCheckingUnlock ? 'animate-spin' : ''}`} />
                  <span>{bfCheckingUnlock ? 'Checking...' : 'Check Verification & Open File'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTrackOrderId(bfPendingOrder.orderId);
                    setTrackPhone(bfPendingOrder.mobile);
                    setTrackError('');
                    setTrackedOrder(null);
                    setTrackOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-extrabold text-white hover:bg-zinc-800"
                >
                  <Truck className="h-3.5 w-3.5" />
                  <span>Track My Order</span>
                </button>
              </div>
            </div>
          )}

          {bfResult && (
            <div className="space-y-4 border-t border-zinc-200 pt-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-emerald-700">
                    Verified ✓ · Order {bfResult.orderId} · {bfResult.tierLabel}
                  </p>
                  <h3 className="text-xl font-bold text-zinc-950">{bfResult.companyName}</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTrackOrderId(bfResult.orderId);
                      setTrackPhone(bfMobile);
                      setTrackError('');
                      setTrackedOrder(null);
                      setTrackOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-3 py-2 text-xs font-bold text-white hover:bg-pink-600"
                  >
                    <Truck className="h-3.5 w-3.5" />
                    <span>Track My Order</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void copyPlainText(
                        `${bfResult.companyName}\n\n${bfResult.sections.companyOverview}\n\n${bfResult.sections.businessPlan}\n\n${bfResult.sections.profitCalculation}\n\n${bfResult.sections.companyProfile}`,
                        'Business File'
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 px-3 py-2 text-xs font-bold text-zinc-900 hover:border-pink-500"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy File</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `${bfResult.companyName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-business-file.txt`,
                        `${bfResult.companyName}\n${bfResult.tierLabel}\n\nCOMPANY OVERVIEW\n${bfResult.sections.companyOverview}\n\nBUSINESS PLAN\n${bfResult.sections.businessPlan}\n\nPROFIT CALCULATION\n${bfResult.sections.profitCalculation}\n\nCOMPANY PROFILE\n${bfResult.sections.companyProfile}`
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download File</span>
                  </button>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {[
                  { label: 'Company Overview', text: bfResult.sections.companyOverview },
                  { label: 'Business Plan', text: bfResult.sections.businessPlan },
                  { label: 'Profit Calculation', text: bfResult.sections.profitCalculation },
                  { label: 'Company Profile', text: bfResult.sections.companyProfile },
                ].map((sec) => (
                  <div key={sec.label} className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-pink-600">
                      {sec.label}
                    </p>
                    <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-zinc-700">
                      {sec.text}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 5. PROFESSIONAL RESUME MAKER (#resume-maker — STANDALONE SECTION) */}
      <section id="resume-maker" aria-label="Professional Resume Maker" className="mx-auto max-w-7xl px-4 sm:px-6 scroll-mt-24 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-200 pb-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-pink-600">
              Sania SUN AI · ATS Career Builder
            </p>
            <h2 className="mt-1 font-editorial text-3xl sm:text-4xl font-bold text-zinc-950">
              Professional Resume Maker
            </h2>
          </div>
          <span className="font-mono text-base font-extrabold text-pink-600 tabular-nums">500 PKR</span>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
          <form onSubmit={(e) => void handleGenerateResume(e)} className="grid gap-4 sm:grid-cols-2">
            <input
              required
              value={resName}
              onChange={(e) => setResName(e.target.value)}
              placeholder="Full Name *"
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
            />
            <input
              required
              value={resRole}
              onChange={(e) => setResRole(e.target.value)}
              placeholder="Target Job Role *"
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
            />
            <input
              required
              value={resCity}
              onChange={(e) => setResCity(e.target.value)}
              placeholder="City *"
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
            />
            <input
              required
              value={resMobile}
              onChange={(e) => setResMobile(e.target.value)}
              placeholder="Your Phone *"
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
            />
            <input
              type="email"
              value={resEmail}
              onChange={(e) => setResEmail(e.target.value)}
              placeholder="Your Email (Optional)"
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
            />
            <input
              required
              value={resSkills}
              onChange={(e) => setResSkills(e.target.value)}
              placeholder="Key Skills (comma-separated) *"
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
            />
            <textarea
              rows={2}
              value={resExp}
              onChange={(e) => setResExp(e.target.value)}
              placeholder="Work Experience Highlights"
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
            />
            <textarea
              rows={2}
              value={resEdu}
              onChange={(e) => setResEdu(e.target.value)}
              placeholder="Education & Certifications"
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
            />
            <div className="sm:col-span-2 space-y-2">
              <p className="text-[11px] font-bold text-zinc-600">Select Payment Method (500 PKR · Unlocks After Owner Verifies TID) *</p>
              <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                {(['JazzCash', 'Easypaisa'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setResPaymentMethod(m);
                      void refreshPublicPaymentInfo();
                    }}
                    className={`rounded-xl border px-3 py-2 text-center transition-colors ${
                      resPaymentMethod === m
                        ? 'border-pink-600 bg-pink-600 text-white'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-pink-300'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <div className="rounded-xl border border-pink-200 bg-pink-50 px-3.5 py-2.5 text-xs text-zinc-800 space-y-2">
                <p className="font-extrabold text-pink-800">
                  Send 500 PKR via {resPaymentMethod} to SUN AI Account:
                </p>
                {resPaymentMethod === 'JazzCash' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono font-semibold text-zinc-950">
                    <span>
                      JazzCash:{' '}
                      {publicPaymentInfo.hasJazzCash
                        ? `${publicPaymentInfo.jazzCashNumber}${publicPaymentInfo.jazzCashAccountName ? ` (${publicPaymentInfo.jazzCashAccountName})` : ''}`
                        : 'Owner has not added JazzCash number yet — check WhatsApp support'}
                    </span>
                    {publicPaymentInfo.hasJazzCash && (
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(publicPaymentInfo.jazzCashNumber);
                          notify('JazzCash number copied!', 'success');
                        }}
                        className="rounded-md border border-pink-300 bg-white px-2 py-0.5 text-[11px] font-bold text-pink-700 hover:bg-pink-100"
                      >
                        Copy Number
                      </button>
                    )}
                  </div>
                )}
                {resPaymentMethod === 'Easypaisa' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono font-semibold text-zinc-950">
                    <span>
                      Easypaisa:{' '}
                      {publicPaymentInfo.hasEasypaisa
                        ? `${publicPaymentInfo.easypaisaNumber}${publicPaymentInfo.easypaisaAccountName ? ` (${publicPaymentInfo.easypaisaAccountName})` : ''}`
                        : 'Owner has not added Easypaisa number yet — check WhatsApp support'}
                    </span>
                    {publicPaymentInfo.hasEasypaisa && (
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(publicPaymentInfo.easypaisaNumber);
                          notify('Easypaisa number copied!', 'success');
                        }}
                        className="rounded-md border border-pink-300 bg-white px-2 py-0.5 text-[11px] font-bold text-pink-700 hover:bg-pink-100"
                      >
                        Copy Number
                      </button>
                    )}
                  </div>
                )}
                {cleanWaDigits && (
                  <a
                    href={buildWaLink(
                      `Hello SUN AI! I am paying 500 PKR for Professional Resume via ${resPaymentMethod}.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-500"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>WhatsApp Proof ({publicPaymentInfo.whatsappNumber})</span>
                  </a>
                )}
              </div>
            </div>
            <input
              required
              value={resTxnId}
              onChange={(e) => setResTxnId(e.target.value)}
              placeholder={`${resPaymentMethod} Transaction ID (500 PKR) *`}
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
            />
            <button
              type="submit"
              disabled={resBusy}
              className="rounded-xl bg-pink-600 px-5 py-2.5 text-sm font-extrabold text-white hover:bg-pink-500 disabled:opacity-50"
            >
              {resBusy
                ? 'Saving Order & Building Resume...'
                : `Submit ${resPaymentMethod} TID (500 PKR)`}
            </button>
          </form>

          {resPendingOrder && !resResult && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {resPendingOrder.status === 'Rejected' ? (
                    <Lock className="h-5 w-5 text-rose-600 shrink-0" />
                  ) : (
                    <Clock className="h-5 w-5 text-amber-600 shrink-0" />
                  )}
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-amber-800">
                      Order {resPendingOrder.orderId} · {resPendingOrder.status === 'Rejected' ? 'Payment Rejected' : 'Pending Owner Verification'}
                    </p>
                    <h3 className="text-base font-bold text-zinc-950">{resPendingOrder.fullName}</h3>
                  </div>
                </div>
                <span className="rounded-lg bg-white border border-amber-200 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                  Locked Until TID Verified
                </span>
              </div>
              <p className="text-xs leading-relaxed text-zinc-700">
                {resPendingOrder.status === 'Rejected'
                  ? 'Your payment proof was rejected by Owner. This Resume remains locked.'
                  : 'Your ATS Resume is generated securely on our server. Owner will check your JazzCash / Easypaisa payment and click Verify TID — then click below to view, copy & download.'}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={resCheckingUnlock}
                  onClick={() =>
                    void handleCheckDigitalDeliverable(
                      'resume',
                      resPendingOrder.orderId,
                      resPendingOrder.mobile
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-pink-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-pink-500 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${resCheckingUnlock ? 'animate-spin' : ''}`} />
                  <span>{resCheckingUnlock ? 'Checking...' : 'Check Verification & Open File'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTrackOrderId(resPendingOrder.orderId);
                    setTrackPhone(resPendingOrder.mobile);
                    setTrackError('');
                    setTrackedOrder(null);
                    setTrackOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-extrabold text-white hover:bg-zinc-800"
                >
                  <Truck className="h-3.5 w-3.5" />
                  <span>Track My Order</span>
                </button>
              </div>
            </div>
          )}

          {resResult && (
            <div className="space-y-3 border-t border-zinc-200 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-emerald-700">
                  Verified ✓ · Order {resResult.orderId} · {resResult.fullName}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTrackOrderId(resResult.orderId);
                      setTrackPhone(resMobile);
                      setTrackError('');
                      setTrackedOrder(null);
                      setTrackOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-3 py-1.5 text-xs font-bold text-white hover:bg-pink-600"
                  >
                    <Truck className="h-3.5 w-3.5" />
                    <span>Track My Order</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyPlainText(resResult.fullResumeText, 'Resume')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 px-3 py-1.5 text-xs font-bold text-zinc-900 hover:border-pink-500"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Resume</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `${resResult.fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-resume.txt`,
                        resResult.fullResumeText
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download .TXT</span>
                  </button>
                </div>
              </div>
              <pre className="whitespace-pre-wrap rounded-xl border border-zinc-200 bg-zinc-950 p-4 font-mono text-xs leading-relaxed text-zinc-100">
                {resResult.fullResumeText}
              </pre>
            </div>
          )}
        </div>
      </section>

      {/* 6. INSTANT CV CHECK & AUTO-FIX (#cv-check — STANDALONE SECTION) */}
      <section id="cv-check" aria-label="Instant CV Check and Auto-Fix" className="mx-auto max-w-7xl px-4 sm:px-6 scroll-mt-24 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-zinc-200 pb-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-pink-600">
              Sania SUN AI · Diagnostics
            </p>
            <h2 className="mt-1 font-editorial text-3xl sm:text-4xl font-bold text-zinc-950">
              Instant CV Check &amp; Auto-Fix
            </h2>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-pink-300 bg-pink-50 px-3.5 py-2 text-xs font-bold text-pink-700 hover:bg-pink-100">
            <Upload className="h-3.5 w-3.5" />
            <span>Upload .TXT CV</span>
            <input type="file" accept=".txt,text/plain" onChange={handleUploadCvTxt} className="hidden" />
          </label>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
          <form onSubmit={(e) => void handleCheckCv(e)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <input
                value={cvName}
                onChange={(e) => setCvName(e.target.value)}
                placeholder="Candidate Name"
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
              />
              <input
                value={cvRole}
                onChange={(e) => setCvRole(e.target.value)}
                placeholder="Target Role (e.g. Sales Executive)"
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
              />
            </div>
            <textarea
              required
              rows={5}
              value={cvText}
              onChange={(e) => setCvText(e.target.value)}
              placeholder="Paste your current CV text here (minimum 20 characters)..."
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
            />
            <button
              type="submit"
              disabled={cvBusy}
              className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-6 py-2.5 text-sm font-extrabold text-white hover:bg-pink-600 disabled:opacity-50"
            >
              <FileCheck2 className="h-4 w-4" />
              <span>{cvBusy ? 'Checking CV...' : 'Run CV Check & Auto-Fix'}</span>
            </button>
          </form>

          {cvResult && (
            <div className="space-y-5 border-t border-zinc-200 pt-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-pink-600">
                    Score Before: <span className="font-mono tabular-nums">{cvResult.scoreBefore}%</span> · After:{' '}
                    <span className="font-mono text-emerald-700 tabular-nums">{cvResult.scoreAfter}%</span>
                  </p>
                  <ul className="mt-3 list-disc space-y-1.5 pl-4 text-xs text-zinc-700">
                    {cvResult.mistakes.map((m) => (
                      <li key={m}>{m}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                    Fixes Applied
                  </p>
                  <ul className="mt-3 list-disc space-y-1.5 pl-4 text-xs text-emerald-900">
                    {cvResult.fixesApplied.map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-pink-600">Fixed CV Output</p>
                  <button
                    type="button"
                    onClick={() => void copyPlainText(cvResult.fixedCvText, 'Fixed CV')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 px-3 py-1.5 text-xs font-bold text-zinc-900 hover:border-pink-500"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Fixed CV</span>
                  </button>
                </div>
                <pre className="whitespace-pre-wrap rounded-xl border border-zinc-200 bg-zinc-950 p-4 font-mono text-xs leading-relaxed text-zinc-100">
                  {cvResult.fixedCvText}
                </pre>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 7. INTERVIEW PREPARATION KIT (#interview-prep — URDU + ENGLISH) */}
      <section id="interview-prep" aria-label="Interview Preparation Kit" className="mx-auto max-w-7xl px-4 sm:px-6 scroll-mt-24 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-zinc-200 pb-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-pink-600">
              SUN AI · Urdu + English Interview Prep
            </p>
            <h2 className="mt-1 flex items-center gap-2 font-editorial text-3xl sm:text-4xl font-bold text-zinc-950">
              <HelpCircle className="h-7 w-7 text-pink-600 shrink-0" />
              <span>Interview Preparation Kit (انٹرویو کی مکمل تیاری)</span>
            </h2>
          </div>
          <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-700">
            Read &amp; Practice Free
          </span>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-sm space-y-5">
          <p className="text-sm text-zinc-700">
            Common interview Q&amp;As, HR questions, ready-made Self-Introduction (Urdu + English), confidence tips, aur{' '}
            <strong className="text-zinc-950">Sania AI</strong> ke sath live mock interview practice.
          </p>

          <div className="grid gap-3 md:grid-cols-2">
            {INTERVIEW_KIT_QAS.slice(0, 4).map((item) => (
              <div key={item.id} className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-xs space-y-1.5">
                <p className="font-bold text-pink-600">{item.questionEnglish}</p>
                <p className="font-semibold text-zinc-900" dir="rtl">{item.questionUrdu}</p>
                <p className="text-zinc-700 leading-relaxed">{item.bestAnswerUrdu}</p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-pink-100 bg-pink-50/70 p-4 text-xs text-zinc-700">
            <span className="font-bold text-pink-700">Confidence Tips ({CONFIDENCE_TIPS_URDU.length} Urdu Guides) + HR + Self-Introduction: </span>
            Full guide aur interactive Practice Mode ke liye neeche button dabayein.
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigateTo('/interview-kit')}
              className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-6 py-3 text-sm font-extrabold text-white hover:bg-pink-600"
            >
              <span>Open Full Urdu + English Interview Kit</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('sunai:open-interview-practice'))}
              className="inline-flex items-center gap-2 rounded-xl border border-pink-600 bg-white px-5 py-3 text-sm font-extrabold text-pink-600 hover:bg-pink-50"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Practice Interview with Sania AI</span>
            </button>
          </div>
        </div>
      </section>

      {/* 8. CAREER & SKILL COURSES (#courses — 4 VERIFIED COURSES) */}
      <section id="courses" aria-label="Career and Skill Courses" className="mx-auto max-w-7xl px-4 sm:px-6 scroll-mt-24 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-zinc-200 pb-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-pink-600">
              SUN AI · Practical Career Courses
            </p>
            <h2 className="mt-1 flex items-center gap-2 font-editorial text-3xl sm:text-4xl font-bold text-zinc-950">
              <GraduationCap className="h-7 w-7 text-pink-600 shrink-0" />
              <span>Career &amp; Skill Courses</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigateTo('/courses')}
            className="text-xs font-extrabold text-pink-600 hover:underline"
          >
            View All Courses →
          </button>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {PUBLIC_COURSES.map((course) => {
            const isCourseUnlocked = verifiedCourseSlugs.includes(course.slug);
            const isCoursePending = !isCourseUnlocked && pendingCourseSlugs.includes(course.slug);
            return (
              <div
                key={course.slug}
                className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm space-y-4"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-md bg-pink-50 px-2.5 py-1 text-[11px] font-extrabold text-pink-700">
                      {course.lessonsCount} Lessons
                    </span>
                    <span className="font-mono text-base font-extrabold text-zinc-950 tabular-nums">
                      {course.pricePKR.toLocaleString('en-US')} PKR
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-zinc-950">{course.title}</h3>
                  <p className="text-sm font-semibold text-pink-700" dir="rtl">{course.urduTitle}</p>
                  <p className="text-xs leading-relaxed text-zinc-600">{course.tagline}</p>
                  <ul className="space-y-1 pt-1 text-xs text-zinc-700">
                    {course.whatYouWillLearn.slice(0, 3).map((pt) => (
                      <li key={pt} className="flex items-start gap-1.5">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-4">
                  {isCourseUnlocked ? (
                    <span className="text-xs font-extrabold text-emerald-700">Verified &amp; Unlocked ✓</span>
                  ) : isCoursePending ? (
                    <span className="text-xs font-extrabold text-amber-700">Pending Owner Verification</span>
                  ) : (
                    <span className="text-[11px] font-semibold text-zinc-500">Opens after owner verification</span>
                  )}

                  <button
                    type="button"
                    onClick={() => navigateTo(`/courses/${course.slug}`)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold text-white ${
                      isCourseUnlocked
                        ? 'bg-emerald-600 hover:bg-emerald-500'
                        : 'bg-pink-600 hover:bg-pink-500'
                    }`}
                  >
                    <span>
                      {isCourseUnlocked
                        ? 'Open Course Lessons'
                        : isCoursePending
                        ? 'View Payment Status'
                        : `Buy Course (${course.pricePKR.toLocaleString('en-US')} PKR)`}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 9. VIP EXECUTIVE PACKAGE (#vip-package — STANDALONE SECTION) */}
      <section id="vip-package" aria-label="VIP Executive Package" className="mx-auto max-w-7xl px-4 sm:px-6 scroll-mt-24 space-y-6">
        <div className="border-b border-zinc-200 pb-4">
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-pink-600">
            Sania SUN AI · Complete VIP Bundle · 5,000 PKR
          </p>
          <h2 className="mt-1 font-editorial text-3xl sm:text-4xl font-bold text-zinc-950">
            VIP Executive Career &amp; Strategy Bundle
          </h2>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-sm">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-4">
              <ul className="space-y-2.5 text-sm text-zinc-700">
                <li>• Custom Professional Resume + CV Auto-Fix Diagnostics</li>
                <li>• Full 10-Question Executive Interview Preparation Kit</li>
                <li>• Complete Access to All 4 Practical Career &amp; Growth Courses</li>
                <li>• Priority Support from SUN AI</li>
              </ul>
              {unlockedServices.vip ? (
                <p className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>VIP Executive Bundle Active</span>
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => openServiceModal('vip')}
                  className="inline-flex items-center gap-2 rounded-xl bg-pink-600 px-6 py-3 text-sm font-extrabold text-white hover:bg-pink-500"
                >
                  <span>Activate VIP Package (5,000 PKR)</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
            <div className="lg:col-span-5">
              <div className="aspect-[4/3] overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100">
                <img src={ASSETS.heroAlt} alt="SUN AI VIP Suite" className="h-full w-full object-cover" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. WORK GALLERY WITH LIGHTBOX */}
      <section id="gallery" aria-label="SUN AI Work Gallery" className="mx-auto max-w-7xl px-4 sm:px-6 scroll-mt-24">
        <div className="mb-8 border-b border-zinc-200 pb-4">
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-pink-600">Portfolio &amp; Craft</p>
          <h2 className="mt-1 font-editorial text-3xl sm:text-4xl font-bold text-zinc-950">
            Work Gallery Showcase
          </h2>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {WORK_GALLERY_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLightboxItem(item)}
              className="group flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white text-left shadow-sm transition-colors hover:border-pink-400"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-zinc-100">
                <img
                  src={item.image}
                  alt={item.title}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <div className="p-4 space-y-1.5">
                <p className="text-[11px] font-bold text-pink-600">{item.category}</p>
                <h3 className="text-sm font-bold text-zinc-950">{item.title}</h3>
                <p className="text-xs text-zinc-500 line-clamp-2">{item.description}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 7. STUDIO VIDEO SHOWCASE (5 REAL MP4 REELS) */}
      <section id="videos" aria-label="Studio Video Showcase" className="mx-auto max-w-7xl px-4 sm:px-6 scroll-mt-24">
        <div className="mb-8 border-b border-zinc-200 pb-4">
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-pink-600">Motion Reels</p>
          <h2 className="mt-1 font-editorial text-3xl sm:text-4xl font-bold text-zinc-950">
            Studio Video Showcase
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {STUDIO_VIDEOS.map((vid) => (
            <div key={vid.id} className="overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-950 text-white shadow-sm">
              <div className="relative aspect-video w-full bg-black">
                <video controls playsInline preload="metadata" poster={vid.poster} className="h-full w-full object-cover">
                  <source src={vid.src} type="video/mp4" />
                </video>
              </div>
              <div className="flex items-center justify-between gap-2 p-4">
                <div>
                  <p className="text-[11px] font-bold text-pink-400">{vid.category}</p>
                  <h3 className="text-sm font-bold text-white">{vid.title}</h3>
                </div>
                <Play className="h-4 w-4 shrink-0 text-zinc-400" />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 11. IN-SITE CONTACT & DIRECT WHATSAPP SUPPORT (#help / #contact) */}
      <section id="help" aria-label="Help and Contact SUN AI" className="mx-auto max-w-7xl px-4 sm:px-6 scroll-mt-24">
        <div id="contact" className="grid gap-8 rounded-3xl bg-zinc-950 p-6 sm:p-10 text-white lg:grid-cols-12 shadow-xl scroll-mt-24">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-pink-400">In-Site &amp; WhatsApp Help</p>
            <h2 className="font-editorial text-3xl font-bold text-white">SUN AI Support Desk</h2>
            <p className="text-sm leading-relaxed text-zinc-300">
              Have a question about an order, delivery, payment proof, or Business File? Write to us directly below and the SUN AI team will reply promptly.
            </p>
            {cleanWaDigits && (
              <a
                href={buildWaLink('Hello SUN AI Team! I need help.')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-500"
              >
                <MessageCircle className="h-4 w-4" />
                <span>WhatsApp Support ({publicPaymentInfo.whatsappNumber})</span>
              </a>
            )}
          </div>

          <div className="lg:col-span-7">
            {ctSent ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-8 text-center">
                <CheckCircle2 className="h-9 w-9 text-emerald-400" />
                <h3 className="mt-3 text-lg font-bold text-white">Inquiry Received</h3>
                <p className="mt-1 text-xs text-zinc-300">Thank you! Your message has been saved inside SUN AI.</p>
                <button
                  type="button"
                  onClick={() => setCtSent(false)}
                  className="mt-4 rounded-xl border border-white/15 px-4 py-2 text-xs font-bold text-white hover:border-pink-400"
                >
                  Send Another Inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSendContact(e)} className="grid gap-3.5 sm:grid-cols-2">
                <input
                  required
                  value={ctName}
                  onChange={(e) => setCtName(e.target.value)}
                  placeholder="Your Name *"
                  className="rounded-xl border border-white/15 bg-zinc-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-pink-500"
                />
                <input
                  required
                  value={ctEmail}
                  onChange={(e) => setCtEmail(e.target.value)}
                  placeholder="Phone Number or Email *"
                  className="rounded-xl border border-white/15 bg-zinc-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-pink-500"
                />
                <input
                  value={ctSubject}
                  onChange={(e) => setCtSubject(e.target.value)}
                  placeholder="Subject"
                  className="sm:col-span-2 rounded-xl border border-white/15 bg-zinc-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-pink-500"
                />
                <textarea
                  required
                  rows={3}
                  value={ctMessage}
                  onChange={(e) => setCtMessage(e.target.value)}
                  placeholder="Write your message *"
                  className="sm:col-span-2 rounded-xl border border-white/15 bg-zinc-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-pink-500"
                />
                <button
                  type="submit"
                  disabled={ctBusy}
                  className="sm:col-span-2 inline-flex items-center justify-center gap-2 rounded-xl bg-pink-600 px-5 py-3 text-sm font-extrabold text-white hover:bg-pink-500 disabled:opacity-50"
                >
                  <Mail className="h-4 w-4" />
                  <span>{ctBusy ? 'Sending...' : 'Send Message'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* SHOPPING CART DRAWER MODAL */}
      {cartOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Shopping Cart"
          className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
          onClick={() => setCartOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-md flex-col justify-between bg-white p-6 text-zinc-950 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5 text-pink-600" />
                <h3 className="text-lg font-bold text-zinc-950">Your Cart ({cartCount})</h3>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Close cart"
                className="rounded-lg border border-zinc-200 p-1.5 text-zinc-500 hover:text-zinc-950"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-3">
              {cartItems.length === 0 ? (
                <div className="py-16 text-center space-y-2">
                  <ShoppingCart className="mx-auto h-10 w-10 text-zinc-300" />
                  <p className="text-sm font-semibold text-zinc-600">Your cart is empty.</p>
                  <p className="text-xs text-zinc-500">Click Add to Cart on any product to start.</p>
                </div>
              ) : (
                cartItems.map((item) => (
                  <div
                    key={item.product.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-zinc-950">{item.product.title}</p>
                      <p className="font-mono text-xs font-bold text-pink-600">
                        Rs {Number(item.product.price || 0).toLocaleString('en-US')} × {item.quantity}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.product.id, -1)}
                        aria-label="Decrease quantity"
                        className="rounded-lg border border-zinc-300 bg-white p-1 text-zinc-700 hover:border-pink-500"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center font-mono text-xs font-bold">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.product.id, 1)}
                        aria-label="Increase quantity"
                        className="rounded-lg border border-zinc-300 bg-white p-1 text-zinc-700 hover:border-pink-500"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.product.id)}
                        aria-label="Remove item"
                        className="rounded-lg border border-rose-200 bg-rose-50 p-1 text-rose-600 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cartItems.length > 0 && (
              <div className="border-t border-zinc-200 pt-4 space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-zinc-600">Subtotal ({cartCount} items)</span>
                  <span className="font-mono text-base font-extrabold text-pink-600">
                    Rs {cartSubtotal.toLocaleString('en-US')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={openCartCheckout}
                  className="w-full rounded-xl bg-pink-600 px-5 py-3 text-sm font-extrabold text-white hover:bg-pink-500"
                >
                  Proceed to Checkout
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PRODUCT & CART CHECKOUT MODAL (COD / JAZZCASH / EASYPAISA / BANK + PROOF SCREENSHOT + WHATSAPP) */}
      {(selectedProduct || (checkingOutCart && cartItems.length > 0)) && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="checkout-product-title"
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm"
          onClick={closeBuyModal}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-pink-200 bg-white p-6 text-zinc-950 shadow-2xl my-8"
          >
            <div className="flex items-start justify-between gap-3 border-b border-zinc-100 pb-4">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-widest text-pink-600">SUN AI Checkout</p>
                <h3 id="checkout-product-title" className="mt-1 text-lg font-bold text-zinc-950">
                  {checkingOutCart
                    ? `Cart Checkout (${cartCount} item${cartCount > 1 ? 's' : ''})`
                    : selectedProduct?.title}
                </h3>
                <p className="mt-0.5 font-mono text-sm font-extrabold text-pink-600 tabular-nums">
                  {checkingOutCart
                    ? `Rs ${cartSubtotal.toLocaleString('en-US')}`
                    : selectedProduct?.priceText || `Rs ${selectedUnit.toLocaleString('en-US')}`}{' '}
                  · <span className="text-emerald-700 font-sans text-xs">SUN AI Verified Order</span>
                </p>
              </div>
              <button
                type="button"
                onClick={closeBuyModal}
                aria-label="Close checkout"
                className="rounded-lg border border-zinc-200 p-1.5 text-zinc-500 hover:text-zinc-950"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {orderReceipt ? (
              <div className="py-6 text-center space-y-4">
                <CheckCircle2 className="mx-auto h-11 w-11 text-emerald-600" />
                <h4 className="text-xl font-bold text-zinc-950">Order Received!</h4>
                <p className="text-sm text-zinc-600">
                  Order ID <span className="font-mono font-bold text-pink-600">{orderReceipt.id}</span> for{' '}
                  <strong className="text-zinc-950">{orderReceipt.title}</strong> ({orderReceipt.totalText} ·{' '}
                  {orderReceipt.paymentMethod}) has been confirmed.
                </p>
                <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      const firstId = orderReceipt.id.split(',')[0].trim();
                      closeBuyModal();
                      if (isUnlocked && !isAuthenticatedOwner) {
                        navigateTo('/account');
                      } else {
                        setTrackOrderId(firstId);
                        setTrackPhone(buyerContact);
                        setTrackError('');
                        setTrackedOrder(null);
                        setTrackOpen(true);
                      }
                    }}
                    className="rounded-xl bg-zinc-950 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-pink-600"
                  >
                    Track My Order
                  </button>
                  <button
                    type="button"
                    onClick={closeBuyModal}
                    className="rounded-xl bg-pink-600 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-pink-500"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={(e) => void handleConfirmProductOrder(e)} className="mt-4 space-y-3">
                {checkingOutCart ? (
                  <div className="max-h-28 overflow-y-auto rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs space-y-1">
                    {cartItems.map((c) => (
                      <div key={c.product.id} className="flex items-center justify-between gap-2">
                        <span className="truncate font-semibold text-zinc-800">
                          {c.product.title} × {c.quantity}
                        </span>
                        <span className="font-mono font-bold text-zinc-950">
                          Rs {(Number(c.product.price || 0) * c.quantity).toLocaleString('en-US')}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-sm">
                    <span className="font-semibold text-zinc-700">Quantity</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="h-7 w-7 rounded-lg border border-zinc-300 bg-white font-bold text-zinc-900"
                      >
                        -
                      </button>
                      <span className="w-6 text-center font-mono font-bold tabular-nums">{quantity}</span>
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                        className="h-7 w-7 rounded-lg border border-zinc-300 bg-white font-bold text-zinc-900"
                      >
                        +
                      </button>
                    </div>
                  </div>
                )}

                {/* Payment Method Tabs */}
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1.5">Select Payment Method *</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px] font-bold">
                    {(['Cash on Delivery', 'JazzCash', 'Easypaisa', 'Bank Transfer'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPaymentMethod(m)}
                        className={`rounded-xl border px-2 py-2 text-center transition-colors ${
                          paymentMethod === m
                            ? 'border-pink-600 bg-pink-600 text-white'
                            : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-pink-300'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Prepaid Instructions + Screenshot Upload + WhatsApp Proof */}
                {paymentMethod !== 'Cash on Delivery' && (
                  <div className="rounded-xl border border-pink-200 bg-pink-50 p-3.5 space-y-2.5 text-xs">
                    <p className="font-extrabold text-pink-800">
                      Send Payment on this Number and Send Screenshot on WhatsApp:
                    </p>
                    {paymentMethod === 'JazzCash' && (
                      <p className="font-mono font-bold text-zinc-950">
                        JazzCash:{' '}
                        {publicPaymentInfo.hasJazzCash
                          ? `${publicPaymentInfo.jazzCashNumber} (${publicPaymentInfo.jazzCashAccountName || 'SUN AI'})`
                          : 'Use Cash on Delivery or contact SUN AI Support for current JazzCash account'}
                      </p>
                    )}
                    {paymentMethod === 'Easypaisa' && (
                      <p className="font-mono font-bold text-zinc-950">
                        Easypaisa:{' '}
                        {publicPaymentInfo.hasEasypaisa
                          ? `${publicPaymentInfo.easypaisaNumber} (${publicPaymentInfo.easypaisaAccountName || 'SUN AI'})`
                          : 'Use Cash on Delivery or contact SUN AI Support for current Easypaisa account'}
                      </p>
                    )}
                    {paymentMethod === 'Bank Transfer' && (
                      <p className="font-mono font-bold text-zinc-950">
                        Bank Account:{' '}
                        {publicPaymentInfo.hasBank
                          ? `${publicPaymentInfo.bankName ? `${publicPaymentInfo.bankName} — ` : ''}${publicPaymentInfo.bankAccountNumber} (${publicPaymentInfo.bankAccountTitle || 'SUN AI'})`
                          : 'Use Cash on Delivery, JazzCash, Easypaisa, or message WhatsApp Support for current Bank IBAN'}
                      </p>
                    )}

                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        value={transactionId}
                        onChange={(e) => setTransactionId(e.target.value)}
                        placeholder="Transaction ID (Optional if screenshot uploaded)"
                        className="rounded-lg border border-pink-200 bg-white px-3 py-2 text-xs text-zinc-950 outline-none focus:border-pink-500"
                      />
                      <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-pink-300 bg-white px-3 py-2 text-xs font-bold text-pink-700 hover:bg-pink-100">
                        <ImagePlus className="h-3.5 w-3.5" />
                        <span>{paymentProofImage ? 'Screenshot Attached ✓' : 'Upload Payment Screenshot'}</span>
                        <input type="file" accept="image/*" onChange={handlePickPaymentProof} className="hidden" />
                      </label>
                    </div>

                    {paymentProofImage && (
                      <img
                        src={paymentProofImage}
                        alt="Payment Proof Preview"
                        className="h-20 w-auto rounded-lg border border-pink-300 object-cover"
                      />
                    )}

                    {cleanWaDigits && (
                      <a
                        href={buildWaLink(
                          `Hello SUN AI! I have completed the ${paymentMethod} payment for "${checkingOutCart ? `${cartCount} Cart Items` : selectedProduct?.title || 'Order'}" (${selectedMethodCurrencyText(activeCheckoutCurrency, selectedNet)}). Attaching payment screenshot.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>Send Screenshot on WhatsApp ({publicPaymentInfo.whatsappNumber})</span>
                      </a>
                    )}
                  </div>
                )}

                <input
                  required
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="Full Name *"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    required
                    value={buyerContact}
                    onChange={(e) => setBuyerContact(e.target.value)}
                    placeholder="Phone Number *"
                    className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
                  />
                  <input
                    required
                    value={buyerCity}
                    onChange={(e) => setBuyerCity(e.target.value)}
                    placeholder="City *"
                    className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
                  />
                </div>
                <input
                  required
                  value={buyerAddress}
                  onChange={(e) => setBuyerAddress(e.target.value)}
                  placeholder="Complete Delivery Address *"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
                />

                <input
                  value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                  placeholder="Referral Discount Code (Use SUNAI5 for 5% OFF)"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 font-mono text-xs text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
                />

                {orderError && (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                    {orderError}
                  </p>
                )}

                <div className="flex items-center justify-between border-t border-zinc-100 pt-3 text-sm">
                  <span className="font-semibold text-zinc-600">
                    Total ({paymentMethod}) {hasRefDiscount ? '· 5% OFF Applied!' : ''}
                  </span>
                  <span className="font-mono font-extrabold text-pink-600 tabular-nums">
                    {activeCheckoutCurrency === 'USD' ? '$' : 'Rs '}
                    {selectedNet.toLocaleString('en-US')}
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={submittingOrder}
                  className="w-full min-h-[44px] rounded-xl bg-pink-600 px-5 py-3 text-sm font-extrabold text-white hover:bg-pink-500 disabled:opacity-50"
                >
                  {submittingOrder ? 'Placing Order...' : 'Confirm Order Now'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* JOB DETAILS MODAL */}
      {viewingJob && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setViewingJob(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-pink-200 bg-white p-6 text-zinc-950 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3 border-b border-zinc-100 pb-4">
              <div>
                <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                  {(viewingJob.jobTags && viewingJob.jobTags.length > 0
                    ? viewingJob.jobTags
                    : [viewingJob.workModeTag || (/remote|online|work from home/i.test(`${viewingJob.type} ${viewingJob.cityTag}`) ? '100% Online' : 'Office Job')]
                  ).map((tag) => (
                    <span
                      key={tag}
                      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-extrabold tracking-wide ${
                        tag === '100% Online'
                          ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                          : tag === 'Pakistan - High Payment'
                          ? 'border border-pink-200 bg-pink-50 text-pink-700'
                          : 'border border-zinc-200 bg-zinc-100 text-zinc-700'
                      }`}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
                <p className="text-xs font-extrabold uppercase tracking-widest text-pink-600">
                  {viewingJob.country || viewingJob.cityTag} · {viewingJob.type}
                </p>
                <h3 className="mt-1 text-xl font-bold text-zinc-950">{viewingJob.title}</h3>
                <p className="mt-0.5 text-sm font-semibold text-zinc-700">{viewingJob.company}</p>
              </div>
              <button
                type="button"
                onClick={() => setViewingJob(null)}
                aria-label="Close job details"
                className="rounded-lg border border-zinc-200 p-1.5 text-zinc-500 hover:text-zinc-950"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-xs">
              <div>
                <p className="font-semibold text-zinc-500">Salary Package</p>
                <p className="mt-0.5 font-mono text-sm font-extrabold text-emerald-700">{viewingJob.salary}</p>
              </div>
              <div>
                <p className="font-semibold text-zinc-500">Published Date</p>
                <p className="mt-0.5 font-mono text-sm font-bold text-zinc-900">
                  {(viewingJob.publishedAt || viewingJob.createdAt || '').slice(0, 10) || 'Recent'}
                </p>
              </div>
              <div>
                <p className="font-semibold text-zinc-500">Location</p>
                <p className="mt-0.5 font-bold text-zinc-900">
                  {viewingJob.cityTag ? `${viewingJob.cityTag}, ` : ''}
                  {viewingJob.country}
                </p>
              </div>
              <div>
                <p className="font-semibold text-zinc-500">Work Type / Deadline</p>
                <p className="mt-0.5 font-bold text-zinc-900">
                  {viewingJob.type} {viewingJob.lastDate ? `· Till ${viewingJob.lastDate}` : ''}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-zinc-700">Job Description</p>
              <p className="max-h-52 overflow-y-auto whitespace-pre-line rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-sm leading-relaxed text-zinc-700">
                {viewingJob.description ||
                  `Direct hiring opening for ${viewingJob.title} at ${viewingJob.company}. Verified international placement with transparent onboarding.`}
              </p>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
              {viewingJob.applyUrl
                ? 'Submit your details to SUN AI or open the employer application link directly below.'
                : 'Application is saved in SUN AI so our team can follow up with you. No external employer URL was included on this listing.'}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-pink-200 bg-pink-50 px-3.5 py-2.5 text-xs">
              <span className="font-semibold text-zinc-800">
                Want to clear this interview easily? Prepare with SUN AI Career Courses.
              </span>
              <button
                type="button"
                onClick={() => {
                  setViewingJob(null);
                  navigateTo('/courses');
                }}
                className="inline-flex items-center gap-1 font-extrabold text-pink-700 hover:underline"
              >
                <GraduationCap className="h-3.5 w-3.5" />
                <span>Open Courses</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setViewingJob(null)}
                className="rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-xs font-bold text-zinc-800 hover:bg-zinc-50"
              >
                Close
              </button>
              {viewingJob.applyUrl && (
                <a
                  href={viewingJob.applyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-950 bg-white px-4 py-2.5 text-xs font-extrabold text-zinc-950 hover:border-pink-600 hover:text-pink-600"
                >
                  <span>Company Link</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  const selected = viewingJob;
                  setViewingJob(null);
                  openApplyModal(selected);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-pink-600 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-pink-500"
              >
                <span>Apply Now</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* APPLY FOR JOB MODAL */}
      {applyingJob && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => !appBusy && setApplyingJob(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-pink-200 bg-white p-6 text-zinc-950 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-zinc-100 pb-4">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-widest text-pink-600">SUN AI Job Apply</p>
                <h3 className="mt-1 text-lg font-bold text-zinc-950">{applyingJob.title}</h3>
                <p className="text-xs text-zinc-600">
                  {applyingJob.company} · {applyingJob.country || applyingJob.cityTag} · {applyingJob.type} ·{' '}
                  <strong className="font-mono text-emerald-700">{applyingJob.salary}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => !appBusy && setApplyingJob(null)}
                aria-label="Close job apply modal"
                className="rounded-lg border border-zinc-200 p-1.5 text-zinc-500 hover:text-zinc-950"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {appSuccessId ? (
              <div className="py-6 text-center space-y-3">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
                <h4 className="text-lg font-bold text-zinc-950">Application Received!</h4>
                <p className="text-xs text-zinc-600">
                  Reference <span className="font-mono font-bold text-pink-600">{appSuccessId}</span> · Track live status
                  inside My Jobs Applied.
                </p>
                <div className="flex justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setApplyingJob(null);
                      navigateTo(isUnlocked && !isAuthenticatedOwner ? '/account' : '/auth');
                    }}
                    className="rounded-xl bg-zinc-950 px-4 py-2 text-xs font-bold text-white hover:bg-pink-600"
                  >
                    Track My Jobs
                  </button>
                  <button
                    type="button"
                    onClick={() => setApplyingJob(null)}
                    className="rounded-xl bg-pink-600 px-4 py-2 text-xs font-bold text-white hover:bg-pink-500"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmitJobApplication(e)} className="mt-4 space-y-3">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-semibold text-emerald-900">
                  Direct Verified Placement · Free to apply — after joining, NO extra fee or money will ever be asked from your salary.
                </div>
                {applyingJob.description && (
                  <p className="rounded-xl bg-zinc-50 p-3 text-xs text-zinc-600">{applyingJob.description}</p>
                )}
                <input
                  required
                  value={appName}
                  onChange={(e) => setAppName(e.target.value)}
                  placeholder="Your Full Name *"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
                />
                <input
                  required
                  type="tel"
                  value={appPhone}
                  onChange={(e) => setAppPhone(e.target.value)}
                  placeholder="Mobile / WhatsApp Number *"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
                />
                <textarea
                  rows={2}
                  value={appNote}
                  onChange={(e) => setAppNote(e.target.value)}
                  placeholder="Short note / experience (Optional)"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
                />
                <button
                  type="submit"
                  disabled={appBusy}
                  className="w-full rounded-xl bg-pink-600 px-5 py-3 text-sm font-extrabold text-white hover:bg-pink-500 disabled:opacity-50"
                >
                  {appBusy ? 'Submitting Application...' : 'Submit Application'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* PAID SERVICE ORDER MODAL (CASH ON DELIVERY / JAZZCASH / EASYPAISA + TRACK ORDER) */}
      {svcModalKind && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => !svcBusy && setSvcModalKind(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-pink-200 bg-white p-6 text-zinc-950 shadow-2xl my-8"
          >
            <div className="flex items-start justify-between gap-3 border-b border-zinc-100 pb-4">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-widest text-pink-600">SUN AI Order &amp; Checkout</p>
                <h3 className="mt-1 text-lg font-bold text-zinc-950">{SERVICE_CONFIG[svcModalKind].title}</h3>
                <p className="mt-1 font-mono text-sm font-extrabold text-pink-600 tabular-nums">
                  {SERVICE_CONFIG[svcModalKind].price.toLocaleString('en-US')} PKR
                </p>
              </div>
              <button
                type="button"
                onClick={() => !svcBusy && setSvcModalKind(null)}
                className="rounded-lg border border-zinc-200 p-1.5 text-zinc-500 hover:text-zinc-950"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {svcReceipt ? (
              <div className="py-6 text-center space-y-4">
                <CheckCircle2 className="mx-auto h-11 w-11 text-amber-500" />
                <h4 className="text-xl font-bold text-zinc-950">Payment Pending Verification</h4>
                <p className="text-sm text-zinc-600">
                  Order ID <span className="font-mono font-bold text-pink-600">{svcReceipt.id}</span> for{' '}
                  <strong className="text-zinc-950">{svcReceipt.title}</strong> ({svcReceipt.totalText} ·{' '}
                  {svcReceipt.paymentMethod}) has been saved as <strong className="text-amber-700">Pending Proof</strong>. Your payment is pending, owner will verify soon.
                </p>
                <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      const savedId = svcReceipt.id;
                      setSvcModalKind(null);
                      setSvcReceipt(null);
                      setTrackOrderId(savedId);
                      setTrackPhone(svcContact);
                      setTrackError('');
                      setTrackedOrder(null);
                      setTrackOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-pink-600"
                  >
                    <Truck className="h-3.5 w-3.5" />
                    <span>Track My Order</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSvcModalKind(null);
                      setSvcReceipt(null);
                    }}
                    className="rounded-xl bg-pink-600 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-pink-500"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={(e) => void handleConfirmServiceOrder(e)} className="mt-4 space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1.5">Select Payment Method (Unlocks After Owner Verifies TID) *</label>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px] font-bold">
                    {(['JazzCash', 'Easypaisa'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setSvcPaymentMethod(m);
                          void refreshPublicPaymentInfo();
                        }}
                        className={`rounded-xl border px-2 py-2 text-center transition-colors ${
                          svcPaymentMethod === m
                            ? 'border-pink-600 bg-pink-600 text-white'
                            : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-pink-300'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-pink-200 bg-pink-50 p-3.5 space-y-2 text-xs">
                  <p className="font-extrabold text-pink-800">
                    Send {SERVICE_CONFIG[svcModalKind].price.toLocaleString('en-US')} PKR via {svcPaymentMethod}:
                  </p>
                  {svcPaymentMethod === 'JazzCash' && (
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono font-bold text-zinc-950">
                      <span>
                        JazzCash:{' '}
                        {publicPaymentInfo.hasJazzCash
                          ? `${publicPaymentInfo.jazzCashNumber}${publicPaymentInfo.jazzCashAccountName ? ` (${publicPaymentInfo.jazzCashAccountName})` : ''}`
                          : 'Contact SUN AI Support for active JazzCash number'}
                      </span>
                      {publicPaymentInfo.hasJazzCash && (
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(publicPaymentInfo.jazzCashNumber);
                            notify('JazzCash number copied!', 'success');
                          }}
                          className="rounded-md border border-pink-300 bg-white px-2 py-0.5 text-[11px] font-bold text-pink-700 hover:bg-pink-100"
                        >
                          Copy Number
                        </button>
                      )}
                    </div>
                  )}
                  {svcPaymentMethod === 'Easypaisa' && (
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono font-bold text-zinc-950">
                      <span>
                        Easypaisa:{' '}
                        {publicPaymentInfo.hasEasypaisa
                          ? `${publicPaymentInfo.easypaisaNumber}${publicPaymentInfo.easypaisaAccountName ? ` (${publicPaymentInfo.easypaisaAccountName})` : ''}`
                          : 'Contact SUN AI Support for active Easypaisa number'}
                      </span>
                      {publicPaymentInfo.hasEasypaisa && (
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(publicPaymentInfo.easypaisaNumber);
                            notify('Easypaisa number copied!', 'success');
                          }}
                          className="rounded-md border border-pink-300 bg-white px-2 py-0.5 text-[11px] font-bold text-pink-700 hover:bg-pink-100"
                        >
                          Copy Number
                        </button>
                      )}
                    </div>
                  )}
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      value={svcTxnId}
                      onChange={(e) => setSvcTxnId(e.target.value)}
                      placeholder="Transaction ID (TID)"
                      className="rounded-lg border border-pink-200 bg-white px-3 py-2 text-xs text-zinc-950 outline-none focus:border-pink-500"
                    />
                    <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-pink-300 bg-white px-3 py-2 text-xs font-bold text-pink-700 hover:bg-pink-100">
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>{svcProofImage ? 'Screenshot ✓' : 'Upload Proof'}</span>
                      <input type="file" accept="image/*" onChange={handlePickSvcProof} className="hidden" />
                    </label>
                  </div>
                  {cleanWaDigits && (
                    <a
                      href={buildWaLink(
                        `Hello SUN AI! I have paid ${SERVICE_CONFIG[svcModalKind].price} PKR via ${svcPaymentMethod} for "${SERVICE_CONFIG[svcModalKind].title}".`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>Send Screenshot on WhatsApp ({publicPaymentInfo.whatsappNumber})</span>
                    </a>
                  )}
                </div>

                <input
                  required
                  value={svcName}
                  onChange={(e) => setSvcName(e.target.value)}
                  placeholder="Full Name *"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    required
                    value={svcContact}
                    onChange={(e) => setSvcContact(e.target.value)}
                    placeholder="Phone Number *"
                    className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500"
                  />
                  <input
                    required
                    value={svcCity}
                    onChange={(e) => setSvcCity(e.target.value)}
                    placeholder="City *"
                    className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={svcBusy}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-pink-600 px-5 py-3 text-sm font-extrabold text-white hover:bg-pink-500 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  <span>
                    {svcBusy
                      ? 'Saving Order...'
                      : `Submit ${svcPaymentMethod} Payment`}
                  </span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* PUBLIC ORDER & COURIER TRACKING MODAL */}
      {trackOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setTrackOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-pink-200 bg-white p-6 text-zinc-950 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3 border-b border-zinc-100 pb-3">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-widest text-pink-600">
                  SUN AI Parcel &amp; Payment Status
                </p>
                <h3 className="mt-1 text-lg font-bold text-zinc-950">Track Your Order</h3>
              </div>
              <button
                type="button"
                aria-label="Close order tracker"
                onClick={() => setTrackOpen(false)}
                className="rounded-lg border border-zinc-200 p-1.5 text-zinc-500 hover:text-zinc-950"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleLookupTrackedOrder(e)} className="space-y-3">
              <input
                required
                value={trackOrderId}
                onChange={(e) => setTrackOrderId(e.target.value)}
                placeholder="Order ID (e.g. ORD...) *"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 font-mono text-xs text-zinc-950 outline-none focus:border-pink-500"
              />
              <input
                required
                value={trackPhone}
                onChange={(e) => setTrackPhone(e.target.value)}
                placeholder="Phone Number Used in Order *"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500"
              />
              {trackError && (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  {trackError}
                </p>
              )}
              <button
                type="submit"
                disabled={trackBusy}
                className="w-full rounded-xl bg-pink-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-pink-500 disabled:opacity-50"
              >
                {trackBusy ? 'Checking Status...' : 'Check Order & Courier Status'}
              </button>
            </form>

            {trackedOrder && (
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono font-bold text-pink-600">{trackedOrder.id}</p>
                    <p className="font-bold text-zinc-950">{trackedOrder.title}</p>
                    <p className="text-zinc-500">
                      {trackedOrder.buyerCity} · {trackedOrder.paymentMethod}
                    </p>
                  </div>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                      trackedOrder.status === 'Rejected'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {trackedOrder.status === 'Rejected' ? 'Rejected' : trackedOrder.trackingStatus}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 border-t border-zinc-200 pt-2">
                  <div>
                    <p className="text-[10px] font-semibold text-zinc-500">Courier Service</p>
                    <p className="font-bold text-zinc-900">
                      {trackedOrder.courierName || 'Dispatch Pending'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold text-zinc-500">Tracking Number</p>
                    <p className="font-mono font-bold text-zinc-900">
                      {trackedOrder.trackingNumber || 'Will update on dispatch'}
                    </p>
                  </div>
                </div>
                <p className="text-[11px] font-semibold text-zinc-700">
                  Payment Status:{' '}
                  <span
                    className={
                      trackedOrder.status === 'Rejected'
                        ? 'text-rose-700'
                        : trackedOrder.paymentVerified
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                    }
                  >
                    {trackedOrder.status === 'Rejected'
                      ? 'Payment Rejected by SUN AI Owner'
                      : trackedOrder.paymentVerified
                      ? 'Verified by SUN AI Owner ✓'
                      : trackedOrder.paymentMethod === 'Cash on Delivery'
                      ? 'Pay Cash to Rider on Delivery'
                      : 'Pending Owner TID / SMS Verification'}
                  </span>
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* WORK GALLERY LIGHTBOX */}
      {lightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxItem(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-pink-400/40 bg-zinc-950 text-white shadow-2xl"
          >
            <button
              type="button"
              aria-label="Close lightbox"
              onClick={() => setLightboxItem(null)}
              className="absolute top-3 right-3 z-10 rounded-full bg-black/75 p-2 text-white hover:bg-black"
            >
              <X className="h-4 w-4" />
            </button>
            <img src={lightboxItem.image} alt={lightboxItem.title} className="max-h-[70vh] w-full object-cover" />
            <div className="p-5">
              <p className="text-xs font-bold text-pink-400">{lightboxItem.category}</p>
              <h3 className="mt-1 text-lg font-bold text-white">{lightboxItem.title}</h3>
              <p className="mt-1 text-xs text-zinc-300">{lightboxItem.description}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

function selectedMethodCurrencyText(currency: string | undefined, amount: number): string {
  return `${currency === 'USD' ? '$' : 'Rs '}${amount.toLocaleString('en-US')}`;
}
