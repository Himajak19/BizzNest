import { useCallback, useEffect, useState } from 'react';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../lib/api.ts';
import { formatCurrency, formatDateDisplay } from '../lib/dates.ts';
import {
  PAYMENT_METHODS,
  type CategoryDTO,
  type PaymentMethod,
  type TransactionDTO,
  type TransactionType,
  type UserSubscriptionDTO,
} from '../shared/types.ts';
import { ConfirmDeleteModal } from './TransactionModal.tsx';

interface LedgerViewProps {
  mode: 'income' | 'expense' | 'all';
  categories: CategoryDTO[];
  refreshKey: number;
  onAddNew: (type: TransactionType) => void;
  onEdit: (tx: TransactionDTO) => void;
  onDataChanged: () => void;
}

interface QueryResult {
  items: TransactionDTO[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  periodIncome: number;
  periodExpense: number;
  periodNet: number;
}

export function LedgerView({
  mode,
  categories,
  refreshKey,
  onAddNew,
  onEdit,
  onDataChanged,
}: LedgerViewProps) {
  const { business, isDemoMode, getActiveToken, pushToast, setSubscription } = useAuth();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>(
    mode === 'all' ? 'all' : mode
  );
  const [categoryId, setCategoryId] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<string>('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'amount' | 'category'>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const [data, setData] = useState<QueryResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [pendingDelete, setPendingDelete] = useState<TransactionDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const currency = business?.currency || 'INR';
  const dateFormat = business?.dateFormat || 'DD-MM-YYYY';

  useEffect(() => {
    setTypeFilter(mode === 'all' ? 'all' : mode);
    setCategoryId('');
    setPage(1);
  }, [mode]);

  const loadRows = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getActiveToken();
      if (!token) return;
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: '15',
        sortBy,
        sortDir,
        demo: isDemoMode ? 'true' : 'false',
      });
      const effectiveType = mode === 'all' ? (typeFilter === 'all' ? '' : typeFilter) : mode;
      if (effectiveType) qs.set('type', effectiveType);
      if (categoryId) qs.set('categoryId', categoryId);
      if (paymentMethod) qs.set('paymentMethod', paymentMethod);
      if (search.trim()) qs.set('search', search.trim());
      if (startDate) qs.set('startDate', startDate);
      if (endDate) qs.set('endDate', endDate);

