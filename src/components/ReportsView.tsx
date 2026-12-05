import { useCallback, useEffect, useState } from 'react';
import { Line } from 'react-chartjs-2';
import type { ChartOptions } from 'chart.js';
import { Download, FileSpreadsheet, FileText, Loader2, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { ApiError, apiDownloadFile, apiRequest } from '../lib/api.ts';
import { formatCurrency, formatDateDisplay, getTodayIST, startOfMonthISO } from '../lib/dates.ts';
import type { ReportSummaryDTO, ReportType } from '../shared/types.ts';

interface ReportsViewProps {
  refreshKey: number;
  onNavigateSubscription: () => void;
}

const REPORT_TYPES: { value: ReportType; label: string }[] = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
  { value: 'custom', label: 'Custom Range' },
];

export function ReportsView({ refreshKey, onNavigateSubscription }: ReportsViewProps) {
  const { business, subscription, isDemoMode, getActiveToken, pushToast } = useAuth();
  const [reportType, setReportType] = useState<ReportType>('monthly');
  const [customStart, setCustomStart] = useState(startOfMonthISO(getTodayIST()));
  const [customEnd, setCustomEnd] = useState(getTodayIST());
  const [report, setReport] = useState<ReportSummaryDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState<'pdf' | 'csv' | null>(null);

  const currency = business?.currency || 'INR';
  const dateFormat = business?.dateFormat || 'DD-MM-YYYY';
  const allowPdf = Boolean(subscription?.plan.allowPdfExport);
  const allowCsv = Boolean(subscription?.plan.allowCsvExport);

  const buildQueryString = useCallback(() => {
    const qs = new URLSearchParams({
      reportType,
      demo: isDemoMode ? 'true' : 'false',
    });
    if (reportType === 'custom') {
      qs.set('startDate', customStart);
      qs.set('endDate', customEnd);
    }
    return qs.toString();
  }, [reportType, customStart, customEnd, isDemoMode]);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getActiveToken();
      if (!token) return;
      const res = await apiRequest<{ report: ReportSummaryDTO }>(
        `/api/reports?${buildQueryString()}`,
        { token }
      );
      setReport(res.report);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to generate report.');
    } finally {
      setLoading(false);
    }
  }, [buildQueryString, getActiveToken]);

  useEffect(() => {
    loadReport();
  }, [loadReport, refreshKey]);

  const handleExport = async (kind: 'pdf' | 'csv') => {
    setExporting(kind);
    try {
      const token = await getActiveToken();
      if (!token) return;
      await apiDownloadFile(
        `/api/reports/export/${kind}?${buildQueryString()}`,
        token,
        `bizznest-report.${kind}`
      );
      pushToast('success', `${kind.toUpperCase()} report downloaded.`);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.code === 'PLAN_UPGRADE_REQUIRED') {
        pushToast('error', err.message);
      } else {
        pushToast('error', err instanceof Error ? err.message : `Failed to export ${kind.toUpperCase()}.`);
      }
    } finally {
      setExporting(null);
    }
  };

  const trendOptions: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        align: 'end',
        labels: { boxWidth: 10, font: { family: 'DM Sans, sans-serif', size: 12 } },
      },
      tooltip: {
        callbacks: {
          label: (ctx) => `${ctx.dataset.label}: ${formatCurrency(Number(ctx.parsed.y || 0), currency)}`,
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: '#64748B', font: { family: 'JetBrains Mono, monospace', size: 11 } },
      },
      y: {
        grid: { color: '#E2E8F0' },
        ticks: {
          color: '#64748B',
          font: { family: 'JetBrains Mono, monospace', size: 11 },
          callback: (val) => formatCurrency(Number(val), currency).replace(/\.00$/, ''),
        },
      },
    },
  };

  return (
    <div className="space-y-6">
      {/* Report Type & Export Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {REPORT_TYPES.map((rt) => (
              <button
                key={rt.value}
                type="button"
                onClick={() => setReportType(rt.value)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  reportType === rt.value
                    ? 'bg-white text-[#0B1F3A] shadow-xs'
                    : 'text-slate-600 hover:text-[#0B1F3A]'
                }`}
              >
                {rt.label}
              </button>
            ))}
          </div>

          {reportType === 'custom' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
              />
              <span className="text-xs text-slate-500">to</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => (allowPdf ? handleExport('pdf') : onNavigateSubscription())}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
              allowPdf
                ? 'text-white bg-[#0B1F3A] hover:bg-[#132C50]'
                : 'text-slate-700 bg-white border border-slate-300 hover:bg-slate-50'
            }`}
          >
            {exporting === 'pdf' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : allowPdf ? (
              <FileText className="w-3.5 h-3.5" />
            ) : (
              <Lock className="w-3.5 h-3.5 text-slate-500" />
            )}
            Download PDF
          </button>

          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => (allowCsv ? handleExport('csv') : onNavigateSubscription())}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
              allowCsv
                ? 'text-white bg-[#059669] hover:bg-[#047857]'
                : 'text-slate-700 bg-white border border-slate-300 hover:bg-slate-50'
            }`}
          >
            {exporting === 'csv' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : allowCsv ? (
              <FileSpreadsheet className="w-3.5 h-3.5" />
            ) : (
              <Lock className="w-3.5 h-3.5 text-slate-500" />
            )}
            Download CSV
          </button>
        </div>
      </div>

      {(!allowPdf || !allowCsv) && (
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-600">
            Branded PDF statements and CSV spreadsheet exports are unlocked on the{' '}
            <strong className="text-[#0B1F3A]">Basic (₹99/mo)</strong> and{' '}
            <strong className="text-[#0B1F3A]">Pro (₹199/mo)</strong> plans.
          </p>
          <button
            type="button"
            onClick={onNavigateSubscription}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-[#132C50] rounded-lg whitespace-nowrap cursor-pointer self-start"
          >
            <Download className="w-3.5 h-3.5" />
            Unlock Exports
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
          {error}
        </div>
      )}

      {loading && !report ? (
        <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
      ) : report ? (
        <>
          {/* Summary Banner */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-5 border-b border-slate-200">
              <div>
                <h3 className="font-display text-base font-bold text-[#0B1F3A]">
                  {business?.name} — {report.reportType.charAt(0).toUpperCase() + report.reportType.slice(1)} Financial Statement
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 font-mono">
                  Period: {formatDateDisplay(report.dateRange.startDate, dateFormat)} to{' '}
                  {formatDateDisplay(report.dateRange.endDate, dateFormat)} · Generated {report.generatedAt}
                </p>
              </div>
              {report.totals.excludedCount > 0 && (
                <span className="text-xs text-amber-700">
                  {report.totals.excludedCount} non-settled item(s) excluded from profit
                </span>
              )}
            </div>

            <div className="pt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <p className="text-xs text-slate-500">Total Income</p>
                <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                  {formatCurrency(report.totals.totalIncome, currency)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Total Expenses</p>
                <p className="mt-1 font-mono text-2xl font-bold text-red-600 tabular-nums">
                  {formatCurrency(report.totals.totalExpenses, currency)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Net Profit</p>
                <p
                  className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
                    report.totals.netProfit >= 0 ? 'text-[#0B1F3A]' : 'text-red-600'
                  }`}
                >
                  {formatCurrency(report.totals.netProfit, currency)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Expense Ratio</p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#0B1F3A] tabular-nums">
                  {report.totals.expensePercentage.toFixed(1)}%
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {report.totals.transactionCount} settled transactions
                </p>
              </div>
            </div>
          </div>

          {/* Financial Trends Chart */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="font-display text-sm font-bold text-[#0B1F3A] mb-1">Financial Trends</h3>
            <p className="text-xs text-slate-500 mb-4">
              Income, expenses, and net profit movement across the selected reporting window
            </p>
            <div className="h-64">
              {report.trends.labels.length > 0 ? (
                <Line
                  options={trendOptions}
                  data={{
                    labels: report.trends.labels,
                    datasets: [
                      {
                        label: 'Income',
                        data: report.trends.income,
                        borderColor: '#059669',
                        backgroundColor: 'rgba(5,150,105,0.08)',
                        borderWidth: 2,
                        tension: 0.25,
                      },
                      {
                        label: 'Expenses',
                        data: report.trends.expenses,
                        borderColor: '#DC2626',
                        backgroundColor: 'rgba(220,38,38,0.06)',
                        borderWidth: 2,
                        tension: 0.25,
                      },
                      {
                        label: 'Net Profit',
                        data: report.trends.profit,
                        borderColor: '#0B1F3A',
                        borderWidth: 2.5,
                        borderDash: [4, 4],
                        tension: 0.25,
                      },
                    ],
                  }}
                />
              ) : (
                <div className="h-full flex items-center justify-center text-sm text-slate-500">
                  No settled transactions in this period to chart.
                </div>
              )}
            </div>
          </div>

          {/* Category Breakdowns */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Income Breakdown */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h3 className="font-display text-sm font-bold text-[#0B1F3A]">Income Breakdown</h3>
              </div>
              {report.incomeBreakdown.length === 0 ? (
                <div className="p-6 text-sm text-slate-500">No settled income recorded in this range.</div>
              ) : (
                <div className="p-6 space-y-4">
                  {report.incomeBreakdown.map((item) => (
                    <div key={item.categoryId} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-slate-800">
                          {item.categoryName}{' '}
                          <span className="text-xs text-slate-400">({item.count})</span>
                        </span>
                        <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                          {formatCurrency(item.total, currency)} · {item.percentage.toFixed(1)}%
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${Math.min(100, item.percentage)}%`, backgroundColor: item.color }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Expense Breakdown */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h3 className="font-display text-sm font-bold text-[#0B1F3A]">Expense Breakdown</h3>
              </div>
              {report.expenseBreakdown.length === 0 ? (
                <div className="p-6 text-sm text-slate-500">No settled expenses recorded in this range.</div>
              ) : (
                <div className="p-6 space-y-4">
                  {report.expenseBreakdown.map((item) => (
                    <div key={item.categoryId} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-slate-800">
                          {item.categoryName}{' '}
                          <span className="text-xs text-slate-400">({item.count})</span>
                        </span>
                        <span className="font-mono font-semibold text-red-600 tabular-nums">
                          {formatCurrency(item.total, currency)} · {item.percentage.toFixed(1)}%
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${Math.min(100, item.percentage)}%`, backgroundColor: item.color }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Payment Methods Table */}
          {report.paymentMethodBreakdown.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h3 className="font-display text-sm font-bold text-[#0B1F3A]">
                  Payment Method Summary
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="px-6 py-3">Payment Method</th>
                      <th className="px-4 py-3 text-right">Transactions</th>
                      <th className="px-4 py-3 text-right">Income</th>
                      <th className="px-6 py-3 text-right">Expenses</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {report.paymentMethodBreakdown.map((pm) => (
                      <tr key={pm.method}>
                        <td className="px-6 py-3 font-medium text-slate-800">{pm.method}</td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                          {pm.count}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                          {formatCurrency(pm.income, currency)}
                        </td>
                        <td className="px-6 py-3 text-right font-mono font-semibold text-red-600 tabular-nums">
                          {formatCurrency(pm.expense, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
