import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Download,
  IndianRupee,
  Loader2,
  MessageCircle,
  Sparkles,
  TrendingUp,
  Users,
  Volume2,
} from "lucide-react";
import { AppShell } from "../components/AppShell";
import { useApp } from "../context/AppContext";
import {
  formatFirebaseAiError,
  generateAnalyticsCoachWithFirebaseAI,
  type FirebaseAnalyticsCoachResult,
} from "../services/firebaseAiClient";
import {
  buildAnalyticsCsv,
  computeShopAnalytics,
  type AnalyticsRecommendation,
  type ProductQuadrant,
} from "../utils/analyticsEngine";
import {
  suggestCampaignImprovements,
  summarizeCampaignResults,
} from "../utils/marketingAdvisor";

type ProductSortKey = "enquiries" | "margin" | "profit" | "potential";

const QUADRANT_BADGE: Record<ProductQuadrant, string> = {
  Star: "bg-leaf-soft text-on-leaf-soft",
  "Hidden Gem": "bg-marigold/30 text-light-on-background",
  "Volume Driver": "bg-sky text-on-sky",
  "Needs Attention": "bg-chilli-soft text-on-chilli-soft",
};

const PRIORITY_STYLE: Record<AnalyticsRecommendation["priority"], string> = {
  "Margin Guard": "bg-chilli-soft text-on-chilli-soft",
  "High Impact": "bg-marigold text-on-marigold",
  "Quick Win": "bg-leaf-soft text-on-leaf-soft",
  Audience: "bg-sky text-on-sky",
};

