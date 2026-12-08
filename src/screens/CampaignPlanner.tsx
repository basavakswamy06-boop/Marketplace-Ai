import React, { useState } from "react";
import { CheckCircle2, Instagram, MessageCircle, Sparkles } from "lucide-react";
import { AppShell } from "../components/AppShell";
import { SafeImage } from "../components/SafeImage";
import { useApp } from "../context/AppContext";

export const CampaignPlanner: React.FC = () => {
  const {
    campaignPosts,
    campaignActivated,
    activateCampaign,
    openWhatsAppSheet,
    openInstagramSheet,
    shop,
    products,
    navigate,
  } = useApp();
  const [showConfirmSheet, setShowConfirmSheet] = useState(false);

  return (
    <AppShell activeNav="campaign-planner" maxWidthClass="max-w-xl lg:max-w-6xl">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <span className="text-sm font-semibold text-light-on-surface-secondary">
            This Week · {campaignActivated ? "Active" : "Draft"}
          </span>
          <h1 className="font-display text-[32px] leading-[38px] sm:text-[36px] sm:leading-[42px] font-bold">
            Your {campaignPosts.length} planned posts
          </h1>
        </div>
        <button
          type="button"
          onClick={() => navigate("magic-command")}
          className="min-h-11 px-4 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>Add post with AI</span>
        </button>
      </header>

      {/* Colourful Day Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {campaignPosts.map((post) => (
          <article
            key={post.id}
            onClick={() => {
              if (post.channel === "Instagram") {
                openInstagramSheet({
                  mode: post.title.toLowerCase().includes("reel") ? "reel" : "post",
                  productName: products[0]?.name || shop.whatYouSell || post.title,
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
              </div>
              <h2 className="font-display text-lg font-bold leading-snug">
                {post.title}
              </h2>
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
