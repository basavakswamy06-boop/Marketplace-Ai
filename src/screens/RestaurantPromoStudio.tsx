import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarPlus,
  Check,
  Coffee,
  Copy,
  Download,
  Film,
  Instagram,
  Layers,
  Loader2,
  QrCode,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Sunrise,
  Sun,
  Sunset,
  Moon,
  UtensilsCrossed,
  Wifi,
} from "lucide-react";
import { AppShell } from "../components/AppShell";
import { ChannelPublishBar } from "../components/ChannelPublishBar";
import { SafeImage } from "../components/SafeImage";
import { useApp } from "../context/AppContext";
import {
  generateMagicCommandWithFirebaseAI,
  runFirebaseAiWithServerFallback,
} from "../services/firebaseAiClient";
import { createProductArtworkDataUrl } from "../utils/productImageGenerator";
import { buildPublicShopUrl, generateQrCodeDataUrl } from "../utils/qrAndUpi";

type DaypartId = "morning" | "lunch" | "evening" | "dinner";

interface DaypartConfig {
  id: DaypartId;
  label: string;
  window: string;
  angle: string;
  cta: string;
  icon: React.ReactNode;
  bgClass: string;
}

const DAYPARTS: readonly DaypartConfig[] = [
  {
    id: "morning",
    label: "Morning Brew & Breakfast",
    window: "7:30 AM – 10:30 AM",
    angle: "Freshly brewed coffee, chai & warm morning bites to start the day",
    cta: "Drop in before work or order your morning pickup!",
    icon: <Sunrise className="w-5 h-5" />,
    bgClass: "bg-marigold text-on-marigold",
  },
  {
    id: "lunch",
    label: "Office Lunch Rush",
    window: "11:30 AM – 2:30 PM",
    angle: "Filling thalis, bowls & quick-serve combos ready on time",
    cta: "Reply before 12:15 PM for express takeaway or table booking!",
    icon: <Sun className="w-5 h-5" />,
    bgClass: "bg-peach text-on-peach",
  },
  {
    id: "evening",
    label: "Evening Chai & Snacks",
    window: "4:00 PM – 6:30 PM",
    angle: "Crisp snacks, cold coffee & cozy 4 PM hangout deals",
    cta: "Bring a friend for our evening break special!",
    icon: <Sunset className="w-5 h-5" />,
    bgClass: "bg-sky text-on-sky",
  },
  {
    id: "dinner",
    label: "Dinner & Family Takeaway",
    window: "7:00 PM – 10:00 PM",
    angle: "Hot family meal packs, dinner specials & stress-free home dining",
    cta: "Order on WhatsApp for quick pickup or reserve your table!",
    icon: <Moon className="w-5 h-5" />,
    bgClass: "bg-leaf-soft text-on-leaf-soft",
  },
];

