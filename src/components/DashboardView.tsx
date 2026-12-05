import { useCallback, useEffect, useState } from 'react';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  type ChartOptions,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import {
  ArrowDownRight,
  ArrowUpRight,
  Database,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../lib/api.ts';
import { formatCurrency, formatDateDisplay, getTodayIST, startOfMonthISO } from '../lib/dates.ts';
import type {
  CategoryDTO,
  DashboardSummaryDTO,
  DatePreset,
  TransactionType,
  UserSubscriptionDTO,
} from '../shared/types.ts';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler
);

interface DashboardViewProps {
  categories: CategoryDTO[];
  refreshKey: number;
  onOpenNewTransaction: (type: TransactionType) => void;
  onNavigateSection: (section: string) => void;
  onDataChanged: () => void;
}

const DATE_PRESETS: { value: DatePreset; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'last_7_days', label: 'Last 7 Days' },
  { value: 'this_month', label: 'This Month' },
  { value: 'last_month', label: 'Last Month' },
  { value: 'custom', label: 'Custom' },
];

export function DashboardView({
  refreshKey,
  onOpenNewTransaction,
  onNavigateSection,
  onDataChanged,
}: DashboardViewProps) {
  const {
    business,
    subscription,
    setSubscription,
    hasDemoData,
    setHasDemoData,
    isDemoMode,
    setIsDemoMode,
    getActiveToken,
    pushToast,
  } = useAuth();

  const [preset, setPreset] = useState<DatePreset>('this_month');
  const [customStart, setCustomStart] = useState(startOfMonthISO(getTodayIST()));
  const [customEnd, setCustomEnd] = useState(getTodayIST());
  const [summary, setSummary] = useState<DashboardSummaryDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [demoBusy, setDemoBusy] = useState(false);

  const currency = business?.currency || 'INR';
  const dateFormat = business?.dateFormat || 'DD-MM-YYYY';

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getActiveToken();
      if (!token) return;
      const qs = new URLSearchParams({
        preset,
        demo: isDemoMode ? 'true' : 'false',
      });
      if (preset === 'custom') {
        qs.set('startDate', customStart);
        qs.set('endDate', customEnd);
      }
      const res = await apiRequest<{
        summary: DashboardSummaryDTO;
        subscription: UserSubscriptionDTO;
      }>(`/api/dashboard?${qs.toString()}`, { token });

      setSummary(res.summary);
      setSubscription(res.subscription);
      setHasDemoData(res.summary.hasDemoData);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard analytics.');
    } finally {
      setLoading(false);
    }
  }, [preset, customStart, customEnd, isDemoMode, getActiveToken, setSubscription, setHasDemoData]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard, refreshKey]);

  const handleLoadDemo = async () => {
    setDemoBusy(true);
    try {
      const token = await getActiveToken();
      if (!token) return;
      const res = await apiRequest<{ message: string }>('/api/demo/seed', {
        method: 'POST',
        token,
      });
      setHasDemoData(true);
      setIsDemoMode(true);
      pushToast('success', res.message);
      onDataChanged();
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to load demo data.');
    } finally {
      setDemoBusy(false);
    }
  };

  const handleClearDemo = async () => {
    setDemoBusy(true);
    try {
      const token = await getActiveToken();
      if (!token) return;
      const res = await apiRequest<{ message: string }>('/api/demo/clear', {
        method: 'DELETE',
        token,
      });
      setHasDemoData(false);
      setIsDemoMode(false);
      pushToast('info', res.message);
      onDataChanged();
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to remove demo data.');
    } finally {
      setDemoBusy(false);
    }
  };

  const commonAxisOptions = {
    grid: { color: '#E2E8F0' },
    ticks: { color: '#64748B', font: { family: 'JetBrains Mono, monospace', size: 11 } },
  };

  const barOptions: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        align: 'end',
        labels: { boxWidth: 10, font: { family: 'DM Sans, sans-serif', size: 12 }, color: '#334155' },
      },
      tooltip: {
        callbacks: {
          label: (ctx) => `${ctx.dataset.label}: ${formatCurrency(Number(ctx.parsed.y || 0), currency)}`,
        },
      },
    },
    scales: {
      x: { grid: { display: false }, ticks: commonAxisOptions.ticks },
      y: {
        ...commonAxisOptions,
        ticks: {
          ...commonAxisOptions.ticks,
          callback: (val) => formatCurrency(Number(val), currency).replace(/\.00$/, ''),
        },
      },
    },
  };

  const lineOptions: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx) => `${ctx.dataset.label}: ${formatCurrency(Number(ctx.parsed.y || 0), currency)}`,
        },
      },
    },
    scales: {
      x: { grid: { display: false }, ticks: commonAxisOptions.ticks },
      y: {
        ...commonAxisOptions,
        ticks: {
          ...commonAxisOptions.ticks,
          callback: (val) => formatCurrency(Number(val), currency).replace(/\.00$/, ''),
        },
      },
    },
  };

  const doughnutOptions: ChartOptions<'doughnut'> = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '62%',
    plugins: {
      legend: {
        position: 'right',
        labels: { boxWidth: 10, padding: 12, font: { family: 'DM Sans, sans-serif', size: 12 }, color: '#334155' },
      },
      tooltip: {
        callbacks: {
          label: (ctx) => `${ctx.label}: ${formatCurrency(Number(ctx.parsed || 0), currency)}`,
        },
      },
    },
  };

  const formatGrowth = (pct: number | null) => {
    if (pct === null) return 'No prior period data';
    const prefix = pct >= 0 ? '+' : '';
    return `${prefix}${pct.toFixed(1)}% vs prior period`;
  };

  return (
    <div className="space-y-6">
      {/* Top Toolbar: Date Filter + Quick Actions */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {DATE_PRESETS.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setPreset(p.value)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  preset === p.value
                    ? 'bg-white text-[#0B1F3A] shadow-xs'
                    : 'text-slate-600 hover:text-[#0B1F3A]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {preset === 'custom' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                aria-label="Start date"
                className="px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
              />
              <span className="text-xs text-slate-500">to</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                aria-label="End date"
                className="px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onOpenNewTransaction('income')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Income
          </button>
          <button
            type="button"
            onClick={() => onOpenNewTransaction('expense')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-[#132C50] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Expense
          </button>
        </div>
      </div>

      {/* Demo Data Isolation Controls */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <Database className="w-4 h-4 text-[#0B1F3A] shrink-0" />
          {hasDemoData ? (
            <>
              <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
                <button
                  type="button"
                  onClick={() => setIsDemoMode(false)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors cursor-pointer ${
                    !isDemoMode ? 'bg-white text-[#0B1F3A] shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Real Ledger
                </button>
                <button
                  type="button"
                  onClick={() => setIsDemoMode(true)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors cursor-pointer ${
                    isDemoMode ? 'bg-amber-600 text-white' : 'text-slate-600'
                  }`}
                >
                  Demo Data
                </button>
              </div>
              <span>
                {isDemoMode
                  ? 'Viewing sample demo records — strictly isolated from your real business figures.'
                  : 'Viewing your real business ledger. Demo records are never mixed into these totals.'}
              </span>
            </>
          ) : (
            <span>
              Want to preview charts and reports with sample retail numbers? Load optional demo data in a separate ledger.
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!hasDemoData ? (
            <button
              type="button"
              onClick={handleLoadDemo}
              disabled={demoBusy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0B1F3A] bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {demoBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Load Demo Data
            </button>
          ) : (
            <button
              type="button"
              onClick={handleClearDemo}
              disabled={demoBusy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {demoBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
              Remove Demo Data
            </button>
          )}
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between gap-4">
          <p className="text-sm text-red-700">{error}</p>
          <button
            type="button"
            onClick={loadDashboard}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 bg-white border border-red-200 rounded-lg cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && !summary ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 bg-white border border-slate-200 rounded-xl p-5 animate-pulse">
              <div className="h-3 w-24 bg-slate-200 rounded" />
              <div className="h-7 w-36 bg-slate-200 rounded mt-4" />
              <div className="h-3 w-28 bg-slate-100 rounded mt-4" />
            </div>
          ))}
        </div>
      ) : summary ? (
        <>
          {/* 4 Main KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Total Income</span>
                <ArrowUpRight className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                {formatCurrency(summary.kpis.totalIncome, currency)}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                {formatGrowth(summary.kpis.incomeGrowthPct)}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Total Expenses</span>
                <ArrowDownRight className="w-4 h-4 text-red-600" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-red-600 tabular-nums">
                {formatCurrency(summary.kpis.totalExpenses, currency)}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                {summary.kpis.expensePercentage.toFixed(1)}% of income · {formatGrowth(summary.kpis.expenseGrowthPct)}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Net Profit</span>
                <span
                  className={`text-xs font-semibold ${
                    summary.kpis.netProfit >= 0 ? 'text-emerald-700' : 'text-red-600'
                  }`}
                >
                  {summary.kpis.netProfit >= 0 ? 'Profit' : 'Net Loss'}
                </span>
              </div>
              <p
                className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
                  summary.kpis.netProfit >= 0 ? 'text-[#0B1F3A]' : 'text-red-600'
                }`}
              >
                {formatCurrency(summary.kpis.netProfit, currency)}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                {formatDateDisplay(summary.dateRange.startDate, dateFormat)} to{' '}
                {formatDateDisplay(summary.dateRange.endDate, dateFormat)}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Total Transactions</span>
                {subscription && (
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {subscription.plan.monthlyTxLimit
                      ? `${subscription.monthlyTransactionsUsed}/${subscription.plan.monthlyTxLimit} mo`
                      : 'Unlimited'}
                  </span>
                )}
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-[#0B1F3A] tabular-nums">
                {summary.kpis.totalTransactions}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                {summary.kpis.excludedEntriesCount > 0
                  ? `${summary.kpis.excludedEntriesCount} non-settled excluded`
                  : 'All settled in period'}
              </p>
            </div>
          </div>

          {/* Today / Weekly / Monthly / Yearly Snapshots */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-5 divide-y md:divide-y-0 md:divide-x divide-slate-200">
              <div className="pt-2 md:pt-0">
                <p className="text-xs text-slate-500">Today&apos;s Income</p>
                <p className="mt-1 font-mono text-base font-semibold text-emerald-700 tabular-nums">
                  {formatCurrency(summary.snapshots.todayIncome, currency)}
                </p>
              </div>
              <div className="pt-2 md:pt-0 md:pl-5">
                <p className="text-xs text-slate-500">Today&apos;s Expenses</p>
                <p className="mt-1 font-mono text-base font-semibold text-red-600 tabular-nums">
                  {formatCurrency(summary.snapshots.todayExpenses, currency)}
                </p>
              </div>
              <div className="pt-2 md:pt-0 md:pl-5">
                <p className="text-xs text-slate-500">Monthly Income</p>
                <p className="mt-1 font-mono text-base font-semibold text-emerald-700 tabular-nums">
                  {formatCurrency(summary.snapshots.monthlyIncome, currency)}
                </p>
              </div>
              <div className="pt-2 md:pt-0 md:pl-5">
                <p className="text-xs text-slate-500">Monthly Expenses</p>
                <p className="mt-1 font-mono text-base font-semibold text-red-600 tabular-nums">
                  {formatCurrency(summary.snapshots.monthlyExpenses, currency)}
                </p>
              </div>
              <div className="pt-2 md:pt-0 md:pl-5">
                <p className="text-xs text-slate-500">Monthly Profit</p>
                <p
                  className={`mt-1 font-mono text-base font-semibold tabular-nums ${
                    summary.snapshots.monthlyProfit >= 0 ? 'text-[#0B1F3A]' : 'text-red-600'
                  }`}
                >
                  {formatCurrency(summary.snapshots.monthlyProfit, currency)}
                </p>
              </div>
              <div className="pt-2 md:pt-0 md:pl-5">
                <p className="text-xs text-slate-500">Yearly Profit</p>
                <p
                  className={`mt-1 font-mono text-base font-semibold tabular-nums ${
                    summary.snapshots.yearlyProfit >= 0 ? 'text-[#0B1F3A]' : 'text-red-600'
                  }`}
                >
                  {formatCurrency(summary.snapshots.yearlyProfit, currency)}
                </p>
              </div>
            </div>
          </div>

          {/* 4 Interactive Chart.js Visualizations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 1. Income vs Expenses Bar Chart */}
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="mb-4">
                <h3 className="font-display text-sm font-bold text-[#0B1F3A]">
                  Income vs Expenses (Last 6 Months)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Monthly settled cash inflow compared to operating costs</p>
              </div>
              <div className="h-64">
                <Bar
                  options={barOptions}
                  data={{
                    labels: summary.charts.incomeVsExpenses.labels,
                    datasets: [
                      {
                        label: 'Income',
                        data: summary.charts.incomeVsExpenses.income,
                        backgroundColor: '#059669',
                        borderRadius: 4,
                        maxBarThickness: 28,
                      },
                      {
                        label: 'Expenses',
                        data: summary.charts.incomeVsExpenses.expenses,
                        backgroundColor: '#0B1F3A',
                        borderRadius: 4,
                        maxBarThickness: 28,
                      },
                    ],
                  }}
                />
              </div>
            </div>

            {/* 2. Monthly Profit Line Chart */}
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="mb-4">
                <h3 className="font-display text-sm font-bold text-[#0B1F3A]">
                  Monthly Net Profit Trend
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Net earnings trajectory over the past 6 months</p>
              </div>
              <div className="h-64">
                <Line
                  options={lineOptions}
                  data={{
                    labels: summary.charts.monthlyProfit.labels,
                    datasets: [
                      {
                        label: 'Net Profit',
                        data: summary.charts.monthlyProfit.profit,
                        borderColor: '#0B1F3A',
                        backgroundColor: 'rgba(11, 31, 58, 0.08)',
                        borderWidth: 2.5,
                        pointRadius: 4,
                        pointBackgroundColor: summary.charts.monthlyProfit.profit.map((v) =>
                          v < 0 ? '#DC2626' : '#059669'
                        ),
                        tension: 0.25,
                        fill: true,
                      },
                    ],
                  }}
                />
              </div>
            </div>

            {/* 3. Expense Categories Doughnut Chart */}
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="mb-4">
                <h3 className="font-display text-sm font-bold text-[#0B1F3A]">
                  Expense Categories Breakdown
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Distribution of operating expenses in the selected range</p>
              </div>
              <div className="h-64 flex items-center justify-center">
                {summary.charts.expenseCategories.labels.length > 0 ? (
                  <Doughnut
                    options={doughnutOptions}
                    data={{
                      labels: summary.charts.expenseCategories.labels,
                      datasets: [
                        {
                          data: summary.charts.expenseCategories.values,
                          backgroundColor: summary.charts.expenseCategories.colors,
                          borderColor: '#FFFFFF',
                          borderWidth: 2,
                        },
                      ],
                    }}
                  />
                ) : (
                  <div className="text-center text-sm text-slate-500">
                    <p>No settled expenses in this period yet.</p>
                    <button
                      type="button"
                      onClick={() => onOpenNewTransaction('expense')}
                      className="mt-2 text-xs font-semibold text-[#0B1F3A] hover:underline cursor-pointer"
                    >
                      Record an expense
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* 4. Income Trends Line Chart */}
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="mb-4">
                <h3 className="font-display text-sm font-bold text-[#0B1F3A]">
                  Income Trends (Selected Period)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Daily settled revenue momentum across active dates</p>
              </div>
              <div className="h-64">
                <Line
                  options={lineOptions}
                  data={{
                    labels: summary.charts.incomeTrends.labels,
                    datasets: [
                      {
                        label: 'Income',
                        data: summary.charts.incomeTrends.values,
                        borderColor: '#059669',
                        backgroundColor: 'rgba(5, 150, 105, 0.1)',
                        borderWidth: 2.5,
                        pointRadius: 3.5,
                        pointBackgroundColor: '#059669',
                        tension: 0.25,
                        fill: true,
                      },
                    ],
                  }}
                />
              </div>
            </div>
          </div>

          {/* Recent Transactions Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-sm font-bold text-[#0B1F3A]">Recent Transactions</h3>
                <p className="text-xs text-slate-500 mt-0.5">Latest entries within your selected date range</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateSection('transactions')}
                className="text-xs font-semibold text-emerald-700 hover:underline whitespace-nowrap cursor-pointer"
              >
                View all transactions
              </button>
            </div>

            {summary.recentTransactions.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm font-medium text-slate-700">
                  No transactions recorded for this period yet.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Add your first income or expense entry, or load isolated demo data above to explore the charts.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenNewTransaction('income')}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-lg cursor-pointer"
                  >
                    Record First Income
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenNewTransaction('expense')}
                    className="px-4 py-2 text-xs font-semibold text-[#0B1F3A] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    Record First Expense
                  </button>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[640px]">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="px-6 py-3">Date</th>
                      <th className="px-4 py-3">Description</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Method</th>
                      <th className="px-6 py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {summary.recentTransactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-6 py-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {formatDateDisplay(tx.transactionDate, dateFormat)}
                        </td>
                        <td className="px-4 py-3 text-slate-900 font-medium">
                          {tx.description}
                          {tx.entryStatus !== 'settled' && (
                            <span className="ml-2 text-xs text-amber-700 font-normal">
                              ({tx.entryStatus.replace('_', ' ')})
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">{tx.categoryName}</td>
                        <td className="px-4 py-3 text-xs text-slate-500">{tx.paymentMethod}</td>
                        <td
                          className={`px-6 py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                            tx.type === 'income' ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : '-'}
                          {formatCurrency(tx.amount, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
