import React, { useState, useEffect } from 'react';
import {
  Sliders,
  Crown,
  Percent,
  IndianRupee,
  ShieldCheck,
  Save,
  RefreshCw,
  Phone,
  Mail,
  Clock,
  Sparkles,
  Plus,
  Trash2,
  CheckCircle2
} from 'lucide-react';
import { AdminTopBar } from '../components/AdminTopBar';
import { useAdmin } from '../context/AdminContext';

export const AdminPlatformSettingsPage = () => {
  const {
    platformSettings = {},
    updatePlatformSettings,
    elitePlan = {},
    updateElitePlan,
    theme
  } = useAdmin();

  const isLight = theme === 'light';

  // Local form states
  const [settingsForm, setSettingsForm] = useState({
    convenienceFee: 15,
    taxRatePercent: 5,
    safetyHygieneFee: 0,
    stylistFee: 0,
    defaultCommissionRatePercent: 12,
    referralBonusCustomer: 50,
    referralBonusReferee: 100,
    minPayoutThreshold: 1000,
    cancellationFreeHours: 1,
    instantDiscountPercent: 20,
    walletCashbackPercent: 20,
    walletRedeemPercent: 50,
    supportPhone: '1800-200-8811',
    supportEmail: 'support@drimstyle.com',
    supportTopics: [],
    partnerSupportTopics: []
  });

  const [eliteForm, setEliteForm] = useState({
    title: 'Elite',
    discountText: 'Get 10% OFF on all bookings',
    plans: [
      { planName: 'Monthly', durationMonths: 1, price: 99, originalPrice: 199 },
      { planName: 'Quarterly', durationMonths: 3, price: 199, originalPrice: 499 },
      { planName: 'Annual', durationMonths: 12, price: 299, originalPrice: 999 }
    ],
    benefits: [],
    isActive: true
  });

  const [newPerkText, setNewPerkText] = useState('');
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [isSavingElite, setIsSavingElite] = useState(false);

  useEffect(() => {
    if (platformSettings && Object.keys(platformSettings).length > 0) {
      setSettingsForm((prev) => ({ ...prev, ...platformSettings }));
    }
  }, [platformSettings]);

  useEffect(() => {
    if (elitePlan && Object.keys(elitePlan).length > 0) {
      setEliteForm((prev) => ({
        ...prev,
        ...elitePlan,
        plans: elitePlan.plans || prev.plans,
        benefits: elitePlan.benefits || []
      }));
    }
  }, [elitePlan]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setIsSavingSettings(true);
    await updatePlatformSettings({
      ...settingsForm,
      convenienceFee: Number(settingsForm.convenienceFee),
      taxRatePercent: Number(settingsForm.taxRatePercent),
      safetyHygieneFee: Math.max(0, Number(settingsForm.safetyHygieneFee) || 0),
      stylistFee: Math.max(0, Number(settingsForm.stylistFee) || 0),
      defaultCommissionRatePercent: Number(settingsForm.defaultCommissionRatePercent),
      referralBonusCustomer: Number(settingsForm.referralBonusCustomer),
      referralBonusReferee: Number(settingsForm.referralBonusReferee),
      minPayoutThreshold: Number(settingsForm.minPayoutThreshold),
      cancellationFreeHours: Number(settingsForm.cancellationFreeHours),
      walletCashbackPercent: Math.min(90, Math.max(0, Number(settingsForm.walletCashbackPercent) || 0)),
      walletRedeemPercent: Math.min(100, Math.max(0, Number(settingsForm.walletRedeemPercent) || 0))
    });
    setIsSavingSettings(false);
  };

  const handleSaveElite = async (e) => {
    e.preventDefault();
    setIsSavingElite(true);
    // Parse numeric fields inside plans
    const parsedPlans = eliteForm.plans.map(p => ({
      ...p,
      durationMonths: Number(p.durationMonths),
      price: Number(p.price),
      originalPrice: Number(p.originalPrice)
    }));
    await updateElitePlan({
      ...eliteForm,
      plans: parsedPlans
    });
    setIsSavingElite(false);
  };

  const handleAddPerk = () => {
    if (!newPerkText.trim()) return;
    setEliteForm((prev) => ({
      ...prev,
      benefits: [...(prev.benefits || []), newPerkText.trim()]
    }));
    setNewPerkText('');
  };

  const handleRemovePerk = (index) => {
    setEliteForm((prev) => ({
      ...prev,
      benefits: (prev.benefits || []).filter((_, idx) => idx !== index)
    }));
  };

  const updatePlanField = (index, field, value) => {
    const updatedPlans = [...eliteForm.plans];
    updatedPlans[index][field] = value;
    setEliteForm(prev => ({ ...prev, plans: updatedPlans }));
  };

  const handleAddPlan = () => {
    setEliteForm(prev => ({
      ...prev,
      plans: [...prev.plans, { planName: 'New Plan', durationMonths: 1, price: 0, originalPrice: 0 }]
    }));
  };

  const handleRemovePlan = (index) => {
    setEliteForm(prev => ({
      ...prev,
      plans: prev.plans.filter((_, idx) => idx !== index)
    }));
  };

  return (
    <div className={`flex-1 flex flex-col min-h-screen ${isLight ? 'bg-[#f7f5f9]' : 'bg-[#0d0d12]'}`}>
      <AdminTopBar
        title="Platform Commercial & Elite Settings"
        subtitle="Manage commission rates, GST, convenience fees, loyalty bonuses, and VIP Elite club passes"
      />

      <div className="p-8 space-y-8 flex-1 overflow-y-auto max-w-6xl">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* 1. Global Commercial & Operational Parameters */}
          <div
            className={`p-6 rounded-2xl border shadow-sm ${
              isLight ? 'bg-white border-purple-100 text-stone-900' : 'bg-[#14141e] border-[#262638] text-white'
            }`}
          >
            <div className="flex items-center justify-between mb-5 pb-3 border-b border-stone-800/30">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-purple-600/20 text-purple-400 flex items-center justify-center font-bold">
                  <Sliders className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm">Commercial &amp; Fee Rules</h3>
                  <p className="text-[11px] text-stone-400">Controls customer checkout calculations and partner cuts</p>
                </div>
              </div>
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-stone-400 font-semibold mb-1">
                    Platform Convenience Fee (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={settingsForm.convenienceFee}
                    onChange={(e) => setSettingsForm({ ...settingsForm, convenienceFee: e.target.value })}
                    className={`w-full p-2.5 rounded-xl border outline-none font-bold ${
                      isLight ? 'bg-stone-50 border-stone-300 text-stone-900' : 'bg-[#1a1a26] border-[#2d2d40] text-white'
                    }`}
                  />
                  <span className="text-[10px] text-stone-500 mt-0.5 block">Applied per booking (Set 0 for Free)</span>
                </div>

                <div>
                  <label className="block text-stone-400 font-semibold mb-1">
                    GST / Service Tax Rate (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="28"
                    placeholder="0"
                    value={settingsForm.taxRatePercent}
                    onChange={(e) => setSettingsForm({ ...settingsForm, taxRatePercent: e.target.value })}
                    className={`w-full p-2.5 rounded-xl border outline-none font-bold ${
                      isLight ? 'bg-stone-50 border-stone-300 text-stone-900' : 'bg-[#1a1a26] border-[#2d2d40] text-white'
                    }`}
                  />
                  <span className="text-[10px] text-stone-500 mt-0.5 block">Statutory tax charged to client (Set 0 for Zero Tax)</span>
                </div>

                <div>
                  <label className="block text-stone-400 font-semibold mb-1">
                    Safety &amp; Hygiene Fee (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={settingsForm.safetyHygieneFee}
                    onChange={(e) => setSettingsForm({ ...settingsForm, safetyHygieneFee: e.target.value })}
                    className={`w-full p-2.5 rounded-xl border outline-none font-bold ${
                      isLight ? 'bg-stone-50 border-stone-300 text-stone-900' : 'bg-[#1a1a26] border-[#2d2d40] text-white'
                    }`}
                  />
                  <span className="text-[10px] text-stone-500 mt-0.5 block">Safety &amp; Hygiene Kit, added per booking (Set 0 for Free)</span>
                </div>

                <div>
                  <label className="block text-stone-400 font-semibold mb-1">
                    Staff / Stylist Fee (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={settingsForm.stylistFee}
                    onChange={(e) => setSettingsForm({ ...settingsForm, stylistFee: e.target.value })}
                    className={`w-full p-2.5 rounded-xl border outline-none font-bold ${
                      isLight ? 'bg-stone-50 border-stone-300 text-stone-900' : 'bg-[#1a1a26] border-[#2d2d40] text-white'
                    }`}
                  />
                  <span className="text-[10px] text-stone-500 mt-0.5 block">Added when the customer picks a specific stylist ("Any Stylist" = no fee; Set 0 for Free). Goes 100% to the salon.</span>
                </div>
              </div>

              {/* Customer booking rewards — used by cart, checkout & booking (set 0 to switch off) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { key: 'walletCashbackPercent', label: 'Wallet Cashback (% of bill)', max: 90, hint: 'Credited to wallet after booking (0 = off)' },
                  { key: 'walletRedeemPercent', label: 'Wallet Use Limit (% of balance)', max: 100, hint: 'Max wallet balance usable per booking' }
                ].map((f) => (
                  <div key={f.key}>
                    <label className="block text-stone-400 font-semibold mb-1">{f.label}</label>
                    <input
                      type="number"
                      min="0"
                      max={f.max}
                      placeholder="0"
                      value={settingsForm[f.key] ?? ''}
                      onChange={(e) => setSettingsForm({ ...settingsForm, [f.key]: e.target.value })}
                      className={`w-full p-2.5 rounded-xl border outline-none font-bold ${
                        isLight ? 'bg-stone-50 border-stone-300 text-stone-900' : 'bg-[#1a1a26] border-[#2d2d40] text-white'
                      }`}
                    />
                    <span className="text-[10px] text-stone-500 mt-0.5 block">{f.hint}</span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-stone-400 font-semibold mb-1">
                    Default Partner Commission (%)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={settingsForm.defaultCommissionRatePercent}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, defaultCommissionRatePercent: e.target.value })
                    }
                    className={`w-full p-2.5 rounded-xl border outline-none font-bold text-purple-400 ${
                      isLight ? 'bg-stone-50 border-stone-300' : 'bg-[#1a1a26] border-[#2d2d40]'
                    }`}
                  />
                  <span className="text-[10px] text-stone-500 mt-0.5 block">Platform fee cut on payouts</span>
                </div>

                <div>
                  <label className="block text-stone-400 font-semibold mb-1">
                    Min Payout Threshold (₹)
                  </label>
                  <input
                    type="number"
                    min="100"
                    value={settingsForm.minPayoutThreshold}
                    onChange={(e) => setSettingsForm({ ...settingsForm, minPayoutThreshold: e.target.value })}
                    className={`w-full p-2.5 rounded-xl border outline-none font-bold ${
                      isLight ? 'bg-stone-50 border-stone-300 text-stone-900' : 'bg-[#1a1a26] border-[#2d2d40] text-white'
                    }`}
                  />
                  <span className="text-[10px] text-stone-500 mt-0.5 block">Minimum salon withdrawal limit</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-stone-400 font-semibold mb-1">
                    Referrer Bonus Cash (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={settingsForm.referralBonusCustomer}
                    onChange={(e) => setSettingsForm({ ...settingsForm, referralBonusCustomer: e.target.value })}
                    className={`w-full p-2.5 rounded-xl border outline-none ${
                      isLight ? 'bg-stone-50 border-stone-300 text-stone-900' : 'bg-[#1a1a26] border-[#2d2d40] text-white'
                    }`}
                  />
                  <span className="text-[10px] text-stone-500 mt-0.5 block">Credited to referring customer</span>
                </div>

                <div>
                  <label className="block text-stone-400 font-semibold mb-1">
                    Free Cancellation Window (Hours)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={settingsForm.cancellationFreeHours}
                    onChange={(e) => setSettingsForm({ ...settingsForm, cancellationFreeHours: e.target.value })}
                    className={`w-full p-2.5 rounded-xl border outline-none ${
                      isLight ? 'bg-stone-50 border-stone-300 text-stone-900' : 'bg-[#1a1a26] border-[#2d2d40] text-white'
                    }`}
                  />
                  <span className="text-[10px] text-stone-500 mt-0.5 block">Hours before booking time</span>
                </div>
              </div>

              <div>
                <label className="block text-stone-400 font-semibold mb-1">
                  Customer Support Topics (Comma Separated)
                </label>
                <input
                  type="text"
                  value={Array.isArray(settingsForm.supportTopics) ? settingsForm.supportTopics.join(', ') : (settingsForm.supportTopics || '')}
                  onChange={(e) => setSettingsForm({ ...settingsForm, supportTopics: e.target.value.split(',').map(s => s.trim()) })}
                  className={`w-full p-2.5 rounded-xl border outline-none ${
                    isLight ? 'bg-stone-50 border-stone-300 text-stone-900' : 'bg-[#1a1a26] border-[#2d2d40] text-white'
                  }`}
                  placeholder="e.g. Booking Issue, Refund, Other"
                />
                <span className="text-[10px] text-stone-500 mt-0.5 block">Dropdown options for customer support modal</span>
              </div>

              <div>
                <label className="block text-stone-400 font-semibold mb-1">
                  Salon Support Topics (Comma Separated)
                </label>
                <input
                  type="text"
                  value={Array.isArray(settingsForm.partnerSupportTopics) ? settingsForm.partnerSupportTopics.join(', ') : (settingsForm.partnerSupportTopics || '')}
                  onChange={(e) => setSettingsForm({ ...settingsForm, partnerSupportTopics: e.target.value.split(',').map(s => s.trim()) })}
                  className={`w-full p-2.5 rounded-xl border outline-none ${
                    isLight ? 'bg-stone-50 border-stone-300 text-stone-900' : 'bg-[#1a1a26] border-[#2d2d40] text-white'
                  }`}
                  placeholder="e.g. Payouts, Technical Issue, Other"
                />
                <span className="text-[10px] text-stone-500 mt-0.5 block">Dropdown options for salon partner help desk</span>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSavingSettings}
                  className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 font-bold text-white shadow-md active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{isSavingSettings ? 'Saving Settings...' : 'Save Commercial Parameters'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* 2. Elite VIP Membership Pass Management */}
          <div
            className={`p-6 rounded-2xl border shadow-sm ${
              isLight ? 'bg-white border-purple-100 text-stone-900' : 'bg-[#14141e] border-[#262638] text-white'
            }`}
          >
            <div className="flex items-center justify-between mb-5 pb-3 border-b border-stone-800/30">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
                  <Crown className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm">DrimStyle Elite Club Pass</h3>
                  <p className="text-[11px] text-stone-400">Controls VIP banner perks, subscription cost and discounts</p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-amber-400/20 text-amber-300 border border-amber-400/30">
                VIP Pass
              </span>
            </div>

            <form onSubmit={handleSaveElite} className="space-y-4 text-xs">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <label className="block text-stone-400 font-semibold">Membership Plans</label>
                  <button type="button" onClick={handleAddPlan} className="text-amber-400 hover:text-amber-300 font-bold text-[11px] flex items-center gap-1">
                    <Plus className="w-3 h-3" /> Add Plan
                  </button>
                </div>
                
                {eliteForm.plans.map((plan, idx) => (
                  <div key={idx} className={`p-3 rounded-xl border relative ${isLight ? 'bg-stone-50 border-stone-200' : 'bg-[#1a1a26] border-[#2d2d40]'}`}>
                    <button type="button" onClick={() => handleRemovePlan(idx)} className="absolute top-3 right-3 text-stone-500 hover:text-red-400">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    
                    <div className="grid grid-cols-2 gap-3 mb-3">
                      <div>
                        <label className="block text-stone-500 text-[10px] mb-1 uppercase tracking-wider font-bold">Plan Name</label>
                        <input
                          type="text"
                          value={plan.planName}
                          onChange={(e) => updatePlanField(idx, 'planName', e.target.value)}
                          className={`w-full p-2 rounded-lg border outline-none font-bold text-amber-400 ${
                            isLight ? 'bg-white border-stone-300' : 'bg-[#14141e] border-[#36364d]'
                          }`}
                        />
                      </div>
                      <div>
                        <label className="block text-stone-500 text-[10px] mb-1 uppercase tracking-wider font-bold">Validity (Months)</label>
                        <input
                          type="number"
                          min="1"
                          value={plan.durationMonths}
                          onChange={(e) => updatePlanField(idx, 'durationMonths', e.target.value)}
                          className={`w-full p-2 rounded-lg border outline-none font-bold text-white ${
                            isLight ? 'bg-white border-stone-300 text-stone-900' : 'bg-[#14141e] border-[#36364d]'
                          }`}
                        />
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-stone-500 text-[10px] mb-1 uppercase tracking-wider font-bold">Pass Price (₹)</label>
                        <input
                          type="number"
                          min="0"
                          value={plan.price}
                          onChange={(e) => updatePlanField(idx, 'price', e.target.value)}
                          className={`w-full p-2 rounded-lg border outline-none font-bold text-white ${
                            isLight ? 'bg-white border-stone-300 text-stone-900' : 'bg-[#14141e] border-[#36364d]'
                          }`}
                        />
                      </div>
                      <div>
                        <label className="block text-stone-500 text-[10px] mb-1 uppercase tracking-wider font-bold">Strikethrough (₹)</label>
                        <input
                          type="number"
                          min="0"
                          value={plan.originalPrice}
                          onChange={(e) => updatePlanField(idx, 'originalPrice', e.target.value)}
                          className={`w-full p-2 rounded-lg border outline-none line-through text-stone-400 ${
                            isLight ? 'bg-white border-stone-300' : 'bg-[#14141e] border-[#36364d]'
                          }`}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Perks List */}
              <div>
                <label className="block text-stone-400 font-semibold mb-1.5">Elite Perks Displayed to Customer</label>
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {(eliteForm.benefits || []).map((perk, idx) => (
                    <div
                      key={idx}
                      className={`p-2 rounded-lg border flex items-center justify-between gap-2 text-[11px] ${
                        isLight ? 'bg-stone-50 border-stone-200' : 'bg-[#191925] border-[#2c2c3e]'
                      }`}
                    >
                      <span className="truncate">{perk}</span>
                      <button
                        type="button"
                        onClick={() => handleRemovePerk(idx)}
                        className="text-stone-500 hover:text-red-400 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2 mt-2">
                  <input
                    type="text"
                    value={newPerkText}
                    onChange={(e) => setNewPerkText(e.target.value)}
                    placeholder="Add new perk description..."
                    className={`flex-1 p-2 rounded-xl border outline-none text-xs ${
                      isLight ? 'bg-stone-50 border-stone-300 text-stone-900' : 'bg-[#1a1a26] border-[#2d2d40] text-white'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={handleAddPerk}
                    className="px-3 py-2 bg-stone-800 hover:bg-stone-700 text-white rounded-xl font-bold text-xs shrink-0 cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSavingElite}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 font-bold text-stone-950 shadow-md active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Crown className="w-4 h-4 fill-stone-950" />
                  <span>{isSavingElite ? 'Updating Elite Pass...' : 'Save Elite Plan Configuration'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
