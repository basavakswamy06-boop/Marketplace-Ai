import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Film,
  Image as ImageIcon,
  Instagram,
  Loader2,
  Palette,
  Sparkles,
  Upload,
} from "lucide-react";
import { AppShell } from "../components/AppShell";
import { useApp } from "../context/AppContext";
import {
  generateBrandLogoWithFirebaseAI,
  generatePromoVisualWithFirebaseAI,
  generateRasterImageWithFirebaseAI,
} from "../services/firebaseAiClient";
import { createProductArtworkDataUrl } from "../utils/productImageGenerator";

const PALETTES = [
  { id: "marigold", name: "Marigold & Indigo", bg: "#FF9F1C", accent: "#1B1F4B", text: "#FFF7E8" },
  { id: "emerald", name: "Emerald & Cream", bg: "#1E7F5C", accent: "#FFF7E8", text: "#1B1F4B" },
  { id: "plum", name: "Royal Plum & Gold", bg: "#4A1C40", accent: "#FFD166", text: "#FFFFFF" },
  { id: "sky", name: "Sky & Charcoal", bg: "#D7ECFF", accent: "#1B1F4B", text: "#1B1F4B" },
  { id: "coral", name: "Coral & Peach", bg: "#FF6B6B", accent: "#FFF0DC", text: "#1B1F4B" },
] as const;

const LOGO_STYLES = [
  "Monogram Crest",
  "Circle Stamp",
  "Modern Emblem",
  "Botanical Craft",
  "Minimal Wordmark",
  "Festive Seal",
] as const;

