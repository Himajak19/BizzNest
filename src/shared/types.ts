export type TransactionType = 'income' | 'expense';
export type PaymentMethod = 'Cash' | 'UPI' | 'Bank Transfer' | 'Card' | 'Other';
export type EntryStatus = 'settled' | 'unpaid_invoice' | 'loan' | 'transfer';
export type PlanCode = 'FREE' | 'BASIC' | 'PRO';
export type DatePreset = 'today' | 'last_7_days' | 'this_month' | 'last_month' | 'this_year' | 'custom';
export type ReportType = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';

export const BUSINESS_TYPES = [
  'Grocery Store',
  'Retail Shop',
  'Clothing Boutique',
  'Salon & Spa',
  'Small Restaurant & Cafe',
  'Freelancer / Consultant',
  'Home-based Business',
  'Pharmacy & Medical',
  'Electronics & Mobile',
  'Other',
] as const;

export const PAYMENT_METHODS: PaymentMethod[] = [
  'UPI',
  'Cash',
  'Bank Transfer',
  'Card',
  'Other',
];

export const ENTRY_STATUSES: { value: EntryStatus; label: string; countsInProfit: boolean }[] = [
  { value: 'settled', label: 'Settled (Counts in Profit)', countsInProfit: true },
  { value: 'unpaid_invoice', label: 'Unpaid Invoice (Excluded from Income)', countsInProfit: false },
  { value: 'loan', label: 'Loan / Borrowing (Excluded)', countsInProfit: false },
  { value: 'transfer', label: 'Internal Transfer (Excluded)', countsInProfit: false },
];

export const CURRENCIES = [
  { code: 'INR', symbol: '₹', label: 'Indian Rupee (INR ₹)' },
  { code: 'USD', symbol: '$', label: 'US Dollar (USD $)' },
  { code: 'EUR', symbol: '€', label: 'Euro (EUR €)' },
  { code: 'GBP', symbol: '£', label: 'British Pound (GBP £)' },
] as const;

export const DATE_FORMATS = ['DD-MM-YYYY', 'MM-DD-YYYY', 'YYYY-MM-DD'] as const;

export interface UserProfile {
  id: number;
  uid: string;
  fullName: string;
  email: string;
  phone: string | null;
  authProvider: 'email' | 'google';
}

export interface BusinessProfile {
  id: number;
  ownerUserId: number;
  name: string;
  businessType: string;
  ownerName: string;
  email: string;
  phone: string | null;
  address: string | null;
  currency: string;
  dateFormat: string;
  timezone: string;
  logoUrl: string | null;
  notifyDailySummary: boolean;
  notifyLimitAlerts: boolean;
  notifyMonthlyReport: boolean;
}

export interface SubscriptionPlanDTO {
  id: number;
  code: PlanCode;
  name: string;
  tagline: string;
  priceInr: number;
  monthlyTxLimit: number | null;
  allowAdvancedFilters: boolean;
  allowPdfExport: boolean;
  allowCsvExport: boolean;
  allowCustomCategories: boolean;
  allowAdvancedAnalytics: boolean;
}

export interface UserSubscriptionDTO {
  planCode: PlanCode;
  status: string;
  billingProvider: string;
  currentPeriodStart: string;
  currentPeriodEnd: string | null;
  plan: SubscriptionPlanDTO;
  monthlyTransactionsUsed: number;
}

export interface CategoryDTO {
  id: number;
  businessId: number;
  name: string;
  type: TransactionType;
  isDefault: boolean;
  color: string;
  transactionCount?: number;
}

export interface TransactionDTO {
  id: number;
  transactionCode: string;
  businessId: number;
  categoryId: number;
  categoryName: string;
  categoryColor: string;
  type: TransactionType;
  amount: number;
  description: string;
  paymentMethod: PaymentMethod;
  transactionDate: string; // YYYY-MM-DD
  entryStatus: EntryStatus;
  isDemo: boolean;
  createdAt: string;
}

export interface DashboardSummaryDTO {
  dateRange: { startDate: string; endDate: string; preset: string };
  isDemoMode: boolean;
  hasDemoData: boolean;
  kpis: {
    totalIncome: number;
    totalExpenses: number;
    netProfit: number;
    totalTransactions: number;
    expensePercentage: number;
    incomeGrowthPct: number | null;
    expenseGrowthPct: number | null;
    excludedEntriesCount: number;
    excludedEntriesTotal: number;
  };
  snapshots: {
    todayIncome: number;
    todayExpenses: number;
    todayProfit: number;
    weeklyProfit: number;
    monthlyIncome: number;
    monthlyExpenses: number;
    monthlyProfit: number;
    yearlyProfit: number;
  };
  charts: {
    incomeVsExpenses: { labels: string[]; income: number[]; expenses: number[] };
    monthlyProfit: { labels: string[]; profit: number[] };
    expenseCategories: { labels: string[]; values: number[]; colors: string[] };
    incomeTrends: { labels: string[]; values: number[] };
  };
  recentTransactions: TransactionDTO[];
}

export interface ReportSummaryDTO {
  reportType: ReportType;
  dateRange: { startDate: string; endDate: string };
  generatedAt: string;
  isDemoMode: boolean;
  totals: {
    totalIncome: number;
    totalExpenses: number;
    netProfit: number;
    expensePercentage: number;
    transactionCount: number;
    incomeGrowthPct: number | null;
    expenseGrowthPct: number | null;
    excludedCount: number;
  };
  incomeBreakdown: { categoryId: number; categoryName: string; color: string; total: number; count: number; percentage: number }[];
  expenseBreakdown: { categoryId: number; categoryName: string; color: string; total: number; count: number; percentage: number }[];
  paymentMethodBreakdown: { method: string; income: number; expense: number; count: number }[];
  trends: { labels: string[]; income: number[]; expenses: number[]; profit: number[] };
  transactions: TransactionDTO[];
}

export interface AuthSessionPayload {
  token: string;
  user: UserProfile;
  business: BusinessProfile;
  subscription: UserSubscriptionDTO;
  hasDemoData: boolean;
}
