import React, { useState } from 'react';
import { Loader2, Lock, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { ApiError, apiRequest } from '../lib/api.ts';
import type { CategoryDTO, TransactionType } from '../shared/types.ts';

interface CategoriesViewProps {
  categories: CategoryDTO[];
  onReloadCategories: () => Promise<void>;
  onNavigateSubscription: () => void;
}

const COLOR_PRESETS = [
  '#0B1F3A',
  '#059669',
  '#2563EB',
  '#D97706',
  '#DC2626',
  '#7C3AED',
  '#DB2777',
  '#0D9488',
  '#4F46E5',
  '#64748B',
];

export function CategoriesView({
  categories,
  onReloadCategories,
  onNavigateSubscription,
}: CategoriesViewProps) {
  const { subscription, getActiveToken, pushToast } = useAuth();
  const canCreateCustom = Boolean(subscription?.plan.allowCustomCategories);

  const [tab, setTab] = useState<TransactionType>('expense');
  const [name, setName] = useState('');
  const [color, setColor] = useState('#0B1F3A');
  const [editing, setEditing] = useState<CategoryDTO | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Safe delete / reassignment modal state
  const [deletingTarget, setDeletingTarget] = useState<CategoryDTO | null>(null);
  const [reassignToId, setReassignToId] = useState<number>(0);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const visibleCategories = categories.filter((c) => c.type === tab);

  const startEdit = (cat: CategoryDTO) => {
    setEditing(cat);
    setTab(cat.type);
    setName(cat.name);
    setColor(cat.color);
    setError(null);
  };

  const resetForm = () => {
    setEditing(null);
    setName('');
    setColor(tab === 'income' ? '#059669' : '#0B1F3A');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const token = await getActiveToken();
      if (!token) return;
      if (editing) {
        await apiRequest(`/api/categories/${editing.id}`, {
          method: 'PUT',
          token,
          body: { name: name.trim(), type: tab, color },
        });
        pushToast('success', `Category "${name.trim()}" updated.`);
      } else {
        await apiRequest('/api/categories', {
          method: 'POST',
          token,
          body: { name: name.trim(), type: tab, color },
        });
        pushToast('success', `Custom category "${name.trim()}" added.`);
      }
      resetForm();
      await onReloadCategories();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save category.');
    } finally {
      setSaving(false);
    }
  };

  const openDeleteDialog = (cat: CategoryDTO) => {
    const replacements = categories.filter((c) => c.type === cat.type && c.id !== cat.id);
    setDeletingTarget(cat);
    setReassignToId(replacements[0]?.id || 0);
  };

  const handleConfirmDelete = async () => {
    if (!deletingTarget) return;
    setDeleteBusy(true);
    try {
      const token = await getActiveToken();
      if (!token) return;
      const used = deletingTarget.transactionCount || 0;
      const qs = used > 0 && reassignToId ? `?reassignToCategoryId=${reassignToId}` : '';
      const res = await apiRequest<{ message: string }>(
        `/api/categories/${deletingTarget.id}${qs}`,
        { method: 'DELETE', token }
      );
      pushToast('success', res.message);
      setDeletingTarget(null);
      await onReloadCategories();
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        pushToast('error', err.message);
      } else {
        pushToast('error', 'Unable to delete category.');
      }
    } finally {
      setDeleteBusy(false);
    }
  };

  const replacementOptions = deletingTarget
    ? categories.filter((c) => c.type === deletingTarget.type && c.id !== deletingTarget.id)
    : [];

  return (
    <div className="space-y-6">
      {/* Segment Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => {
              setTab('expense');
              if (!editing) setColor('#0B1F3A');
            }}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              tab === 'expense' ? 'bg-white text-[#0B1F3A] shadow-xs' : 'text-slate-600'
            }`}
          >
            Expense Categories ({categories.filter((c) => c.type === 'expense').length})
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('income');
              if (!editing) setColor('#059669');
            }}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              tab === 'income' ? 'bg-white text-[#0B1F3A] shadow-xs' : 'text-slate-600'
            }`}
          >
            Income Categories ({categories.filter((c) => c.type === 'income').length})
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Create / Edit Category Form */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-bold text-[#0B1F3A]">
              {editing ? 'Edit Category' : `New ${tab === 'income' ? 'Income' : 'Expense'} Category`}
            </h3>
            {editing && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-slate-500 hover:text-[#0B1F3A] inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
            )}
          </div>

          {!editing && !canCreateCustom && (
            <div className="mb-4 p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0B1F3A]">
                <Lock className="w-3.5 h-3.5 text-emerald-700" />
                Pro Plan Feature (₹199/month)
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Creating custom categories requires the Pro plan. You can still use and rename your default categories on your current plan.
              </p>
              <button
                type="button"
                onClick={onNavigateSubscription}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-[#132C50] rounded-lg cursor-pointer"
              >
                Upgrade to Pro
              </button>
            </div>
          )}

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="cat-name">
                Category Name
              </label>
              <input
                id="cat-name"
                type="text"
                required
                minLength={2}
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={tab === 'expense' ? 'e.g. Packaging Supplies' : 'e.g. Catering Orders'}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-2">Chart Accent Color</span>
              <div className="flex flex-wrap items-center gap-2">
                {COLOR_PRESETS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setColor(hex)}
                    aria-label={`Select color ${hex}`}
                    className={`w-7 h-7 rounded-md transition-transform cursor-pointer ${
                      color === hex ? 'ring-2 ring-offset-2 ring-[#0B1F3A] scale-105' : ''
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={saving || (!editing && !canCreateCustom)}
              className="w-full py-2.5 px-4 bg-[#0B1F3A] hover:bg-[#132C50] text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              {editing ? 'Update Category' : 'Add Category'}
            </button>
          </form>
        </div>

        {/* Category List */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="font-display text-sm font-bold text-[#0B1F3A]">
              {tab === 'expense' ? 'Expense' : 'Income'} Categories
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Categories linked to transactions require safe reassignment before deletion.
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {visibleCategories.map((cat) => (
              <div
                key={cat.id}
                className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-3 h-3 rounded-xs shrink-0"
                    style={{ backgroundColor: cat.color }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{cat.name}</p>
                    <p className="text-xs text-slate-500">
                      {cat.isDefault ? 'Default' : 'Custom'} ·{' '}
                      <span className="font-mono tabular-nums">{cat.transactionCount || 0}</span>{' '}
                      transaction{(cat.transactionCount || 0) === 1 ? '' : 's'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(cat)}
                    aria-label={`Edit ${cat.name}`}
                    className="p-1.5 text-slate-500 hover:text-[#0B1F3A] hover:bg-slate-100 rounded-md cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openDeleteDialog(cat)}
                    disabled={visibleCategories.length <= 1}
                    title={
                      visibleCategories.length <= 1
                        ? 'At least one category must remain'
                        : `Delete ${cat.name}`
                    }
                    className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-md disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Safe Delete & Reassignment Modal */}
      {deletingTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 shadow-xl">
            <h3 className="font-display text-base font-bold text-[#0B1F3A]">
              Delete &ldquo;{deletingTarget.name}&rdquo;?
            </h3>
            {(deletingTarget.transactionCount || 0) > 0 ? (
              <div className="mt-3 space-y-3">
                <p className="text-sm text-slate-600">
                  This category is currently used by{' '}
                  <strong className="text-[#0B1F3A]">{deletingTarget.transactionCount}</strong>{' '}
                  transaction(s). Select a replacement {deletingTarget.type} category so no records are lost:
                </p>
                <select
                  value={reassignToId}
                  onChange={(e) => setReassignToId(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {replacementOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <p className="mt-2 text-sm text-slate-600">
                No transactions use this category yet. It can be removed safely.
              </p>
            )}

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeletingTarget(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleteBusy || ((deletingTarget.transactionCount || 0) > 0 && !reassignToId)}
                className="px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg flex items-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {deleteBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                {(deletingTarget.transactionCount || 0) > 0 ? 'Reassign & Delete' : 'Delete Category'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