      const res = await apiRequest<QueryResult>(`/api/transactions?${qs.toString()}`, { token });
      setData(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load ledger records.');
    } finally {
      setLoading(false);
    }
  }, [
    mode,
    typeFilter,
    categoryId,
    paymentMethod,
    search,
    startDate,
    endDate,
    sortBy,
    sortDir,
    page,
    isDemoMode,
    getActiveToken,
  ]);

  useEffect(() => {
    loadRows();
  }, [loadRows, refreshKey]);

  const handleSort = (column: 'date' | 'amount' | 'category') => {
    if (sortBy === column) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(column);
      setSortDir('desc');
    }
    setPage(1);
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const token = await getActiveToken();
      if (!token) return;
      const res = await apiRequest<{ message: string; subscription: UserSubscriptionDTO }>(
        `/api/transactions/${pendingDelete.id}`,
        { method: 'DELETE', token }
      );
      setSubscription(res.subscription);
      pushToast('success', 'Transaction deleted.');
      setPendingDelete(null);
      onDataChanged();
      loadRows();
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to delete transaction.');
    } finally {
      setDeleting(false);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setCategoryId('');
    setPaymentMethod('');
    setStartDate('');
    setEndDate('');
    if (mode === 'all') setTypeFilter('all');
    setPage(1);
  };

  const availableCategories =
    mode === 'all'
      ? typeFilter === 'all'
        ? categories
        : categories.filter((c) => c.type === typeFilter)
      : categories.filter((c) => c.type === mode);

  const hasActiveFilters = Boolean(
    search || categoryId || paymentMethod || startDate || endDate || (mode === 'all' && typeFilter !== 'all')
  );

  return (
    <div className="space-y-6">
      {/* Header Summary Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-8">
          {mode === 'income' && (
            <div>
              <p className="text-xs font-medium text-slate-500">Total Settled Income (Filtered)</p>
              <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                {formatCurrency(data?.periodIncome || 0, currency)}
              </p>
            </div>
          )}
          {mode === 'expense' && (
            <div>
              <p className="text-xs font-medium text-slate-500">Total Settled Expenses (Filtered)</p>
              <p className="mt-1 font-mono text-2xl font-bold text-red-600 tabular-nums">
                {formatCurrency(data?.periodExpense || 0, currency)}
              </p>
            </div>
          )}
          {mode === 'all' && (
            <>
              <div>
                <p className="text-xs font-medium text-slate-500">Income</p>
                <p className="mt-1 font-mono text-lg font-bold text-emerald-700 tabular-nums">
                  {formatCurrency(data?.periodIncome || 0, currency)}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Expenses</p>
                <p className="mt-1 font-mono text-lg font-bold text-red-600 tabular-nums">
                  {formatCurrency(data?.periodExpense || 0, currency)}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Net Balance</p>
                <p
                  className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                    (data?.periodNet || 0) >= 0 ? 'text-[#0B1F3A]' : 'text-red-600'
                  }`}
                >
                  {formatCurrency(data?.periodNet || 0, currency)}
                </p>
              </div>
            </>
          )}
          <div>
            <p className="text-xs font-medium text-slate-500">Matching Entries</p>
            <p className="mt-1 font-mono text-lg font-bold text-[#0B1F3A] tabular-nums">
              {data?.total ?? 0}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {(mode === 'income' || mode === 'all') && (
            <button
              type="button"
              onClick={() => onAddNew('income')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-lg whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Income
            </button>
          )}
          {(mode === 'expense' || mode === 'all') && (
            <button
              type="button"
              onClick={() => onAddNew('expense')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-[#132C50] rounded-lg whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Expense
            </button>
          )}
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search description, ID, or category..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
            />
          </div>

          {mode === 'all' && (
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as 'all' | TransactionType);
                setCategoryId('');
                setPage(1);
              }}
              aria-label="Filter by type"
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">All Types</option>
              <option value="income">Income Only</option>
              <option value="expense">Expenses Only</option>
            </select>
          )}

          <select
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by category"
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="">All Categories</option>
            {availableCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={paymentMethod}
            onChange={(e) => {
              setPaymentMethod(e.target.value as PaymentMethod | '');
              setPage(1);
            }}
            aria-label="Filter by payment method"
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="">All Methods</option>
            {PAYMENT_METHODS.map((pm) => (
              <option key={pm} value={pm}>
                {pm}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              aria-label="From date"
              className="w-full px-2 py-2 text-xs font-mono border border-slate-300 rounded-lg"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              aria-label="To date"
              className="w-full px-2 py-2 text-xs font-mono border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        {hasActiveFilters && (
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-[#0B1F3A] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Clear filters
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                <th className="px-5 py-3">Transaction ID</th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('date')}
                    className="inline-flex items-center gap-1 hover:text-[#0B1F3A] cursor-pointer"
                  >
                    Date
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('category')}
                    className="inline-flex items-center gap-1 hover:text-[#0B1F3A] cursor-pointer"
                  >
                    Category
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Payment Method</th>
                <th className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('amount')}
                    className="inline-flex items-center gap-1 hover:text-[#0B1F3A] cursor-pointer"
                  >
                    Amount
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td colSpan={8} className="px-5 py-3.5">
                      <div className="h-4 bg-slate-100 rounded w-full" />
                    </td>
                  </tr>
                ))
              ) : !data || data.items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center">
                    <p className="text-sm font-medium text-slate-700">No matching transactions found.</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {hasActiveFilters
                        ? 'Try broadening your search or clearing date filters.'
                        : `Record your first ${mode === 'expense' ? 'expense' : 'income'} entry to get started.`}
                    </p>
                  </td>
                </tr>
              ) : (
                data.items.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {tx.transactionCode}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {formatDateDisplay(tx.transactionDate, dateFormat)}
                    </td>
                    <td className="px-4 py-3 text-slate-900 font-medium max-w-xs truncate">
                      {tx.description}
                      {tx.entryStatus !== 'settled' && (
                        <span className="ml-2 text-xs font-normal text-amber-700">
                          · {tx.entryStatus.replace('_', ' ')}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                      {tx.categoryName}
                    </td>
                    <td
                      className={`px-4 py-3 text-xs font-semibold whitespace-nowrap ${
                        tx.type === 'income' ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {tx.type === 'income' ? 'Income' : 'Expense'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {tx.paymentMethod}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                        tx.type === 'income' ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatCurrency(tx.amount, currency)}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(tx)}
                          aria-label="Edit transaction"
                          className="p-1.5 text-slate-500 hover:text-[#0B1F3A] hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(tx)}
                          aria-label="Delete transaction"
                          className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {data && data.total > 0 && (
          <div className="px-5 py-3.5 border-t border-slate-200 flex items-center justify-between gap-4 text-xs text-slate-600">
            <span className="font-mono tabular-nums">
              Page {data.page} of {data.totalPages} · {data.total} total record(s)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={data.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Previous
              </button>
              <button
                type="button"
                disabled={data.page >= data.totalPages}
                onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      <ConfirmDeleteModal
        open={Boolean(pendingDelete)}
        title="Delete Transaction?"
        message={
          pendingDelete
            ? `Are you sure you want to permanently delete "${pendingDelete.description}" (${formatCurrency(
                pendingDelete.amount,
                currency
              )})? This will immediately recalculate your dashboard profit totals.`
            : ''
        }
        confirmLabel="Delete Transaction"
        loading={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
