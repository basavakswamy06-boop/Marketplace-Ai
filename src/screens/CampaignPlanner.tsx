import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Instagram,
  Loader2,
  MessageCircle,
  Plus,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { AppShell } from "../components/AppShell";
import { SafeImage } from "../components/SafeImage";
import { useApp } from "../context/AppContext";
import {
  analyzeCampaignResultsWithFirebaseAI,
  generateTailoredCampaignWithFirebaseAI,
} from "../services/firebaseAiClient";
import {
  buildTailoredCampaignPlan,
  deriveCustomerGroupInsights,
  suggestCampaignImprovements,
  summarizeCampaignResults,
} from "../utils/marketingAdvisor";

const CAMPAIGN_GOALS = [
  "Boost Weekend Sales",
  "New Product Launch",
  "Win Back Quiet Regulars",
  "Festival & Family Pre-Orders",
] as const;

const CARD_PALETTES = [
  "bg-peach text-on-peach",
  "bg-sky text-on-sky",
  "bg-light-surface text-light-on-surface",
  "bg-leaf-soft text-on-leaf-soft",
] as const;

export const CampaignPlanner: React.FC = () => {
  const {
    campaignPosts,
    setCampaignPosts,
    campaignResults,
    addCampaignResult,
    preferredCampaignAudience,
    setPreferredCampaignAudience,
    campaignActivated,
    activateCampaign,
    openWhatsAppSheet,
    openInstagramSheet,
    shop,
    language,
    products,
    customers,
    orders,
    incrementUsage,
    showToast,
    navigate,
  } = useApp();

  const segments = useMemo(
    () => deriveCustomerGroupInsights({ shop, customers, orders, products }),
    [shop, customers, orders, products]
  );

  const audienceOptions = useMemo(
    () => [
      ...segments.map((s) => s.name),
      "First-Time Shoppers",
      "Weekend Families",
    ],
    [segments]
  );

  const [selectedProductId, setSelectedProductId] = useState<string>(
    products[0]?.id ?? ""
  );
  const [targetAudience, setTargetAudience] = useState<string>(
    preferredCampaignAudience || audienceOptions[0] || "Repeat Regulars"
  );
  const [campaignGoal, setCampaignGoal] = useState<string>(CAMPAIGN_GOALS[0]);
  const [channelFocus, setChannelFocus] = useState<"Omnichannel" | "WhatsApp" | "Instagram">(
    "Omnichannel"
  );
  const [generating, setGenerating] = useState(false);

  // Campaign result logging state
  const [showLogForm, setShowLogForm] = useState(false);
  const [resTitle, setResTitle] = useState(
    campaignPosts[0]?.title || "Weekend Special Campaign"
  );
  const [resChannel, setResChannel] = useState<"WhatsApp" | "Instagram">("WhatsApp");
  const [resImpressions, setResImpressions] = useState("250");
  const [resEnquiries, setResEnquiries] = useState("24");
  const [resOrders, setResOrders] = useState("8");
  const [resRevenue, setResRevenue] = useState("1440");
  const [resSpend, setResSpend] = useState("0");

  // AI improvement coach state
  const [coachLoading, setCoachLoading] = useState(false);
  const [aiCoachSummary, setAiCoachSummary] = useState<string | null>(null);
  const [aiCoachItems, setAiCoachItems] = useState<
    Array<{ title: string; rationale: string; nextAction: string }>
  >([]);

  const [showConfirmSheet, setShowConfirmSheet] = useState(false);

  useEffect(() => {
    if (preferredCampaignAudience) {
      setTargetAudience(preferredCampaignAudience);
      setPreferredCampaignAudience(null);
    }
  }, [preferredCampaignAudience, setPreferredCampaignAudience]);

  const selectedProduct = useMemo(
    () =>
      products.find((p) => p.id === selectedProductId) ??
      products[0] ?? {
        id: "default-prod",
        name: shop.whatYouSell || "Today's Special",
        description: "Fresh local specialty",
        price: 180,
        costPrice: 80,
        emoji: "📣",
        inStock: true,
        enquiries: 5,
      },
    [products, selectedProductId, shop.whatYouSell]
  );

  const resultsOverview = useMemo(
    () => summarizeCampaignResults(campaignResults),
    [campaignResults]
  );

  const dataImprovements = useMemo(
    () => suggestCampaignImprovements(campaignResults),
    [campaignResults]
  );

  const handleGenerateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const deterministicPosts = buildTailoredCampaignPlan({
        shop,
        product: selectedProduct,
        targetAudience,
        goal: campaignGoal,
        channelFocus,
        days: 4,
      });

      let generated = deterministicPosts;
      try {
        const aiRes = await generateTailoredCampaignWithFirebaseAI({
          shopName: shop.shopName,
          businessType: shop.businessType,
          location: shop.location,
          language,
          productName: selectedProduct.name,
          priceInr: selectedProduct.price,
          targetAudience,
          goal: campaignGoal,
          channelFocus,
          days: 4,
        });
        if (Array.isArray(aiRes.posts) && aiRes.posts.length > 0) {
          generated = aiRes.posts.slice(0, 6).map((p, idx) => ({
            dayLabel: `${p.dayLabel}${p.bestTime ? ` (${p.bestTime})` : ""}`,
            channel: p.channel === "Instagram" ? "Instagram" : "WhatsApp",
            title: p.title,
            imageUrl: selectedProduct.imageUrl,
            emoji: selectedProduct.emoji || "📣",
            bgClass: CARD_PALETTES[idx % CARD_PALETTES.length],
            caption: p.caption,
            targetAudience,
            productName: selectedProduct.name,
            bestTime: p.bestTime,
            goal: campaignGoal,
          }));
        }
      } catch {
        // Fallback already prepared deterministically
      }

      const now = Date.now();
      setCampaignPosts(
        generated.map((post, idx) => ({
          ...post,
          id: `camp-${now}-${idx}`,
        }))
      );
      incrementUsage("ai");
      showToast(`Created ${generated.length}-post campaign for ${targetAudience}!`);
    } finally {
      setGenerating(false);
    }
  };

  const handleLogResult = (e: React.FormEvent) => {
    e.preventDefault();
    addCampaignResult({
      campaignTitle: resTitle.trim() || selectedProduct.name,
      channel: resChannel,
      targetAudience,
      impressions: Math.max(0, Number(resImpressions) || 0),
      enquiries: Math.max(0, Number(resEnquiries) || 0),
      orders: Math.max(0, Number(resOrders) || 0),
      revenueInr: Math.max(0, Number(resRevenue) || 0),
      spendInr: Math.max(0, Number(resSpend) || 0),
      recordedAt: new Date().toISOString().slice(0, 10),
    });
    setShowLogForm(false);
    showToast("Campaign result saved & improvement tips updated!");
  };

  const handleAskAiCoach = async () => {
    setCoachLoading(true);
    try {
      const res = await analyzeCampaignResultsWithFirebaseAI({
        shopName: shop.shopName,
        language,
        results: campaignResults.slice(0, 6),
      });
      if (res.summary) setAiCoachSummary(res.summary);
      if (Array.isArray(res.improvements) && res.improvements.length > 0) {
        setAiCoachItems(res.improvements);
      }
      incrementUsage("ai");
      showToast("AI campaign improvements ready!");
    } catch {
      setAiCoachSummary(
        `Based on ${resultsOverview.totalOrders} orders and ₹${resultsOverview.totalRevenueInr.toLocaleString("en-IN")} revenue (${resultsOverview.conversionRatePct}% conversion), focus on your highest-converting segment and margin-safe offers below.`
      );
      setAiCoachItems(
        dataImprovements.map((d) => ({
          title: d.title,
          rationale: d.rationale,
          nextAction: d.actionLabel,
        }))
      );
    } finally {
      setCoachLoading(false);
    }
  };

  return (
    <AppShell activeNav="campaign-planner" maxWidthClass="max-w-xl lg:max-w-6xl">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <span className="text-sm font-semibold text-light-on-surface-secondary">
            Campaign Planner &amp; Optimization · {campaignActivated ? "Active" : "Draft"}
          </span>
          <h1 className="font-display text-[32px] leading-[38px] sm:text-[36px] sm:leading-[42px] font-bold">
            Your {campaignPosts.length} planned posts
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate("customers")}
            className="min-h-11 px-4 rounded-full bg-sky text-on-sky border-2 border-light-outline font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Target className="w-4 h-4" />
            <span>Target Groups</span>
          </button>
          <button
            type="button"
            onClick={() => navigate("magic-command")}
            className="min-h-11 px-4 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Voice / Magic Orb</span>
          </button>
        </div>
      </header>

      {/* AI Campaign Generator by Product & Target Audience */}
      <form
        onSubmit={handleGenerateCampaign}
        className="bg-peach/45 rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold">
              Suggest Campaign by Product &amp; Target Audience
            </h2>
            <p className="text-xs sm:text-sm font-medium text-light-on-surface-secondary">
              Pick what to promote and which customer group to reach — AI builds your multi-day schedule.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-light-surface border border-light-outline text-xs font-bold">
            AI Strategist
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label htmlFor="camp-product" className="block text-xs font-bold mb-1">
              Product / Service
            </label>
            <select
              id="camp-product"
              value={selectedProduct.id}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="w-full min-h-11 px-3 rounded-[14px] bg-light-surface border-2 border-light-outline text-sm font-semibold"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (₹{p.price})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="camp-audience" className="block text-xs font-bold mb-1">
              Target Customer Group
            </label>
            <select
              id="camp-audience"
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
              className="w-full min-h-11 px-3 rounded-[14px] bg-light-surface border-2 border-light-outline text-sm font-semibold"
            >
              {audienceOptions.map((aud) => (
                <option key={aud} value={aud}>
                  {aud}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="camp-goal" className="block text-xs font-bold mb-1">
              Campaign Goal
            </label>
            <select
              id="camp-goal"
              value={campaignGoal}
              onChange={(e) => setCampaignGoal(e.target.value)}
              className="w-full min-h-11 px-3 rounded-[14px] bg-light-surface border-2 border-light-outline text-sm font-semibold"
            >
              {CAMPAIGN_GOALS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="camp-channel" className="block text-xs font-bold mb-1">
              Channel Mix
            </label>
            <select
              id="camp-channel"
              value={channelFocus}
              onChange={(e) =>
                setChannelFocus(e.target.value as "Omnichannel" | "WhatsApp" | "Instagram")
              }
              className="w-full min-h-11 px-3 rounded-[14px] bg-light-surface border-2 border-light-outline text-sm font-semibold"
            >
              <option value="Omnichannel">WhatsApp + Instagram</option>
              <option value="WhatsApp">WhatsApp Focus</option>
              <option value="Instagram">Instagram Focus</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={generating}
          className="min-h-12 px-5 rounded-full bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {generating ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          <span>
            {generating ? "Generating tailored campaign..." : "Generate Tailored Campaign"}
          </span>
        </button>
      </form>

      {/* Colourful Day Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {campaignPosts.map((post) => (
          <article
            key={post.id}
            onClick={() => {
              if (post.channel === "Instagram") {
                openInstagramSheet({
                  mode: post.title.toLowerCase().includes("reel") ? "reel" : "post",
                  productName: post.productName || products[0]?.name || shop.whatYouSell || post.title,
                  priceInr: products[0]?.price ?? 180,
                  headline: post.title,
                  caption:
                    post.caption ||
                    `${post.title} at @${shop.slug} — fresh today!`,
                  hashtags: `#${shop.businessType.toLowerCase().replace(/[^a-z0-9]/g, "") || "localbusiness"} #shoplocal`,
                  emoji: post.emoji || "📣",
                });
              } else {
                openWhatsAppSheet({
                  title: post.title,
                  message:
                    post.caption ||
                    `${post.title} — fresh today! Reply here to order.`,
                });
              }
            }}
            className={`${post.bgClass} rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-4 flex items-center gap-4 cursor-pointer hover:-translate-y-0.5 transition-transform`}
          >
            <SafeImage
              src={post.imageUrl}
              alt={post.title}
              fallbackEmoji={post.emoji || "📣"}
              className="w-16 h-16 rounded-[18px] object-cover border-2 border-light-outline shrink-0"
              fallbackClassName="w-16 h-16 rounded-[18px] border-2 border-light-outline shrink-0"
            />
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span>{post.dayLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  {post.channel === "WhatsApp" ? (
                    <MessageCircle className="w-3.5 h-3.5" strokeWidth={2} />
                  ) : (
                    <Instagram className="w-3.5 h-3.5" strokeWidth={2} />
                  )}
                  {post.channel}
                </span>
                {post.targetAudience && (
                  <span className="px-2 py-0.5 rounded-full bg-light-surface/85 text-light-on-background border border-light-outline text-[11px] font-bold">
                    {post.targetAudience}
                  </span>
                )}
              </div>
              <h2 className="font-display text-lg font-bold leading-snug">
                {post.title}
              </h2>
              {post.caption && (
                <p className="text-xs opacity-85 line-clamp-2">{post.caption}</p>
              )}
            </div>
          </article>
        ))}
      </section>

      {/* Activate Campaign CTA */}
      <button
        type="button"
        onClick={() => setShowConfirmSheet(true)}
        className={`w-full min-h-14 py-3.5 px-6 rounded-full border-2 border-light-outline shadow-[0_5px_0_#1B1F4B] font-semibold text-base flex items-center justify-center gap-2 cursor-pointer transition-all ${
          campaignActivated
            ? "bg-leaf-soft text-on-leaf-soft"
            : "bg-leaf text-on-leaf hover:brightness-95 active:translate-y-0.5"
        }`}
      >
        <CheckCircle2 className="w-6 h-6" strokeWidth={2} />
        <span>
          {campaignActivated
            ? "Campaign is active this week"
            : "Activate campaign"}
        </span>
      </button>

      {/* Campaign Results & Improvement Suggestions */}
      <section className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold inline-flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-leaf" />
              <span>Campaign Results &amp; Improvement Suggestions</span>
            </h2>
            <p className="text-xs sm:text-sm font-medium text-light-on-surface-secondary">
              Track post performance and get AI-backed recommendations to improve conversion &amp; ROI.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowLogForm((v) => !v)}
              className="min-h-10 px-3.5 rounded-full bg-light-background border-2 border-light-outline font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{showLogForm ? "Hide form" : "Log campaign result"}</span>
            </button>
            <button
              type="button"
              disabled={coachLoading}
              onClick={handleAskAiCoach}
              className="min-h-10 px-3.5 rounded-full bg-marigold text-on-marigold border-2 border-light-outline font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {coachLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>Suggest AI Improvements</span>
            </button>
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="p-3 rounded-2xl bg-light-background border border-light-outline">
            <span className="text-[11px] font-bold uppercase text-light-on-surface-secondary block">
              Views / Reach
            </span>
            <span className="font-display text-xl font-bold tabular-nums">
              {resultsOverview.totalImpressions.toLocaleString("en-IN")}
            </span>
          </div>
          <div className="p-3 rounded-2xl bg-light-background border border-light-outline">
            <span className="text-[11px] font-bold uppercase text-light-on-surface-secondary block">
              Enquiries ({resultsOverview.ctrPct}%)
            </span>
            <span className="font-display text-xl font-bold tabular-nums">
              {resultsOverview.totalEnquiries}
            </span>
          </div>
          <div className="p-3 rounded-2xl bg-light-background border border-light-outline">
            <span className="text-[11px] font-bold uppercase text-light-on-surface-secondary block">
              Orders ({resultsOverview.conversionRatePct}%)
            </span>
            <span className="font-display text-xl font-bold tabular-nums">
              {resultsOverview.totalOrders}
            </span>
          </div>
          <div className="p-3 rounded-2xl bg-light-background border border-light-outline">
            <span className="text-[11px] font-bold uppercase text-light-on-surface-secondary block">
              Campaign Revenue
            </span>
            <span className="font-display text-xl font-bold tabular-nums">
              ₹{resultsOverview.totalRevenueInr.toLocaleString("en-IN")}
            </span>
          </div>
          <div className="p-3 rounded-2xl bg-light-background border border-light-outline">
            <span className="text-[11px] font-bold uppercase text-light-on-surface-secondary block">
              Ad ROAS
            </span>
            <span className="font-display text-xl font-bold tabular-nums">
              {resultsOverview.roas !== null ? `${resultsOverview.roas}x` : "Organic"}
            </span>
          </div>
        </div>

        {/* Optional Result Entry Form */}
        {showLogForm && (
          <form
            onSubmit={handleLogResult}
            className="p-4 rounded-2xl bg-light-background border-2 border-light-outline space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">Campaign Name</label>
                <input
                  type="text"
                  required
                  value={resTitle}
                  onChange={(e) => setResTitle(e.target.value)}
                  className="w-full min-h-10 px-3 rounded-xl bg-light-surface border-2 border-light-outline text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Channel</label>
                <select
                  value={resChannel}
                  onChange={(e) => setResChannel(e.target.value as "WhatsApp" | "Instagram")}
                  className="w-full min-h-10 px-3 rounded-xl bg-light-surface border-2 border-light-outline text-sm"
                >
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="Instagram">Instagram</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Impressions / Views</label>
                <input
                  type="number"
                  min={0}
                  value={resImpressions}
                  onChange={(e) => setResImpressions(e.target.value)}
                  className="w-full min-h-10 px-3 rounded-xl bg-light-surface border-2 border-light-outline text-sm tabular-nums"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">Enquiries</label>
                <input
                  type="number"
                  min={0}
                  value={resEnquiries}
                  onChange={(e) => setResEnquiries(e.target.value)}
                  className="w-full min-h-10 px-3 rounded-xl bg-light-surface border-2 border-light-outline text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Orders</label>
                <input
                  type="number"
                  min={0}
                  value={resOrders}
                  onChange={(e) => setResOrders(e.target.value)}
                  className="w-full min-h-10 px-3 rounded-xl bg-light-surface border-2 border-light-outline text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Revenue (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={resRevenue}
                  onChange={(e) => setResRevenue(e.target.value)}
                  className="w-full min-h-10 px-3 rounded-xl bg-light-surface border-2 border-light-outline text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Ad Spend (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={resSpend}
                  onChange={(e) => setResSpend(e.target.value)}
                  className="w-full min-h-10 px-3 rounded-xl bg-light-surface border-2 border-light-outline text-sm tabular-nums"
                />
              </div>
            </div>
            <button
              type="submit"
              className="min-h-10 px-4 rounded-full bg-leaf text-on-leaf border-2 border-light-outline font-semibold text-xs cursor-pointer"
            >
              Save Result &amp; Recalculate Tips
            </button>
          </form>
        )}

        {/* Logged Campaign Results List */}
        <div className="space-y-2">
          {campaignResults.map((r) => {
            const conv = r.enquiries > 0 ? Math.round((r.orders / r.enquiries) * 100) : 0;
            return (
              <div
                key={r.id}
                className="p-3 rounded-2xl bg-light-background border border-light-outline flex flex-wrap items-center justify-between gap-2 text-xs font-semibold"
              >
                <div>
                  <span className="font-display text-sm font-bold">{r.campaignTitle}</span>
                  <span className="text-light-on-surface-secondary ml-2">
                    · {r.channel} · {r.targetAudience} ({r.recordedAt})
                  </span>
                </div>
                <div className="flex flex-wrap gap-3 tabular-nums">
                  <span>{r.impressions} views</span>
                  <span>{r.enquiries} enquiries</span>
                  <span>{r.orders} orders ({conv}%)</span>
                  <span className="text-leaf font-bold">₹{r.revenueInr.toLocaleString("en-IN")}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Improvement Suggestions */}
        {aiCoachSummary && (
          <div className="p-4 rounded-2xl bg-sky/35 border-2 border-light-outline space-y-2">
            <p className="text-sm font-bold">{aiCoachSummary}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {aiCoachItems.map((item, idx) => (
                <div
                  key={`${item.title}-${idx}`}
                  className="p-3 rounded-xl bg-light-surface border border-light-outline space-y-1"
                >
                  <p className="text-xs font-bold">{item.title}</p>
                  <p className="text-xs text-light-on-surface-secondary">{item.rationale}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {dataImprovements.map((imp) => (
            <div
              key={imp.id}
              className="p-4 rounded-2xl bg-peach/30 border-2 border-light-outline flex flex-col justify-between gap-3"
            >
              <div className="space-y-1">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-light-surface border border-light-outline text-[11px] font-bold">
                  {imp.priority}
                </span>
                <h3 className="font-display text-base font-bold">{imp.title}</h3>
                <p className="text-xs text-light-on-surface-secondary font-medium">
                  {imp.rationale}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate(imp.targetRoute)}
                className="self-start min-h-9 px-3.5 rounded-full bg-light-surface border-2 border-light-outline text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>{imp.actionLabel}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Confirmation Sheet */}
      {showConfirmSheet && (
        <div
          className="fixed inset-0 bg-[#1B1F4B]/40 z-50 flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Activate weekly posts"
        >
          <div className="max-w-md w-full bg-light-surface rounded-[32px] border-2 border-light-outline shadow-[0_6px_0_#1B1F4B] p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold">
              Ready to turn on this week&apos;s posts?
            </h2>
            <p className="text-base text-light-on-surface-secondary">
              We will remind you on WhatsApp right before each post goes out.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowConfirmSheet(false)}
                className="min-h-12 px-5 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-base cursor-pointer"
              >
                Not yet
              </button>
              <button
                type="button"
                onClick={() => {
                  activateCampaign();
                  setShowConfirmSheet(false);
                }}
                className="flex-1 min-h-12 px-5 rounded-full bg-leaf text-on-leaf border-2 border-light-outline font-semibold text-base cursor-pointer"
              >
                Yes, turn it on
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
