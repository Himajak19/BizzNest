import React, { useState } from 'react';
import { Database, Loader2, LogOut, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../lib/api.ts';
import {
  CURRENCIES,
  DATE_FORMATS,
  type BusinessProfile,
  type UserProfile,
} from '../shared/types.ts';

interface SettingsViewProps {
  onDataChanged: () => void;
}

export function SettingsView({ onDataChanged }: SettingsViewProps) {
  const {
    user,
    business,
    setUser,
    setBusiness,
    hasDemoData,
    setHasDemoData,
    setIsDemoMode,
    getActiveToken,
    updateToken,
    pushToast,
    logout,
  } = useAuth();

  // User profile form
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [profileSaving, setProfileSaving] = useState(false);

  // Password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);

  // Business preferences
  const [currency, setCurrency] = useState(business?.currency || 'INR');
  const [dateFormat, setDateFormat] = useState(business?.dateFormat || 'DD-MM-YYYY');
  const [timezone, setTimezone] = useState(business?.timezone || 'Asia/Kolkata');
  const [notifyDailySummary, setNotifyDailySummary] = useState(
    business?.notifyDailySummary ?? true
  );
  const [notifyLimitAlerts, setNotifyLimitAlerts] = useState(
    business?.notifyLimitAlerts ?? true
  );
  const [notifyMonthlyReport, setNotifyMonthlyReport] = useState(
    business?.notifyMonthlyReport ?? true
  );
  const [prefSaving, setPrefSaving] = useState(false);

  // Demo data actions
  const [demoBusy, setDemoBusy] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    try {
      const token = await getActiveToken();
      if (!token) return;
      const res = await apiRequest<{ user: UserProfile }>('/api/profile', {
        method: 'PUT',
        token,
        body: { fullName: fullName.trim(), phone: phone.trim() || null },
      });
      setUser(res.user);
      pushToast('success', 'Account profile updated.');
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      pushToast('error', 'New password and confirmation do not match.');
      return;
    }
    setPasswordSaving(true);
    try {
      const token = await getActiveToken();
      if (!token) return;
      const res = await apiRequest<{ message: string; token: string }>(
        '/api/auth/change-password',
        {
          method: 'POST',
          token,
          body: { currentPassword, newPassword },
        }
      );
      if (res.token) updateToken(res.token);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      pushToast('success', res.message);
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to change password.');
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!business) return;
    setPrefSaving(true);
    try {
      const token = await getActiveToken();
      if (!token) return;
      const res = await apiRequest<{ business: BusinessProfile }>('/api/business', {
        method: 'PUT',
        token,
        body: {
          name: business.name,
          businessType: business.businessType,
          ownerName: business.ownerName,
          email: business.email,
          phone: business.phone,
          address: business.address,
          logoUrl: business.logoUrl,
          currency,
          dateFormat,
          timezone,
          notifyDailySummary,
          notifyLimitAlerts,
          notifyMonthlyReport,
        },
      });
      setBusiness(res.business);
      pushToast('success', 'Business preferences saved.');
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to save preferences.');
    } finally {
      setPrefSaving(false);
    }
  };

  const handleDemoToggle = async (action: 'seed' | 'clear') => {
    setDemoBusy(true);
    try {
      const token = await getActiveToken();
      if (!token) return;
      if (action === 'seed') {
        const res = await apiRequest<{ message: string }>('/api/demo/seed', {
          method: 'POST',
          token,
        });
        setHasDemoData(true);
        setIsDemoMode(true);
        pushToast('success', res.message);
      } else {
        const res = await apiRequest<{ message: string }>('/api/demo/clear', {
          method: 'DELETE',
          token,
        });
        setHasDemoData(false);
        setIsDemoMode(false);
        pushToast('info', res.message);
      }
      onDataChanged();
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Demo data action failed.');
    } finally {
      setDemoBusy(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* 1. User Profile */}
      <form onSubmit={handleSaveProfile} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h3 className="font-display text-base font-bold text-[#0B1F3A]">Personal Profile</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Signed in as <span className="font-mono text-slate-700">{user?.email}</span> (
            {user?.authProvider === 'google' ? 'Google Sign-In' : 'Email & Password'})
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="set-fullname">
              Full Name
            </label>
            <input
              id="set-fullname"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="set-phone">
              Phone Number
            </label>
            <input
              id="set-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={profileSaving}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-[#132C50] rounded-lg flex items-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {profileSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Update Profile
          </button>
        </div>
      </form>

      {/* 2. Change Password */}
      <form onSubmit={handleChangePassword} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h3 className="font-display text-base font-bold text-[#0B1F3A]">Security &amp; Password</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {user?.authProvider === 'google'
              ? 'Your account uses Google Sign-In. Password changes are managed through your Google Account.'
              : 'Changing your password revokes older active sessions automatically.'}
          </p>
        </div>

        {user?.authProvider !== 'google' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="pw-curr">
                  Current Password
                </label>
                <input
                  id="pw-curr"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="pw-new">
                  New Password
                </label>
                <input
                  id="pw-new"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="pw-confirm">
                  Confirm New Password
                </label>
                <input
                  id="pw-confirm"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={passwordSaving}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-[#132C50] rounded-lg flex items-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {passwordSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Change Password
              </button>
            </div>
          </>
        )}
      </form>

      {/* 3. Business Preferences & Notifications */}
      <form onSubmit={handleSavePreferences} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <h3 className="font-display text-base font-bold text-[#0B1F3A]">
            Preferences &amp; Notifications
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure display currency, date formatting, and ledger notification preferences.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="pref-currency">
              Currency
            </label>
            <select
              id="pref-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="pref-date">
              Date Format
            </label>
            <select
              id="pref-date"
              value={dateFormat}
              onChange={(e) => setDateFormat(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white font-mono"
            >
              {DATE_FORMATS.map((df) => (
                <option key={df} value={df}>
                  {df}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="pref-tz">
              Timezone
            </label>
            <select
              id="pref-tz"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
              <option value="UTC">UTC</option>
              <option value="Asia/Dubai">Asia/Dubai (GST)</option>
              <option value="Asia/Singapore">Asia/Singapore (SGT)</option>
            </select>
          </div>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-slate-100">
          <label className="flex items-center gap-3 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={notifyDailySummary}
              onChange={(e) => setNotifyDailySummary(e.target.checked)}
              className="rounded border-slate-300 text-[#0B1F3A] focus:ring-[#0B1F3A]"
            />
            Daily closing income &amp; expense summary preference
          </label>
          <label className="flex items-center gap-3 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={notifyLimitAlerts}
              onChange={(e) => setNotifyLimitAlerts(e.target.checked)}
              className="rounded border-slate-300 text-[#0B1F3A] focus:ring-[#0B1F3A]"
            />
            Monthly transaction quota alerts (at 80% plan usage)
          </label>
          <label className="flex items-center gap-3 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={notifyMonthlyReport}
              onChange={(e) => setNotifyMonthlyReport(e.target.checked)}
              className="rounded border-slate-300 text-[#0B1F3A] focus:ring-[#0B1F3A]"
            />
            Monthly PDF financial statement reminder
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={prefSaving}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-[#132C50] rounded-lg flex items-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {prefSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Save Preferences
          </button>
        </div>
      </form>

      {/* 4. Demo Data & Session */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="font-display text-base font-bold text-[#0B1F3A]">Demo Data Sandbox</h3>
          <p className="text-xs text-slate-500">
            Sample transactions (Rent, Inventory, Electricity, Salaries, Marketing, Sales) stay strictly isolated from your real business ledger.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          {!hasDemoData ? (
            <button
              type="button"
              disabled={demoBusy}
              onClick={() => handleDemoToggle('seed')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B1F3A] bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              {demoBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Database className="w-3.5 h-3.5" />}
              Load Demo Data
            </button>
          ) : (
            <button
              type="button"
              disabled={demoBusy}
              onClick={() => handleDemoToggle('clear')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg cursor-pointer"
            >
              {demoBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
              Remove Demo Data
            </button>
          )}
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Logout
          </button>
        </div>
      </div>
    </div>
  );
}
