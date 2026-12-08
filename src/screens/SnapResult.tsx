import React, { useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Film,
  Instagram,
  Pencil,
  Printer,
  Send,
  Wand2,
  X,
} from "lucide-react";
import { ChannelPublishBar } from "../components/ChannelPublishBar";
import { ProductImageCreatorModal } from "../components/ProductImageCreatorModal";
import { SafeImage } from "../components/SafeImage";
import { useApp } from "../context/AppContext";

export const SnapResult: React.FC = () => {
  const {
    activeDraft,
    setActiveDraft,
    shop,
    navigate,
    openWhatsAppSheet,
    openInstagramSheet,
    addCampaignPost,
    showToast,
  } = useApp();

  const [ticketIdx, setTicketIdx] = useState(0);
  const [copied, setCopied] = useState(false);
  const [editingCaption, setEditingCaption] = useState(false);
  const [editingProduct, setEditingProduct] = useState(false);
  const [showPosterModal, setShowPosterModal] = useState(false);
  const [showImageCreator, setShowImageCreator] = useState(false);

  const captions = activeDraft.captions;
  const safeIdx = ticketIdx % Math.max(captions.length, 1);
  const currentTicket = captions[safeIdx] ?? {
    tone: "Friendly & Warm",
    text: `Fresh ${activeDraft.productName} at ${shop.shopName} for ₹${activeDraft.priceInr}!`,
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentTicket.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  const handleCaptionEdit = (newText: string) => {
    const updated = captions.map((c, i) =>
      i === safeIdx ? { ...c, text: newText } : c
    );
    setActiveDraft({ ...activeDraft, captions: updated });
  };

  const handleSaveForLater = () => {
    addCampaignPost({
      dayLabel: "Sat • Saved",
      channel: activeDraft.channel,
      title: `${activeDraft.productName} — ₹${activeDraft.priceInr}`,
      imageUrl: activeDraft.imageUrl,
      bgClass: "bg-peach text-on-peach",
      caption: currentTicket.text,
    });
    showToast("Saved to this week's planner!");
    navigate("campaign-planner");
  };

  return (
    <div className="min-h-screen pb-10">
      <main className="max-w-md md:max-w-xl mx-auto px-5 pt-6 space-y-6">
        {/* Top Bar */}
        <header className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate("home")}
            className="min-h-12 px-4 rounded-full bg-light-surface border-2 border-light-outline inline-flex items-center gap-2 font-semibold text-sm cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" strokeWidth={2} />
            <span>Home</span>
          </button>
          <span className="text-sm font-semibold text-leaf">
            Ready to share
          </span>
        </header>

        {/* Product Photo with Marigold Glow + Editable Name Chip */}
        <section className="flex flex-col items-center text-center space-y-3">
          <div className="relative w-36 h-36 rounded-[28px] overflow-hidden border-2 border-light-outline shadow-[0_0_0_6px_rgba(255,159,28,0.28),0_6px_0_#1B1F4B]">
            <SafeImage
              src={activeDraft.imageUrl}
              alt={activeDraft.productName}
              fallbackEmoji={activeDraft.emoji || "🧋"}
              className="w-full h-full object-cover"
              fallbackClassName="w-full h-full"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowImageCreator(true)}
            className="min-h-9 px-3.5 rounded-full bg-sky text-on-sky border-2 border-light-outline font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>Create / Change Image</span>
          </button>

          {!editingProduct ? (
            <button
              type="button"
              onClick={() => setEditingProduct(true)}
              className="min-h-12 px-4 py-2 rounded-full bg-peach text-on-peach border-2 border-light-outline font-semibold text-base inline-flex items-center gap-2 cursor-pointer"
            >
              <span>
                {activeDraft.productName} · ₹{activeDraft.priceInr}
              </span>
              <Pencil className="w-4 h-4" strokeWidth={2} />
            </button>
          ) : (
            <div className="w-full bg-light-surface rounded-[18px] border-2 border-light-outline p-3 flex flex-wrap gap-2 items-center">
              <input
                type="text"
                value={activeDraft.productName}
                onChange={(e) =>
                  setActiveDraft({ ...activeDraft, productName: e.target.value })
                }
                aria-label="Product name"
                className="flex-1 min-w-[140px] min-h-10 px-3 rounded-[12px] bg-light-background border border-light-outline text-sm font-semibold"
              />
              <input
                type="number"
                value={activeDraft.priceInr}
                onChange={(e) =>
                  setActiveDraft({
                    ...activeDraft,
                    priceInr: Number(e.target.value) || 0,
                  })
                }
                aria-label="Price in rupees"
                className="w-24 min-h-10 px-3 rounded-[12px] bg-light-background border border-light-outline text-sm font-semibold tabular-nums"
              />
              <button
                type="button"
                onClick={() => setEditingProduct(false)}
                className="min-h-10 px-4 rounded-full bg-leaf text-on-leaf border border-light-outline text-sm font-semibold cursor-pointer"
              >
                Save
              </button>
            </div>
          )}
        </section>

        {/* Fanned Deck of 3 Swipeable Ticket Caption Cards */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-2xl font-bold">Pick a caption</h1>
            <span className="text-sm font-semibold text-light-on-surface-secondary tabular-nums">
              {safeIdx + 1} of {captions.length} tickets
            </span>
          </div>

          <div className="relative pt-2">
            {/* Back tickets peeking out */}
            <div className="mx-4 h-4 rounded-t-[28px] bg-sky border-t-2 border-x-2 border-light-outline" />
            <div className="mx-2 h-4 rounded-t-[28px] bg-peach border-t-2 border-x-2 border-light-outline -mt-1" />

            {/* Front Active Ticket */}
            <div className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-4 -mt-1">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-light-on-background bg-marigold/30 px-3 py-1 rounded-[12px] border border-light-outline">
                  {currentTicket.tone}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setTicketIdx(
                        (i) => (i - 1 + captions.length) % captions.length
                      )
                    }
                    aria-label="Previous caption"
                    className="min-h-11 min-w-11 rounded-full bg-light-background border-2 border-light-outline flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" strokeWidth={2} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setTicketIdx((i) => (i + 1) % captions.length)
                    }
                    aria-label="Next caption"
                    className="min-h-11 min-w-11 rounded-full bg-light-background border-2 border-light-outline flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" strokeWidth={2} />
                  </button>
                </div>
              </div>

              {editingCaption ? (
                <textarea
                  rows={3}
                  value={currentTicket.text}
                  onChange={(e) => handleCaptionEdit(e.target.value)}
                  className="w-full p-3 rounded-[18px] bg-light-background border-2 border-light-outline text-base leading-relaxed focus:outline-none focus:ring-4 focus:ring-marigold/40"
                />
              ) : (
                <p className="text-base leading-relaxed">{currentTicket.text}</p>
              )}

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex-1 min-h-12 px-4 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-base inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-5 h-5 text-leaf" strokeWidth={2.5} />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-5 h-5" strokeWidth={2} />
                      <span>Copy</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingCaption((e) => !e)}
                  className="min-h-12 px-5 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-base inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Pencil className="w-5 h-5" strokeWidth={2} />
                  <span>{editingCaption ? "Done" : "Edit"}</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Poster Preview Card */}
        <button
          type="button"
          onClick={() => setShowPosterModal(true)}
          className="w-full text-left bg-peach rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-4 flex items-center gap-4 hover:-translate-y-0.5 transition-transform cursor-pointer"
        >
          <SafeImage
            src={activeDraft.imageUrl}
            alt="Poster preview"
            fallbackEmoji={activeDraft.emoji || "🧋"}
            className="w-16 h-20 rounded-[18px] object-cover border-2 border-light-outline shrink-0"
            fallbackClassName="w-16 h-20 rounded-[18px] border-2 border-light-outline shrink-0"
          />
          <div className="flex-1 space-y-1">
            <span className="font-display text-lg font-bold block">
              {activeDraft.posterHeadline}
            </span>
            <span className="text-sm text-light-on-surface-secondary block">
              {activeDraft.posterTagline} Tap to view full poster.
            </span>
          </div>
        </button>

        {/* Primary Share + Instagram Post/Reel + Secondary Save */}
        <footer className="space-y-3">
          <button
            type="button"
            onClick={() =>
              openWhatsAppSheet({
                title: "Share to WhatsApp",
                message: currentTicket.text,
              })
            }
            className="w-full min-h-14 py-3.5 px-6 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_5px_0_#1B1F4B] font-semibold text-base flex items-center justify-center gap-2 hover:brightness-95 active:translate-y-0.5 transition-all cursor-pointer"
          >
            <Send className="w-5 h-5" strokeWidth={2} />
            <span>Share to WhatsApp</span>
          </button>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() =>
                openInstagramSheet({
                  mode: "post",
                  productName: activeDraft.productName,
                  priceInr: activeDraft.priceInr,
                  headline: activeDraft.posterHeadline,
                  caption: currentTicket.text,
                  hashtags: `#${shop.businessType.toLowerCase().replace(/[^a-z0-9]/g, "") || "localbusiness"} #shoplocal`,
                  emoji: activeDraft.emoji || "✨",
                })
              }
              className="min-h-12 px-4 rounded-full bg-peach text-on-peach border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Instagram className="w-4 h-4" />
              <span>Instagram Post</span>
            </button>
            <button
              type="button"
              onClick={() =>
                openInstagramSheet({
                  mode: "reel",
                  productName: activeDraft.productName,
                  priceInr: activeDraft.priceInr,
                  headline: activeDraft.posterHeadline,
                  caption: currentTicket.text,
                  hashtags: `#${shop.businessType.toLowerCase().replace(/[^a-z0-9]/g, "") || "localbusiness"} #reelsindia`,
                  emoji: activeDraft.emoji || "🎬",
                })
              }
              className="min-h-12 px-4 rounded-full bg-sky text-on-sky border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Film className="w-4 h-4" />
              <span>Instagram Reel</span>
            </button>
          </div>

          <div className="bg-light-surface rounded-[22px] border-2 border-light-outline p-3.5">
            <ChannelPublishBar
              post={{
                mode: activeDraft.channel === "Instagram" ? "post" : "post",
                productName: activeDraft.productName,
                priceInr: activeDraft.priceInr,
                headline: activeDraft.posterHeadline,
                caption: currentTicket.text,
                hashtags: `#${shop.businessType.toLowerCase().replace(/[^a-z0-9]/g, "") || "localbusiness"} #shoplocal`,
              }}
            />
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={handleSaveForLater}
              className="flex-1 min-h-12 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-base inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Bookmark className="w-5 h-5" strokeWidth={2} />
              <span>Save for later</span>
            </button>
          </div>
        </footer>
      </main>

      {/* Full Poster Preview Modal */}
      {showPosterModal && (
        <div
          className="fixed inset-0 bg-[#1B1F4B]/50 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Shop Poster Preview"
        >
          <div className="max-w-sm w-full bg-light-background rounded-[32px] border-2 border-light-outline shadow-[0_6px_0_#1B1F4B] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-display text-lg font-bold">
                Poster Preview
              </span>
              <button
                type="button"
                onClick={() => setShowPosterModal(false)}
                aria-label="Close poster"
                className="min-h-11 min-w-11 rounded-full bg-light-surface border-2 border-light-outline flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-peach rounded-[24px] border-2 border-light-outline p-4 text-center space-y-3">
              <p className="font-display text-sm font-bold text-light-on-surface-secondary">
                {shop.shopName} · {shop.location}
              </p>
              <div className="w-44 h-44 mx-auto rounded-[20px] overflow-hidden border-2 border-light-outline bg-light-surface">
                <SafeImage
                  src={activeDraft.imageUrl}
                  alt={activeDraft.productName}
                  fallbackEmoji={activeDraft.emoji || "🧋"}
                  className="w-full h-full object-cover"
                  fallbackClassName="w-full h-full"
                />
              </div>
              <h2 className="font-display text-2xl font-bold">
                {activeDraft.productName}
              </h2>
              <div className="inline-block px-5 py-1.5 rounded-full bg-marigold text-on-marigold border-2 border-light-outline font-display text-2xl font-extrabold tabular-nums">
                ₹{activeDraft.priceInr}
              </div>
              <p className="text-sm font-medium">{currentTicket.text}</p>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="w-full min-h-12 rounded-full bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-base inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="w-5 h-5" />
              <span>Print poster</span>
            </button>
          </div>
        </div>
      )}

      {showImageCreator && (
        <ProductImageCreatorModal
          isOpen={showImageCreator}
          productName={activeDraft.productName}
          price={activeDraft.priceInr}
          initialEmoji={activeDraft.emoji}
          initialImageUrl={activeDraft.imageUrl}
          onClose={() => setShowImageCreator(false)}
          onSave={({ imageUrl, emoji }) => {
            setActiveDraft({
              ...activeDraft,
              imageUrl,
              ...(emoji ? { emoji } : {}),
            });
            showToast("Updated post image!");
          }}
        />
      )}
    </div>
  );
};
