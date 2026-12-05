import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  BarChart3,
  Building2,
  CreditCard,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Tags,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../lib/api.ts';
import type {
  CategoryDTO,
  EntryStatus,
  PaymentMethod,
  TransactionDTO,
  TransactionType,
  UserSubscriptionDTO,
} from '../shared/types.ts';
import { BrandLogo } from './BrandLogo.tsx';
import { DashboardView } from './DashboardView.tsx';
import { LedgerView } from './LedgerView.tsx';
import { CategoriesView } from './CategoriesView.tsx';
import { ReportsView } from './ReportsView.tsx';
import { SubscriptionView } from './SubscriptionView.tsx';
import { BusinessProfileView } from './BusinessProfileView.tsx';
import { SettingsView } from './SettingsView.tsx';
import { TransactionModal } from './TransactionModal.tsx';

export type WorkspaceSection =
  | 'dashboard'
  | 'income'
  | 'expenses'
  | 'transactions'
  | 'categories'
  | 'reports'
  | 'subscription'
  | 'profile'
  | 'settings';

const NAV_ITEMS: Array<{
  id: WorkspaceSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'income', label: 'Income', icon: ArrowUpCircle },
  { id: 'expenses', label: 'Expenses', icon: ArrowDownCircle },
  { id: 'transactions', label: 'Transactions', icon: ListOrdered },
  { id: 'categories', label: 'Categories', icon: Tags },
  { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
  { id: 'subscription', label: 'Subscription', icon: CreditCard },
  { id: 'profile', label: 'Business Profile', icon: Building2 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const SECTION_TITLES: Record<WorkspaceSection, { title: string; subtitle: string }> = {
  dashboard: { title: 'Dashboard', subtitle: 'Live financial KPIs, profit snapshots, and charts' },
  income: { title: 'Income Management', subtitle: 'Record and review business sales and revenue entries' },
  expenses: { title: 'Expense Management', subtitle: 'Track operating costs, rent, salaries, and inventory' },
  transactions: { title: 'All Transactions', subtitle: 'Combined searchable income and expense ledger' },
  categories: { title: 'Categories', subtitle: 'Organize income and expense classifications' },
  reports: { title: 'Reports & Analytics', subtitle: 'Period statements with PDF and CSV downloads' },
  subscription: { title: 'Subscription Plans', subtitle: 'Manage monthly transaction limits and plan features' },
  profile: { title: 'Business Profile', subtitle: 'Manage shop details, address, currency, and logo' },
  settings: { title: 'Settings', subtitle: 'Account security, date formatting, and preferences' },
};

export function WorkspaceShell() {
  const {
    user,
    business,
    subscription,
    setSubscription,
    isDemoMode,
    setIsDemoMode,
    getActiveToken,
    pushToast,
    logout,
  } = useAuth();

  const [section, setSection] = useState<WorkspaceSection>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);

  // Add/Edit Transaction Modal State
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalType, setTxModalType] = useState<TransactionType>('income');
  const [txLockedType, setTxLockedType] = useState<TransactionType | undefined>(undefined);
  const [editingTx, setEditingTx] = useState<TransactionDTO | null>(null);

  const loadCategories = useCallback(async () => {
    try {
      const token = await getActiveToken();
      if (!token) return;
      const res = await apiRequest<{ categories: CategoryDTO[] }>('/api/categories', { token });
      setCategories(res.categories);
    } catch (err) {
      console.error('Failed to load categories:', err);
    }
  }, [getActiveToken]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories, refreshKey]);

  const bumpRefresh = () => setRefreshKey((k) => k + 1);

  const openNewTransaction = (type: TransactionType, lockType = false) => {
    setEditingTx(null);
    setTxModalType(type);
    setTxLockedType(lockType ? type : undefined);
    setTxModalOpen(true);
  };

  const openEditTransaction = (tx: TransactionDTO) => {
    setEditingTx(tx);
    setTxModalType(tx.type);
    setTxLockedType(undefined);
    setTxModalOpen(true);
  };

  const handleSaveTransaction = async (payload: {
    id?: number;
    type: TransactionType;
    amount: number;
    categoryId: number;
    description: string;
    paymentMethod: PaymentMethod;
    transactionDate: string;
    entryStatus: EntryStatus;
    isDemo: boolean;
  }) => {
    const token = await getActiveToken();
    if (!token) throw new Error('Session expired. Please sign in again.');

    if (payload.id) {
      await apiRequest(`/api/transactions/${payload.id}`, {
        method: 'PUT',
        token,
        body: payload,
      });
      pushToast('success', 'Transaction updated.');
    } else {
      const res = await apiRequest<{ subscription: UserSubscriptionDTO }>('/api/transactions', {
        method: 'POST',
        token,
        body: payload,
      });
      if (res.subscription) setSubscription(res.subscription);
      pushToast('success', `${payload.type === 'income' ? 'Income' : 'Expense'} recorded.`);
    }
    bumpRefresh();
  };

  const navigateTo = (target: WorkspaceSection) => {
    setSection(target);
    setMobileMenuOpen(false);
  };

  const meta = SECTION_TITLES[section];

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex text-[#0F172A]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col bg-[#0B1F3A] text-white border-r border-[#132C50] shrink-0 transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[72px]' : 'w-[252px]'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
          <BrandLogo variant="light" compact={sidebarCollapsed} />
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 text-slate-400 hover:text-white rounded-md cursor-pointer"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 py-4 px-2.5 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                title={sidebarCollapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="p-2.5 border-t border-white/10">
          <button
            type="button"
            onClick={logout}
            title={sidebarCollapsed ? 'Logout' : undefined}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[82vw] bg-[#0B1F3A] text-white flex flex-col h-full shadow-xl">
            <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
              <BrandLogo variant="light" />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="p-1.5 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                      active ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-white/10">
              <button
                type="button"
                onClick={logout}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-white/10 cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>Logout</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Workspace Header */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 text-slate-600 hover:text-[#0B1F3A] rounded-lg cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-bold text-[#0B1F3A] truncate">
                {meta.title}
              </h1>
              <p className="hidden sm:block text-xs text-slate-500 truncate">{meta.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="hidden md:block text-right">
              <p className="text-xs font-semibold text-[#0B1F3A] truncate max-w-[180px]">
                {business?.name}
              </p>
              <p className="text-xs text-slate-500 truncate max-w-[180px]">
                {user?.fullName} · {subscription?.plan.name || 'Free'} Plan
              </p>
            </div>
            {business?.logoUrl ? (
              <img
                src={business.logoUrl}
                alt={business.name}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-lg object-cover border border-slate-200"
              />
            ) : (
              <div className="w-9 h-9 rounded-lg bg-[#0B1F3A] text-white font-display text-xs font-bold flex items-center justify-center">
                {(business?.name || 'B').slice(0, 2).toUpperCase()}
              </div>
            )}
          </div>
        </header>

        {/* Active Demo Mode Banner (never mixes with real financial records) */}
        {isDemoMode && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
            <span>
              <strong>Demo Ledger Active:</strong> Displaying isolated sample records. Your real business transactions are separate and unaffected.
            </span>
            <button
              type="button"
              onClick={() => setIsDemoMode(false)}
              className="font-semibold text-[#0B1F3A] underline cursor-pointer whitespace-nowrap"
            >
              Switch back to Real Ledger
            </button>
          </div>
        )}

        {/* Viewport Body */}
        <main className="flex-1 p-4 sm:p-8 max-w-[1360px] w-full mx-auto">
          {section === 'dashboard' && (
            <DashboardView
              categories={categories}
              refreshKey={refreshKey}
              onOpenNewTransaction={(t) => openNewTransaction(t, false)}
              onNavigateSection={(sec) => navigateTo(sec as WorkspaceSection)}
              onDataChanged={bumpRefresh}
            />
          )}

          {section === 'income' && (
            <LedgerView
              mode="income"
              categories={categories}
              refreshKey={refreshKey}
              onAddNew={() => openNewTransaction('income', true)}
              onEdit={openEditTransaction}
              onDataChanged={bumpRefresh}
            />
          )}

          {section === 'expenses' && (
            <LedgerView
              mode="expense"
              categories={categories}
              refreshKey={refreshKey}
              onAddNew={() => openNewTransaction('expense', true)}
              onEdit={openEditTransaction}
              onDataChanged={bumpRefresh}
            />
          )}

          {section === 'transactions' && (
            <LedgerView
              mode="all"
              categories={categories}
              refreshKey={refreshKey}
              onAddNew={(t) => openNewTransaction(t, false)}
              onEdit={openEditTransaction}
              onDataChanged={bumpRefresh}
            />
          )}

          {section === 'categories' && (
            <CategoriesView
              categories={categories}
              onReloadCategories={async () => {
                await loadCategories();
                bumpRefresh();
              }}
              onNavigateSubscription={() => navigateTo('subscription')}
            />
          )}

          {section === 'reports' && (
            <ReportsView
              refreshKey={refreshKey}
              onNavigateSubscription={() => navigateTo('subscription')}
            />
          )}

          {section === 'subscription' && <SubscriptionView />}

          {section === 'profile' && <BusinessProfileView />}

          {section === 'settings' && <SettingsView onDataChanged={bumpRefresh} />}
        </main>
      </div>

      {/* Add / Edit Transaction Modal */}
      <TransactionModal
        open={txModalOpen}
        initialType={txModalType}
        lockedType={txLockedType}
        editingTransaction={editingTx}
        categories={categories}
        currency={business?.currency || 'INR'}
        isDemoMode={isDemoMode}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
        onSave={handleSaveTransaction}
      />
    </div>
  );
}
