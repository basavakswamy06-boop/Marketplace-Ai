import React, { useState } from "react";
import { ArrowLeft, Check, Crown, IndianRupee, Languages, LogIn, LogOut, RotateCcw, ShieldCheck, Store } from "lucide-react";
import { AppShell } from "../components/AppShell";
import { ConnectedChannelsCard } from "../components/ConnectedChannelsCard";
import { useApp } from "../context/AppContext";
import { useAuth } from "../context/AuthContext";
import { isValidUpiId } from "../utils/qrAndUpi";

export const SettingsScreen: React.FC = () => {
  const {
    shop,
    updateShop,
    language,
    planInfo,
    usageCounters,
    navigate,
    resetDemoData,
    showToast,
  } = useApp();
  const { user, signOutUser, setDemoBypass } = useAuth();

  const [form, setForm] = useState({
    ownerName: shop.ownerName,
    shopName: shop.shopName,
    location: shop.location,
    timings: shop.timings,
    specialText: shop.specialText,
    loyaltyRule: shop.loyaltyRule,
    upiId: shop.upiId || "",
    targetAudience: shop.targetAudience || "Local families, office-goers & repeat regulars",
    businessGoal: shop.businessGoal || "Grow weekly repeat orders & protect profit margins",
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedUpi = form.upiId.trim();
    if (cleanedUpi && !isValidUpiId(cleanedUpi)) {
      showToast("Please enter a valid UPI ID (e.g. yourshop@ybl or name@okicici)");
      return;
    }
    updateShop({ ...form, upiId: cleanedUpi });
    showToast("Shop settings saved!");
  };

  return (
    <AppShell activeNav="settings" maxWidthClass="max-w-xl lg:max-w-5xl">
      <header className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate("home")}
          className="min-h-12 px-4 rounded-full bg-light-surface border-2 border-light-outline inline-flex items-center gap-2 font-semibold text-sm cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" strokeWidth={2} />
          <span>Home</span>
        </button>
        <span className="text-sm font-semibold text-light-on-surface-secondary">
          Settings
        </span>
      </header>

      <h1 className="font-display text-[32px] leading-[38px] font-bold">
        Shop Setup &amp; Language
      </h1>

      {/* Setup Wizard Shortcuts */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => navigate("language")}
          className="bg-peach rounded-[28px] border-2 border-light-outline shadow-[0_4px_0_rgba(27,31,75,0.1)] p-4 flex items-center gap-3 text-left cursor-pointer"
        >
          <span className="w-11 h-11 rounded-full bg-light-surface border-2 border-light-outline flex items-center justify-center shrink-0">
            <Languages className="w-5 h-5" />
          </span>
          <div>
            <span className="font-display font-bold block">Language</span>
            <span className="text-sm text-light-on-surface-secondary">
              Currently {language}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate("business-type")}
          className="bg-sky rounded-[28px] border-2 border-light-outline shadow-[0_4px_0_rgba(27,31,75,0.1)] p-4 flex items-center gap-3 text-left cursor-pointer"
        >
          <span className="w-11 h-11 rounded-full bg-light-surface border-2 border-light-outline flex items-center justify-center shrink-0">
            <Store className="w-5 h-5" />
          </span>
          <div>
            <span className="font-display font-bold block">Shop Category</span>
            <span className="text-sm text-light-on-surface-secondary">
              {shop.businessType}
            </span>
          </div>
        </button>
      </section>

      {/* Edit Profile Form */}
      <form
        onSubmit={handleSave}
        className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-4"
      >
        <h2 className="font-display text-xl font-bold">Shop Details</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-semibold mb-1">
              Your name
            </label>
            <input
              type="text"
              value={form.ownerName}
              onChange={(e) =>
                setForm((f) => ({ ...f, ownerName: e.target.value }))
              }
              className="w-full min-h-11 px-3.5 rounded-[12px] bg-light-background border-2 border-light-outline"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1">
              Shop name
            </label>
            <input
              type="text"
              value={form.shopName}
              onChange={(e) =>
                setForm((f) => ({ ...f, shopName: e.target.value }))
              }
              className="w-full min-h-11 px-3.5 rounded-[12px] bg-light-background border-2 border-light-outline"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-semibold mb-1">Place</label>
            <input
              type="text"
              value={form.location}
              onChange={(e) =>
                setForm((f) => ({ ...f, location: e.target.value }))
              }
              className="w-full min-h-11 px-3.5 rounded-[12px] bg-light-background border-2 border-light-outline"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1">Timings</label>
            <input
              type="text"
              value={form.timings}
              onChange={(e) =>
                setForm((f) => ({ ...f, timings: e.target.value }))
              }
              className="w-full min-h-11 px-3.5 rounded-[12px] bg-light-background border-2 border-light-outline"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold mb-1">
            Today&apos;s Special Note
          </label>
          <input
            type="text"
            value={form.specialText}
            onChange={(e) =>
              setForm((f) => ({ ...f, specialText: e.target.value }))
            }
            className="w-full min-h-11 px-3.5 rounded-[12px] bg-light-background border-2 border-light-outline"
          />
        </div>

        <div>
          <label htmlFor="settings-loyalty" className="block text-sm font-semibold mb-1">
            Loyalty Offer
          </label>
          <input
            id="settings-loyalty"
            type="text"
            value={form.loyaltyRule}
            onChange={(e) =>
              setForm((f) => ({ ...f, loyaltyRule: e.target.value }))
            }
            className="w-full min-h-11 px-3.5 rounded-[12px] bg-light-background border-2 border-light-outline"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="settings-audience" className="block text-sm font-semibold mb-1">
              Target Audience
            </label>
            <input
              id="settings-audience"
              type="text"
              value={form.targetAudience}
              onChange={(e) =>
                setForm((f) => ({ ...f, targetAudience: e.target.value }))
              }
              placeholder="e.g. Neighbourhood families & students"
              className="w-full min-h-11 px-3.5 rounded-[12px] bg-light-background border-2 border-light-outline"
            />
          </div>
          <div>
            <label htmlFor="settings-goal" className="block text-sm font-semibold mb-1">
              Primary Marketing Goal
            </label>
            <input
              id="settings-goal"
              type="text"
              value={form.businessGoal}
              onChange={(e) =>
                setForm((f) => ({ ...f, businessGoal: e.target.value }))
              }
              placeholder="e.g. Increase repeat WhatsApp orders"
              className="w-full min-h-11 px-3.5 rounded-[12px] bg-light-background border-2 border-light-outline"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold mb-1">
            Merchant UPI ID (for dynamic QR payments)
          </label>
          <div className="relative">
            <IndianRupee className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-light-on-surface-secondary" />
            <input
              type="text"
              placeholder="e.g. myshop@ybl or 9876543210@okicici"
              value={form.upiId}
              onChange={(e) =>
                setForm((f) => ({ ...f, upiId: e.target.value }))
              }
              className="w-full min-h-11 pl-9 pr-3.5 rounded-[12px] bg-light-background border-2 border-light-outline"
            />
          </div>
          <p className="text-xs text-light-on-surface-secondary pt-1">
            Walk-in customers scanning your storefront QR can pay exact order totals directly to this UPI ID.
          </p>
        </div>

        <button
          type="submit"
          className="w-full min-h-12 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-base inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Check className="w-5 h-5" />
          <span>Save changes</span>
        </button>
      </form>

      <ConnectedChannelsCard />

      <button
        type="button"
        onClick={() => {
          resetDemoData();
          navigate("home");
        }}
        className="w-full min-h-12 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-base inline-flex items-center justify-center gap-2 cursor-pointer"
      >
        <RotateCcw className="w-4 h-4" />
        <span>Restore sample shop data</span>
      </button>

      {/* Plan & Billing Card */}
      <section className="bg-peach rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-11 h-11 rounded-full bg-marigold text-on-marigold border-2 border-light-outline flex items-center justify-center shrink-0">
            <Crown className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <span className="font-display font-bold block">
              {planInfo.name} Plan
            </span>
            <span className="text-xs font-semibold text-light-on-surface-secondary block">
              {usageCounters.aiCallsUsed}/{planInfo.aiCallsPerMonth} AI calls · {usageCounters.exportsUsed}/{planInfo.exportsPerMonth} exports
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate("billing")}
          className="min-h-11 px-4 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_3px_0_#1B1F4B] font-semibold text-xs shrink-0 cursor-pointer"
        >
          Manage Plan
        </button>
      </section>

      {/* Firebase Authentication Account Section */}
      <section className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-11 h-11 rounded-full bg-leaf-soft text-on-leaf-soft border-2 border-light-outline flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <span className="font-display font-bold block">
              {user ? "Signed in with Firebase" : "Demo preview mode"}
            </span>
            <span className="text-sm text-light-on-surface-secondary truncate block">
              {user ? user.email || user.displayName || user.uid : "Not signed in yet"}
            </span>
          </div>
        </div>
        {user ? (
          <button
            type="button"
            onClick={() => signOutUser()}
            className="min-h-11 px-4 rounded-full bg-chilli-soft text-on-chilli-soft border-2 border-light-outline font-semibold text-sm inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setDemoBypass(false)}
            className="min-h-11 px-4 rounded-full bg-marigold text-on-marigold border-2 border-light-outline font-semibold text-sm inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign In</span>
          </button>
        )}
      </section>
    </AppShell>
  );
};
