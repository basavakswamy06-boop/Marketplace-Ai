import React, { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Instagram,
  X,
} from "lucide-react";
import type { FeedPostItem } from "../types";
import { ChannelPublishBar } from "./ChannelPublishBar";

export interface InstagramSheetProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode: "post" | "reel";
  shopName: string;
  shopHandle: string;
  location: string;
  productName: string;
  priceInr: number;
  headline: string;
  caption: string;
  hashtags: string;
  reelHook?: string;
  reelScenes?: string[];
  emoji?: string;
  watermarkFree?: boolean;
  onExported?: () => void;
  onPublished?: (post: Omit<FeedPostItem, "id">) => void;
}

export const InstagramSheet: React.FC<InstagramSheetProps> = ({
  isOpen,
  onClose,
  initialMode,
  shopName,
  shopHandle,
  location,
  productName,
  priceInr,
  headline,
  caption,
  hashtags,
  reelHook,
  reelScenes,
  emoji = "✨",
  watermarkFree = false,
  onExported,
  onPublished,
}) => {
  const [mode, setMode] = useState<"post" | "reel">(initialMode);
  const [titleText, setTitleText] = useState(headline);
  const [captionText, setCaptionText] = useState(caption);
  const [tagsText, setTagsText] = useState(hashtags);
  const [hookText, setHookText] = useState(
    reelHook || `Stop scrolling! See how we prepare ${productName} at ${shopName}`
  );
  const [scenesText, setScenesText] = useState(
    (
      reelScenes || [
        `0-3s: Close-up shot of ${productName} with text "${headline}"`,
        `3-10s: Show texture, packaging, or happy preparation at ${shopName}`,
        `10-15s: Price reveal ₹${priceInr} + "DM or WhatsApp to order today!"`,
      ]
    ).join("\n")
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setMode(initialMode);
    setTitleText(headline);
    setCaptionText(caption);
    setTagsText(hashtags);
    setHookText(
      reelHook || `Stop scrolling! See ${productName} at ${shopName}`
    );
    setScenesText(
      (
        reelScenes || [
          `0-3s: Close-up shot of ${productName} with text "${headline}"`,
          `3-10s: Show fresh preparation or details at ${shopName}`,
          `10-15s: Price ₹${priceInr} — "Message @${shopHandle} to order!"`,
        ]
      ).join("\n")
    );
    setCopied(false);
  }, [
    isOpen,
    initialMode,
    headline,
    caption,
    hashtags,
    reelHook,
    reelScenes,
    productName,
    shopName,
    priceInr,
    shopHandle,
  ]);

  if (!isOpen) return null;

  const fullCopyPayload =
    mode === "reel"
      ? `${captionText}\n\n${tagsText}\n\n--- REEL SCRIPT ---\nHook: ${hookText}\n${scenesText}`
      : `${captionText}\n\n${tagsText}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullCopyPayload);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(true);
    }
  };

  const handleDownloadCard = () => {
    const canvas = document.createElement("canvas");
    const isReel = mode === "reel";
    canvas.width = 1080;
    canvas.height = isReel ? 1920 : 1080;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Warm cream background
    ctx.fillStyle = "#FFF7E8";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Top accent banner
    ctx.fillStyle = isReel ? "#FF9F1C" : "#FFD6A5";
    ctx.fillRect(60, 60, canvas.width - 120, canvas.height - 120);
    ctx.strokeStyle = "#1B1F4B";
    ctx.lineWidth = 10;
    ctx.strokeRect(60, 60, canvas.width - 120, canvas.height - 120);

    // Handle header
    ctx.fillStyle = "#1B1F4B";
    ctx.font = "bold 42px sans-serif";
    ctx.fillText(`@${shopHandle}`, 120, 160);
    ctx.font = "600 30px sans-serif";
    ctx.fillText(
      `${shopName}${location ? ` • ${location}` : ""}`,
      120,
      210
    );

    // Center emoji & product title
    ctx.font = "140px sans-serif";
    ctx.fillText(emoji, 120, isReel ? 540 : 420);

    ctx.fillStyle = "#1B1F4B";
    ctx.font = "bold 64px sans-serif";
    const words = (titleText || productName).split(" ");
    let line = "";
    let y = isReel ? 680 : 530;
    for (const word of words) {
      const testLine = line ? `${line} ${word}` : word;
      if (ctx.measureText(testLine).width > canvas.width - 240) {
        ctx.fillText(line, 120, y);
        line = word;
        y += 78;
      } else {
        line = testLine;
      }
    }
    if (line) ctx.fillText(line, 120, y);

    // Price pill
    const pillY = y + 60;
    ctx.fillStyle = "#2E8B57";
    ctx.fillRect(120, pillY, 340, 92);
    ctx.strokeStyle = "#1B1F4B";
    ctx.lineWidth = 6;
    ctx.strokeRect(120, pillY, 340, 92);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 52px sans-serif";
    ctx.fillText(`₹${priceInr}`, 160, pillY + 64);

    // Footer CTA
    ctx.fillStyle = "#1B1F4B";
    ctx.font = "bold 34px sans-serif";
    ctx.fillText(
      isReel ? "Instagram Reel Cover • Order via DM / WhatsApp" : "Order via Instagram DM or WhatsApp",
      120,
      canvas.height - 130
    );

    if (!watermarkFree) {
      ctx.fillStyle = "#1B1F4B";
      ctx.globalAlpha = 0.72;
      ctx.font = "600 22px sans-serif";
      ctx.fillText("Made with MarketMate AI", canvas.width - 375, canvas.height - 82);
      ctx.globalAlpha = 1;
    }

    onExported?.();
    const link = document.createElement("a");
    link.download = `${shopHandle}-${mode}-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const handleSaveAndOpenInstagram = async () => {
    try {
      await navigator.clipboard.writeText(fullCopyPayload);
    } catch {
      // ignore clipboard restrictions
    }
    onPublished?.({
      channel: "Instagram",
      format: mode,
      productName,
      priceInr,
      headline: titleText,
      caption: captionText,
      hashtags: tagsText,
      reelHook: mode === "reel" ? hookText : undefined,
      reelScenes: mode === "reel" ? scenesText.split("\n").filter(Boolean) : undefined,
      emoji,
      status: "shared",
      createdAtLabel: "Just now",
    });
    window.open("https://www.instagram.com/", "_blank", "noopener,noreferrer");
    onClose();
  };

  return (
    <div
      className="fixed inset-0 bg-[#1B1F4B]/50 z-50 flex items-end sm:items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Instagram Post and Reel Studio"
    >
      <div className="max-w-lg w-full bg-light-surface rounded-[32px] border-2 border-light-outline shadow-[0_6px_0_#1B1F4B] p-6 space-y-4 my-auto max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-full bg-peach text-on-peach border-2 border-light-outline flex items-center justify-center">
              <Instagram className="w-5 h-5" strokeWidth={2} />
            </span>
            <div>
              <h2 className="font-display text-xl font-bold leading-tight">
                Instagram Post &amp; Reel Studio
              </h2>
              <span className="text-xs font-semibold text-light-on-surface-secondary">
                @{shopHandle}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Instagram studio"
            className="min-h-10 min-w-10 rounded-full bg-light-background border-2 border-light-outline flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Post vs Reel Mode Toggle */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-full bg-light-background border-2 border-light-outline">
          <button
            type="button"
            onClick={() => setMode("post")}
            className={`min-h-10 rounded-full font-semibold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              mode === "post"
                ? "bg-marigold text-on-marigold border border-light-outline"
                : "text-light-on-surface-secondary"
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span>Instagram Post</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("reel")}
            className={`min-h-10 rounded-full font-semibold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              mode === "reel"
                ? "bg-marigold text-on-marigold border border-light-outline"
                : "text-light-on-surface-secondary"
            }`}
          >
            <Film className="w-4 h-4" />
            <span>Instagram Reel</span>
          </button>
        </div>

        {/* Visual Card Preview */}
        <div
          className={`rounded-[24px] border-2 border-light-outline p-4 space-y-2 ${
            mode === "reel" ? "bg-sky text-on-sky" : "bg-peach text-on-peach"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold">
            <span>@{shopHandle}</span>
            <span className="px-2.5 py-0.5 rounded-full bg-light-surface border border-light-outline text-light-on-background">
              {mode === "reel" ? "9:16 Reel Cover" : "1:1 Feed Post"}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="w-14 h-14 rounded-[16px] bg-light-surface border-2 border-light-outline flex items-center justify-center text-3xl shrink-0">
              {emoji}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-lg font-bold leading-snug truncate">
                {titleText}
              </p>
              <p className="text-sm font-semibold">
                {productName} · ₹{priceInr}
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold mb-1">
              Card headline
            </label>
            <input
              type="text"
              value={titleText}
              onChange={(e) => setTitleText(e.target.value)}
              className="w-full min-h-10 px-3 rounded-[12px] bg-light-background border-2 border-light-outline text-sm font-semibold"
            />
          </div>

          {mode === "reel" && (
            <>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Reel Hook (first 3 seconds)
                </label>
                <input
                  type="text"
                  value={hookText}
                  onChange={(e) => setHookText(e.target.value)}
                  className="w-full min-h-10 px-3 rounded-[12px] bg-light-background border-2 border-light-outline text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  3-Scene Reel Shot List
                </label>
                <textarea
                  rows={3}
                  value={scenesText}
                  onChange={(e) => setScenesText(e.target.value)}
                  className="w-full p-3 rounded-[12px] bg-light-background border-2 border-light-outline text-xs leading-relaxed"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-semibold mb-1">
              Instagram Caption
            </label>
            <textarea
              rows={3}
              value={captionText}
              onChange={(e) => setCaptionText(e.target.value)}
              className="w-full p-3 rounded-[12px] bg-light-background border-2 border-light-outline text-sm leading-relaxed"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              Hashtags
            </label>
            <input
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              className="w-full min-h-10 px-3 rounded-[12px] bg-light-background border-2 border-light-outline text-xs font-semibold"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleCopy}
            className="min-h-11 px-4 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-leaf" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Copy {mode === "reel" ? "Caption + Script" : "Caption"}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadCard}
            className="min-h-11 px-4 rounded-full bg-sky text-on-sky border-2 border-light-outline font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download {mode === "reel" ? "Cover" : "Card"}</span>
          </button>

          <button
            type="button"
            onClick={handleSaveAndOpenInstagram}
            className="flex-1 min-h-11 px-5 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>Post on Instagram</span>
            <ExternalLink className="w-4 h-4" />
          </button>
        </div>

        <div className="pt-2 border-t border-light-outline/20">
          <ChannelPublishBar
            compact
            post={{
              mode,
              productName,
              priceInr,
              headline: titleText,
              caption: captionText,
              hashtags: tagsText,
              reelHook: hookText,
              reelScenes: scenesText.split("\n").filter(Boolean),
            }}
          />
        </div>
      </div>
    </div>
  );
};