export const InsightsAnalytics: React.FC = () => {
  const {
    shop,
    language,
    products,
    orders,
    customers,
    offers,
    campaignPosts,
    campaignResults,
    feedPosts,
    weekStrip,
    tasks,
    toggleTask,
    navigate,
    setPendingAiJob,
    incrementUsage,
    showToast,
  } = useApp();

  const [playing, setPlaying] = useState(false);
  const [sortBy, setSortBy] = useState<ProductSortKey>("enquiries");
  const [quadrantFilter, setQuadrantFilter] = useState<ProductQuadrant | "All">("All");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiReport, setAiReport] = useState<FirebaseAnalyticsCoachResult | null>(null);

  const analytics = useMemo(
    () =>
      computeShopAnalytics({
        shop,
        products,
        orders,
        customers,
        offers,
        campaignPosts,
        feedPosts,
        weekStrip,
      }),
    [shop, products, orders, customers, offers, campaignPosts, feedPosts, weekStrip]
  );

  const campaignOverview = useMemo(
    () => summarizeCampaignResults(campaignResults),
    [campaignResults]
  );

  const campaignImprovements = useMemo(
    () => suggestCampaignImprovements(campaignResults),
    [campaignResults]
  );

  const sortedProducts = useMemo(() => {
    const filtered =
      quadrantFilter === "All"
        ? analytics.productRows
        : analytics.productRows.filter((row) => row.quadrant === quadrantFilter);

    return [...filtered].sort((a, b) => {
      if (sortBy === "margin") return b.marginPct - a.marginPct;
      if (sortBy === "profit") return b.unitProfit - a.unitProfit;
      if (sortBy === "potential") return b.estimatedProfitPotential - a.estimatedProfitPotential;
      return b.enquiries - a.enquiries;
    });
  }, [analytics.productRows, quadrantFilter, sortBy]);

  const maxEnquiries = Math.max(...analytics.productRows.map((p) => p.enquiries), 1);

  const totalChannelPosts = Math.max(
    1,
    analytics.channelCounts.whatsapp +
      analytics.channelCounts.instagramPosts +
      analytics.channelCounts.instagramReels
  );

  const summaryHeadline =
    analytics.topProduct && analytics.topProduct.enquiries > 0
      ? `${analytics.topProduct.name} drives ${analytics.topProduct.enquiries} enquiries with a ${analytics.avgMarginPct}% avg margin across your catalog.`
      : analytics.hiddenGem || analytics.topProduct
        ? `${(analytics.hiddenGem || analytics.topProduct)!.name} offers a ${(analytics.hiddenGem || analytics.topProduct)!.marginPct}% margin — promote it to spark enquiries.`
        : `${shop.shopName} has ${analytics.totalOrders} orders and ${analytics.whatsappOptedInCount} WhatsApp-reachable customers.`;

  const toggleAudio = () => {
    if (playing) {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      setPlaying(false);
      return;
    }

    setPlaying(true);
    const topRec = analytics.recommendations[0]?.title || "Promote your highest-margin item";
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(
          `${shop.shopName} analytics summary. Shop health score ${analytics.healthScore} out of 100. ` +
            `${summaryHeadline} Total revenue ₹${analytics.totalRevenueInr} across ${analytics.totalOrders} orders. ` +
            `Top recommendation: ${topRec}.`
        );
        utter.lang = "en-IN";
        utter.onend = () => setPlaying(false);
        utter.onerror = () => setPlaying(false);
        window.speechSynthesis.speak(utter);
      } catch {
        setPlaying(false);
      }
    }
    showToast("Playing analytics voice brief");
    setTimeout(() => setPlaying(false), 6000);
  };

  const handleExportCsv = () => {
    const csv = buildAnalyticsCsv(analytics);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = (shop.slug || shop.shopName || "marketmate").toLowerCase().replace(/[^a-z0-9-]+/g, "-");
    a.href = url;
    a.download = `${slug}-analytics-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
    incrementUsage("export");
    showToast("Analytics CSV report downloaded!");
  };

  const handleAskAiAnalyst = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const result = await generateAnalyticsCoachWithFirebaseAI({
        shopName: shop.shopName,
        businessType: shop.businessType,
        language,
        healthScore: analytics.healthScore,
        totalEnquiries: analytics.totalEnquiries,
        totalOrders: analytics.totalOrders,
        totalRevenueInr: analytics.totalRevenueInr,
        avgMarginPct: analytics.avgMarginPct,
        conversionRatePct: analytics.conversionRatePct,
        unsafeOfferCount: analytics.unsafeOfferCount,
        whatsappOptedInCount: analytics.whatsappOptedInCount,
        topProduct: analytics.topProduct
          ? {
              name: analytics.topProduct.name,
              enquiries: analytics.topProduct.enquiries,
              marginPct: analytics.topProduct.marginPct,
            }
          : null,
        hiddenGem: analytics.hiddenGem
          ? {
              name: analytics.hiddenGem.name,
              enquiries: analytics.hiddenGem.enquiries,
              marginPct: analytics.hiddenGem.marginPct,
            }
          : null,
        channelCounts: analytics.channelCounts,
      });
      setAiReport(result);
      incrementUsage("ai");
      showToast("AI growth analysis updated from your latest metrics");
    } catch (err) {
      setAiError(formatFirebaseAiError(err));
    } finally {
      setAiLoading(false);
    }
  };

  const handleRecommendationAction = (rec: AnalyticsRecommendation) => {
    if (rec.promoteProductName) {
      const product = products.find((p) => p.name === rec.promoteProductName);
      setPendingAiJob({
        mode: "magic",
        commandText: `Promote high-margin ${rec.promoteProductName} at ${shop.shopName} with a compelling WhatsApp & Instagram hook`,
        previewImageUrl: product?.imageUrl,
        productNameHint: rec.promoteProductName,
      });
    }
    navigate(rec.targetRoute);
  };

  const healthRadius = 38;
  const healthCircumference = 2 * Math.PI * healthRadius;
  const healthDashOffset =
    healthCircumference - (analytics.healthScore / 100) * healthCircumference;

  return (
    <AppShell activeNav="insights" maxWidthClass="max-w-md md:max-w-3xl lg:max-w-6xl">
      {/* Executive Health Hero Card */}
      <section className="bg-peach rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-light-surface border-2 border-light-outline text-xs font-bold uppercase tracking-wide">
                Live Business Analytics
              </span>
              <span
                className={`px-3 py-1 rounded-full border-2 border-light-outline text-xs font-bold ${
                  analytics.healthLabel === "Strong"
                    ? "bg-leaf-soft text-on-leaf-soft"
                    : analytics.healthLabel === "Steady"
                      ? "bg-sky text-on-sky"
                      : "bg-chilli-soft text-on-chilli-soft"
                }`}
              >
                Health: {analytics.healthLabel}
              </span>
            </div>
            <h1 className="font-display text-[28px] leading-[34px] sm:text-[34px] sm:leading-[40px] font-bold">
              {summaryHeadline}
            </h1>
            <p className="text-sm sm:text-base text-light-on-surface-secondary font-medium max-w-2xl">
              Calculated directly from {analytics.productRows.length} catalog items,{" "}
              {analytics.totalOrders} orders, {analytics.totalCustomers} contacts, and{" "}
              {analytics.activeDaysCount}/7 active posting days this week.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleAskAiAnalyst}
                disabled={aiLoading}
                className="min-h-11 px-4 py-2 rounded-full bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {aiLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2.5} />
                ) : (
                  <Sparkles className="w-4 h-4" strokeWidth={2.2} />
                )}
                <span>{aiLoading ? "Analyzing metrics..." : "Ask AI Analyst"}</span>
              </button>
              <button
                type="button"
                onClick={toggleAudio}
                className="min-h-11 px-4 py-2 rounded-full bg-light-surface text-light-on-background border-2 border-light-outline font-semibold text-sm inline-flex items-center gap-2 cursor-pointer hover:bg-light-surface-subtle"
              >
                <Volume2 className="w-4 h-4" strokeWidth={2.2} />
                <span>{playing ? "Playing brief..." : "Listen to brief"}</span>
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="min-h-11 px-4 py-2 rounded-full bg-light-surface text-light-on-background border-2 border-light-outline font-semibold text-sm inline-flex items-center gap-2 cursor-pointer hover:bg-light-surface-subtle"
              >
                <Download className="w-4 h-4" strokeWidth={2.2} />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {/* Shop Health Gauge */}
          <div className="shrink-0 bg-light-surface rounded-[24px] border-2 border-light-outline p-4 flex items-center gap-4 self-start lg:self-center">
            <div className="relative w-24 h-24 flex items-center justify-center shrink-0">
              <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
                <circle
                  cx="48"
                  cy="48"
                  r={healthRadius}
                  fill="none"
                  stroke="#EFE8DC"
                  strokeWidth="10"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={healthRadius}
                  fill="none"
                  stroke={
                    analytics.healthScore >= 75
                      ? "#1F7A46"
                      : analytics.healthScore >= 50
                        ? "#FF9F1C"
                        : "#C62828"
                  }
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={healthCircumference}
                  strokeDashoffset={healthDashOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-2xl font-bold tabular-nums leading-none">
                  {analytics.healthScore}
                </span>
                <span className="text-[11px] font-bold text-light-on-surface-secondary">
                  / 100
                </span>
              </div>
            </div>
            <div className="space-y-1 text-xs font-semibold">
              <p className="font-display text-sm font-bold">Growth Score</p>
              <p className="text-light-on-surface-secondary">
                Margin: {analytics.avgMarginPct}%
              </p>
              <p className="text-light-on-surface-secondary">
                Conversion: {analytics.conversionRatePct}%
              </p>
              <p className="text-light-on-surface-secondary">
                Cadence: {analytics.activeDaysCount}/7 days
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* AI Analyst Deeper Insights Panel */}
      {(aiReport || aiError) && (
        <section
          aria-live="polite"
          className="bg-sky/35 rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.1)] p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-on-sky" strokeWidth={2.2} />
              <h2 className="font-display text-xl font-bold">AI Growth Analyst Brief</h2>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-light-surface border-2 border-light-outline">
              Gemini 3.5 Flash Lite
            </span>
          </div>

          {aiError ? (
            <p className="text-sm font-semibold text-on-chilli-soft bg-chilli-soft rounded-2xl border-2 border-light-outline p-3.5">
              {aiError}
            </p>
          ) : aiReport ? (
            <>
              <p className="text-sm sm:text-base font-semibold">{aiReport.executiveSummary}</p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {aiReport.insights.map((item, idx) => (
                  <div
                    key={`${item.focusArea}-${idx}`}
                    className="bg-light-surface rounded-2xl border-2 border-light-outline p-4 space-y-2"
                  >
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-marigold/30 border border-light-outline text-xs font-bold">
                      {item.focusArea}
                    </span>
                    <p className="text-sm font-semibold">{item.finding}</p>
                    <p className="text-xs text-light-on-surface-secondary font-medium">
                      Next: {item.nextAction}
                    </p>
                  </div>
                ))}
              </div>
            </>
          ) : null}
        </section>
      )}

      {/* 4 Executive KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-light-surface rounded-[24px] border-2 border-light-outline shadow-[0_4px_0_rgba(27,31,75,0.1)] p-4 space-y-1.5">
          <div className="flex items-center justify-between text-light-on-surface-secondary">
            <span className="text-xs font-bold uppercase tracking-wide">Order Revenue</span>
            <IndianRupee className="w-4 h-4" />
          </div>
          <p className="font-display text-2xl sm:text-3xl font-bold tabular-nums">
            ₹{analytics.totalRevenueInr.toLocaleString("en-IN")}
          </p>
          <p className="text-xs font-semibold text-light-on-surface-secondary">
            Avg order ₹{analytics.avgOrderValueInr} · {analytics.completedOrders} completed
          </p>
        </div>

        <div className="bg-light-surface rounded-[24px] border-2 border-light-outline shadow-[0_4px_0_rgba(27,31,75,0.1)] p-4 space-y-1.5">
          <div className="flex items-center justify-between text-light-on-surface-secondary">
            <span className="text-xs font-bold uppercase tracking-wide">Enquiries</span>
            <TrendingUp className="w-4 h-4" />
          </div>
          <p className="font-display text-2xl sm:text-3xl font-bold tabular-nums">
            {analytics.totalEnquiries}
          </p>
          <p className="text-xs font-semibold text-on-leaf-soft">
            {analytics.conversionRatePct}% enquiry-to-order rate
          </p>
        </div>

        <div className="bg-light-surface rounded-[24px] border-2 border-light-outline shadow-[0_4px_0_rgba(27,31,75,0.1)] p-4 space-y-1.5">
          <div className="flex items-center justify-between text-light-on-surface-secondary">
            <span className="text-xs font-bold uppercase tracking-wide">Catalog Margin</span>
            <BarChart3 className="w-4 h-4" />
          </div>
          <p className="font-display text-2xl sm:text-3xl font-bold tabular-nums">
            {analytics.avgMarginPct}%
          </p>
          <p
            className={`text-xs font-semibold inline-flex items-center gap-1 ${
              analytics.unsafeOfferCount > 0 ? "text-on-chilli-soft" : "text-on-leaf-soft"
            }`}
          >
            {analytics.unsafeOfferCount > 0 ? (
              <>
                <AlertTriangle className="w-3.5 h-3.5" />
                {analytics.unsafeOfferCount} unsafe offer alert
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                All promo offers profitable
              </>
            )}
          </p>
        </div>

        <div className="bg-light-surface rounded-[24px] border-2 border-light-outline shadow-[0_4px_0_rgba(27,31,75,0.1)] p-4 space-y-1.5">
          <div className="flex items-center justify-between text-light-on-surface-secondary">
            <span className="text-xs font-bold uppercase tracking-wide">WhatsApp Reach</span>
            <Users className="w-4 h-4" />
          </div>
          <p className="font-display text-2xl sm:text-3xl font-bold tabular-nums">
            {analytics.whatsappOptedInCount}/{analytics.totalCustomers}
          </p>
          <p className="text-xs font-semibold text-light-on-surface-secondary">
            {analytics.whatsappOptInRatePct}% opted in · {analytics.vipCount} VIP
          </p>
        </div>
      </section>

      {/* Conversion Funnel + Weekly Momentum & Channel Mix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Funnel Card */}
        <section className="lg:col-span-6 bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold">Conversion Funnel</h2>
              <p className="text-xs font-medium text-light-on-surface-secondary">
                How product interest turns into fulfilled orders
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate("orders")}
              className="text-xs font-bold px-3 py-1.5 rounded-full bg-light-surface-subtle border-2 border-light-outline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Orders</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3">
            {[
              {
                label: "1. Product Enquiries",
                value: analytics.totalEnquiries,
                sub: `${analytics.inStockCount} in-stock products active`,
                pct: 100,
                color: "bg-marigold",
              },
              {
                label: "2. Orders Received",
                value: analytics.totalOrders,
                sub: `${analytics.conversionRatePct}% conversion from enquiries`,
                pct: Math.max(12, Math.min(100, analytics.conversionRatePct * 2.2)),
                color: "bg-sky",
              },
              {
                label: "3. Orders Completed",
                value: analytics.completedOrders,
                sub: `₹${analytics.completedRevenueInr.toLocaleString("en-IN")} collected (${analytics.confirmedOrders} confirmed, ${analytics.newOrders} new)`,
                pct: Math.max(
                  10,
                  analytics.totalOrders > 0
                    ? Math.round((analytics.completedOrders / analytics.totalOrders) * 70)
                    : 10
                ),
                color: "bg-leaf-soft",
              },
            ].map((stage) => (
              <div key={stage.label} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold text-sm">{stage.label}</span>
                  <span className="font-display font-bold text-base tabular-nums">
                    {stage.value}
                  </span>
                </div>
                <div className="h-7 rounded-full bg-light-surface-subtle border-2 border-light-outline overflow-hidden">
                  <div
                    style={{ width: `${stage.pct}%` }}
                    className={`h-full ${stage.color} border-r-2 border-light-outline rounded-full transition-all duration-300`}
                  />
                </div>
                <p className="text-xs text-light-on-surface-secondary font-medium">{stage.sub}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Weekly Cadence + Channel Mix Card */}
        <section className="lg:col-span-6 bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-bold">Weekly Momentum & Channel Mix</h2>
                <p className="text-xs font-medium text-light-on-surface-secondary">
                  7-day posting consistency and format balance
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate("campaign-planner")}
                className="text-xs font-bold px-3 py-1.5 rounded-full bg-light-surface-subtle border-2 border-light-outline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Planner</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 7-Day Activity Bar Chart */}
            <div className="grid grid-cols-7 gap-2 pt-2 items-end h-28 bg-light-surface-subtle rounded-2xl border-2 border-light-outline p-3">
              {weekStrip.map((dot, idx) => {
                const heightPct =
                  dot.status === "done"
                    ? Math.min(100, 45 + (dot.count || 1) * 20)
                    : dot.status === "today"
                      ? 78
                      : dot.status === "planned"
                        ? 48
                        : 18;
                const barTone =
                  dot.status === "done"
                    ? "bg-leaf-soft"
                    : dot.status === "today"
                      ? "bg-marigold"
                      : dot.status === "planned"
                        ? "bg-sky"
                        : "bg-light-surface";
                return (
                  <div
                    key={`${dot.day}-${idx}`}
                    title={`${dot.day}: ${dot.status}${dot.count ? ` (${dot.count} posts)` : ""}`}
                    className="flex flex-col items-center justify-end h-full gap-1.5"
                  >
                    <div className="w-full flex-1 flex items-end justify-center">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`w-full max-w-[28px] ${barTone} border-2 border-light-outline rounded-t-lg transition-all`}
                      />
                    </div>
                    <span className="text-[11px] font-bold">{dot.day}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Channel Distribution Stacked Bar + Segment Pills */}
          <div className="space-y-2.5">
            <div className="flex justify-between text-xs font-bold">
              <span>Channel Output Mix</span>
              <span>{analytics.channelCounts.whatsapp + analytics.channelCounts.instagramPosts + analytics.channelCounts.instagramReels} total assets</span>
            </div>
            <div className="h-5 w-full rounded-full border-2 border-light-outline overflow-hidden flex bg-light-surface-subtle">
              <div
                style={{
                  width: `${Math.round((analytics.channelCounts.whatsapp / totalChannelPosts) * 100)}%`,
                }}
                className="bg-leaf-soft h-full border-r border-light-outline"
                title={`WhatsApp: ${analytics.channelCounts.whatsapp}`}
              />
              <div
                style={{
                  width: `${Math.round((analytics.channelCounts.instagramPosts / totalChannelPosts) * 100)}%`,
                }}
                className="bg-marigold h-full border-r border-light-outline"
                title={`Instagram Posts: ${analytics.channelCounts.instagramPosts}`}
              />
              <div
                style={{
                  width: `${Math.round((analytics.channelCounts.instagramReels / totalChannelPosts) * 100)}%`,
                }}
                className="bg-sky h-full"
                title={`Instagram Reels: ${analytics.channelCounts.instagramReels}`}
              />
            </div>
            <div className="flex flex-wrap gap-3 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-leaf-soft border border-light-outline" />
                WhatsApp ({analytics.channelCounts.whatsapp})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-marigold border border-light-outline" />
                IG Posts ({analytics.channelCounts.instagramPosts})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-sky border border-light-outline" />
                IG Reels ({analytics.channelCounts.instagramReels})
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Campaign Performance & Improvement Loop */}
      <section className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold">
              Campaign Results &amp; Improvement Suggestions
            </h2>
            <p className="text-xs font-medium text-light-on-surface-secondary">
              Performance across {campaignResults.length} tracked campaigns ({campaignOverview.ctrPct}% CTR · {campaignOverview.conversionRatePct}% conversion)
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("campaign-planner")}
            className="text-xs font-bold px-3 py-1.5 rounded-full bg-marigold text-on-marigold border-2 border-light-outline inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Open Campaign Planner</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {campaignImprovements.map((imp) => (
            <div
              key={imp.id}
              className="rounded-2xl border-2 border-light-outline bg-light-surface-subtle/60 p-4 flex flex-col justify-between gap-2"
            >
              <div className="space-y-1">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-peach/50 border border-light-outline text-[11px] font-bold">
                  {imp.priority}
                </span>
                <h3 className="font-display text-base font-bold">{imp.title}</h3>
                <p className="text-xs text-light-on-surface-secondary">{imp.rationale}</p>
              </div>
              <button
                type="button"
                onClick={() => navigate(imp.targetRoute)}
                className="self-start min-h-9 px-3 rounded-full bg-light-surface border-2 border-light-outline text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{imp.actionLabel}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Data-Backed Suggestions + Action Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-bold">
              Recommended Actions from Your Data
            </h2>
            <span className="text-xs font-bold text-light-on-surface-secondary">
              {analytics.recommendations.length} insights
            </span>
          </div>

          {analytics.recommendations.length === 0 ? (
            <div className="bg-leaf-soft text-on-leaf-soft rounded-[28px] border-2 border-light-outline p-5 font-semibold text-sm">
              Your catalog margins, stock, and multi-channel schedule look well balanced! Try Asking AI Analyst above for fresh seasonal campaign ideas.
            </div>
          ) : (
            <div className="space-y-3">
              {analytics.recommendations.map((rec) => (
                <article
                  key={rec.id}
                  className="bg-light-surface rounded-[24px] border-2 border-light-outline shadow-[0_4px_0_rgba(27,31,75,0.1)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full border border-light-outline text-xs font-bold ${
                          PRIORITY_STYLE[rec.priority]
                        }`}
                      >
                        {rec.priority}
                      </span>
                      <span className="text-xs font-bold text-light-on-surface-secondary">
                        {rec.metricBadge}
                      </span>
                    </div>
                    <h3 className="font-display text-base sm:text-lg font-bold">{rec.title}</h3>
                    <p className="text-xs sm:text-sm text-light-on-surface-secondary font-medium">
                      {rec.rationale}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRecommendationAction(rec)}
                    className="min-h-11 px-4 py-2 rounded-full bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_3px_0_#1B1F4B] font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 shrink-0 cursor-pointer self-start sm:self-center"
                  >
                    <span>{rec.actionLabel}</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Owner Action Checklist + Audience Summary */}
        <section className="lg:col-span-5 space-y-4">
          <div className="space-y-3">
            <h2 className="font-display text-2xl font-bold">Do This Next</h2>
            {tasks.map((task) => (
              <label
                key={task.id}
                className="flex items-center gap-3.5 p-4 rounded-[24px] bg-light-surface border-2 border-light-outline shadow-[0_4px_0_rgba(27,31,75,0.1)] cursor-pointer hover:bg-light-surface-subtle transition-colors"
              >
                <input
                  type="checkbox"
                  checked={task.done}
                  onChange={() => toggleTask(task.id)}
                  className="w-6 h-6 accent-[#1F7A46] rounded-[10px] shrink-0"
                />
                <span
                  className={`font-semibold text-sm sm:text-base ${
                    task.done ? "line-through text-light-on-surface-secondary" : ""
                  }`}
                >
                  {task.text}
                </span>
              </label>
            ))}
          </div>

          <div className="bg-sky/30 rounded-[24px] border-2 border-light-outline p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-display text-base font-bold inline-flex items-center gap-2">
                <MessageCircle className="w-4 h-4" /> Audience Segments
              </span>
              <button
                type="button"
                onClick={() => navigate("customers")}
                className="text-xs font-bold underline cursor-pointer"
              >
                Manage
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center pt-1">
              <div className="bg-light-surface rounded-xl border border-light-outline p-2">
                <p className="font-display text-lg font-bold tabular-nums">{analytics.vipCount}</p>
                <p className="text-[11px] font-bold text-light-on-surface-secondary">VIP</p>
              </div>
              <div className="bg-light-surface rounded-xl border border-light-outline p-2">
                <p className="font-display text-lg font-bold tabular-nums">
                  {analytics.regularCount}
                </p>
                <p className="text-[11px] font-bold text-light-on-surface-secondary">Regular</p>
              </div>
              <div className="bg-light-surface rounded-xl border border-light-outline p-2">
                <p className="font-display text-lg font-bold tabular-nums">
                  {analytics.nearbyCount}
                </p>
                <p className="text-[11px] font-bold text-light-on-surface-secondary">Nearby</p>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Product Profitability & Demand Performance Matrix */}
      <section className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold">
              Product Demand & Margin Performance
            </h2>
            <p className="text-xs font-medium text-light-on-surface-secondary">
              Spot Stars, Hidden Gems (high margin, low visibility), and Margin risks
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(["All", "Star", "Hidden Gem", "Volume Driver", "Needs Attention"] as const).map(
              (q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQuadrantFilter(q)}
                  className={`px-3 py-1.5 rounded-full border-2 border-light-outline text-xs font-bold cursor-pointer transition-colors ${
                    quadrantFilter === q
                      ? "bg-marigold text-on-marigold"
                      : "bg-light-surface-subtle text-light-on-background"
                  }`}
                >
                  {q}
                </button>
              )
            )}
            <select
              aria-label="Sort products"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as ProductSortKey)}
              className="px-3 py-1.5 rounded-full border-2 border-light-outline bg-light-surface text-xs font-bold cursor-pointer"
            >
              <option value="enquiries">Sort: Enquiries</option>
              <option value="margin">Sort: Margin %</option>
              <option value="profit">Sort: Unit Profit ₹</option>
              <option value="potential">Sort: Est. Profit ₹</option>
            </select>
          </div>
        </div>

        <div className="space-y-3">
          {sortedProducts.length === 0 ? (
            <p className="text-sm font-semibold text-light-on-surface-secondary py-4 text-center">
              No products match the &ldquo;{quadrantFilter}&rdquo; filter.
            </p>
          ) : (
            sortedProducts.map((row) => {
              const barPct = Math.max(8, Math.round((row.enquiries / maxEnquiries) * 100));
              const originalProduct = products.find((p) => p.id === row.id);
              return (
                <div
                  key={row.id}
                  className="rounded-2xl border-2 border-light-outline bg-light-surface-subtle/60 p-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
                >
                  <div className="md:col-span-4 flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-xl bg-light-surface border-2 border-light-outline flex items-center justify-center text-lg shrink-0">
                      {row.emoji}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-display font-bold text-sm sm:text-base truncate">
                          {row.name}
                        </p>
                        <span
                          className={`px-2 py-0.5 rounded-full border border-light-outline text-[11px] font-bold ${
                            QUADRANT_BADGE[row.quadrant]
                          }`}
                        >
                          {row.quadrant}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-light-on-surface-secondary tabular-nums">
                        Price ₹{row.price} · Cost ₹{row.costPrice} ·{" "}
                        {row.inStock ? "In Stock" : "Out of Stock"}
                      </p>
                    </div>
                  </div>

                  <div className="md:col-span-4 space-y-1">
                    <div className="flex justify-between text-xs font-bold tabular-nums">
                      <span>{row.enquiries} enquiries</span>
                      <span>{row.marginPct}% margin (₹{row.unitProfit}/unit)</span>
                    </div>
                    <div className="h-3.5 w-full rounded-full bg-light-surface border border-light-outline overflow-hidden">
                      <div
                        style={{ width: `${barPct}%` }}
                        className="h-full bg-marigold rounded-full"
                      />
                    </div>
                  </div>

                  <div className="md:col-span-2 text-left md:text-right">
                    <p className="text-[11px] font-bold text-light-on-surface-secondary uppercase">
                      Est. Gross Profit
                    </p>
                    <p className="font-display font-bold text-base tabular-nums">
                      ₹{row.estimatedProfitPotential.toLocaleString("en-IN")}
                    </p>
                  </div>

                  <div className="md:col-span-2 flex md:justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setPendingAiJob({
                          mode: "magic",
                          commandText: `Promote ${row.name} (₹${row.price}) at ${shop.shopName} to boost orders`,
                          previewImageUrl: originalProduct?.imageUrl,
                          productNameHint: row.name,
                        });
                        navigate("ai-processing");
                      }}
                      className="min-h-10 px-3.5 py-1.5 rounded-full bg-light-surface border-2 border-light-outline font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer hover:bg-marigold hover:text-on-marigold transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Promote</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </AppShell>
  );
};
