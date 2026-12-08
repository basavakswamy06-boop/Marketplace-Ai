import React from "react";
import {
  BarChart3,
  Camera,
  Check,
  Crown,
  DoorOpen,
  Film,
  Instagram,
  LayoutTemplate,
  LogIn,
  LogOut,
  Mic,
  Package,
  Palette,
  Send,
  Settings,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Users,
  Workflow,
} from "lucide-react";
import { AppShell } from "../components/AppShell";
import { ChannelPublishBar } from "../components/ChannelPublishBar";
import { FeatureSlideshow } from "../components/FeatureSlideshow";
import { SafeImage } from "../components/SafeImage";
import { useApp } from "../context/AppContext";
import { useAuth } from "../context/AuthContext";
import { LANGUAGE_LABELS } from "../data/sampleData";

export const HomeDashboard: React.FC = () => {
  const {
    shop,
    language,
    quickStatus,
    setQuickStatus,
    activeDraft,
    products,
    orders,
    feedPosts,
    planInfo,
    weekStrip,
    navigate,
    openInstagramSheet,
    showToast,
  } = useApp();
  const { user, signOutUser, setDemoBypass } = useAuth();

  const labels = LANGUAGE_LABELS[language] ?? LANGUAGE_LABELS.English;

  const handleStatusChange = (status: "open" | "sold-out" | "special") => {
    setQuickStatus(status);
    if (status === "open") showToast("Shop is marked Open");
    if (status === "sold-out") showToast("Marked Sold Out for today");
    if (status === "special") showToast("Today's Special highlight is live!");
  };

  return (
    <AppShell activeNav="home" maxWidthClass="max-w-xl lg:max-w-6xl">
      {/* Header with Simple Mode Switch & Settings */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate("my-shop")}
          className="flex items-center gap-3 text-left shrink-0 cursor-pointer"
        >
          <SafeImage
            src={shop.avatarUrl}
            alt={shop.ownerName}
            fallbackEmoji="🏪"
            className="w-11 h-11 rounded-full object-cover border-2 border-light-outline shrink-0"
            fallbackClassName="w-11 h-11 rounded-full border-2 border-light-outline shrink-0"
          />
          <div className="min-w-0 max-w-[180px] sm:max-w-[260px]">
            <span className="font-display font-bold text-base sm:text-lg block truncate leading-tight">
              {shop.shopName}
            </span>
            <span className="text-xs font-semibold text-light-on-surface-secondary block truncate">
              @{shop.slug}
            </span>
          </div>
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate("billing")}
            className="min-h-11 px-3 rounded-full bg-marigold text-on-marigold border-2 border-light-outline inline-flex items-center gap-1.5 font-semibold text-xs cursor-pointer whitespace-nowrap"
          >
            <Crown className="w-4 h-4" strokeWidth={2} />
            <span>{planInfo.name}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate("simple-mode")}
            className="min-h-11 px-3.5 rounded-full bg-light-surface border-2 border-light-outline inline-flex items-center gap-1.5 font-semibold text-sm cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" strokeWidth={2} />
            <span>Simple mode</span>
          </button>
          <button
            type="button"
            onClick={() => navigate("settings")}
            aria-label="Settings"
            className="min-h-11 min-w-11 rounded-full bg-light-surface border-2 border-light-outline flex items-center justify-center cursor-pointer"
          >
            <Settings className="w-5 h-5" strokeWidth={2} />
          </button>
          {user ? (
            <button
              type="button"
              onClick={() => signOutUser()}
              aria-label="Sign out"
              title={`Signed in as ${user.email || user.displayName || "user"}`}
              className="min-h-11 px-3 rounded-full bg-light-surface border-2 border-light-outline inline-flex items-center gap-1.5 font-semibold text-xs cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" strokeWidth={2} />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setDemoBypass(false)}
              className="min-h-11 px-3 rounded-full bg-marigold text-on-marigold border-2 border-light-outline inline-flex items-center gap-1.5 font-semibold text-xs cursor-pointer whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" strokeWidth={2} />
              <span>Sign in</span>
            </button>
          )}
        </div>
      </header>

      {/* Main 2-column grid on desktop, 1-col stack on mobile */}
      <FeatureSlideshow />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Social-Media-Handle Hero Card */}
          <section className="bg-peach rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-light-surface border border-light-outline text-xs font-bold mb-1.5">
                  @{shop.slug} · {shop.businessType}
                </span>
                <h1 className="font-display text-[30px] leading-[36px] sm:text-[34px] sm:leading-[40px] font-bold">
                  {labels.greeting}, {shop.ownerName}
                </h1>
                {(shop.whatYouSell || shop.location) && (
                  <p className="text-sm font-medium text-light-on-surface-secondary mt-1">
                    {shop.whatYouSell}
                    {shop.whatYouSell && shop.location ? " · " : ""}
                    {shop.location}
                  </p>
                )}
              </div>
              <div className="flex gap-2 text-center">
                <div className="px-3 py-1.5 rounded-[14px] bg-light-surface border border-light-outline">
                  <span className="font-display text-base font-bold block tabular-nums">{products.length}</span>
                  <span className="text-[11px] font-semibold text-light-on-surface-secondary">Products</span>
                </div>
                <div className="px-3 py-1.5 rounded-[14px] bg-light-surface border border-light-outline">
                  <span className="font-display text-base font-bold block tabular-nums">{feedPosts.length}</span>
                  <span className="text-[11px] font-semibold text-light-on-surface-secondary">Posted</span>
                </div>
                <div className="px-3 py-1.5 rounded-[14px] bg-light-surface border border-light-outline">
                  <span className="font-display text-base font-bold block tabular-nums">{orders.length}</span>
                  <span className="text-[11px] font-semibold text-light-on-surface-secondary">Orders</span>
                </div>
              </div>
            </div>

            {/* 3-Way Quick Toggle Row */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleStatusChange("open")}
                className={`min-h-11 px-3.5 rounded-full border-2 border-light-outline font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  quickStatus === "open"
                    ? "bg-leaf text-on-leaf"
                    : "bg-light-surface text-light-on-background"
                }`}
              >
                <DoorOpen className="w-4 h-4" strokeWidth={2} />
                <span>Open</span>
              </button>
              <button
                type="button"
                onClick={() => handleStatusChange("sold-out")}
                className={`min-h-11 px-3.5 rounded-full border-2 border-light-outline font-semibold text-sm cursor-pointer whitespace-nowrap ${
                  quickStatus === "sold-out"
                    ? "bg-chilli-soft text-on-chilli-soft"
                    : "bg-light-surface text-light-on-background"
                }`}
              >
                Sold out today
              </button>
              <button
                type="button"
                onClick={() => handleStatusChange("special")}
                className={`min-h-11 px-3.5 rounded-full border-2 border-light-outline font-semibold text-sm cursor-pointer whitespace-nowrap ${
                  quickStatus === "special"
                    ? "bg-marigold text-on-marigold"
                    : "bg-light-surface text-light-on-background"
                }`}
              >
                Today&apos;s special
              </button>
            </div>

            {quickStatus === "special" && (
              <p className="text-sm font-semibold bg-light-surface/80 rounded-[12px] px-3 py-2 border border-light-outline">
                Special active: {shop.specialText}
              </p>
            )}

            {/* Magic Orb Voice Command */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-4 min-w-0">
                <button
                  type="button"
                  onClick={() => navigate("magic-command")}
                  aria-label="Speak command"
                  className="w-20 h-20 rounded-full bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_5px_0_#1B1F4B] flex items-center justify-center shrink-0 hover:brightness-95 active:translate-y-0.5 transition-all cursor-pointer"
                >
                  <Mic className="w-9 h-9" strokeWidth={2} />
                </button>
                <div>
                  <p className="font-display text-lg font-bold leading-snug">
                    {labels.whatPromote}
                  </p>
                  <p className="text-sm font-semibold text-light-on-surface-secondary">
                    Tap mic or snap a photo
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate("snap-camera")}
                aria-label="Snap product photo"
                className="w-12 h-12 rounded-full bg-light-surface border-2 border-light-outline flex items-center justify-center shrink-0 hover:bg-sky transition-colors cursor-pointer"
              >
                <Camera className="w-6 h-6" strokeWidth={2} />
              </button>
            </div>

            {/* Clear AI Feature Shortcuts */}
            <div className="pt-2 border-t border-light-outline/20 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-light-on-surface-secondary">
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-marigold" />
                  <span>AI Features · Gemini 3.5 Flash Lite</span>
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => navigate("templates")}
                  className="min-h-10 px-3.5 rounded-full bg-marigold text-on-marigold border-2 border-light-outline font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LayoutTemplate className="w-4 h-4" />
                  <span>Templates</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate("brand-studio")}
                  className="min-h-10 px-3.5 rounded-full bg-leaf text-on-leaf border-2 border-light-outline font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Palette className="w-4 h-4" />
                  <span>Logos &amp; Images</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openInstagramSheet({
                      mode: "post",
                      productName: activeDraft.productName,
                      priceInr: activeDraft.priceInr,
                      headline: activeDraft.posterHeadline,
                      caption: activeDraft.captions[0]?.text || activeDraft.posterTagline,
                      hashtags: `#${shop.businessType.toLowerCase().replace(/[^a-z0-9]/g, "") || "localbusiness"} #shoplocal`,
                      emoji: activeDraft.emoji || "✨",
                    })
                  }
                  className="min-h-10 px-3.5 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-xs inline-flex items-center gap-1.5 hover:bg-peach cursor-pointer"
                >
                  <Instagram className="w-4 h-4" />
                  <span>IG Post</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openInstagramSheet({
                      mode: "reel",
                      productName: activeDraft.productName,
                      priceInr: activeDraft.priceInr,
                      headline: activeDraft.posterHeadline,
                      caption: activeDraft.captions[0]?.text || activeDraft.posterTagline,
                      hashtags: `#${shop.businessType.toLowerCase().replace(/[^a-z0-9]/g, "") || "localbusiness"} #reelsindia`,
                      emoji: activeDraft.emoji || "🎬",
                    })
                  }
                  className="min-h-10 px-3.5 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-xs inline-flex items-center gap-1.5 hover:bg-sky cursor-pointer"
                >
                  <Film className="w-4 h-4" />
                  <span>IG Reel</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate("magic-command")}
                  className="min-h-10 px-3.5 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-xs inline-flex items-center gap-1.5 hover:bg-marigold/20 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>AI Writer</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate("snap-camera")}
                  className="min-h-10 px-3.5 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-xs inline-flex items-center gap-1.5 hover:bg-sky cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>AI Photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate("automations")}
                  className="min-h-10 px-3.5 rounded-full bg-sky text-on-sky border-2 border-light-outline font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Workflow className="w-4 h-4" />
                  <span>n8n Autopilot</span>
                </button>
              </div>
            </div>
          </section>

          {/* 3 Large Shortcut Tiles: Templates, Orders, Customers */}
          <section className="grid grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => navigate("templates")}
              className="bg-marigold text-on-marigold rounded-[28px] border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] p-3.5 flex flex-col items-center text-center gap-1.5 min-h-24 justify-center hover:-translate-y-0.5 transition-transform cursor-pointer"
            >
              <LayoutTemplate className="w-7 h-7" strokeWidth={2} />
              <span className="font-semibold text-sm">Templates</span>
            </button>
            <button
              type="button"
              onClick={() => navigate("orders")}
              className="bg-sky text-on-sky rounded-[28px] border-2 border-light-outline shadow-[0_4px_0_rgba(27,31,75,0.12)] p-3.5 flex flex-col items-center text-center gap-1.5 min-h-24 justify-center hover:-translate-y-0.5 transition-transform cursor-pointer"
            >
              <ShoppingBag className="w-7 h-7" strokeWidth={2} />
              <span className="font-semibold text-sm">{labels.orders}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate("customers")}
              className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_4px_0_rgba(27,31,75,0.12)] p-3.5 flex flex-col items-center text-center gap-1.5 min-h-24 justify-center hover:-translate-y-0.5 transition-transform cursor-pointer"
            >
              <Users className="w-7 h-7" strokeWidth={2} />
              <span className="font-semibold text-sm">{labels.customers}</span>
            </button>
          </section>

          {/* Business Social Handle Feed */}
          <section className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold">
                  @{shop.slug} Feed
                </h2>
                <p className="text-xs font-semibold text-light-on-surface-secondary">
                  Your recent Instagram Posts, Reels &amp; WhatsApp broadcasts
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate("templates")}
                className="min-h-9 px-3 rounded-full bg-peach text-on-peach border border-light-outline text-xs font-semibold cursor-pointer"
              >
                + New from template
              </button>
            </div>

            {feedPosts.length === 0 ? (
              <div className="p-4 rounded-[18px] bg-light-background border border-light-outline-soft text-sm text-light-on-surface-secondary">
                No posts shared yet. Pick a ready-made template or tap <strong>IG Post</strong> / <strong>IG Reel</strong> above to publish your first one!
              </div>
            ) : (
              <div className="space-y-2.5">
                {feedPosts.slice(0, 4).map((post) => (
                  <article
                    key={post.id}
                    className="p-3.5 rounded-[18px] bg-light-background border border-light-outline space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-bold">
                      <span className="inline-flex items-center gap-1 text-leaf">
                        {post.format === "reel" ? <Film className="w-3.5 h-3.5" /> : <Instagram className="w-3.5 h-3.5" />}
                        <span>{post.channel} {post.format === "reel" ? "Reel" : "Post"}</span>
                      </span>
                      <span className="text-light-on-surface-secondary">{post.createdAtLabel}</span>
                    </div>
                    <p className="font-display text-sm font-bold">
                      {post.emoji} {post.headline} · ₹{post.priceInr}
                    </p>
                    <p className="text-xs text-light-on-surface-secondary line-clamp-2">
                      {post.caption}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="lg:col-span-5 space-y-6">
          {/* ONE Hero Poster Card */}
          <section className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 text-sm font-semibold">
              <span className="text-leaf">{labels.todaysPostReady}</span>
              <span className="text-light-on-surface-secondary">
                {activeDraft.channel}
              </span>
            </div>
            <div className="flex gap-4 items-center">
              <SafeImage
                src={activeDraft.imageUrl}
                alt={activeDraft.productName}
                fallbackEmoji={activeDraft.emoji || "🧋"}
                className="w-20 h-20 rounded-[18px] object-cover border-2 border-light-outline shrink-0"
                fallbackClassName="w-20 h-20 rounded-[18px] border-2 border-light-outline shrink-0"
              />
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold leading-snug">
                  {activeDraft.productName} — ₹{activeDraft.priceInr}
                </h2>
                <p className="text-sm text-light-on-surface-secondary mt-0.5 line-clamp-2">
                  {activeDraft.captions[0]?.text || activeDraft.posterTagline}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate("snap-result")}
              className="w-full min-h-12 py-3 px-5 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-base flex items-center justify-center gap-2 hover:brightness-95 active:translate-y-0.5 transition-all cursor-pointer"
            >
              <Send className="w-5 h-5" strokeWidth={2} />
              <span>Review and share</span>
            </button>
            <div className="pt-2 border-t border-light-outline/20">
              <ChannelPublishBar
                compact
                post={{
                  mode: activeDraft.channel === "Instagram" ? "post" : "post",
                  productName: activeDraft.productName,
                  priceInr: activeDraft.priceInr,
                  headline: activeDraft.posterHeadline,
                  caption: activeDraft.captions[0]?.text || activeDraft.posterTagline,
                  hashtags: `#${shop.businessType.toLowerCase().replace(/[^a-z0-9]/g, "") || "localbusiness"} #shoplocal`,
                }}
              />
            </div>
          </section>

          {/* 7-Dot Week Strip */}
          <section className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">
                This week&apos;s posts
              </h2>
              <button
                type="button"
                onClick={() => navigate("campaign-planner")}
                className="font-semibold text-sm underline cursor-pointer"
              >
                See week
              </button>
            </div>
            <div className="grid grid-cols-7 gap-2 text-center">
              {weekStrip.map((item, idx) => (
                <button
                  key={`${item.day}-${idx}`}
                  type="button"
                  onClick={() => navigate("campaign-planner")}
                  className="flex flex-col items-center gap-1 cursor-pointer"
                >
                  {item.status === "done" && (
                    <span className="w-8 h-8 rounded-full bg-leaf text-on-leaf border-2 border-light-outline flex items-center justify-center">
                      <Check className="w-4 h-4" strokeWidth={2.5} />
                    </span>
                  )}
                  {item.status === "today" && (
                    <span className="w-8 h-8 rounded-full bg-marigold text-on-marigold border-2 border-light-outline flex items-center justify-center font-bold">
                      •
                    </span>
                  )}
                  {item.status === "planned" && (
                    <span className="w-8 h-8 rounded-full bg-sky border-2 border-light-outline flex items-center justify-center text-sm font-semibold tabular-nums">
                      {item.count ?? 1}
                    </span>
                  )}
                  {item.status === "empty" && (
                    <span className="w-8 h-8 rounded-full bg-light-surface-subtle border-2 border-light-outline-soft flex items-center justify-center text-sm font-semibold">
                      –
                    </span>
                  )}
                  <span
                    className={`text-sm ${item.status === "today" ? "font-bold" : "font-semibold"}`}
                  >
                    {item.day}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Quick Links to My Shop, Products, Offers, Report Card */}
      <section className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => navigate("my-shop")}
          className="min-h-12 px-4 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-sm inline-flex items-center gap-1.5 hover:bg-peach transition-colors cursor-pointer"
        >
          <Store className="w-5 h-5" strokeWidth={2} />
          <span>My Shop &amp; QR</span>
        </button>
        <button
          type="button"
          onClick={() => navigate("products")}
          className="min-h-12 px-4 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-sm inline-flex items-center gap-1.5 hover:bg-peach transition-colors cursor-pointer"
        >
          <Package className="w-5 h-5" strokeWidth={2} />
          <span>Products</span>
        </button>
        <button
          type="button"
          onClick={() => navigate("offers")}
          className="min-h-12 px-4 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-sm inline-flex items-center gap-1.5 hover:bg-peach transition-colors cursor-pointer"
        >
          <Tag className="w-5 h-5" strokeWidth={2} />
          <span>Offers</span>
        </button>
        <button
          type="button"
          onClick={() => navigate("insights")}
          className="min-h-12 px-4 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-sm inline-flex items-center gap-1.5 hover:bg-peach transition-colors cursor-pointer"
        >
          <BarChart3 className="w-5 h-5" strokeWidth={2} />
          <span>Report card</span>
        </button>
      </section>
    </AppShell>
  );
};
