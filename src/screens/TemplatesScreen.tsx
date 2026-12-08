import React, { useState } from "react";
import {
  ArrowLeft,
  Film,
  Instagram,
  LayoutTemplate,
  Loader2,
  MessageCircle,
  Pencil,
  Sparkles,
} from "lucide-react";
import { AppShell } from "../components/AppShell";
import { useApp } from "../context/AppContext";
import {
  PROFESSIONAL_TEMPLATES,
  type BusinessTemplate,
} from "../data/templatesData";
import {
  enhanceTemplateWithFirebaseAI,
  runFirebaseAiWithServerFallback,
} from "../services/firebaseAiClient";

type FilterKind = "all" | "post" | "reel" | "whatsapp";

export const TemplatesScreen: React.FC = () => {
  const {
    shop,
    products,
    language,
    navigate,
    setActiveDraft,
    openInstagramSheet,
    openWhatsAppSheet,
    showToast,
  } = useApp();

  const [filter, setFilter] = useState<FilterKind>("all");
  const [selectedProdIdx, setSelectedProdIdx] = useState(0);
  const [enhancingId, setEnhancingId] = useState<string | null>(null);
  const [enhancedOverrides, setEnhancedOverrides] = useState<
    Record<
      string,
      {
        headline: string;
        caption: string;
        hashtags: string;
        reelHook?: string;
        reelScenes?: string[];
      }
    >
  >({});

  const selectedProduct = products[selectedProdIdx] ?? products[0];

  const visibleTemplates = PROFESSIONAL_TEMPLATES.filter((t) =>
    filter === "all" ? true : t.format === filter
  );

  const getTemplateContent = (tpl: BusinessTemplate) => {
    const override = enhancedOverrides[`${tpl.id}:${selectedProduct?.id || "default"}`];
    if (override) return override;
    return tpl.build(shop, selectedProduct);
  };

  const handleEnhanceWithAi = async (tpl: BusinessTemplate) => {
    const key = `${tpl.id}:${selectedProduct?.id || "default"}`;
    setEnhancingId(tpl.id);
    try {
      const payload = {
        templateTitle: tpl.title,
        format: tpl.format,
        shopName: shop.shopName,
        businessType: shop.businessType,
        location: shop.location,
        productName: selectedProduct?.name || shop.whatYouSell || "Today's Special",
        priceInr: selectedProduct?.price ?? 150,
        language,
      };
      const enhanced = await runFirebaseAiWithServerFallback(
        () => enhanceTemplateWithFirebaseAI(payload),
        "/api/gemini/customer-message",
        {
          shopName: shop.shopName,
          segment: tpl.title,
          highlightProduct: payload.productName,
          language,
        }
      );

      if ("caption" in enhanced && enhanced.caption) {
        setEnhancedOverrides((prev) => ({
          ...prev,
          [key]: enhanced,
        }));
        showToast("Template customized with Gemini AI!");
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not enhance template right now.");
    } finally {
      setEnhancingId(null);
    }
  };

  const handleUseInEditor = (tpl: BusinessTemplate) => {
    const content = getTemplateContent(tpl);
    setActiveDraft({
      id: `draft-${tpl.id}-${Date.now()}`,
      productName: selectedProduct?.name || shop.whatYouSell || "Shop Special",
      priceInr: selectedProduct?.price ?? 150,
      imageUrl: selectedProduct?.imageUrl,
      emoji: selectedProduct?.emoji || tpl.emoji,
      posterHeadline: content.headline,
      posterTagline: `Ready for @${shop.slug} · ₹${selectedProduct?.price ?? 150}`,
      channel: tpl.format === "whatsapp" ? "WhatsApp" : "Instagram",
      captions: [
        { tone: tpl.title, text: content.caption },
        {
          tone: "Hashtags & Handle",
          text: `${content.caption}\n\n${content.hashtags}`,
        },
      ],
    });
    navigate("snap-result");
  };

  const handleShareTemplate = (tpl: BusinessTemplate) => {
    const content = getTemplateContent(tpl);
    if (tpl.format === "whatsapp") {
      openWhatsAppSheet({
        title: `WhatsApp · ${tpl.title}`,
        message: content.caption,
        recipientPhone: shop.phone,
      });
      return;
    }

    openInstagramSheet({
      mode: tpl.format,
      productName: selectedProduct?.name || shop.whatYouSell || "Shop Special",
      priceInr: selectedProduct?.price ?? 150,
      headline: content.headline,
      caption: content.caption,
      hashtags: content.hashtags,
      reelHook: content.reelHook,
      reelScenes: content.reelScenes,
      emoji: selectedProduct?.emoji || tpl.emoji,
    });
  };

  return (
    <AppShell activeNav="templates" maxWidthClass="max-w-xl lg:max-w-6xl">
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
              @{shop.slug} · {shop.businessType}
            </span>
            <h1 className="font-display text-[28px] leading-[34px] font-bold">
              Professional Templates
            </h1>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate("products")}
          className="min-h-10 px-4 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-xs cursor-pointer"
        >
          Manage products ({products.length})
        </button>
      </header>

      {/* Product Selector + Filter Bar */}
      <section className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_5px_0_rgba(27,31,75,0.1)] p-4 space-y-3">
        {products.length > 0 ? (
          <div className="space-y-1.5">
            <span className="text-xs font-bold text-light-on-surface-secondary block">
              1. Pick a product to auto-fill all templates:
            </span>
            <div className="flex flex-wrap gap-2">
              {products.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedProdIdx(idx)}
                  className={`min-h-10 px-3.5 rounded-full border-2 text-xs font-semibold cursor-pointer ${
                    idx === selectedProdIdx
                      ? "bg-marigold text-on-marigold border-light-outline"
                      : "bg-light-background border-light-outline-soft"
                  }`}
                >
                  {p.emoji} {p.name} · ₹{p.price}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-semibold">
              Add a product so templates auto-fill with your exact prices.
            </span>
            <button
              type="button"
              onClick={() => navigate("products")}
              className="min-h-10 px-4 rounded-full bg-marigold text-on-marigold border-2 border-light-outline font-semibold text-xs shrink-0 cursor-pointer"
            >
              Add product
            </button>
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-1 border-t border-light-outline-soft">
          {(
            [
              { id: "all", label: "All Templates" },
              { id: "post", label: "Instagram Posts" },
              { id: "reel", label: "Instagram Reels" },
              { id: "whatsapp", label: "WhatsApp" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-9 px-3.5 rounded-full border-2 text-xs font-semibold cursor-pointer ${
                filter === tab.id
                  ? "bg-leaf text-on-leaf border-light-outline"
                  : "bg-light-background border-light-outline-soft"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* Template Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {visibleTemplates.map((tpl) => {
          const content = getTemplateContent(tpl);
          const isEnhancing = enhancingId === tpl.id;
          return (
            <article
              key={tpl.id}
              className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-11 h-11 rounded-full bg-peach border-2 border-light-outline flex items-center justify-center text-xl shrink-0">
                      {tpl.emoji}
                    </span>
                    <div>
                      <h2 className="font-display text-lg font-bold leading-snug">
                        {tpl.title}
                      </h2>
                      <p className="text-xs font-semibold text-light-on-surface-secondary">
                        {tpl.goal}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full border border-light-outline text-xs font-bold shrink-0 inline-flex items-center gap-1 ${tpl.badgeClass}`}
                  >
                    {tpl.format === "reel" ? (
                      <Film className="w-3.5 h-3.5" />
                    ) : tpl.format === "post" ? (
                      <Instagram className="w-3.5 h-3.5" />
                    ) : (
                      <MessageCircle className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {tpl.format === "reel"
                        ? "IG Reel"
                        : tpl.format === "post"
                          ? "IG Post"
                          : "WhatsApp"}
                    </span>
                  </span>
                </div>

                <div className="p-3.5 rounded-[18px] bg-light-background border border-light-outline space-y-2">
                  <p className="font-display text-sm font-bold">
                    {content.headline}
                  </p>
                  <p className="text-sm leading-relaxed">{content.caption}</p>
                  {content.reelHook && (
                    <p className="text-xs font-semibold text-leaf">
                      Reel Hook: {content.reelHook}
                    </p>
                  )}
                  {tpl.format !== "whatsapp" && (
                    <p className="text-xs font-semibold text-light-on-surface-secondary">
                      {content.hashtags}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleShareTemplate(tpl)}
                  className="flex-1 min-h-11 px-4 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_3px_0_#1B1F4B] font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {tpl.format === "whatsapp" ? (
                    <MessageCircle className="w-4 h-4" />
                  ) : (
                    <Instagram className="w-4 h-4" />
                  )}
                  <span>
                    {tpl.format === "reel"
                      ? "Open Reel Studio"
                      : tpl.format === "post"
                        ? "Post on Instagram"
                        : "Share on WhatsApp"}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isEnhancing}
                  onClick={() => handleEnhanceWithAi(tpl)}
                  className="min-h-11 px-3.5 rounded-full bg-marigold text-on-marigold border-2 border-light-outline font-semibold text-xs inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                >
                  {isEnhancing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  <span>AI Rewrite</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleUseInEditor(tpl)}
                  title="Customize in editor"
                  className="min-h-11 px-3.5 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
              </div>
            </article>
          );
        })}
      </section>

      <div className="bg-peach rounded-[24px] border-2 border-light-outline p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <LayoutTemplate className="w-5 h-5 shrink-0" />
          <p className="text-sm font-semibold">
            Need a custom post from scratch? Try Magic AI Writer or Snap a photo.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate("magic-command")}
          className="min-h-10 px-4 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-xs shrink-0 cursor-pointer"
        >
          Magic AI
        </button>
      </div>
    </AppShell>
  );
};