function buildFallbackLogoSvg(opts: {
  shopName: string;
  tagline: string;
  emoji: string;
  style: string;
  primary: string;
  accent: string;
}): string {
  const initials = (opts.shopName || "MM")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("") || "MM";

  const safeName = (opts.shopName || "MarketMate Shop").slice(0, 22).replace(/[<>&"]/g, "");
  const safeTag = (opts.tagline || "Local & Fresh").slice(0, 28).replace(/[<>&"]/g, "");

  if (opts.style === "Circle Stamp" || opts.style === "Festive Seal") {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
  <rect width="256" height="256" rx="48" fill="${opts.primary}"/>
  <circle cx="128" cy="128" r="98" fill="none" stroke="${opts.accent}" stroke-width="8" stroke-dasharray="10 6"/>
  <circle cx="128" cy="128" r="82" fill="${opts.accent}" fill-opacity="0.14"/>
  <text x="128" y="108" text-anchor="middle" font-size="46">${opts.emoji}</text>
  <text x="128" y="160" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="38" fill="${opts.accent}">${initials}</text>
  <text x="128" y="192" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="14" fill="${opts.accent}">${safeName}</text>
</svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
  <rect width="256" height="256" rx="44" fill="${opts.primary}"/>
  <rect x="16" y="16" width="224" height="224" rx="34" fill="none" stroke="${opts.accent}" stroke-width="6"/>
  <circle cx="128" cy="96" r="44" fill="${opts.accent}"/>
  <text x="128" y="112" text-anchor="middle" font-size="44">${opts.emoji}</text>
  <text x="128" y="176" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="22" fill="${opts.accent}">${safeName}</text>
  <text x="128" y="204" text-anchor="middle" font-family="sans-serif" font-weight="600" font-size="13" fill="${opts.accent}" opacity="0.88">${safeTag}</text>
</svg>`;
}

export const BrandStudioScreen: React.FC = () => {
  const {
    shop,
    products,
    language,
    planInfo,
    incrementUsage,
    updateShop,
    navigate,
    openInstagramSheet,
    openWhatsAppSheet,
    publishFeedPost,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<"logo" | "visual">("logo");

  // Logo maker state
  const [logoStyle, setLogoStyle] = useState<string>(LOGO_STYLES[0]);
  const [paletteIdx, setPaletteIdx] = useState(0);
  const [logoShopName, setLogoShopName] = useState(shop.shopName);
  const [logoTagline, setLogoTagline] = useState(
    shop.whatYouSell || `${shop.businessType} · ${shop.location || "Local"}`
  );
  const [logoEmoji, setLogoEmoji] = useState(products[0]?.emoji || "✨");
  const [aiSvg, setAiSvg] = useState<string | null>(null);
  const [aiBio, setAiBio] = useState(
    `${shop.shopName} | ${shop.businessType}\n${shop.whatYouSell || "Fresh daily picks"} ✨\n${shop.location ? `📍 ${shop.location} · ` : ""}Order via link below 👇`
  );
  const [logoLoading, setLogoLoading] = useState(false);

  // Promotional visual studio state
  const [aspect, setAspect] = useState<"square" | "reel" | "portrait">("square");
  const [selectedProdIdx, setSelectedProdIdx] = useState(0);
  const [visualBadge, setVisualBadge] = useState("FRESH TODAY");
  const [visualHeadline, setVisualHeadline] = useState(
    products[0]?.name || shop.shopName
  );
  const [visualSubheadline, setVisualSubheadline] = useState(
    products[0]?.description || shop.whatYouSell || "Made fresh for you"
  );
  const [visualCta, setVisualCta] = useState(`DM @${shop.slug} or WhatsApp`);
  const [visualCaption, setVisualCaption] = useState(
    `Fresh ${products[0]?.name || "special"} at ${shop.shopName}! Order yours today.`
  );
  const [visualTags, setVisualTags] = useState(
    `#${shop.businessType.toLowerCase().replace(/[^a-z0-9]/g, "") || "localshop"} #shoplocal #smallbusinessindia`
  );
  const [uploadedPhotoUrl, setUploadedPhotoUrl] = useState<string | null>(
    products[0]?.imageUrl || null
  );
  const [generatedRasterUrl, setGeneratedRasterUrl] = useState<string | null>(null);
  const [visualLoading, setVisualLoading] = useState(false);
  const [rasterLoading, setRasterLoading] = useState(false);

  const activePalette = PALETTES[paletteIdx] ?? PALETTES[0];
  const activeProduct = products[selectedProdIdx] ?? products[0];

  const currentLogoSvg = useMemo(() => {
    if (aiSvg) return aiSvg;
    return buildFallbackLogoSvg({
      shopName: logoShopName,
      tagline: logoTagline,
      emoji: logoEmoji,
      style: logoStyle,
      primary: activePalette.bg,
      accent: activePalette.accent,
    });
  }, [aiSvg, logoShopName, logoTagline, logoEmoji, logoStyle, activePalette]);

  const svgDataUrl = useMemo(
    () => `data:image/svg+xml;utf8,${encodeURIComponent(currentLogoSvg)}`,
    [currentLogoSvg]
  );

  const handleGenerateAiLogo = async () => {
    setLogoLoading(true);
    try {
      const res = await generateBrandLogoWithFirebaseAI({
        shopName: logoShopName,
        businessType: shop.businessType,
        style: logoStyle,
        primaryColor: activePalette.bg,
        accentColor: activePalette.accent,
        tagline: logoTagline,
      });
      if (res.svgMarkup) setAiSvg(res.svgMarkup);
      if (res.tagline) setLogoTagline(res.tagline);
      if (res.instagramBio) setAiBio(res.instagramBio);
      incrementUsage("ai");
      showToast("AI designed a custom SVG logo & Instagram bio!");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Using instant studio logo template."
      );
    } finally {
      setLogoLoading(false);
    }
  };

  const handleSetAsAvatar = () => {
    try {
      localStorage.setItem(`marketmate_logo_${shop.slug}`, svgDataUrl);
    } catch {
      // ignore storage errors
    }
    updateShop({ avatarUrl: svgDataUrl });
    showToast("Logo applied to your shop profile!");
  };

  const handleDownloadLogoSvg = () => {
    const blob = new Blob([currentLogoSvg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${shop.slug}-logo.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadLogoPng = () => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 1024;
      canvas.height = 1024;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, 1024, 1024);
      incrementUsage("export");
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = `${shop.slug}-logo-1024.png`;
      a.click();
    };
    img.src = svgDataUrl;
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setUploadedPhotoUrl(reader.result);
        setGeneratedRasterUrl(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAiArtDirection = async () => {
    setVisualLoading(true);
    try {
      const res = await generatePromoVisualWithFirebaseAI({
        shopName: shop.shopName,
        businessType: shop.businessType,
        productName: activeProduct?.name || visualHeadline || shop.whatYouSell || "Shop Special",
        priceInr: activeProduct?.price ?? 180,
        aspect,
        mood: activePalette.name,
        language,
      });
      if (res.badge) setVisualBadge(res.badge);
      if (res.headline) setVisualHeadline(res.headline);
      if (res.subheadline) setVisualSubheadline(res.subheadline);
      if (res.cta) setVisualCta(res.cta);
      if (res.caption) setVisualCaption(res.caption);
      if (res.hashtags) setVisualTags(res.hashtags);
      if (res.illustrationSvg && !uploadedPhotoUrl) {
        setGeneratedRasterUrl(`data:image/svg+xml;utf8,${encodeURIComponent(res.illustrationSvg)}`);
      }
      incrementUsage("ai");
      showToast("AI art direction updated your visual!");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not generate visual copy.");
    } finally {
      setVisualLoading(false);
    }
  };

  const handleAiRasterImage = async () => {
    setRasterLoading(true);
    const targetName = activeProduct?.name || visualHeadline || "Shop Special";
    try {
      if (planInfo.aiRasterImages) {
        try {
          const prompt = `Clean studio product photography poster background for ${shop.businessType} "${shop.shopName}" showcasing ${targetName}, warm natural lighting, vibrant appetizing composition, no text.`;
          const dataUrl = await generateRasterImageWithFirebaseAI(prompt);
          setGeneratedRasterUrl(dataUrl);
          incrementUsage("ai");
          showToast("AI image generated!");
          return;
        } catch {
          // fall through to backend / free AI vector studio
        }
      }

      try {
        const res = await fetch("/api/gemini/generate-product-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productName: targetName,
            businessType: shop.businessType,
            shopName: shop.shopName,
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as { imageDataUrl?: string };
          if (json.imageDataUrl) {
            setGeneratedRasterUrl(json.imageDataUrl);
            incrementUsage("ai");
            showToast("AI product image generated!");
            return;
          }
        }
      } catch {
        // fall through to free studio artwork
      }

      const artworkUrl = createProductArtworkDataUrl({
        productName: targetName,
        description: activeProduct?.description || visualSubheadline,
        businessType: shop.businessType,
        emoji: activeProduct?.emoji || logoEmoji,
        price: activeProduct?.price,
        badge: visualBadge,
      });
      setGeneratedRasterUrl(artworkUrl);
      showToast("Created creative studio image for your product!");
    } finally {
      setRasterLoading(false);
    }
  };

  const handleDownloadPromoPng = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = aspect === "reel" ? 1920 : aspect === "portrait" ? 1350 : 1080;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const finishDraw = (photoImg?: HTMLImageElement) => {
      ctx.fillStyle = activePalette.bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = "#FFF7E8";
      ctx.fillRect(54, 54, canvas.width - 108, canvas.height - 108);
      ctx.strokeStyle = "#1B1F4B";
      ctx.lineWidth = 10;
      ctx.strokeRect(54, 54, canvas.width - 108, canvas.height - 108);

      // Top badge & handle
      ctx.fillStyle = "#1B1F4B";
      ctx.font = "bold 36px sans-serif";
      ctx.fillText(`@${shop.slug}`, 110, 140);

      ctx.fillStyle = activePalette.bg;
      ctx.fillRect(110, 175, 360, 62);
      ctx.fillStyle = activePalette.accent === "#FFF7E8" ? "#FFFFFF" : "#1B1F4B";
      ctx.font = "bold 28px sans-serif";
      ctx.fillText(visualBadge.toUpperCase().slice(0, 22), 135, 216);

      // Photo or emoji box
      const boxTop = 270;
      const boxSize = aspect === "reel" ? 680 : 460;
      if (photoImg) {
        ctx.drawImage(photoImg, 110, boxTop, canvas.width - 220, boxSize);
      } else {
        ctx.fillStyle = "#FFE8C8";
        ctx.fillRect(110, boxTop, canvas.width - 220, boxSize);
        ctx.font = "160px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(activeProduct?.emoji || logoEmoji, canvas.width / 2, boxTop + boxSize / 2 + 50);
        ctx.textAlign = "left";
      }

      const textY = boxTop + boxSize + 75;
      ctx.fillStyle = "#1B1F4B";
      ctx.font = "bold 56px sans-serif";
      ctx.fillText(visualHeadline.slice(0, 28), 110, textY);
      ctx.font = "600 32px sans-serif";
      ctx.fillText(visualSubheadline.slice(0, 44), 110, textY + 54);

      if (activeProduct?.price) {
        ctx.fillStyle = "#1E7F5C";
        ctx.fillRect(110, textY + 90, 260, 82);
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "bold 46px sans-serif";
        ctx.fillText(`₹${activeProduct.price}`, 145, textY + 148);
      }

      ctx.fillStyle = "#1B1F4B";
      ctx.font = "bold 30px sans-serif";
      ctx.fillText(visualCta, 110, canvas.height - 110);

      if (!planInfo.watermarkFree) {
        ctx.fillStyle = "#1B1F4B";
        ctx.globalAlpha = 0.72;
        ctx.font = "600 22px sans-serif";
        ctx.fillText("Made with MarketMate AI", canvas.width - 375, canvas.height - 76);
        ctx.globalAlpha = 1;
      }

      incrementUsage("export");
      const a = document.createElement("a");
      a.download = `${shop.slug}-${aspect}-visual.png`;
      a.href = canvas.toDataURL("image/png");
      a.click();
    };

    const src = generatedRasterUrl || uploadedPhotoUrl;
    if (src) {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => finishDraw(img);
      img.onerror = () => finishDraw();
      img.src = src;
    } else {
      finishDraw();
    }
  };

  return (
    <AppShell activeNav="brand-studio" maxWidthClass="max-w-xl lg:max-w-6xl">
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
              @{shop.slug} · Free Visual &amp; Brand Studio
            </span>
            <h1 className="font-display text-[28px] leading-[34px] font-bold">
              Logos, Images &amp; Brand Kit
            </h1>
          </div>
        </div>
      </header>

      {/* Studio Mode Switch */}
      <div className="grid grid-cols-2 gap-2 p-1.5 rounded-full bg-light-surface border-2 border-light-outline max-w-md">
        <button
          type="button"
          onClick={() => setTab("logo")}
          className={`min-h-11 rounded-full font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer ${
            tab === "logo"
              ? "bg-marigold text-on-marigold border border-light-outline"
              : "text-light-on-surface-secondary"
          }`}
        >
          <Palette className="w-4 h-4" />
          <span>Logo &amp; Bio Maker</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("visual")}
          className={`min-h-11 rounded-full font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer ${
            tab === "visual"
              ? "bg-marigold text-on-marigold border border-light-outline"
              : "text-light-on-surface-secondary"
          }`}
        >
          <ImageIcon className="w-4 h-4" />
          <span>Promo Image Studio</span>
        </button>
      </div>

      {tab === "logo" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Logo Preview + Actions */}
          <section className="lg:col-span-5 bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-6 space-y-4 text-center">
            <div className="w-48 h-48 mx-auto rounded-[32px] overflow-hidden border-2 border-light-outline shadow-[0_5px_0_#1B1F4B] bg-light-background flex items-center justify-center">
              <img
                src={svgDataUrl}
                alt={`${logoShopName} logo preview`}
                className="w-full h-full object-contain"
              />
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={handleSetAsAvatar}
                className="min-h-11 px-4 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_3px_0_#1B1F4B] font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Set as Shop Logo</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadLogoPng}
                className="min-h-11 px-4 rounded-full bg-sky text-on-sky border-2 border-light-outline font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>PNG (1024px)</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadLogoSvg}
                className="min-h-11 px-4 rounded-full bg-light-background border-2 border-light-outline font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>SVG</span>
              </button>
            </div>

            <div className="text-left p-3.5 rounded-[18px] bg-light-background border border-light-outline space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">Ready Instagram Bio</span>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(aiBio);
                    } catch {
                      // ignore
                    }
                    showToast("Instagram bio copied!");
                  }}
                  className="text-xs font-semibold inline-flex items-center gap-1 underline cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy bio</span>
                </button>
              </div>
              <p className="text-xs whitespace-pre-line leading-relaxed">{aiBio}</p>
            </div>
          </section>

          {/* Logo Controls */}
          <section className="lg:col-span-7 bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold">Customize Your Logo</h2>
              <button
                type="button"
                disabled={logoLoading}
                onClick={handleGenerateAiLogo}
                className="min-h-10 px-4 rounded-full bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_3px_0_#1B1F4B] font-semibold text-xs inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
              >
                {logoLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>AI Design Custom SVG Logo</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Business Name</label>
                <input
                  type="text"
                  value={logoShopName}
                  onChange={(e) => {
                    setLogoShopName(e.target.value);
                    setAiSvg(null);
                  }}
                  className="w-full min-h-10 px-3 rounded-[12px] bg-light-background border-2 border-light-outline text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Emblem Icon / Emoji</label>
                <input
                  type="text"
                  value={logoEmoji}
                  onChange={(e) => {
                    setLogoEmoji(e.target.value);
                    setAiSvg(null);
                  }}
                  className="w-full min-h-10 px-3 rounded-[12px] bg-light-background border-2 border-light-outline text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Tagline</label>
              <input
                type="text"
                value={logoTagline}
                onChange={(e) => {
                  setLogoTagline(e.target.value);
                  setAiSvg(null);
                }}
                className="w-full min-h-10 px-3 rounded-[12px] bg-light-background border-2 border-light-outline text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold">Logo Layout</span>
              <div className="flex flex-wrap gap-2">
                {LOGO_STYLES.map((style) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => {
                      setLogoStyle(style);
                      setAiSvg(null);
                    }}
                    className={`px-3 py-1.5 rounded-full border-2 text-xs font-semibold cursor-pointer ${
                      logoStyle === style && !aiSvg
                        ? "bg-peach text-on-peach border-light-outline"
                        : "bg-light-background border-light-outline-soft"
                    }`}
                  >
                    {style}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold">Brand Color Palette</span>
              <div className="flex flex-wrap gap-2">
                {PALETTES.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setPaletteIdx(idx);
                      setAiSvg(null);
                    }}
                    className={`px-3 py-1.5 rounded-full border-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      paletteIdx === idx
                        ? "border-light-outline bg-light-surface ring-2 ring-marigold"
                        : "border-light-outline-soft bg-light-background"
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-light-outline"
                      style={{ backgroundColor: p.bg }}
                    />
                    <span>{p.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Live Promotional Visual Preview */}
          <section className="lg:col-span-5 bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-4">
            <div
              className={`rounded-[24px] border-4 border-light-outline p-4 space-y-3 ${
                aspect === "reel" ? "min-h-[420px] flex flex-col justify-between" : ""
              }`}
              style={{ backgroundColor: activePalette.bg }}
            >
              <div className="bg-light-background rounded-[18px] border-2 border-light-outline p-4 space-y-3 flex-1 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold">@{shop.slug}</span>
                  <span
                    className="px-2.5 py-0.5 rounded-full border border-light-outline text-[11px] font-bold"
                    style={{ backgroundColor: activePalette.bg, color: activePalette.text }}
                  >
                    {visualBadge}
                  </span>
                </div>

                <div className="h-44 rounded-[14px] border-2 border-light-outline overflow-hidden bg-peach/50 flex items-center justify-center">
                  {generatedRasterUrl || uploadedPhotoUrl ? (
                    <img
                      src={generatedRasterUrl || uploadedPhotoUrl || ""}
                      alt={visualHeadline}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-6xl">{activeProduct?.emoji || logoEmoji}</span>
                  )}
                </div>

                <div className="space-y-1">
                  <h3 className="font-display text-xl font-bold leading-snug">
                    {visualHeadline}
                  </h3>
                  <p className="text-xs text-light-on-surface-secondary">
                    {visualSubheadline}
                  </p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="px-3 py-1 rounded-full bg-leaf text-on-leaf border border-light-outline font-display text-sm font-bold tabular-nums">
                      ₹{activeProduct?.price ?? 180}
                    </span>
                    <span className="text-xs font-bold">{visualCta}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDownloadPromoPng}
                className="flex-1 min-h-11 px-4 rounded-full bg-sky text-on-sky border-2 border-light-outline font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download PNG</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  publishFeedPost({
                    channel: "Instagram",
                    format: aspect === "reel" ? "reel" : "post",
                    productName: activeProduct?.name || visualHeadline,
                    priceInr: activeProduct?.price ?? 180,
                    headline: visualHeadline,
                    caption: visualCaption,
                    hashtags: visualTags,
                    emoji: activeProduct?.emoji || logoEmoji,
                    status: "draft",
                    createdAtLabel: "Just now",
                  });
                }}
                className="min-h-11 px-4 rounded-full bg-light-background border-2 border-light-outline font-semibold text-xs cursor-pointer"
              >
                Save to Feed
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  openInstagramSheet({
                    mode: aspect === "reel" ? "reel" : "post",
                    productName: activeProduct?.name || visualHeadline,
                    priceInr: activeProduct?.price ?? 180,
                    headline: visualHeadline,
                    caption: visualCaption,
                    hashtags: visualTags,
                    emoji: activeProduct?.emoji || logoEmoji,
                  })
                }
                className="min-h-11 px-3 rounded-full bg-peach text-on-peach border-2 border-light-outline font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {aspect === "reel" ? <Film className="w-4 h-4" /> : <Instagram className="w-4 h-4" />}
                <span>{aspect === "reel" ? "IG Reel" : "IG Post"}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  openWhatsAppSheet({
                    title: "Share Visual Copy",
                    message: `${visualHeadline} — ₹${activeProduct?.price ?? 180}\n${visualCaption}`,
                    recipientPhone: shop.phone,
                  })
                }
                className="min-h-11 px-3 rounded-full bg-leaf text-on-leaf border-2 border-light-outline font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>WhatsApp</span>
              </button>
            </div>
          </section>

          {/* Visual Studio Controls */}
          <section className="lg:col-span-7 bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold">Design Promo Image</h2>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={visualLoading}
                  onClick={handleAiArtDirection}
                  className="min-h-10 px-3.5 rounded-full bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_3px_0_#1B1F4B] font-semibold text-xs inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                >
                  {visualLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  <span>AI Copy &amp; Art</span>
                </button>
                <button
                  type="button"
                  disabled={rasterLoading}
                  onClick={handleAiRasterImage}
                  className="min-h-10 px-3.5 rounded-full bg-light-background border-2 border-light-outline font-semibold text-xs inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                >
                  {rasterLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageIcon className="w-4 h-4" />}
                  <span>
                    {planInfo.aiRasterImages ? "Create AI Image" : "Create Studio / AI Image"}
                  </span>
                </button>
              </div>
            </div>

            {products.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-xs font-semibold block">Feature a Product</span>
                <div className="flex flex-wrap gap-2">
                  {products.map((p, idx) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelectedProdIdx(idx);
                        setVisualHeadline(p.name);
                        setVisualSubheadline(p.description || shop.whatYouSell);
                        setGeneratedRasterUrl(null);
                        setUploadedPhotoUrl(
                          p.imageUrl ||
                            createProductArtworkDataUrl({
                              productName: p.name,
                              description: p.description,
                              businessType: shop.businessType,
                              emoji: p.emoji,
                              price: p.price,
                            })
                        );
                      }}
                      className={`px-3 py-1 rounded-full border text-xs font-semibold cursor-pointer ${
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
            )}

            <div className="flex flex-wrap gap-2 items-center">
              {(
                [
                  { id: "square", label: "1:1 IG Post" },
                  { id: "reel", label: "9:16 IG Reel Cover" },
                  { id: "portrait", label: "4:5 Poster" },
                ] as const
              ).map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => setAspect(fmt.id)}
                  className={`px-3 py-1.5 rounded-full border-2 text-xs font-semibold cursor-pointer ${
                    aspect === fmt.id
                      ? "bg-leaf text-on-leaf border-light-outline"
                      : "bg-light-background border-light-outline-soft"
                  }`}
                >
                  {fmt.label}
                </button>
              ))}

              <label className="px-3 py-1.5 rounded-full border-2 border-light-outline bg-sky text-on-sky text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload photo</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Badge Text</label>
                <input
                  type="text"
                  value={visualBadge}
                  onChange={(e) => setVisualBadge(e.target.value)}
                  className="w-full min-h-10 px-3 rounded-[12px] bg-light-background border-2 border-light-outline text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Call to Action</label>
                <input
                  type="text"
                  value={visualCta}
                  onChange={(e) => setVisualCta(e.target.value)}
                  className="w-full min-h-10 px-3 rounded-[12px] bg-light-background border-2 border-light-outline text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Headline</label>
              <input
                type="text"
                value={visualHeadline}
                onChange={(e) => setVisualHeadline(e.target.value)}
                className="w-full min-h-10 px-3 rounded-[12px] bg-light-background border-2 border-light-outline text-sm font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Subheadline</label>
              <input
                type="text"
                value={visualSubheadline}
                onChange={(e) => setVisualSubheadline(e.target.value)}
                className="w-full min-h-10 px-3 rounded-[12px] bg-light-background border-2 border-light-outline text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Post Caption</label>
              <textarea
                rows={2}
                value={visualCaption}
                onChange={(e) => setVisualCaption(e.target.value)}
                className="w-full p-3 rounded-[12px] bg-light-background border-2 border-light-outline text-sm"
              />
            </div>
          </section>
        </div>
      )}
    </AppShell>
  );
};
