import React, { useMemo, useRef, useState } from "react";
import {
  Check,
  Image as ImageIcon,
  Loader2,
  Palette,
  Sparkles,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { SafeImage } from "./SafeImage";
import { useApp } from "../context/AppContext";
import {
  generatePromoVisualWithFirebaseAI,
  generateRasterImageWithFirebaseAI,
} from "../services/firebaseAiClient";
import {
  createProductArtworkDataUrl,
  inferProductEmoji,
  PRODUCT_IMAGE_STYLES,
  type ProductImageStyleId,
} from "../utils/productImageGenerator";

interface ProductImageCreatorModalProps {
  isOpen: boolean;
  productName: string;
  description?: string;
  price?: number;
  initialEmoji?: string;
  initialImageUrl?: string;
  onClose: () => void;
  onSave: (result: { imageUrl: string; emoji?: string }) => void;
}

const BADGE_OPTIONS = ["FRESH PICK", "BESTSELLER", "SPECIAL", "HANDMADE", "NEW", ""] as const;
const QUICK_EMOJIS = ["🛍️", "☕", "🧋", "🥐", "🥪", "🍛", "🥟", "🍬", "💐", "🥬", "🍱", "🫓", "💆‍♀️", "🪡", "✨"];

export const ProductImageCreatorModal: React.FC<ProductImageCreatorModalProps> = ({
  isOpen,
  productName,
  description,
  price,
  initialEmoji,
  initialImageUrl,
  onClose,
  onSave,
}) => {
  const { shop, language, incrementUsage, showToast } = useApp();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const smartEmoji = useMemo(
    () =>
      initialEmoji && initialEmoji !== "🛍️" && initialEmoji !== "🍽️"
        ? initialEmoji
        : inferProductEmoji(productName, shop.businessType, initialEmoji || "🛍️"),
    [initialEmoji, productName, shop.businessType]
  );

  const [mode, setMode] = useState<"studio" | "ai" | "upload">("studio");
  const [styleId, setStyleId] = useState<ProductImageStyleId>("studio-glow");
  const [badge, setBadge] = useState<string>("FRESH PICK");
  const [emoji, setEmoji] = useState<string>(smartEmoji);
  const [showPriceTag, setShowPriceTag] = useState<boolean>(Boolean(price && price > 0));
  const [aiPrompt, setAiPrompt] = useState<string>(
    `Appetizing studio product photo of ${productName || "shop special"} for ${shop.shopName} (${shop.businessType}), warm natural lighting, vibrant composition`
  );
  const [customImageUrl, setCustomImageUrl] = useState<string | null>(initialImageUrl || null);
  const [generatingAi, setGeneratingAi] = useState(false);

  const studioPreviewUrl = useMemo(
    () =>
      createProductArtworkDataUrl({
        productName: productName || "Shop Special",
        description,
        businessType: shop.businessType,
        emoji,
        price,
        badge,
        styleId,
        showPriceTag,
      }),
    [badge, description, emoji, price, productName, shop.businessType, showPriceTag, styleId]
  );

  if (!isOpen) return null;

  const activePreviewUrl = mode === "studio" ? studioPreviewUrl : customImageUrl || studioPreviewUrl;

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === "string" ? reader.result : null;
      if (!raw) return;

      const img = new Image();
      img.onload = () => {
        const maxDim = 800;
        const scale = Math.min(1, maxDim / Math.max(img.width || maxDim, img.height || maxDim));
        const width = Math.max(1, Math.round((img.width || maxDim) * scale));
        const height = Math.max(1, Math.round((img.height || maxDim) * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          setCustomImageUrl(canvas.toDataURL("image/jpeg", 0.82));
        } else {
          setCustomImageUrl(raw);
        }
        setMode("upload");
        showToast("Photo uploaded!");
      };
      img.onerror = () => {
        setCustomImageUrl(raw);
        setMode("upload");
      };
      img.src = raw;
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateAiImage = async () => {
    setGeneratingAi(true);
    try {
      // 1) Try Firebase AI raster image generation
      try {
        const rasterUrl = await generateRasterImageWithFirebaseAI(aiPrompt);
        setCustomImageUrl(rasterUrl);
        incrementUsage("ai");
        showToast("AI product image created!");
        return;
      } catch {
        // Continue to backend Gemini image endpoint
      }

      // 2) Try backend Gemini image endpoint (/api/gemini/generate-product-image)
      try {
        const res = await fetch("/api/gemini/generate-product-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productName: productName || "Shop Special",
            businessType: shop.businessType,
            shopName: shop.shopName,
            styleHint: aiPrompt,
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as { imageDataUrl?: string };
          if (json.imageDataUrl) {
            setCustomImageUrl(json.imageDataUrl);
            incrementUsage("ai");
            showToast("AI product image created!");
            return;
          }
        }
      } catch {
        // Continue to AI vector illustration fallback
      }

      // 3) Free-tier AI-directed SVG artwork via Gemini 3.5 Flash Lite
      const visual = await generatePromoVisualWithFirebaseAI({
        shopName: shop.shopName,
        businessType: shop.businessType,
        productName: productName || "Shop Special",
        priceInr: price ?? 150,
        aspect: "square",
        mood: aiPrompt.slice(0, 60),
        language,
      });
      if (visual.illustrationSvg) {
        const svgUrl = `data:image/svg+xml;utf8,${encodeURIComponent(visual.illustrationSvg)}`;
        setCustomImageUrl(svgUrl);
        incrementUsage("ai");
        showToast("AI created a custom product illustration!");
        return;
      }

      setCustomImageUrl(studioPreviewUrl);
      showToast("Created a studio product card for your item!");
    } catch {
      setCustomImageUrl(studioPreviewUrl);
      showToast("Created a studio product card for your item!");
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleApply = () => {
    onSave({
      imageUrl: activePreviewUrl,
      emoji,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 bg-[#1B1F4B]/55 z-50 flex items-end sm:items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Create product image"
    >
      <div className="max-w-lg w-full bg-light-surface rounded-[32px] border-2 border-light-outline shadow-[0_6px_0_#1B1F4B] p-5 sm:p-6 space-y-4 my-auto">
        <div className="flex items-center justify-between gap-3">
          <div>
            <span className="text-xs font-bold text-leaf block">
              Creative Product Visuals
            </span>
            <h2 className="font-display text-xl sm:text-2xl font-bold leading-tight">
              Create image for {productName || "Product"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close image creator"
            className="min-h-10 min-w-10 rounded-full bg-light-background border-2 border-light-outline flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-3 gap-2 p-1 rounded-full bg-light-background border-2 border-light-outline">
          <button
            type="button"
            onClick={() => setMode("studio")}
            className={`min-h-10 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              mode === "studio"
                ? "bg-marigold text-on-marigold border border-light-outline"
                : "text-light-on-background"
            }`}
          >
            <Palette className="w-4 h-4" />
            <span>Studio Art</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("ai")}
            className={`min-h-10 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              mode === "ai"
                ? "bg-peach text-on-peach border border-light-outline"
                : "text-light-on-background"
            }`}
          >
            <Wand2 className="w-4 h-4" />
            <span>AI Create</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("upload")}
            className={`min-h-10 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              mode === "upload"
                ? "bg-sky text-on-sky border border-light-outline"
                : "text-light-on-background"
            }`}
          >
            <Upload className="w-4 h-4" />
            <span>Upload</span>
          </button>
        </div>

        {/* Live Preview */}
        <div className="flex flex-col sm:flex-row items-center gap-4 bg-light-background rounded-[24px] border-2 border-light-outline p-4">
          <SafeImage
            src={activePreviewUrl}
            alt={productName || "Product preview"}
            fallbackEmoji={emoji}
            className="w-36 h-36 rounded-[22px] object-cover border-2 border-light-outline shrink-0 bg-light-surface"
            fallbackClassName="w-36 h-36 rounded-[22px] border-2 border-light-outline shrink-0"
          />

          <div className="flex-1 w-full space-y-2.5">
            {mode === "studio" && (
              <>
                <div>
                  <span className="text-xs font-bold text-light-on-surface-secondary block mb-1">
                    Theme Style
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {PRODUCT_IMAGE_STYLES.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setStyleId(st.id)}
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold border border-light-outline cursor-pointer ${
                          styleId === st.id
                            ? "bg-marigold text-on-marigold"
                            : "bg-light-surface"
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-xs font-bold text-light-on-surface-secondary block mb-1">
                    Badge Tag
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {BADGE_OPTIONS.map((b) => (
                      <button
                        key={b || "none"}
                        type="button"
                        onClick={() => setBadge(b)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border border-light-outline cursor-pointer ${
                          badge === b ? "bg-leaf text-on-leaf" : "bg-light-surface"
                        }`}
                      >
                        {b || "No Badge"}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {mode === "ai" && (
              <div className="space-y-2">
                <label className="text-xs font-bold text-light-on-surface-secondary block">
                  Describe the image you want
                </label>
                <textarea
                  rows={3}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  className="w-full p-2.5 rounded-[14px] bg-light-surface border-2 border-light-outline text-xs leading-relaxed"
                />
                <button
                  type="button"
                  disabled={generatingAi}
                  onClick={handleGenerateAiImage}
                  className="w-full min-h-10 px-4 rounded-full bg-marigold text-on-marigold border-2 border-light-outline font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {generatingAi ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Creating with AI...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Generate AI Image</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {mode === "upload" && (
              <div className="space-y-2 text-center sm:text-left">
                <p className="text-xs text-light-on-surface-secondary">
                  Pick a photo from your phone or computer. We&apos;ll optimize it for your shop menu &amp; posters.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full min-h-11 px-4 rounded-full bg-sky text-on-sky border-2 border-light-outline font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ImageIcon className="w-4 h-4" />
                  <span>Choose Photo</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Studio Emoji & Price Toggle */}
        {mode === "studio" && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-light-on-surface-secondary">
                Product Icon
              </span>
              {typeof price === "number" && price > 0 && (
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showPriceTag}
                    onChange={(e) => setShowPriceTag(e.target.checked)}
                    className="accent-leaf w-4 h-4"
                  />
                  <span>Show ₹{price} tag</span>
                </label>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setEmoji(em)}
                  className={`w-9 h-9 rounded-full border border-light-outline text-lg flex items-center justify-center cursor-pointer ${
                    emoji === em ? "bg-peach scale-105" : "bg-light-background"
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-12 px-5 rounded-full bg-light-background border-2 border-light-outline font-semibold text-sm cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="flex-1 min-h-12 px-5 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Check className="w-4 h-4" strokeWidth={2.5} />
            <span>Save &amp; Use Image</span>
          </button>
        </div>
      </div>
    </div>
  );
};
