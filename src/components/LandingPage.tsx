import { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Check,
  ChevronDown,
  FileSpreadsheet,
  IndianRupee,
  Lock,
  PieChart,
  Receipt,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo.tsx';

interface LandingPageProps {
  onNavigate: (route: 'login' | 'register') => void;
}

const HERO_IMG = '/src/assets/images/hero_business_owner_1796451577666.jpg';
const RETAIL_IMG = '/src/assets/images/showcase_retail_ops_1796451578769.jpg';

const FAQS = [
  {
    q: 'Who is BizzNest built for?',
    a: 'BizzNest is designed for Indian small business owners — grocery stores, retail shops, clothing boutiques, salons, small restaurants, freelancers, and home-based businesses who want clear daily profit visibility without complex accounting jargon.',
  },
  {
    q: 'Are loans, internal transfers, or unpaid invoices counted as profit?',
    a: 'No. Every entry lets you mark whether it is Settled, an Unpaid Invoice, a Loan, or an Internal Transfer. Only settled revenue and operating expenses enter your Net Profit calculations so your margins stay honest.',
  },
  {
    q: 'Can I explore BizzNest with sample data before entering my real numbers?',
    a: 'Yes. Inside your dashboard you can load realistic sample retail transactions into an isolated Demo Ledger, explore charts and PDF/CSV reports, and delete all demo data in one click. Demo records are never mixed with your real business numbers.',
  },
  {
    q: 'How is my financial data kept private and isolated?',
    a: 'Every account owns a dedicated business workspace in PostgreSQL with server-side authentication, password hashing, and strict row-level ownership checks on every request. No other user can view or access your ledger.',
  },
  {
    q: 'Can I start on the Free plan and upgrade later?',
    a: 'Yes. Start free with up to 30 transactions per month, full dashboard KPIs, and transaction tracking. Switch to Basic (₹99/month) for PDF & CSV exports and higher limits, or Pro (₹199/month) for unlimited entries and custom categories.',
  },
];

const PREVIEW_MONTHS = [
  { label: 'Nov', income: 92400, expense: 64100 },
  { label: 'Dec', income: 108600, expense: 71200 },
  { label: 'Jan', income: 101200, expense: 68500 },
  { label: 'Feb', income: 118900, expense: 74900 },
  { label: 'Mar', income: 134500, expense: 81400 },
  { label: 'Apr', income: 146800, expense: 85200 },
];

export function LandingPage({ onNavigate }: LandingPageProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [previewTab, setPreviewTab] = useState<'overview' | 'expenses'>('overview');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [retailImgFailed, setRetailImgFailed] = useState(false);

  const maxBar = Math.max(...PREVIEW_MONTHS.map((m) => Math.max(m.income, m.expense)));

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a href="#top" className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded">
            <BrandLogo />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#pricing" className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0">
              Pricing
            </a>
            <a href="#faqs" className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0">
              FAQs
            </a>
          </nav>

          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="text-sm font-medium text-slate-700 hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0 px-2 py-2 cursor-pointer"
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#132C50] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Get Started Free
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-14 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-sm font-medium text-emerald-700 mb-3">
                  Understand Your Money. Grow Your Business.
                </p>
                <h1
                  className="font-display font-bold tracking-tight text-[#0B1F3A] leading-[1.1] max-w-xl"
                  style={{ fontSize: 'clamp(2.25rem, 4vw, 3.4rem)', textWrap: 'balance' }}
                >
                  Take Control of Your Business Finances.
                </h1>
                <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-lg">
                  Track income, manage expenses and understand your business profits with one simple dashboard.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => onNavigate('register')}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Get Started Free
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <a
                    href="#features"
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-[#0B1F3A] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Explore Features
                  </a>
                </div>

                <div className="mt-8 pt-6 border-t border-slate-200 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
                  <span>Built for INR (₹) &amp; IST</span>
                  <span aria-hidden="true">·</span>
                  <span>DD-MM-YYYY Ledgers</span>
                  <span aria-hidden="true">·</span>
                  <span>PDF &amp; CSV Statements</span>
                  <span aria-hidden="true">·</span>
                  <span>Free Forever Starter Tier</span>
                </div>
              </div>

              <div className="lg:col-span-6 flex">
                <div className="w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[300px] lg:min-h-[380px] relative">
                  {!heroImgFailed ? (
                    <img
                      src={HERO_IMG}
                      alt="Small business owner reviewing monthly revenue and expense reports on BizzNest"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-[#0B1F3A] text-white">
                      <BarChart3 className="w-12 h-12 text-emerald-400 mb-3" />
                      <p className="font-display font-semibold text-lg">BizzNest Financial Workspace</p>
                      <p className="text-sm text-slate-300 mt-1">Real-time INR income, expense &amp; net profit ledger</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Full-width 4-column audience & value strip below hero */}
            <div className="mt-12 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <p className="font-mono text-xl font-semibold text-[#0B1F3A] tabular-nums">₹0.00</p>
                <p className="mt-1 text-sm text-slate-600">Exact decimal precision — zero rounding drift</p>
              </div>
              <div>
                <p className="font-mono text-xl font-semibold text-[#0B1F3A] tabular-nums">5 Methods</p>
                <p className="mt-1 text-sm text-slate-600">UPI, Cash, Bank Transfer, Card &amp; Other</p>
              </div>
              <div>
                <p className="font-mono text-xl font-semibold text-[#0B1F3A] tabular-nums">4 Charts</p>
                <p className="mt-1 text-sm text-slate-600">Live income, expense &amp; monthly profit visuals</p>
              </div>
              <div>
                <p className="font-mono text-xl font-semibold text-[#0B1F3A] tabular-nums">1-Click Export</p>
                <p className="mt-1 text-sm text-slate-600">Branded PDF statements &amp; spreadsheet CSVs</p>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Dashboard Preview */}
        <section className="py-16 lg:py-20 max-w-[1200px] mx-auto px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1F3A]">
                Your entire shop cashflow on one screen
              </h2>
              <p className="mt-2 text-slate-600 max-w-2xl">
                Stop guessing how much cash you actually kept at month-end. BizzNest separates daily sales, fixed overheads, and net profit automatically.
              </p>
            </div>
            <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
              <button
                type="button"
                onClick={() => setPreviewTab('overview')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  previewTab === 'overview'
                    ? 'bg-white text-[#0B1F3A] shadow-xs'
                    : 'text-slate-600 hover:text-[#0B1F3A]'
                }`}
              >
                Profit Overview
              </button>
              <button
                type="button"
                onClick={() => setPreviewTab('expenses')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  previewTab === 'expenses'
                    ? 'bg-white text-[#0B1F3A] shadow-xs'
                    : 'text-slate-600 hover:text-[#0B1F3A]'
                }`}
              >
                Expense Breakdown
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {/* Mock Browser Frame Header */}
            <div className="px-6 py-4 bg-[#0B1F3A] text-white flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <BrandLogo variant="light" />
                <span className="text-slate-400 text-xs">Sample Workspace · Verma Kirana &amp; Retail</span>
              </div>
              <span className="text-xs text-slate-300 font-mono">01-04-2026 to 30-04-2026</span>
            </div>

            <div className="p-6 sm:p-8">
              {/* 4 KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pb-7 border-b border-slate-200">
                <div>
                  <p className="text-xs font-medium text-slate-500">Total Income</p>
                  <p className="mt-1.5 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
                    ₹1,46,800.00
                  </p>
                  <p className="mt-1 text-xs text-slate-500">+9.1% vs last month</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Total Expenses</p>
                  <p className="mt-1.5 font-mono text-2xl font-semibold text-red-600 tabular-nums">
                    ₹85,200.00
                  </p>
                  <p className="mt-1 text-xs text-slate-500">58.0% of total revenue</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Net Profit</p>
                  <p className="mt-1.5 font-mono text-2xl font-semibold text-[#0B1F3A] tabular-nums">
                    ₹61,600.00
                  </p>
                  <p className="mt-1 text-xs text-emerald-700">42.0% profit margin</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Settled Transactions</p>
                  <p className="mt-1.5 font-mono text-2xl font-semibold text-[#0B1F3A] tabular-nums">
                    84
                  </p>
                  <p className="mt-1 text-xs text-slate-500">UPI · Cash · Bank Transfer</p>
                </div>
              </div>

              {previewTab === 'overview' ? (
                <div className="pt-7">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                    <h3 className="font-display text-sm font-semibold text-[#0B1F3A]">
                      6-Month Income vs Expenses (INR)
                    </h3>
                    <div className="flex items-center gap-4 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-xs bg-[#059669]" />
                        Income
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-xs bg-[#0B1F3A]" />
                        Expenses
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-6 gap-3 sm:gap-6 items-end h-48 pt-4">
                    {PREVIEW_MONTHS.map((m) => (
                      <div key={m.label} className="flex flex-col items-center h-full justify-end">
                        <div className="w-full flex items-end justify-center gap-1.5 h-40">
                          <div
                            className="w-4 sm:w-7 bg-[#059669] rounded-t-sm transition-all"
                            style={{ height: `${Math.round((m.income / maxBar) * 100)}%` }}
                            title={`Income: ₹${m.income.toLocaleString('en-IN')}`}
                          />
                          <div
                            className="w-4 sm:w-7 bg-[#0B1F3A] rounded-t-sm transition-all"
                            style={{ height: `${Math.round((m.expense / maxBar) * 100)}%` }}
                            title={`Expense: ₹${m.expense.toLocaleString('en-IN')}`}
                          />
                        </div>
                        <span className="mt-2 text-xs font-mono text-slate-500">{m.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="pt-7 grid grid-cols-1 md:grid-cols-2 gap-6">
                  {[
                    { cat: 'Inventory & Stock', amount: '₹34,800.00', pct: 40.8, color: '#059669' },
                    { cat: 'Employee Salary', amount: '₹24,000.00', pct: 28.2, color: '#0B1F3A' },
                    { cat: 'Shop Rent', amount: '₹18,000.00', pct: 21.1, color: '#2563EB' },
                    { cat: 'Electricity & Internet', amount: '₹5,200.00', pct: 6.1, color: '#D97706' },
                    { cat: 'Local Marketing', amount: '₹3,200.00', pct: 3.8, color: '#DB2777' },
                  ].map((row) => (
                    <div key={row.cat} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-slate-800">{row.cat}</span>
                        <span className="font-mono text-slate-700 tabular-nums">
                          {row.amount} · {row.pct}%
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${row.pct}%`, backgroundColor: row.color }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Core Features — Asymmetric Bento Grid */}
        <section id="features" className="py-16 lg:py-20 bg-white border-y border-slate-200">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
            <div className="max-w-2xl mb-12">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1F3A]">
                Purpose-built financial clarity for small business owners
              </h2>
              <p className="mt-2.5 text-slate-600">
                Every workflow is tuned for grocery stores, retail shops, boutiques, salons, restaurants, freelancers, and home businesses.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              <div className="md:col-span-7 p-7 bg-[#F8FAFC] border border-slate-200 rounded-xl">
                <IndianRupee className="w-6 h-6 text-emerald-700 mb-4" />
                <h3 className="font-display text-lg font-semibold text-[#0B1F3A]">
                  01. Honest Net Profit Calculations
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Stored in exact PostgreSQL DECIMAL columns so rupee and paise totals never drift. Track daily, weekly, monthly, and yearly profit, expense-to-revenue ratios, and negative profit warnings — while keeping unpaid invoices, loans, and transfers out of received income.
                </p>
              </div>

              <div className="md:col-span-5 p-7 bg-[#F8FAFC] border border-slate-200 rounded-xl">
                <Receipt className="w-6 h-6 text-[#0B1F3A] mb-4" />
                <h3 className="font-display text-lg font-semibold text-[#0B1F3A]">
                  02. Fast Income &amp; Expense Ledger
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Record UPI, Cash, Bank Transfer, or Card entries in seconds. Search, sort, paginate, and filter your combined ledger by date range, type, or category.
                </p>
              </div>

              <div className="md:col-span-5 p-7 bg-[#F8FAFC] border border-slate-200 rounded-xl">
                <PieChart className="w-6 h-6 text-[#0B1F3A] mb-4" />
                <h3 className="font-display text-lg font-semibold text-[#0B1F3A]">
                  03. Interactive Chart.js Analytics
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Spot rising inventory costs or seasonal revenue dips immediately with live Income vs Expenses bars, Monthly Profit curves, Expense Category doughnuts, and Income Trends.
                </p>
              </div>

              <div className="md:col-span-7 p-7 bg-[#F8FAFC] border border-slate-200 rounded-xl">
                <FileSpreadsheet className="w-6 h-6 text-emerald-700 mb-4" />
                <h3 className="font-display text-lg font-semibold text-[#0B1F3A]">
                  04. Branded PDF Statements &amp; CSV Exports
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Generate clean daily, weekly, monthly, yearly, or custom-range financial statements straight from your database. Download formatted BizzNest PDFs for partners or CAs, and CSV files for Excel or GST reconciliation.
                </p>
              </div>

              <div className="md:col-span-6 p-7 bg-[#F8FAFC] border border-slate-200 rounded-xl">
                <ShieldCheck className="w-6 h-6 text-[#0B1F3A] mb-4" />
                <h3 className="font-display text-lg font-semibold text-[#0B1F3A]">
                  05. Isolated Demo Sandbox
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Test BizzNest with realistic shop rent, salary, electricity, marketing, and inventory entries without polluting your real accounts. Clear demo data anytime with one click.
                </p>
              </div>

              <div className="md:col-span-6 p-7 bg-[#F8FAFC] border border-slate-200 rounded-xl">
                <Lock className="w-6 h-6 text-emerald-700 mb-4" />
                <h3 className="font-display text-lg font-semibold text-[#0B1F3A]">
                  06. Workspace-Level Security &amp; Isolation
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Sign in with email &amp; password or Google Sign-In. Passwords are salted and hashed with scrypt, queries are strictly parameterized, and every business record is isolated to its authenticated owner.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works + Business Operations Showcase */}
        <section id="how-it-works" className="py-16 lg:py-20 max-w-[1200px] mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex">
              <div className="w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[280px]">
                {!retailImgFailed ? (
                  <img
                    src={RETAIL_IMG}
                    alt="Independent retail store and cafe counter managed with organized inventory and clean finances"
                    referrerPolicy="no-referrer"
                    onError={() => setRetailImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-[#0B1F3A] text-white">
                    <TrendingUp className="w-10 h-10 text-emerald-400 mb-2" />
                    <p className="font-display font-semibold">Built for Real Shop Floors</p>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-col justify-center">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1F3A]">
                Start tracking real profits in under 3 minutes
              </h2>
              <p className="mt-2.5 text-slate-600">
                No chart-of-accounts setup required. Default categories for Rent, Electricity, Employee Salary, Inventory, Marketing, and Sales are ready immediately.
              </p>

              <div className="mt-8 space-y-6">
                <div className="flex gap-4">
                  <span className="font-mono text-sm font-semibold text-emerald-700 pt-0.5 shrink-0">01.</span>
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#0B1F3A]">Create your business workspace</h3>
                    <p className="mt-1 text-sm text-slate-600">
                      Register with your business name and type — or sign in with Google. Currency defaults to INR (₹) and dates to DD-MM-YYYY.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <span className="font-mono text-sm font-semibold text-emerald-700 pt-0.5 shrink-0">02.</span>
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#0B1F3A]">Log daily sales and shop expenses</h3>
                    <p className="mt-1 text-sm text-slate-600">
                      Enter amount, category, payment method, and date. Edit or filter entries anytime from desktop or mobile.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <span className="font-mono text-sm font-semibold text-emerald-700 pt-0.5 shrink-0">03.</span>
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#0B1F3A]">Review live margins and export statements</h3>
                    <p className="mt-1 text-sm text-slate-600">
                      Watch monthly net profit update immediately and export PDF or CSV statements for your accountant or business review.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Pricing Section */}
        <section id="pricing" className="py-16 lg:py-20 bg-white border-y border-slate-200">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
            <div className="max-w-2xl mb-12">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1F3A]">
                Simple, transparent pricing in INR
              </h2>
              <p className="mt-2.5 text-slate-600">
                Start free with zero credit card required. Upgrade inside your dashboard whenever your monthly transaction volume grows.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* FREE */}
              <div className="p-7 bg-[#F8FAFC] border border-slate-200 rounded-xl flex flex-col justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">For solo shops getting organized</p>
                  <h3 className="mt-1 font-display text-xl font-bold text-[#0B1F3A]">Free</h3>
                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="font-mono text-3xl font-bold text-[#0B1F3A] tabular-nums">₹0</span>
                    <span className="text-sm text-slate-500">/ month</span>
                  </div>
                  <ul className="mt-6 space-y-3 text-sm text-slate-700">
                    {[
                      'Up to 30 transactions per month',
                      'Core KPI dashboard & 4 charts',
                      'Income, expense & combined ledger',
                      'Default business categories',
                      'Basic period financial summary',
                    ].map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="mt-8 w-full py-2.5 px-4 text-sm font-semibold text-[#0B1F3A] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
                >
                  Start Free
                </button>
              </div>

              {/* BASIC */}
              <div className="p-7 bg-white border-2 border-[#0B1F3A] rounded-xl flex flex-col justify-between">
                <div>
                  <p className="text-xs font-medium text-emerald-700">For growing retail &amp; service shops</p>
                  <h3 className="mt-1 font-display text-xl font-bold text-[#0B1F3A]">Basic</h3>
                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="font-mono text-3xl font-bold text-[#0B1F3A] tabular-nums">₹99</span>
                    <span className="text-sm text-slate-500">/ month</span>
                  </div>
                  <ul className="mt-6 space-y-3 text-sm text-slate-700">
                    {[
                      'Up to 500 transactions per month',
                      'Advanced date, method & category filters',
                      'Branded PDF financial reports',
                      'Full ledger CSV export',
                      'Everything in Free plan',
                    ].map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="mt-8 w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#132C50] rounded-lg transition-colors cursor-pointer"
                >
                  Choose Basic
                </button>
              </div>

              {/* PRO */}
              <div className="p-7 bg-[#F8FAFC] border border-slate-200 rounded-xl flex flex-col justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">For high-volume stores &amp; agencies</p>
                  <h3 className="mt-1 font-display text-xl font-bold text-[#0B1F3A]">Pro</h3>
                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="font-mono text-3xl font-bold text-[#0B1F3A] tabular-nums">₹199</span>
                    <span className="text-sm text-slate-500">/ month</span>
                  </div>
                  <ul className="mt-6 space-y-3 text-sm text-slate-700">
                    {[
                      'Unlimited monthly transactions',
                      'Unlimited custom income & expense categories',
                      'Advanced growth & ratio analytics',
                      'Detailed PDF & CSV exports for any range',
                      'Razorpay-ready billing architecture',
                    ].map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="mt-8 w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-lg transition-colors cursor-pointer"
                >
                  Choose Pro
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* FAQs */}
        <section id="faqs" className="py-16 lg:py-20 max-w-[900px] mx-auto px-5 sm:px-8">
          <div className="mb-10">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1F3A]">
              Frequently asked questions
            </h2>
            <p className="mt-2 text-slate-600">
              Straight answers on pricing, profit rules, and how your ledger stays private.
            </p>
          </div>

          <div className="divide-y divide-slate-200 border-y border-slate-200 bg-white rounded-xl overflow-hidden border">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <span className="font-display text-sm sm:text-base font-semibold text-[#0B1F3A]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Final CTA */}
        <section className="py-14 bg-[#0B1F3A] text-white">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                Ready to know your real monthly profit?
              </h2>
              <p className="mt-2 text-slate-300 text-sm sm:text-base">
                Create your free BizzNest workspace in 60 seconds — try the isolated demo ledger or start with today&apos;s sales.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="px-6 py-3 text-sm font-semibold text-[#071426] bg-[#10B981] hover:bg-[#34D399] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Create Free Account
              </button>
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="px-5 py-3 text-sm font-semibold text-white border border-slate-500 hover:bg-white/10 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Sign In
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-slate-200 py-10">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <BrandLogo />
            <p className="mt-2 text-xs text-slate-500">
              BizzNest — Smart Business Expense &amp; Profit Tracker. Understand Your Money. Grow Your Business.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600">
            <a href="#features" className="hover:text-[#0B1F3A]">Features</a>
            <a href="#how-it-works" className="hover:text-[#0B1F3A]">How It Works</a>
            <a href="#pricing" className="hover:text-[#0B1F3A]">Pricing</a>
            <a href="#faqs" className="hover:text-[#0B1F3A]">FAQs</a>
            <button type="button" onClick={() => onNavigate('login')} className="hover:text-[#0B1F3A] cursor-pointer">
              Log In
            </button>
            <button type="button" onClick={() => onNavigate('register')} className="hover:text-[#0B1F3A] cursor-pointer">
              Register
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
