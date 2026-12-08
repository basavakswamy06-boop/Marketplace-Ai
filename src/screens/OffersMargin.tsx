import React, { useMemo, useState } from "react";
import { AlertTriangle, Loader2, Plus, Send, ShieldCheck, Sparkles, Tag, X } from "lucide-react";
import { AppShell } from "../components/AppShell";
import { useApp } from "../context/AppContext";
import {
  fixOfferWithFirebaseAI,
  runFirebaseAiWithServerFallback,
} from "../services/firebaseAiClient";
import type { OfferRecommendation, OfferTag } from "../types";
import { recommendSafePromotionalOffers } from "../utils/marketingAdvisor";

export const OffersMargin: React.FC = () => {
  const { offers, products, updateOffer, addOffer, shop, language, openWhatsAppSheet, showToast } =
    useApp();

  const recommendedOffers = useMemo(
    () => recommendSafePromotionalOffers({ shop, products }),
    [shop, products]
  );

  const handleAdoptRecommendation = (rec: OfferRecommendation) => {
    addOffer({
      title: rec.title,
      subtitle: `For ${rec.targetSegment} · Safe profit ₹${rec.profitPerUnit}/unit`,
      originalPrice: rec.originalPrice,
      offerPrice: rec.offerPrice,
      costPrice: rec.costPrice,
      isSafe: true,
      shareCaption: rec.shareCaption,
    });
    showToast(`Added "${rec.title}" to your active offers!`);
  };

  const [fixingId, setFixingId] = useState<string | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [title, setTitle] = useState("");
  const [originalPrice, setOriginalPrice] = useState("200");
  const [offerPrice, setOfferPrice] = useState("170");
  const [costPrice, setCostPrice] = useState("120");

  const handleFixWithAi = async (offer: OfferTag) => {
    setFixingId(offer.id);
    try {
      const payload = {
        offerTitle: offer.title,
        originalPrice: offer.originalPrice,
        currentOfferPrice: offer.offerPrice,
        costPrice: offer.costPrice,
        shopName: shop.shopName,
        language,
      };
      const data = await runFirebaseAiWithServerFallback(
        () => fixOfferWithFirebaseAI(payload),
        "/api/gemini/fix-offer",
        payload
      );

      updateOffer(offer.id, {
        title: data.safeOfferTitle || offer.title,
        offerPrice: Number(data.safeOfferPrice) || offer.costPrice + 60,
        isSafe: true,
        lossPerUnit: undefined,
        subtitle:
          data.explanation ||
          `You earn ₹${Number(data.profitPerUnit) || 60} profit per sale`,
        shareCaption: data.shareCaption || offer.shareCaption,
      });
      showToast("Price updated to protect your profit!");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not fix offer");
    } finally {
      setFixingId(null);
    }
  };

  const handleCreateOffer = (e: React.FormEvent) => {
    e.preventDefault();
    const orig = Number(originalPrice) || 200;
    const deal = Number(offerPrice) || 170;
    const cost = Number(costPrice) || 120;
    const isSafe = deal > cost;
    const diff = deal - cost;

    addOffer({
      title: title.trim() || "Special Shop Combo",
      subtitle: isSafe
        ? `Safe profit: ₹${diff} earned per sale`
        : `You lose ₹${Math.abs(diff)} per sale at this price`,
      originalPrice: orig,
      offerPrice: deal,
      costPrice: cost,
      isSafe,
      lossPerUnit: isSafe ? undefined : Math.abs(diff),
      shareCaption: `Special offer at ${shop.shopName}: ${title.trim() || "Special Shop Combo"} for just ₹${deal} (usually ₹${orig})!`,
    });
    setTitle("");
    setShowNewModal(false);
    showToast(isSafe ? "Safe offer added!" : "Added — check low profit warning!");
  };

  return (
    <AppShell activeNav="offers" maxWidthClass="max-w-xl lg:max-w-6xl">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <span className="text-sm font-semibold text-light-on-surface-secondary">
            Shop Price Tags
          </span>
          <h1 className="font-display text-[32px] leading-[38px] sm:text-[36px] sm:leading-[42px] font-bold">
            Safe offers for your shop
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowNewModal(true)}
          className="min-h-11 px-4 rounded-full bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" strokeWidth={2.5} />
          <span>Check new offer</span>
        </button>
      </header>

      {/* Recommended Promotional Offers & Discounts */}
      {recommendedOffers.length > 0 && (
        <section
          aria-label="Recommended promotional offers"
          className="bg-sky/30 rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.1)] p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold inline-flex items-center gap-2">
                <Tag className="w-5 h-5 text-leaf" />
                <span>Recommended Promotional Offers &amp; Discounts</span>
              </h2>
              <p className="text-xs sm:text-sm font-medium text-light-on-surface-secondary">
                Tailored to your products, margins, and target customer groups — verified profit-safe.
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-leaf-soft text-on-leaf-soft border border-light-outline text-xs font-bold">
              100% Margin Guarded
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {recommendedOffers.map((rec) => (
              <article
                key={rec.id}
                className="bg-light-surface rounded-[22px] border-2 border-light-outline p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="px-2 py-0.5 rounded-full bg-marigold/35 border border-light-outline text-[11px] font-bold">
                      {rec.discountLabel}
                    </span>
                    <span className="text-[11px] font-bold text-leaf tabular-nums">
                      +₹{rec.profitPerUnit} profit
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold leading-snug">{rec.title}</h3>
                  <p className="text-xs font-semibold text-light-on-surface-secondary">
                    Target: {rec.targetSegment} ·{" "}
                    <span className="line-through">₹{rec.originalPrice}</span>{" "}
                    <strong className="text-leaf">₹{rec.offerPrice}</strong>
                  </p>
                  <p className="text-xs text-light-on-surface-secondary">{rec.rationale}</p>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleAdoptRecommendation(rec)}
                    className="flex-1 min-h-9 px-3 rounded-full bg-marigold text-on-marigold border-2 border-light-outline text-xs font-bold cursor-pointer"
                  >
                    + Add Offer
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openWhatsAppSheet({
                        title: `Share ${rec.title}`,
                        message: rec.shareCaption,
                      })
                    }
                    aria-label={`Share ${rec.title}`}
                    className="min-h-9 px-3 rounded-full bg-leaf text-on-leaf border-2 border-light-outline text-xs font-bold cursor-pointer"
                  >
                    Share
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Paper Shop-Tag Price Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {offers.map((offer) => (
          <article
            key={offer.id}
            className="relative bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-4 flex flex-col justify-between"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span
                  className="w-4 h-4 rounded-full bg-light-background border-2 border-light-outline"
                  aria-hidden="true"
                />
                {offer.isSafe ? (
                  <span className="px-3 py-1 rounded-[12px] bg-leaf-soft text-on-leaf-soft border border-light-outline font-semibold text-sm inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" strokeWidth={2} />
                    <span>Safe profit</span>
                  </span>
                ) : (
                  <span className="px-3 py-1 rounded-[12px] bg-chilli-soft text-on-chilli-soft border border-light-outline font-semibold text-sm inline-flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" strokeWidth={2} />
                    <span>Profit too low</span>
                  </span>
                )}
              </div>

              <div className="flex items-baseline justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-bold">
                    {offer.title}
                  </h2>
                  <p className="text-sm text-light-on-surface-secondary mt-1">
                    {offer.subtitle}
                  </p>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <span className="text-sm font-semibold text-light-on-surface-secondary line-through block">
                    ₹{offer.originalPrice}
                  </span>
                  <span
                    className={`font-display text-[32px] leading-[36px] font-bold ${
                      offer.isSafe ? "text-leaf" : "text-on-chilli-soft"
                    }`}
                  >
                    ₹{offer.offerPrice}
                  </span>
                </div>
              </div>
            </div>

            {offer.isSafe ? (
              <button
                type="button"
                onClick={() =>
                  openWhatsAppSheet({
                    title: `Share ${offer.title}`,
                    message: offer.shareCaption,
                  })
                }
                className="w-full min-h-12 py-3 px-5 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-base flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-5 h-5" strokeWidth={2} />
                <span>Share this offer</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={fixingId === offer.id}
                onClick={() => handleFixWithAi(offer)}
                className="w-full min-h-12 py-3 px-5 rounded-full bg-peach text-on-peach border-2 border-light-outline font-semibold text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {fixingId === offer.id ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" strokeWidth={2} />
                    <span>Checking safe price...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" strokeWidth={2} />
                    <span>Fix price with AI</span>
                  </>
                )}
              </button>
            )}
          </article>
        ))}
      </section>

      {showNewModal && (
        <div
          className="fixed inset-0 bg-[#1B1F4B]/40 z-50 flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Check new offer margin"
        >
          <form
            onSubmit={handleCreateOffer}
            className="max-w-md w-full bg-light-surface rounded-[32px] border-2 border-light-outline shadow-[0_6px_0_#1B1F4B] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold">
                Check an offer price
              </h2>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="min-h-10 min-w-10 rounded-full bg-light-background border-2 border-light-outline flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1">
                Offer name
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Evening Chai & Sandwich"
                className="w-full min-h-11 px-3.5 rounded-[12px] bg-light-background border-2 border-light-outline"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Normal ₹
                </label>
                <input
                  type="number"
                  value={originalPrice}
                  onChange={(e) => setOriginalPrice(e.target.value)}
                  className="w-full min-h-11 px-3 rounded-[12px] bg-light-background border-2 border-light-outline tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Offer ₹
                </label>
                <input
                  type="number"
                  value={offerPrice}
                  onChange={(e) => setOfferPrice(e.target.value)}
                  className="w-full min-h-11 px-3 rounded-[12px] bg-light-background border-2 border-light-outline tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Your Cost ₹
                </label>
                <input
                  type="number"
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                  className="w-full min-h-11 px-3 rounded-[12px] bg-light-background border-2 border-light-outline tabular-nums"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full min-h-12 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-base cursor-pointer"
            >
              Check margin &amp; save
            </button>
          </form>
        </div>
      )}
    </AppShell>
  );
};
