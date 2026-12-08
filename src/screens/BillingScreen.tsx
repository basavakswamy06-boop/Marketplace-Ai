import React, { useState } from "react";
import {
  ArrowLeft,
  Calculator,
  Check,
  Crown,
  Loader2,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import { AppShell } from "../components/AppShell";
import { useApp } from "../context/AppContext";
import {
  MONETIZATION_ADDONS,
  SUBSCRIPTION_PLANS,
  type PlanDefinition,
} from "../data/plansData";
import type { BillingCycle } from "../types";
import {
  COMPETITOR_COMPARISON,
  EXPANSION_ROADMAP,
  SMB_BENEFITS,
  TARGET_CUSTOMER_SEGMENTS_B2B,
} from "../utils/marketingAdvisor";

export const BillingScreen: React.FC = () => {
  const {
    shop,
    products,
    plan,
    planInfo,
    billingCycle,
    usageCounters,
    upgradePlan,
    purchasedAddons,
    purchaseAddon,
    navigate,
  } = useApp();

  const [cycle, setCycle] = useState<BillingCycle>(billingCycle);
  const [checkoutPlan, setCheckoutPlan] = useState<PlanDefinition | null>(null);
  const [upgrading, setUpgrading] = useState(false);

  const avgProductPrice =
    products.length > 0
      ? Math.round(
          products.reduce((sum, p) => sum + (Number(p.price) || 0), 0) /
            products.length
        )
      : 180;
  const starterOrdersToPayOff = Math.max(1, Math.ceil(299 / Math.max(avgProductPrice, 1)));

  const aiPercent = Math.min(
    100,
    Math.round((usageCounters.aiCallsUsed / Math.max(planInfo.aiCallsPerMonth, 1)) * 100)
  );
  const exportPercent = Math.min(
    100,
    Math.round((usageCounters.exportsUsed / Math.max(planInfo.exportsPerMonth, 1)) * 100)
  );
  const prodLimit = planInfo.maxProducts ?? "∞";

  const handleConfirmCheckout = async () => {
    if (!checkoutPlan) return;
    setUpgrading(true);
    try {
      await upgradePlan(checkoutPlan.id, cycle);
      setCheckoutPlan(null);
    } finally {
      setUpgrading(false);
    }
  };

  return (
    <AppShell activeNav="billing" maxWidthClass="max-w-xl lg:max-w-6xl">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate("home")}
            className="min-h-11 px-4 rounded-full bg-light-surface border-2 border-light-outline inline-flex items-center gap-1.5 font-semibold text-sm cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Home</span>
          </button>
          <div>
            <span className="text-xs font-bold text-leaf block">
              @{shop.slug} · Current Plan: {planInfo.name}
            </span>
            <h1 className="font-display text-[28px] leading-[34px] font-bold">
              Plans &amp; Growth Upgrades
            </h1>
          </div>
        </div>

        {/* Monthly / Annual Billing Switch */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-light-surface border-2 border-light-outline">
          <button
            type="button"
            onClick={() => setCycle("monthly")}
            className={`min-h-9 px-3.5 rounded-full text-xs font-semibold cursor-pointer ${
              cycle === "monthly"
                ? "bg-marigold text-on-marigold border border-light-outline"
                : "text-light-on-surface-secondary"
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setCycle("annual")}
            className={`min-h-9 px-3.5 rounded-full text-xs font-semibold cursor-pointer ${
              cycle === "annual"
                ? "bg-marigold text-on-marigold border border-light-outline"
                : "text-light-on-surface-secondary"
            }`}
          >
            Annual (2 mos free)
          </button>
        </div>
      </header>

      {/* Live Usage Meter + ROI Calculator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-7 bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">This Month&apos;s Usage</h2>
            <span className="px-3 py-1 rounded-full bg-leaf-soft text-on-leaf-soft border border-light-outline text-xs font-bold">
              {planInfo.name} Tier
            </span>
          </div>

          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span>AI Generations</span>
                <span className="tabular-nums">
                  {usageCounters.aiCallsUsed} / {planInfo.aiCallsPerMonth}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-light-background border border-light-outline overflow-hidden">
                <div
                  className="h-full bg-marigold transition-all"
                  style={{ width: `${Math.max(4, aiPercent)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span>Poster &amp; Logo Exports</span>
                <span className="tabular-nums">
                  {usageCounters.exportsUsed} / {planInfo.exportsPerMonth}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-light-background border border-light-outline overflow-hidden">
                <div
                  className="h-full bg-leaf transition-all"
                  style={{ width: `${Math.max(4, exportPercent)}%` }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-1 text-xs font-semibold text-light-on-surface-secondary">
              <span>Catalog Products</span>
              <span className="tabular-nums font-bold text-light-on-background">
                {products.length} / {prodLimit}
              </span>
            </div>
          </div>
        </section>

        <section className="lg:col-span-5 bg-peach rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold">
            <Calculator className="w-4 h-4" />
            <span>Pay-for-Itself ROI</span>
          </div>
          <h2 className="font-display text-xl font-bold leading-snug">
            Just {starterOrdersToPayOff} extra order{starterOrdersToPayOff > 1 ? "s" : ""}/month covers Starter!
          </h2>
          <p className="text-sm leading-relaxed">
            Your average item price is <strong>₹{avgProductPrice}</strong>. Every watermark-free Instagram Reel &amp; WhatsApp post after that is pure profit for {shop.shopName}.
          </p>
        </section>
      </div>

      {/* 3 Subscription Tiers */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
        {SUBSCRIPTION_PLANS.map((tier) => {
          const isCurrent = tier.id === plan;
          const displayPrice =
            cycle === "annual" ? Math.round(tier.annualPriceInr / 12) : tier.monthlyPriceInr;

          return (
            <article
              key={tier.id}
              className={`${tier.highlightClass} rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.14)] p-5 flex flex-col justify-between gap-4`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-2xl font-bold">{tier.name}</h2>
                  {tier.badge && (
                    <span className="px-2.5 py-0.5 rounded-full bg-light-surface text-light-on-background border border-light-outline text-xs font-bold inline-flex items-center gap-1">
                      <Crown className="w-3.5 h-3.5 text-marigold" />
                      <span>{tier.badge}</span>
                    </span>
                  )}
                </div>

                <div>
                  <div className="flex items-baseline gap-1">
                    <span className="font-display text-3xl font-extrabold tabular-nums">
                      ₹{displayPrice}
                    </span>
                    <span className="text-xs font-semibold opacity-80">/ month</span>
                  </div>
                  {cycle === "annual" && tier.annualPriceInr > 0 && (
                    <span className="text-xs font-semibold opacity-85 block">
                      Billed ₹{tier.annualPriceInr}/year
                    </span>
                  )}
                  <p className="text-sm font-medium mt-1 opacity-90">{tier.tagline}</p>
                </div>

                <ul className="space-y-2 pt-2 border-t border-light-outline/20">
                  {tier.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2 text-xs font-semibold">
                      <Check className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={2.5} />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={isCurrent}
                onClick={() => setCheckoutPlan(tier)}
                className={`w-full min-h-12 px-4 rounded-full border-2 border-light-outline font-semibold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  isCurrent
                    ? "bg-light-surface/70 text-light-on-background opacity-80 cursor-default"
                    : "bg-leaf text-on-leaf shadow-[0_4px_0_#1B1F4B] hover:brightness-95"
                }`}
              >
                {isCurrent ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Current Plan</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {tier.monthlyPriceInr === 0 ? "Switch to Free" : `Upgrade to ${tier.name}`}
                    </span>
                  </>
                )}
              </button>
            </article>
          );
        })}
      </section>

      {/* High-Margin Add-On Packs */}
      <section className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-leaf" />
          <div>
            <h2 className="font-display text-xl font-bold">
              Boost Packs &amp; Services
            </h2>
            <p className="text-xs font-semibold text-light-on-surface-secondary">
              Optional one-time &amp; seasonal growth packs for every shop category
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {MONETIZATION_ADDONS.map((addon) => {
            const unlocked = purchasedAddons.includes(addon.id);
            return (
              <div
                key={addon.id}
                className="p-4 rounded-[20px] bg-light-background border-2 border-light-outline flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-sky text-on-sky border border-light-outline text-xs font-bold">
                    {addon.priceLabel}
                  </span>
                  <h3 className="font-display text-base font-bold leading-snug">
                    {addon.title}
                  </h3>
                  <p className="text-xs text-light-on-surface-secondary leading-relaxed">
                    {addon.description}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={unlocked}
                  onClick={() => purchaseAddon(addon.id, addon.title)}
                  className={`min-h-10 px-3.5 rounded-full border-2 border-light-outline font-semibold text-xs cursor-pointer ${
                    unlocked
                      ? "bg-leaf-soft text-on-leaf-soft"
                      : "bg-marigold text-on-marigold shadow-[0_3px_0_#1B1F4B]"
                  }`}
                >
                  {unlocked ? "Active in Your Shop ✓" : "Activate Pack"}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Business Model, Competitor Comparison & Expansion Plan */}
      <section
        aria-label="Business model and competitor comparison"
        className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-5"
      >
        <div>
          <span className="text-xs font-bold uppercase tracking-wide text-leaf block">
            Business Model &amp; Growth Strategy
          </span>
          <h2 className="font-display text-2xl font-bold">
            Why Small Businesses Choose MarketMate AI
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl bg-peach/30 border-2 border-light-outline space-y-2.5">
            <h3 className="font-display text-base font-bold">Target Customers</h3>
            <ul className="space-y-2 text-xs">
              {TARGET_CUSTOMER_SEGMENTS_B2B.map((seg) => (
                <li key={seg.title}>
                  <strong>{seg.title}:</strong> {seg.need}
                </li>
              ))}
            </ul>
          </div>

          <div className="p-4 rounded-2xl bg-sky/30 border-2 border-light-outline space-y-2.5">
            <h3 className="font-display text-base font-bold">How Small Businesses Benefit</h3>
            <ul className="space-y-1.5 text-xs">
              {SMB_BENEFITS.map((benefit) => (
                <li key={benefit} className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-leaf shrink-0 mt-0.5" />
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Competitor Comparison Table */}
        <div className="space-y-2">
          <h3 className="font-display text-lg font-bold">Competitor Comparison</h3>
          <div className="overflow-x-auto rounded-2xl border-2 border-light-outline">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-light-background border-b-2 border-light-outline">
                <tr>
                  <th className="p-3 font-bold">Capability</th>
                  <th className="p-3 font-bold text-leaf">MarketMate AI</th>
                  <th className="p-3 font-bold">Marketing Agency</th>
                  <th className="p-3 font-bold">Generic Design Tools</th>
                  <th className="p-3 font-bold">Delivery Aggregators</th>
                </tr>
              </thead>
              <tbody>
                {COMPETITOR_COMPARISON.map((row) => (
                  <tr key={row.capability} className="border-t border-light-outline/30">
                    <td className="p-3 font-semibold">{row.capability}</td>
                    <td className="p-3 font-bold bg-leaf-soft/35">{row.marketMate}</td>
                    <td className="p-3 text-light-on-surface-secondary">{row.marketingAgency}</td>
                    <td className="p-3 text-light-on-surface-secondary">{row.genericDesignTools}</td>
                    <td className="p-3 text-light-on-surface-secondary">{row.deliveryAggregators}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Platform Expansion Plan */}
        <div className="p-4 rounded-2xl bg-light-background border-2 border-light-outline space-y-2">
          <h3 className="font-display text-base font-bold">
            How MarketMate AI Expands to More Businesses
          </h3>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
            {EXPANSION_ROADMAP.map((item) => (
              <li
                key={item}
                className="p-3 rounded-xl bg-light-surface border border-light-outline font-medium"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Checkout Preview Modal */}
      {checkoutPlan && (
        <div
          className="fixed inset-0 bg-[#1B1F4B]/50 z-50 flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Confirm ${checkoutPlan.name} plan`}
        >
          <div className="max-w-md w-full bg-light-surface rounded-[32px] border-2 border-light-outline shadow-[0_6px_0_#1B1F4B] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold">
                Switch to {checkoutPlan.name}
              </h2>
              <button
                type="button"
                onClick={() => setCheckoutPlan(null)}
                aria-label="Close checkout"
                className="w-10 h-10 rounded-full bg-light-background border-2 border-light-outline flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-[20px] bg-peach text-on-peach border-2 border-light-outline space-y-1">
              <p className="font-display text-lg font-bold">
                {checkoutPlan.name} Plan ({cycle})
              </p>
              <p className="text-sm font-semibold">
                {checkoutPlan.monthlyPriceInr === 0
                  ? "₹0 / month"
                  : cycle === "annual"
                    ? `₹${checkoutPlan.annualPriceInr} / year (saves 2 months)`
                    : `₹${checkoutPlan.monthlyPriceInr} / month`}
              </p>
              <p className="text-xs opacity-90 pt-1">
                Includes {checkoutPlan.aiCallsPerMonth} AI generations/mo,{" "}
                {checkoutPlan.exportsPerMonth} exports/mo, and{" "}
                {checkoutPlan.watermarkFree ? "watermark-free" : "watermarked"} visuals.
              </p>
            </div>

            <p className="text-xs text-light-on-surface-secondary">
              Preview mode: activates immediately in your shop workspace (ready to connect Razorpay / Stripe UPI checkout in production).
            </p>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setCheckoutPlan(null)}
                className="min-h-12 px-5 rounded-full bg-light-background border-2 border-light-outline font-semibold text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={upgrading}
                onClick={handleConfirmCheckout}
                className="flex-1 min-h-12 px-5 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {upgrading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>Confirm &amp; Activate</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
