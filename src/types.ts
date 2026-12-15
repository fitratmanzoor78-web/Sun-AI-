export type AccessRole = 'owner' | 'customer';
export type AccessLevel = 'BIG_ABC' | 'SMALL_ABC';

export interface ShopProductItem {
  id: string;
  title: string;
  category?: string;
  price: number;
  priceText: string;
  currency: string;
  image: string;
  description?: string;
  deliveryTime?: string;
  rating?: number;
  reviewCount?: number;
  bestSeller?: boolean;
  active?: boolean;
  createdAt?: string;
}

export interface OwnerProfileFields {
  ownerName: string;
  ownerEmail?: string;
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

export interface PublicPaymentInfo {
  hasJazzCash: boolean;
  jazzCashNumber: string;
  jazzCashAccountName: string;
  hasEasypaisa: boolean;
  easypaisaNumber: string;
  easypaisaAccountName: string;
  hasBank: boolean;
  bankName: string;
  bankAccountTitle: string;
  bankAccountNumber: string;
  whatsappNumber: string;
  bitlyShareUrl: string;
}

export interface CustomerCredentialSummary {
  id: string;
  nickname: string;
  phone?: string;
  referralCode?: string;
  createdAt: string;
  lastLoginAt: string;
}

export interface OwnerApiKeyItem {
  id: string;
  label: string;
  prefix: string;
  createdAt: string;
  lastUsedAt?: string;
  active: boolean;
  plaintextKey?: string;
}

export interface StagedOwnerJob {
  id: string;
  title: string;
  company: string;
  country: string;
  cityTag: string;
  salary: string;
  salaryNumericPKR?: number;
  type: string;
  workModeTag?: '100% Online' | 'Office Job';
  jobTags?: string[];
  category: string;
  lastDate?: string;
  publishedAt?: string;
  applyUrl?: string;
  description?: string;
  link: string;
  createdAt: string;
  active: boolean;
}

export interface JobApplicationRecord {
  id: string;
  jobId: string;
  jobTitle: string;
  company: string;
  city: string;
  salary: string;
  commission15PKR?: number;
  applicantName: string;
  applicantPhone: string;
  customerId?: string;
  note?: string;
  status: 'Applied' | 'Under Review' | 'Selected';
  createdAt: string;
  updatedAt?: string;
}

export interface StagedOwnerProduct {
  id: string;
  title: string;
  brand: string;
  country: string;
  currency: string;
  category: string;
  basePrice?: number;
  price: number;
  profit15?: number;
  priceText: string;
  image: string;
  description?: string;
  deliveryTime?: string;
  rating?: number;
  reviewCount?: number;
  bestSeller?: boolean;
  url: string;
  createdAt: string;
  active: boolean;
}

export type OrderTrackingStage = 'Order Confirmed' | 'Packed' | 'Shipped' | 'Delivered';

export interface ServiceOrderItem {
  id: string;
  kind: 'shop_product' | 'business_file' | 'resume' | 'interview' | 'course' | 'vip';
  itemSlug?: string;
  title: string;
  buyerName: string;
  buyerContact: string;
  buyerCity: string;
  buyerCountry: string;
  customerId?: string;
  baseAmount?: number;
  price: number;
  currency: 'PKR' | 'USD' | string;
  ownerProfit: number;
  profit15Amount?: number;
  paymentMethod: string;
  transactionId: string;
  paymentProofImage?: string;
  whatsappConfirmed?: boolean;
  referralCodeUsed?: string;
  discountApplied?: number;
  status: 'Paid' | 'Pending Proof' | 'In progress' | 'Completed' | 'Rejected';
  trackingStatus?: OrderTrackingStage;
  courierName?: string;
  trackingNumber?: string;
  paymentVerified?: boolean;
  details?: string;
  createdAt: string;
}

export interface SaniaChatRecord {
  id: string;
  visitorId: string;
  sender: 'visitor' | 'sania' | 'owner';
  roleMode: 'visitor' | 'owner';
  text: string;
  createdAt: string;
}

export interface ContactMessageItem {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
}

export interface OwnerEscalatedQuestion {
  id: string;
  visitorId: string;
  visitorName: string;
  customerEmail?: string;
  question: string;
  status: 'Pending Owner Reply' | 'Resolved';
  ownerReply?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface DailyStreakInfo {
  currentStreak: number;
  longestStreak: number;
  lastVisitDate: string;
  totalVisits: number;
  statusToday: 'new' | 'incremented' | 'same_day' | 'broken_restarted';
}

export interface DailyGrowthIdea {
  date: string;
  idea: string;
  createdAt: string;
}

export interface ClientLeadRecord {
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

export interface SaniaWorkTaskRun {
  taskName: string;
  status: 'Active' | 'Action Needed' | 'Completed';
  detail: string;
}

export interface DailySiteAnalyticsView {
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

export interface DailyReportEntry {
  date: string;
  generatedAt: string;
  aiBrainActive: boolean;
  visitorsTodayCount: number;
  visitorMessagesTodayCount: number;
  leadsCapturedTodayCount: number;
  todayOrdersCount: number;
  todayJobsAppliedCount?: number;
  todayJobsAddedCount?: number;
  todayProductsAddedCount?: number;
  todayProfitRs: number;
  todayProfitUsd: number;
  today15PercentProfitRs?: number;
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

export interface GalleryWorkItem {
  id: string;
  title: string;
  category: string;
  description: string;
  image: string;
}

export interface StudioVideoItem {
  id: string;
  title: string;
  category: string;
  src: string;
  poster: string;
}

export interface OwnerProfitLedgerEntry {
  id: string;
  sourceType: 'order' | 'job_application';
  referenceId: string;
  title: string;
  customerName: string;
  grossAmountPKR: number;
  baseAmountPKR: number;
  profit15PKR: number;
  profit15USD: number;
  currency: string;
  paymentMethod: string;
  date: string;
  createdAt: string;
}

export interface DailyIncomeBucket {
  date: string;
  salesCount: number;
  jobApplicationsCount: number;
  grossSalesPKR: number;
  productProfit15PKR: number;
  jobProfit15PKR: number;
  profit15PKR: number;
  profit15USD: number;
}

export interface OwnerProfitVault {
  updatedAt: string;
  totalSalesCount: number;
  totalJobApplicationsCount: number;
  totalGrossSalesPKR: number;
  totalGrossSalesUSD: number;
  totalProfit15PKR: number;
  totalProfit15USD: number;
  productProfit15PKR: number;
  productProfit15USD: number;
  jobProfit15PKR: number;
  jobProfit15USD: number;
  todayDate: string;
  todaySalesCount: number;
  todayJobApplicationsCount: number;
  todayIncomePKR: number;
  todayIncomeUSD: number;
  todayProductProfit15PKR: number;
  todayJobProfit15PKR: number;
  today15ProfitPKR: number;
  today15ProfitUSD: number;
  dailyBreakdown: DailyIncomeBucket[];
  recentEntries: OwnerProfitLedgerEntry[];
}

export interface SunaiProfitWalletSummary {
  id: 'summary';
  totalOrdersCount: number;
  totalGrossPKR: number;
  total15ProfitPKR: number;
  todayDate: string;
  todayOrdersCount: number;
  todayGrossPKR: number;
  today15ProfitPKR: number;
  lastOrderId: string;
  lastOrderTitle: string;
  updatedAt?: string;
}

export interface SunaiDailyReportRecord {
  id: string;
  date: string;
  visitorsToday: number;
  todayOrdersCount: number;
  todayJobsAppliedCount: number;
  todayGrossPKR: number;
  today15ProfitPKR: number;
  allTime15ProfitPKR: number;
  summaryText: string;
  updatedAt?: string;
}

