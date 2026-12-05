import React, { useEffect, useState } from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import {
  ENTRY_STATUSES,
  PAYMENT_METHODS,
  type CategoryDTO,
  type EntryStatus,
  type PaymentMethod,
  type TransactionDTO,
  type TransactionType,
} from '../shared/types.ts';
import { getTodayIST } from '../lib/dates.ts';

interface TransactionModalProps {
  open: boolean;
  initialType: TransactionType;
  lockedType?: TransactionType;
  editingTransaction?: TransactionDTO | null;
  categories: CategoryDTO[];
  currency: string;
  isDemoMode: boolean;
  onClose: () => void;
  onSave: (payload: {
    id?: number;
    type: TransactionType;
    amount: number;
    categoryId: number;
    description: string;
    paymentMethod: PaymentMethod;
    transactionDate: string;
    entryStatus: EntryStatus;
    isDemo: boolean;
  }) => Promise<void>;
}

export function TransactionModal({
  open,
  initialType,
  lockedType,
  editingTransaction,
  categories,
  currency,
  isDemoMode,
  onClose,
  onSave,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>(lockedType || initialType);
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState<number>(0);
  const [description, setDescription] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [transactionDate, setTransactionDate] = useState(getTodayIST());
  const [entryStatus, setEntryStatus] = useState<EntryStatus>('settled');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredCategories = categories.filter((c) => c.type === type);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingTransaction) {
      setType(editingTransaction.type);
      setAmount(editingTransaction.amount.toFixed(2));
      setCategoryId(editingTransaction.categoryId);
      setDescription(editingTransaction.description);
      setPaymentMethod(editingTransaction.paymentMethod);
      setTransactionDate(editingTransaction.transactionDate);
      setEntryStatus(editingTransaction.entryStatus);
    } else {
      const nextType = lockedType || initialType;
      setType(nextType);
      setAmount('');
      const matching = categories.filter((c) => c.type === nextType);
      setCategoryId(matching[0]?.id || 0);
      setDescription('');
      setPaymentMethod('UPI');
      setTransactionDate(getTodayIST());
      setEntryStatus('settled');
    }
  }, [open, editingTransaction, initialType, lockedType, categories]);

  useEffect(() => {
    if (!open) return;
    const valid = filteredCategories.some((c) => c.id === categoryId);
    if (!valid && filteredCategories.length > 0) {
      setCategoryId(filteredCategories[0].id);
    }
  }, [type, filteredCategories, categoryId, open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter a valid positive amount.');
      return;
    }
    if (!categoryId) {
      setError('Please select a category.');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        id: editingTransaction?.id,
        type,
        amount: parsedAmount,
        categoryId,
        description: description.trim(),
        paymentMethod,
        transactionDate,
        entryStatus,
        isDemo: editingTransaction ? editingTransaction.isDemo : isDemoMode,
      });
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save transaction.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-bold text-[#0B1F3A]">
              {editingTransaction
                ? `Edit ${type === 'income' ? 'Income' : 'Expense'}`
                : `Record ${type === 'income' ? 'Income' : 'Expense'}`}
            </h3>
            {isDemoMode && (
              <p className="text-xs text-amber-700 mt-0.5">
                Saving into isolated Demo Ledger (will not affect real records)
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {!lockedType && (
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setType('income')}
                className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  type === 'income'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Income
              </button>
              <button
                type="button"
                onClick={() => setType('expense')}
                className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  type === 'expense'
                    ? 'bg-red-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Expense
              </button>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="tx-amount">
                Amount ({currency})
              </label>
              <input
                id="tx-amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="tx-date">
                Transaction Date
              </label>
              <input
                id="tx-date"
                type="date"
                required
                value={transactionDate}
                onChange={(e) => setTransactionDate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="tx-category">
                Category
              </label>
              <select
                id="tx-category"
                required
                value={categoryId}
                onChange={(e) => setCategoryId(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
              >
                {filteredCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="tx-payment">
                Payment Method
              </label>
              <select
                id="tx-payment"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="tx-desc">
              Description
            </label>
            <input
              id="tx-desc"
              type="text"
              required
              maxLength={240}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                type === 'income'
                  ? 'e.g. Daily retail counter sales or client invoice'
                  : 'e.g. Monthly shop rent or stock replenishment'
              }
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="tx-status">
              Accounting Classification
            </label>
            <select
              id="tx-status"
              value={entryStatus}
              onChange={(e) => setEntryStatus(e.target.value as EntryStatus)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
            >
              {ENTRY_STATUSES.map((st) => (
                <option key={st.value} value={st.value}>
                  {st.label}
                </option>
              ))}
            </select>
            {entryStatus !== 'settled' && (
              <p className="mt-1.5 text-xs text-amber-700">
                Loans, internal transfers, and unpaid invoices are recorded for visibility but excluded from received income and net profit.
              </p>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`px-5 py-2 text-sm font-semibold text-white rounded-lg flex items-center gap-2 disabled:opacity-60 cursor-pointer ${
                type === 'income'
                  ? 'bg-[#059669] hover:bg-[#047857]'
                  : 'bg-[#0B1F3A] hover:bg-[#132C50]'
              }`}
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {editingTransaction ? 'Save Changes' : `Save ${type === 'income' ? 'Income' : 'Expense'}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ConfirmDeleteModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void> | void;
}

export function ConfirmDeleteModal({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  loading = false,
  onCancel,
  onConfirm,
}: ConfirmDeleteModalProps) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 shadow-xl">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-red-600 mt-0.5 shrink-0" />
          <div>
            <h3 className="font-display text-base font-bold text-[#0B1F3A]">{title}</h3>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{message}</p>
          </div>
        </div>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg flex items-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
