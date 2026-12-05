import { useEffect, useState } from 'react';
import { Check, Info, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../lib/api.ts';
import type { PlanCode, SubscriptionPlanDTO, UserSubscriptionDTO } from '../shared/types.ts';

export function SubscriptionView() {
  const { subscription, setSubscription, getActiveToken, pushToast } = useAuth();
  const [plans, setPlans] = useState<SubscriptionPlanDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingCode, setUpdatingCode] = useState<PlanCode | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const token = await getActiveToken();
        if (!token) return;
        const res = await apiRequest<{
          plans: SubscriptionPlanDTO[];
          current: UserSubscriptionDTO;
        }>('/api/subscriptions', { token });
        if (active) {
          setPlans(res.plans);
          setSubscription(res.current);
        }
      } catch (err: unknown) {
        pushToast('error', err instanceof Error ? err.message : 'Unable to load plans.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [getActiveToken, setSubscription, pushToast]);

  const handleSelectPlan = async (planCode: PlanCode) => {
    setUpdatingCode(planCode);
    setNotice(null);
    try {
      const token = await getActiveToken();
      if (!token) return;
      const res = await apiRequest<{
        subscription: UserSubscriptionDTO;
        paymentVerified: boolean;
        message: string;
      }>('/api/subscriptions/select', {
        method: 'POST',
        token,
        body: { planCode },
      });
      setSubscription(res.subscription);
      setNotice(res.message);
      pushToast('info', res.message);
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to update subscription.');
    } finally {
      setUpdatingCode(null);
    }
  };

  if (loading) {
    return <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />;
  }

  const limit = subscription?.plan.monthlyTxLimit;
  const used = subscription?.monthlyTransactionsUsed ?? 0;
  const usagePct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;

  return (
    <div className="space-y-6">
      {/* Current Usage Card */}
      {subscription && (
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500">Current Workspace Plan</p>
              <h3 className="mt-1 font-display text-xl font-bold text-[#0B1F3A]">
                BizzNest {subscription.plan.name} — ₹{subscription.plan.priceInr.toFixed(0)}/month
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Status:{' '}
                <span className="font-medium text-slate-800">
                  {subscription.status === 'preview_trial'
                    ? 'Evaluation Mode (No Payment Processed)'
                    : 'Active'}
                </span>{' '}
                · Billing architecture: Razorpay-ready
              </p>
            </div>

            <div className="w-full md:w-72">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-slate-600">Monthly Real Transactions</span>
                <span className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                  {limit ? `${used} / ${limit}` : `${used} (Unlimited)`}
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    usagePct >= 90 ? 'bg-red-600' : 'bg-[#059669]'
                  }`}
                  style={{ width: limit ? `${usagePct}%` : '100%' }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Honest Billing Notice */}
      <div className="bg-slate-100 border border-slate-200 rounded-xl px-5 py-3.5 flex items-start gap-3 text-xs text-slate-700">
        <Info className="w-4 h-4 text-[#0B1F3A] mt-0.5 shrink-0" />
        <p className="leading-relaxed">
          {notice ||
            'Razorpay checkout is prepared in the database schema (user_subscriptions.billing_provider) and can be connected when going live. Switching plans below activates tier feature gates immediately in evaluation mode without processing or faking a payment.'}
        </p>
      </div>

      {/* Plan Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {plans.map((plan) => {
          const isCurrent = subscription?.planCode === plan.code;
          const features = [
            plan.monthlyTxLimit
              ? `Up to ${plan.monthlyTxLimit} real transactions / month`
              : 'Unlimited monthly transactions',
            plan.allowAdvancedFilters ? 'Advanced search & multi-filter ledger' : 'Basic ledger filters',
            plan.allowPdfExport ? 'Branded PDF financial statements' : 'No PDF export',
            plan.allowCsvExport ? 'Full CSV spreadsheet export' : 'No CSV export',
            plan.allowCustomCategories
              ? 'Unlimited custom income & expense categories'
              : 'Default business categories only',
            plan.allowAdvancedAnalytics ? 'Full analytics & growth insights' : 'Standard dashboard charts',
          ];

          return (
            <div
              key={plan.code}
              className={`bg-white rounded-xl p-6 flex flex-col justify-between ${
                isCurrent ? 'border-2 border-[#0B1F3A]' : 'border border-slate-200'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-500">{plan.tagline}</p>
                  {isCurrent && (
                    <span className="text-xs font-semibold text-emerald-700 whitespace-nowrap">
                      Current Plan
                    </span>
                  )}
                </div>
                <h4 className="mt-1 font-display text-xl font-bold text-[#0B1F3A]">{plan.name}</h4>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="font-mono text-3xl font-bold text-[#0B1F3A] tabular-nums">
                    ₹{plan.priceInr.toFixed(0)}
                  </span>
                  <span className="text-xs text-slate-500">/ month</span>
                </div>

                <ul className="mt-6 space-y-2.5 text-xs text-slate-700">
                  {features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          f.startsWith('No ') ? 'text-slate-300' : 'text-emerald-600'
                        }`}
                      />
                      <span className={f.startsWith('No ') ? 'text-slate-400' : ''}>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={isCurrent || updatingCode !== null}
                onClick={() => handleSelectPlan(plan.code)}
                className={`mt-7 w-full py-2.5 px-4 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:cursor-default ${
                  isCurrent
                    ? 'bg-slate-100 text-slate-500'
                    : plan.code === 'PRO'
                      ? 'bg-[#059669] hover:bg-[#047857] text-white'
                      : 'bg-[#0B1F3A] hover:bg-[#132C50] text-white'
                }`}
              >
                {updatingCode === plan.code && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {isCurrent
                  ? 'Active Plan'
                  : plan.code === 'FREE'
                    ? 'Switch to Free'
                    : `Select ${plan.name} (Evaluation Mode)`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
