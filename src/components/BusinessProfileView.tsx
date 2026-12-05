import React, { useEffect, useState } from 'react';
import { Building2, Loader2, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../lib/api.ts';
import {
  BUSINESS_TYPES,
  CURRENCIES,
  type BusinessProfile,
} from '../shared/types.ts';

export function BusinessProfileView() {
  const { business, setBusiness, getActiveToken, pushToast } = useAuth();

  const [name, setName] = useState(business?.name || '');
  const [businessType, setBusinessType] = useState(business?.businessType || BUSINESS_TYPES[0]);
  const [ownerName, setOwnerName] = useState(business?.ownerName || '');
  const [email, setEmail] = useState(business?.email || '');
  const [phone, setPhone] = useState(business?.phone || '');
  const [address, setAddress] = useState(business?.address || '');
  const [currency, setCurrency] = useState(business?.currency || 'INR');
  const [logoUrl, setLogoUrl] = useState(business?.logoUrl || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!business) return;
    setName(business.name);
    setBusinessType(business.businessType);
    setOwnerName(business.ownerName);
    setEmail(business.email);
    setPhone(business.phone || '');
    setAddress(business.address || '');
    setCurrency(business.currency);
    setLogoUrl(business.logoUrl || '');
  }, [business]);

  const handleLogoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Logo must be a PNG, JPEG, or WebP image.');
      return;
    }
    if (file.size > 200 * 1024) {
      setError('Please choose a logo image under 200 KB.');
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!business) return;
    setError(null);
    setSaving(true);
    try {
      const token = await getActiveToken();
      if (!token) return;
      const res = await apiRequest<{ business: BusinessProfile }>('/api/business', {
        method: 'PUT',
        token,
        body: {
          name: name.trim(),
          businessType,
          ownerName: ownerName.trim(),
          email: email.trim(),
          phone: phone.trim() || null,
          address: address.trim() || null,
          currency,
          dateFormat: business.dateFormat,
          timezone: business.timezone,
          logoUrl: logoUrl.trim() || null,
        },
      });
      setBusiness(res.business);
      pushToast('success', 'Business profile updated.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save business profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-6 py-5 border-b border-slate-200">
        <h3 className="font-display text-base font-bold text-[#0B1F3A]">Business Profile</h3>
        <p className="text-xs text-slate-500 mt-0.5">
          These details appear on your dashboard header and generated PDF financial statements.
        </p>
      </div>

      <form onSubmit={handleSave} className="p-6 space-y-5">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        {/* Business Logo Preview & Upload */}
        <div className="flex flex-wrap items-center gap-5 pb-5 border-b border-slate-200">
          <div className="w-16 h-16 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={`${name} logo`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <Building2 className="w-7 h-7 text-slate-400" />
            )}
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-slate-700">Business Logo (optional)</p>
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0B1F3A] bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Upload PNG / JPG
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogoFile}
                  className="hidden"
                />
              </label>
              {logoUrl && (
                <button
                  type="button"
                  onClick={() => setLogoUrl('')}
                  className="text-xs text-red-600 hover:underline cursor-pointer"
                >
                  Remove logo
                </button>
              )}
            </div>
            <p className="text-xs text-slate-400">Max size 200 KB · PNG, JPG, or WebP</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="bp-name">
              Business Name
            </label>
            <input
              id="bp-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="bp-type">
              Business Type
            </label>
            <select
              id="bp-type"
              value={businessType}
              onChange={(e) => setBusinessType(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
            >
              {BUSINESS_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="bp-owner">
              Owner Name
            </label>
            <input
              id="bp-owner"
              type="text"
              required
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="bp-email">
              Business Email
            </label>
            <input
              id="bp-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="bp-phone">
              Phone Number
            </label>
            <input
              id="bp-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="bp-currency">
              Default Currency
            </label>
            <select
              id="bp-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="bp-address">
            Business Address
          </label>
          <textarea
            id="bp-address"
            rows={3}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Shop No. 14, MG Road, Bengaluru, Karnataka 560001"
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
          />
        </div>

        <div className="pt-3 border-t border-slate-200 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#132C50] rounded-lg flex items-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Save Business Profile
          </button>
        </div>
      </form>
    </div>
  );
}
