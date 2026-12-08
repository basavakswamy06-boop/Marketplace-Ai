import React, { useEffect, useState } from "react";
import { ArrowRight, Check, Image as ImageIcon, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { SafeImage } from "../components/SafeImage";
import { useApp } from "../context/AppContext";
import { DESIGN_IMAGES } from "../data/sampleData";
import { createProductArtworkDataUrl, inferProductEmoji } from "../utils/productImageGenerator";
import {
  analyzeProductWithFirebaseAI,
  formatFirebaseAiError,
  generateMagicCommandWithFirebaseAI,
  runFirebaseAiWithServerFallback,
} from "../services/firebaseAiClient";

export const AiProcessing: React.FC = () => {
  const {
    pendingAiJob,
    shop,
    language,
    products,
    setActiveDraft,
    setCampaignPosts,
    incrementUsage,
    navigate,
    showToast,
  } = useApp();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const previewUrl =
    pendingAiJob?.previewImageUrl ||
    products.find((p) => p.imageUrl)?.imageUrl ||
    DESIGN_IMAGES.icedCoffee;

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      setErrorMessage(null);
      setStep(1);

      const t1 = setTimeout(() => {
        if (!cancelled) setStep(2);
      }, 650);

      try {
        let data: {
          intent?: string;
          productName?: string;
          priceInr?: number;
          posterHeadline?: string;
          posterTagline?: string;
          suggestedChannel?: "WhatsApp" | "Instagram";
          captions?: Array<{ tone: string; text: string }>;
          weekPosts?: Array<{ dayLabel: string; channel: string; title: string }>;
        };

        if (pendingAiJob?.mode === "magic" && pendingAiJob.commandText) {
          const magicPayload = {
            command: pendingAiJob.commandText,
            shopName: shop.shopName,
            businessType: shop.businessType,
            language,
            products,
          };
          data = await runFirebaseAiWithServerFallback(
            () => generateMagicCommandWithFirebaseAI(magicPayload),
            "/api/gemini/magic-command",
            magicPayload
          );
        } else {
          const snapPayload = {
            imageBase64: pendingAiJob?.imageBase64,
            mimeType: pendingAiJob?.mimeType,
            productNameHint: pendingAiJob?.productNameHint || products[0]?.name,
            shopName: shop.shopName,
            businessType: shop.businessType,
            language,
          };
          data = await runFirebaseAiWithServerFallback(
            () => analyzeProductWithFirebaseAI(snapPayload),
            "/api/gemini/analyze-product",
            snapPayload
          );
        }

        if (cancelled) return;
        clearTimeout(t1);
        incrementUsage("ai");
        setStep(3);

        const captions =
          Array.isArray(data.captions) && data.captions.length > 0
            ? data.captions
            : [
                {
                  tone: "Friendly & Warm",
                  text: `Fresh ${data.productName || "special"} at ${shop.shopName} for ₹${data.priceInr || 180}!`,
                },
              ];

        const resolvedName = data.productName || "Shop Special";
        const resolvedPrice = Number(data.priceInr) || 180;
        const resolvedEmoji = inferProductEmoji(resolvedName, shop.businessType, products[0]?.emoji || "✨");
        const resolvedImageUrl =
          pendingAiJob?.previewImageUrl ||
          products.find((p) => p.name.toLowerCase() === resolvedName.toLowerCase())?.imageUrl ||
          createProductArtworkDataUrl({
            productName: resolvedName,
            businessType: shop.businessType,
            emoji: resolvedEmoji,
            price: resolvedPrice,
          });

        setActiveDraft({
          id: `draft-${Date.now()}`,
          productName: resolvedName,
          priceInr: resolvedPrice,
          imageUrl: resolvedImageUrl,
          emoji: resolvedEmoji,
          posterHeadline: data.posterHeadline || "Today's Poster Ready",
          posterTagline:
            data.posterTagline ||
            `Includes ${shop.shopName} & ₹${resolvedPrice} price tag.`,
          channel: data.suggestedChannel === "Instagram" ? "Instagram" : "WhatsApp",
          captions,
        });

        if (
          data.intent === "week_plan" &&
          Array.isArray(data.weekPosts) &&
          data.weekPosts.length > 0
        ) {
          const bgs = [
            "bg-peach text-on-peach",
            "bg-sky text-on-sky",
            "bg-light-surface text-light-on-surface",
            "bg-leaf-soft text-on-leaf-soft",
          ];
          setCampaignPosts(
            data.weekPosts.map((wp, i) => ({
              id: `ai-week-${Date.now()}-${i}`,
              dayLabel: wp.dayLabel,
              channel: wp.channel === "Instagram" ? "Instagram" : "WhatsApp",
              title: wp.title,
              imageUrl: previewUrl,
              bgClass: bgs[i % bgs.length],
              caption: captions[i % captions.length]?.text,
            }))
          );
          showToast("Your new AI week plan is ready!");
        }

        setTimeout(() => {
          if (!cancelled) setStep(4);
        }, 550);
      } catch (err) {
        if (cancelled) return;
        clearTimeout(t1);
        setErrorMessage(formatFirebaseAiError(err));
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const stepState = (idx: number) => {
    if (step > idx) return "done";
    if (step === idx) return "active";
    return "pending";
  };

  const rows = [
    {
      idx: 1,
      label:
        pendingAiJob?.mode === "magic"
          ? "Reading your request"
          : "Looking at your photo",
      pendingIcon: <Sparkles className="w-5 h-5" strokeWidth={2} />,
    },
    {
      idx: 2,
      label: "Writing captions",
      pendingIcon: <Loader2 className="w-5 h-5" strokeWidth={2} />,
    },
    {
      idx: 3,
      label: "Making a poster",
      pendingIcon: <ImageIcon className="w-5 h-5" strokeWidth={2} />,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 max-w-md md:max-w-xl mx-auto w-full px-5 py-8 flex flex-col justify-between gap-6">
        {/* Breathing Magic Orb Header */}
        <header className="flex flex-col items-center text-center gap-3">
          <div className="orb-pulse w-16 h-16 rounded-full bg-marigold border-2 border-light-outline shadow-[0_5px_0_#1B1F4B,0_12px_24px_rgba(255,159,28,0.4)] flex items-center justify-center">
            <Sparkles className="w-8 h-8 text-on-marigold" strokeWidth={2} />
          </div>
          <h1 className="font-display text-[32px] leading-[38px] font-bold">
            {step === 4 ? "Your post is ready!" : "Working on your post..."}
          </h1>
          <p className="text-base text-light-on-surface-secondary">
            {step === 4
              ? "Tap below to review captions and share."
              : "This usually takes just a few seconds."}
          </p>
        </header>

        {/* Product Photo with Soft Shimmer Frame */}
        <section className="relative bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-3">
          <div className="relative h-56 rounded-[18px] overflow-hidden border-2 border-light-outline">
            <SafeImage
              src={previewUrl}
              alt="Your product photo"
              fallbackEmoji="✨"
              className="w-full h-full object-cover"
              fallbackClassName="w-full h-full"
            />
            {step < 4 && !errorMessage && (
              <div className="absolute inset-0 bg-marigold/15 animate-pulse pointer-events-none" />
            )}
          </div>
        </section>

        {errorMessage ? (
          <section className="bg-chilli-soft text-on-chilli-soft rounded-[28px] border-2 border-light-outline p-5 space-y-3">
            <p className="font-display text-lg font-bold">
              Something went wrong
            </p>
            <p className="text-sm font-medium">{errorMessage}</p>
            <button
              type="button"
              onClick={() => setAttempt((a) => a + 1)}
              className="min-h-11 px-4 rounded-full bg-light-surface text-light-on-background border-2 border-light-outline font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Try again</span>
            </button>
          </section>
        ) : (
          /* 3 Honest Plain-Word Steps */
          <section className="space-y-3">
            {rows.map((row) => {
              const state = stepState(row.idx);
              return (
                <div
                  key={row.idx}
                  className={`flex items-center gap-3 p-4 rounded-[28px] border-2 transition-colors ${
                    state === "done"
                      ? "bg-leaf-soft text-on-leaf-soft border-light-outline"
                      : state === "active"
                        ? "bg-peach text-on-peach border-light-outline"
                        : "bg-light-surface text-light-on-surface-secondary border-light-outline-soft"
                  }`}
                >
                  {state === "done" ? (
                    <span className="w-9 h-9 rounded-full bg-leaf text-on-leaf border-2 border-light-outline flex items-center justify-center shrink-0">
                      <Check className="w-5 h-5" strokeWidth={2.5} />
                    </span>
                  ) : state === "active" ? (
                    <span className="w-9 h-9 rounded-full bg-marigold text-on-marigold border-2 border-light-outline flex items-center justify-center shrink-0">
                      <Loader2 className="w-5 h-5 animate-spin" strokeWidth={2.5} />
                    </span>
                  ) : (
                    <span className="w-9 h-9 rounded-full bg-light-surface-subtle border-2 border-light-outline-soft flex items-center justify-center shrink-0">
                      {row.pendingIcon}
                    </span>
                  )}
                  <span className="font-semibold text-base">{row.label}</span>
                </div>
              );
            })}
          </section>
        )}

        <footer className="flex justify-between gap-3">
          <button
            type="button"
            onClick={() =>
              navigate(
                pendingAiJob?.mode === "magic" ? "magic-command" : "snap-camera"
              )
            }
            className="min-h-12 px-5 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-base inline-flex items-center justify-center cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={step < 4}
            onClick={() => navigate("snap-result")}
            className="flex-1 min-h-12 px-5 rounded-full bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-base inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <span>See finished post</span>
            <ArrowRight className="w-5 h-5" strokeWidth={2} />
          </button>
        </footer>
      </main>
    </div>
  );
};