export const RestaurantPromoStudio: React.FC = () => {
  const {
    shop,
    products,
    language,
    incrementUsage,
    addProduct,
    addCampaignPost,
    setActiveDraft,
    navigate,
    openWhatsAppSheet,
    openInstagramSheet,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<"dayparts" | "combos" | "tables">("dayparts");

  // Tab 1: Meal-time daypart state
  const [daypartId, setDaypartId] = useState<DaypartId>("lunch");
  const [selectedProductId, setSelectedProductId] = useState<string>(products[0]?.id || "");
  const [aiCaptionOverride, setAiCaptionOverride] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  // Tab 2: Combo Builder state
  const [comboIds, setComboIds] = useState<string[]>(() =>
    products.slice(0, 2).map((p) => p.id)
  );
  const [comboName, setComboName] = useState<string>("");
  const [comboPriceInput, setComboPriceInput] = useState<string>("");

  // Tab 3: Table QR & Google Review Booster state
  const [tableLabel, setTableLabel] = useState("Table 1");
  const [wifiName, setWifiName] = useState("");
  const [wifiPass, setWifiPass] = useState("");
  const [tableQrDataUrl, setTableQrDataUrl] = useState("");
  const [googleReviewUrl, setGoogleReviewUrl] = useState<string>(() => {
    try {
      return localStorage.getItem(`marketmate_greview_${shop.slug}`) || "";
    } catch {
      return "";
    }
  });
  const [copiedReview, setCopiedReview] = useState(false);

  const activeDaypart = DAYPARTS.find((d) => d.id === daypartId) ?? DAYPARTS[1];
  const featuredProduct =
    products.find((p) => p.id === selectedProductId) ?? products[0];

  const defaultDaypartCaption = useMemo(() => {
    const itemText = featuredProduct
      ? `${featuredProduct.name} (₹${featuredProduct.price})`
      : shop.whatYouSell || "today's fresh specials";
    return `${activeDaypart.label} at ${shop.shopName}! ${activeDaypart.angle}. Try ${itemText}${
      shop.location ? ` in ${shop.location}` : ""
    }. ${activeDaypart.cta}`;
  }, [activeDaypart, featuredProduct, shop.location, shop.shopName, shop.whatYouSell]);

  const activeCaption = aiCaptionOverride ?? defaultDaypartCaption;

  // Combo calculations
  const comboItems = useMemo(
    () => products.filter((p) => comboIds.includes(p.id)),
    [comboIds, products]
  );
  const regularTotal = comboItems.reduce((sum, p) => sum + p.price, 0);
  const combinedCost = comboItems.reduce((sum, p) => sum + p.costPrice, 0);
  const suggestedComboPrice = Math.max(
    combinedCost + 20,
    Math.round(regularTotal * 0.88)
  );
  const effectiveComboPrice =
    comboPriceInput !== "" ? Math.max(0, Number(comboPriceInput) || 0) : suggestedComboPrice;
  const comboProfit = effectiveComboPrice - combinedCost;
  const comboMarginPct =
    effectiveComboPrice > 0 ? Math.round((comboProfit / effectiveComboPrice) * 100) : 0;
  const effectiveComboName =
    comboName.trim() ||
    (comboItems.length > 0
      ? `${comboItems.map((i) => i.name.split(" ")[0]).join(" + ")} Combo`
      : "Chef's Value Combo");

  // Table QR generation
  const tableMenuUrl = useMemo(() => {
    const base = buildPublicShopUrl(shop.slug);
    const cleanTable = tableLabel.trim();
    return cleanTable ? `${base}?table=${encodeURIComponent(cleanTable)}` : base;
  }, [shop.slug, tableLabel]);

  useEffect(() => {
    let active = true;
    generateQrCodeDataUrl(tableMenuUrl, { width: 320 })
      .then((url) => {
        if (active) setTableQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [tableMenuUrl]);

  const handleAiPersonalizeDaypart = async () => {
    setAiLoading(true);
    try {
      const cmd = `Write a high-converting ${activeDaypart.label} (${activeDaypart.window}) promo for ${
        featuredProduct ? `${featuredProduct.name} at ₹${featuredProduct.price}` : shop.whatYouSell
      } at ${shop.shopName}.`;
      const payload = {
        command: cmd,
        shopName: shop.shopName,
        businessType: shop.businessType,
        language,
        products,
      };
      const res = await runFirebaseAiWithServerFallback(
        () => generateMagicCommandWithFirebaseAI(payload),
        "/api/gemini/magic-command",
        payload
      );
      const firstCaption = res.captions?.[0]?.text;
      if (firstCaption) {
        setAiCaptionOverride(firstCaption);
        incrementUsage("ai");
        showToast("AI personalized your meal-time promo!");
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Using instant meal-time template.");
    } finally {
      setAiLoading(false);
    }
  };

  const handleScheduleDaypart = () => {
    addCampaignPost({
      dayLabel: `${activeDaypart.label.split(" ")[0]} • ${activeDaypart.window.split("–")[0].trim()}`,
      channel: "WhatsApp",
      title: featuredProduct
        ? `${featuredProduct.name} (${activeDaypart.label})`
        : activeDaypart.label,
      imageUrl: featuredProduct?.imageUrl,
      emoji: featuredProduct?.emoji || "🍽️",
      bgClass: activeDaypart.bgClass,
      caption: activeCaption,
    });
    showToast("Added to your Week Plan!");
    navigate("campaign-planner");
  };

  const toggleComboItem = (id: string) => {
    setComboIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      }
      if (prev.length >= 3) {
        showToast("Select up to 3 items for a crisp combo deal.");
        return prev;
      }
      return [...prev, id];
    });
    setComboPriceInput("");
  };

  const buildComboImage = () =>
    createProductArtworkDataUrl({
      productName: effectiveComboName,
      description: comboItems.map((i) => i.name).join(" + "),
      businessType: shop.businessType || "Restaurant",
      emoji: comboItems[0]?.emoji || "🍽️",
      price: effectiveComboPrice,
      badge: "COMBO DEAL",
      styleId: "festive-bazaar",
      showPriceTag: true,
    });

  const handleAddComboToMenu = () => {
    if (comboItems.length < 2) {
      showToast("Pick at least 2 items to build a combo.");
      return;
    }
    const imageUrl = buildComboImage();
    addProduct({
      name: effectiveComboName,
      description: `Includes ${comboItems.map((i) => i.name).join(" + ")}`,
      price: effectiveComboPrice,
      costPrice: combinedCost,
      imageUrl,
      emoji: comboItems[0]?.emoji || "🍽️",
      inStock: true,
    });
    showToast(`Added "${effectiveComboName}" to your menu!`);
    navigate("products");
  };

  const handlePromoteCombo = () => {
    if (comboItems.length < 2) {
      showToast("Pick at least 2 items to build a combo.");
      return;
    }
    const savings = Math.max(0, regularTotal - effectiveComboPrice);
    const imageUrl = buildComboImage();
    setActiveDraft({
      id: `combo-draft-${Date.now()}`,
      productName: effectiveComboName,
      priceInr: effectiveComboPrice,
      imageUrl,
      emoji: comboItems[0]?.emoji || "🍽️",
      posterHeadline: `${effectiveComboName} · ₹${effectiveComboPrice}`,
      posterTagline:
        savings > 0
          ? `Save ₹${savings} · ${comboItems.map((i) => i.name).join(" + ")}`
          : comboItems.map((i) => i.name).join(" + "),
      channel: "WhatsApp",
      captions: [
        {
          tone: "Combo Deal",
          text: `Hungry? Grab our ${effectiveComboName} (${comboItems
            .map((i) => i.name)
            .join(" + ")}) at ${shop.shopName} for just ₹${effectiveComboPrice}${
            savings > 0 ? ` (save ₹${savings}!)` : "!"
          }. Dine-in or order on WhatsApp now!`,
        },
        {
          tone: "Weekend / Group",
          text: `Best value at ${shop.shopName}: ${effectiveComboName} for ₹${effectiveComboPrice}! Freshly prepared${
            shop.location ? ` in ${shop.location}` : ""
          }.`,
        },
      ],
    });
    navigate("snap-result");
  };

  const handleDownloadTableTent = () => {
    if (!tableQrDataUrl) return;
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const qrImg = new Image();
    qrImg.onload = () => {
      ctx.fillStyle = "#FF9F1C";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = "#FFF7E8";
      ctx.fillRect(54, 54, canvas.width - 108, canvas.height - 108);
      ctx.strokeStyle = "#1B1F4B";
      ctx.lineWidth = 10;
      ctx.strokeRect(54, 54, canvas.width - 108, canvas.height - 108);

      // Table badge
      ctx.fillStyle = "#1B1F4B";
      ctx.fillRect(340, 100, 400, 74);
      ctx.fillStyle = "#FFF7E8";
      ctx.font = "bold 36px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText((tableLabel.trim() || "MENU QR").toUpperCase(), canvas.width / 2, 149);

      // Shop Name
      ctx.fillStyle = "#1B1F4B";
      ctx.font = "bold 54px sans-serif";
      ctx.fillText(shop.shopName.slice(0, 26), canvas.width / 2, 250);

      ctx.fillStyle = "#1E7F5C";
      ctx.font = "bold 32px sans-serif";
      ctx.fillText("SCAN FOR DIGITAL MENU & QUICK ORDER", canvas.width / 2, 305);

      // QR frame
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(260, 355, 560, 560);
      ctx.strokeStyle = "#1B1F4B";
      ctx.lineWidth = 8;
      ctx.strokeRect(260, 355, 560, 560);
      ctx.drawImage(qrImg, 290, 385, 500, 500);

      // Special / Wi-Fi footer
      ctx.fillStyle = "#1B1F4B";
      ctx.font = "bold 30px sans-serif";
      ctx.fillText(
        shop.timings ? `Open ${shop.timings}` : "Freshly Prepared Daily",
        canvas.width / 2,
        990
      );

      if (wifiName.trim()) {
        ctx.fillStyle = "#FFE8C8";
        ctx.fillRect(160, 1040, 760, 110);
        ctx.strokeStyle = "#1B1F4B";
        ctx.lineWidth = 4;
        ctx.strokeRect(160, 1040, 760, 110);
        ctx.fillStyle = "#1B1F4B";
        ctx.font = "bold 28px sans-serif";
        ctx.fillText(
          `Free Wi-Fi: ${wifiName.trim()}${wifiPass.trim() ? `  |  Pass: ${wifiPass.trim()}` : ""}`,
          canvas.width / 2,
          1105
        );
      }

      ctx.fillStyle = "#5B6080";
      ctx.font = "600 24px sans-serif";
      ctx.fillText(`@${shop.slug} · Powered by MarketMate AI`, canvas.width / 2, 1235);

      incrementUsage("export");
      const a = document.createElement("a");
      a.download = `${shop.slug}-${(tableLabel || "table").toLowerCase().replace(/\s+/g, "-")}-qr.png`;
      a.href = canvas.toDataURL("image/png");
      a.click();
      showToast("Table Tent QR poster downloaded!");
    };
    qrImg.src = tableQrDataUrl;
  };

  const reviewLink = googleReviewUrl.trim() || buildPublicShopUrl(shop.slug);
  const reviewMessage = `Thank you for visiting ${shop.shopName}! 😊 Hope you enjoyed your food & drinks. Could you spare 10 seconds to share a quick review? It helps our local café/kitchen grow: ${reviewLink}`;

  const handleSaveReviewUrl = (val: string) => {
    setGoogleReviewUrl(val);
    try {
      localStorage.setItem(`marketmate_greview_${shop.slug}`, val);
    } catch {
      // ignore storage errors
    }
  };

  const handleCopyReview = async () => {
    try {
      await navigator.clipboard.writeText(reviewMessage);
      setCopiedReview(true);
      setTimeout(() => setCopiedReview(false), 1800);
    } catch {
      // ignore clipboard errors
    }
    showToast("Review request message copied!");
  };

  return (
    <AppShell activeNav="restaurant-promo" maxWidthClass="max-w-xl lg:max-w-6xl">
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
              @{shop.slug} · Food &amp; Beverage Growth
            </span>
            <h1 className="font-display text-[28px] leading-[34px] font-bold">
              Restaurant &amp; Café Growth Hub
            </h1>
          </div>
        </div>
      </header>

      {/* 3-Tab Switcher */}
      <div className="grid grid-cols-3 gap-2 p-1.5 rounded-full bg-light-surface border-2 border-light-outline">
        <button
          type="button"
          onClick={() => setTab("dayparts")}
          className={`min-h-11 px-2 rounded-full font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer ${
            tab === "dayparts"
              ? "bg-marigold text-on-marigold border border-light-outline"
              : "text-light-on-background"
          }`}
        >
          <Coffee className="w-4 h-4 shrink-0" />
          <span className="truncate">Meal-Time Promos</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("combos")}
          className={`min-h-11 px-2 rounded-full font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer ${
            tab === "combos"
              ? "bg-peach text-on-peach border border-light-outline"
              : "text-light-on-background"
          }`}
        >
          <Layers className="w-4 h-4 shrink-0" />
          <span className="truncate">Combo Builder</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("tables")}
          className={`min-h-11 px-2 rounded-full font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer ${
            tab === "tables"
              ? "bg-sky text-on-sky border border-light-outline"
              : "text-light-on-background"
          }`}
        >
          <QrCode className="w-4 h-4 shrink-0" />
          <span className="truncate">Table QR &amp; Reviews</span>
        </button>
      </div>

      {/* TAB 1: MEAL-TIME CAMPAIGNS */}
      {tab === "dayparts" && (
        <div className="space-y-5">
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {DAYPARTS.map((dp) => {
              const active = dp.id === daypartId;
              return (
                <button
                  key={dp.id}
                  type="button"
                  onClick={() => {
                    setDaypartId(dp.id);
                    setAiCaptionOverride(null);
                  }}
                  className={`rounded-[24px] border-2 border-light-outline p-4 text-left flex items-start gap-3 transition-transform cursor-pointer ${
                    active
                      ? `${dp.bgClass} shadow-[0_5px_0_#1B1F4B] -translate-y-0.5`
                      : "bg-light-surface hover:bg-light-background"
                  }`}
                >
                  <span className="w-11 h-11 rounded-full bg-light-surface border-2 border-light-outline flex items-center justify-center shrink-0 text-light-on-background">
                    {dp.icon}
                  </span>
                  <div className="min-w-0">
                    <span className="text-xs font-bold opacity-80 block">
                      {dp.window}
                    </span>
                    <h2 className="font-display text-lg font-bold leading-snug">
                      {dp.label}
                    </h2>
                    <p className="text-xs opacity-90 mt-0.5">{dp.angle}</p>
                  </div>
                </button>
              );
            })}
          </section>

          {/* Dish / Drink Selector */}
          {products.length > 0 && (
            <section className="bg-light-surface rounded-[24px] border-2 border-light-outline p-4 space-y-2.5">
              <span className="text-xs font-bold text-light-on-surface-secondary block">
                Pick a dish or drink to spotlight
              </span>
              <div className="flex flex-wrap gap-2">
                {products.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedProductId(p.id);
                      setAiCaptionOverride(null);
                    }}
                    className={`px-3 py-1.5 rounded-full border-2 text-xs font-semibold cursor-pointer ${
                      featuredProduct?.id === p.id
                        ? "bg-marigold text-on-marigold border-light-outline"
                        : "bg-light-background border-light-outline-soft"
                    }`}
                  >
                    {p.emoji} {p.name} · ₹{p.price}
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Ready-to-Share Daypart Card */}
          <section className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-bold text-leaf block">
                  Best posted: {activeDaypart.window}
                </span>
                <h2 className="font-display text-xl font-bold">
                  {activeDaypart.label} Copy
                </h2>
              </div>
              <button
                type="button"
                disabled={aiLoading}
                onClick={handleAiPersonalizeDaypart}
                className="min-h-10 px-4 rounded-full bg-marigold text-on-marigold border-2 border-light-outline font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {aiLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>AI Personalize</span>
              </button>
            </div>

            <div className="flex items-start gap-3 bg-light-background rounded-[20px] border-2 border-light-outline p-3.5">
              {featuredProduct && (
                <SafeImage
                  src={featuredProduct.imageUrl}
                  alt={featuredProduct.name}
                  fallbackEmoji={featuredProduct.emoji}
                  className="w-16 h-16 rounded-[14px] object-cover border-2 border-light-outline shrink-0"
                  fallbackClassName="w-16 h-16 rounded-[14px] border-2 border-light-outline shrink-0"
                />
              )}
              <p className="text-sm leading-relaxed flex-1">{activeCaption}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() =>
                  openWhatsAppSheet({
                    title: `${activeDaypart.label} · WhatsApp`,
                    message: activeCaption,
                    recipientPhone: shop.phone,
                  })
                }
                className="min-h-12 px-4 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>WhatsApp</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  openInstagramSheet({
                    mode: "reel",
                    productName: featuredProduct?.name || activeDaypart.label,
                    priceInr: featuredProduct?.price ?? 180,
                    headline: `${activeDaypart.label} at ${shop.shopName}`,
                    caption: activeCaption,
                    hashtags: `#${shop.slug} #foodreels #cafevibes #shoplocal`,
                    emoji: featuredProduct?.emoji || "🍽️",
                  })
                }
                className="min-h-12 px-4 rounded-full bg-peach text-on-peach border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Instagram className="w-4 h-4" />
                <span>IG Post / Reel</span>
              </button>
              <button
                type="button"
                onClick={handleScheduleDaypart}
                className="min-h-12 px-4 rounded-full bg-sky text-on-sky border-2 border-light-outline font-semibold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CalendarPlus className="w-4 h-4" />
                <span>Add to Week Plan</span>
              </button>
            </div>

            <div className="pt-2 border-t border-light-outline/20">
              <ChannelPublishBar
                post={{
                  mode: "post",
                  productName: featuredProduct?.name || activeDaypart.label,
                  priceInr: featuredProduct?.price,
                  headline: `${activeDaypart.label} at ${shop.shopName}`,
                  caption: activeCaption,
                  hashtags: `#${shop.slug} #foodreels #cafevibes #shoplocal`,
                }}
              />
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: COMBO MEAL BUILDER */}
      {tab === "combos" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <section className="lg:col-span-7 bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-4">
            <div>
              <h2 className="font-display text-xl font-bold">
                1. Pick 2–3 items to bundle
              </h2>
              <p className="text-xs text-light-on-surface-secondary">
                Combos increase average order value while protecting your kitchen margin.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {products.map((item) => {
                const selected = comboIds.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleComboItem(item.id)}
                    className={`p-3 rounded-[18px] border-2 text-left flex items-center gap-3 cursor-pointer ${
                      selected
                        ? "bg-peach text-on-peach border-light-outline shadow-[0_3px_0_#1B1F4B]"
                        : "bg-light-background border-light-outline-soft"
                    }`}
                  >
                    <span className="text-2xl">{item.emoji}</span>
                    <div className="flex-1 min-w-0">
                      <span className="font-semibold text-sm block truncate">
                        {item.name}
                      </span>
                      <span className="text-xs text-light-on-surface-secondary tabular-nums">
                        ₹{item.price} (cost ₹{item.costPrice})
                      </span>
                    </div>
                    {selected && <Check className="w-4 h-4 text-leaf shrink-0" strokeWidth={3} />}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-bold mb-1">Combo Name</label>
                <input
                  type="text"
                  value={comboName}
                  onChange={(e) => setComboName(e.target.value)}
                  placeholder={effectiveComboName}
                  className="w-full min-h-11 px-3 rounded-[14px] bg-light-background border-2 border-light-outline text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  Combo Price ₹ (Regular ₹{regularTotal})
                </label>
                <input
                  type="number"
                  value={comboPriceInput}
                  onChange={(e) => setComboPriceInput(e.target.value)}
                  placeholder={String(suggestedComboPrice)}
                  className="w-full min-h-11 px-3 rounded-[14px] bg-light-background border-2 border-light-outline text-sm font-semibold tabular-nums"
                />
              </div>
            </div>
          </section>

          <section className="lg:col-span-5 bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-4">
            <div className="flex items-center gap-3">
              <SafeImage
                src={buildComboImage()}
                alt={effectiveComboName}
                fallbackEmoji="🍽️"
                className="w-20 h-20 rounded-[18px] object-cover border-2 border-light-outline shrink-0"
                fallbackClassName="w-20 h-20 rounded-[18px] border-2 border-light-outline shrink-0"
              />
              <div className="min-w-0">
                <span className="text-xs font-bold text-leaf block">
                  Live Margin Guard
                </span>
                <h3 className="font-display text-lg font-bold leading-snug truncate">
                  {effectiveComboName}
                </h3>
                <p className="font-display text-2xl font-extrabold text-leaf tabular-nums">
                  ₹{effectiveComboPrice}{" "}
                  {regularTotal > effectiveComboPrice && (
                    <span className="text-xs font-body font-semibold text-light-on-surface-secondary line-through">
                      ₹{regularTotal}
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div
              className={`rounded-[18px] border-2 border-light-outline p-3 flex items-start gap-2.5 ${
                comboMarginPct >= 25
                  ? "bg-leaf-soft text-on-leaf-soft"
                  : comboMarginPct >= 10
                    ? "bg-marigold/30 text-light-on-background"
                    : "bg-chilli-soft text-on-chilli-soft"
              }`}
            >
              {comboMarginPct >= 25 ? (
                <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              )}
              <div className="text-xs space-y-0.5">
                <p className="font-bold">
                  Profit: ₹{comboProfit} per combo ({comboMarginPct}% margin)
                </p>
                <p>
                  {comboMarginPct >= 25
                    ? "Healthy restaurant margin! Great for daily promotion."
                    : comboProfit > 0
                      ? "Tight margin — consider raising combo price slightly."
                      : "Loss-making price! Increase price above ₹" + combinedCost}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handlePromoteCombo}
                className="w-full min-h-12 px-4 rounded-full bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Film className="w-4 h-4" />
                <span>Create Combo Poster &amp; Captions</span>
              </button>
              <button
                type="button"
                onClick={handleAddComboToMenu}
                className="w-full min-h-12 px-4 rounded-full bg-leaf text-on-leaf border-2 border-light-outline font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <UtensilsCrossed className="w-4 h-4" />
                <span>Add Combo to Menu</span>
              </button>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: TABLE QR TENT & GOOGLE REVIEWS */}
      {tab === "tables" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Table Tent QR Generator */}
          <section className="lg:col-span-7 bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-4">
            <div>
              <h2 className="font-display text-xl font-bold">
                Printable Table Tent &amp; Counter QR
              </h2>
              <p className="text-xs text-light-on-surface-secondary">
                Place on tables or takeaway counters so guests scan, browse your photo menu, and order directly.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">Table / Spot</label>
                <input
                  type="text"
                  value={tableLabel}
                  onChange={(e) => setTableLabel(e.target.value)}
                  placeholder="Table 1"
                  className="w-full min-h-10 px-3 rounded-[12px] bg-light-background border-2 border-light-outline text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  <Wifi className="w-3 h-3 inline mr-1" />
                  Guest Wi-Fi (optional)
                </label>
                <input
                  type="text"
                  value={wifiName}
                  onChange={(e) => setWifiName(e.target.value)}
                  placeholder="Cafe_Free_WiFi"
                  className="w-full min-h-10 px-3 rounded-[12px] bg-light-background border-2 border-light-outline text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Wi-Fi Password</label>
                <input
                  type="text"
                  value={wifiPass}
                  onChange={(e) => setWifiPass(e.target.value)}
                  placeholder="freshcoffee"
                  className="w-full min-h-10 px-3 rounded-[12px] bg-light-background border-2 border-light-outline text-sm"
                />
              </div>
            </div>

            <div className="bg-peach rounded-[24px] border-2 border-light-outline p-5 text-center space-y-3">
              <span className="inline-block px-4 py-1 rounded-full bg-[#1B1F4B] text-[#FFF7E8] font-display text-xs font-bold uppercase tracking-wider">
                {tableLabel.trim() || "MENU QR"}
              </span>
              <h3 className="font-display text-xl font-bold">{shop.shopName}</h3>
              {tableQrDataUrl && (
                <img
                  src={tableQrDataUrl}
                  alt={`QR code for ${tableLabel}`}
                  className="w-44 h-44 mx-auto rounded-[18px] bg-white p-2 border-2 border-light-outline"
                />
              )}
              <p className="text-xs font-bold text-leaf">
                Scan to view menu &amp; order from {tableLabel.trim() || "your table"}
              </p>
              {wifiName.trim() && (
                <p className="text-xs font-semibold bg-light-surface/80 inline-block px-3 py-1 rounded-full border border-light-outline">
                  Wi-Fi: {wifiName.trim()}
                  {wifiPass.trim() ? ` · Pass: ${wifiPass.trim()}` : ""}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={handleDownloadTableTent}
              className="w-full min-h-12 px-5 rounded-full bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download Printable Table Tent PNG</span>
            </button>
          </section>

          {/* Google Review & Repeat Diner Booster */}
          <section className="lg:col-span-5 bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="w-10 h-10 rounded-full bg-marigold border-2 border-light-outline flex items-center justify-center shrink-0">
                <Star className="w-5 h-5 text-on-marigold" />
              </span>
              <div>
                <h2 className="font-display text-xl font-bold">Google Review Booster</h2>
                <p className="text-xs text-light-on-surface-secondary">
                  Turn happy diners into 5-star Google Maps reviews.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">
                Your Google Review Link (optional)
              </label>
              <input
                type="url"
                value={googleReviewUrl}
                onChange={(e) => handleSaveReviewUrl(e.target.value)}
                placeholder="https://g.page/r/your-cafe/review"
                className="w-full min-h-10 px-3 rounded-[12px] bg-light-background border-2 border-light-outline text-xs"
              />
            </div>

            <div className="p-3.5 rounded-[18px] bg-light-background border-2 border-light-outline text-xs leading-relaxed">
              {reviewMessage}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleCopyReview}
                className="min-h-11 px-4 rounded-full bg-light-background border-2 border-light-outline font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedReview ? <Check className="w-4 h-4 text-leaf" /> : <Copy className="w-4 h-4" />}
                <span>{copiedReview ? "Copied!" : "Copy"}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  openWhatsAppSheet({
                    title: "Request Google Review",
                    message: reviewMessage,
                    recipientPhone: shop.phone,
                  })
                }
                className="flex-1 min-h-11 px-4 rounded-full bg-leaf text-on-leaf border-2 border-light-outline font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>Send to Diner on WhatsApp</span>
              </button>
            </div>
          </section>
        </div>
      )}
    </AppShell>
  );
};
