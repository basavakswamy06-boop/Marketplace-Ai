import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  Camera,
  ChevronLeft,
  ChevronRight,
  Palette,
  Pause,
  Play,
  QrCode,
  Sparkles,
  UtensilsCrossed,
  Workflow,
} from "lucide-react";
import { SafeImage } from "./SafeImage";
import { useApp } from "../context/AppContext";
import type { ScreenRoute } from "../types";

interface ShowcaseSlide {
  id: string;
  badge: string;
  title: string;
  description: string;
  ctaLabel: string;
  route: ScreenRoute;
  imageSrc: string;
  fallbackEmoji: string;
  accentClass: string;
  icon: React.ReactNode;
}

const SHOWCASE_SLIDES: readonly ShowcaseSlide[] = [
  {
    id: "snap-ai",
    badge: "Snap & Promote",
    title: "Turn any dish or product photo into ready-to-share posts",
    description:
      "Snap a photo or speak a command — Gemini AI writes 3 captions, designs a price poster, and preps WhatsApp & Instagram Reels.",
    ctaLabel: "Try Snap & Promote",
    route: "snap-camera",
    imageSrc: "/images/showcase/slide-snap-ai.svg",
    fallbackEmoji: "📸",
    accentClass: "bg-marigold text-on-marigold",
    icon: <Camera className="w-4 h-4" />,
  },
  {
    id: "brand-studio",
    badge: "Image & Brand Studio",
    title: "Create creative product images, logos & promo posters",
    description:
      "Design studio-style product visuals, custom SVG logos, and 1:1 or 9:16 Instagram covers — no designer needed.",
    ctaLabel: "Open Brand Studio",
    route: "brand-studio",
    imageSrc: "/images/showcase/slide-brand-studio.jpg",
    fallbackEmoji: "🎨",
    accentClass: "bg-peach text-on-peach",
    icon: <Palette className="w-4 h-4" />,
  },
  {
    id: "cafe-hub",
    badge: "Café & Restaurant Hub",
    title: "Promote breakfast, lunch, chai breaks & margin-safe combos",
    description:
      "Launch meal-time promos, bundle 2–3 dishes with live Margin Guard, and print Table QR tents for dine-in guests.",
    ctaLabel: "Open Café & Food Hub",
    route: "restaurant-promo",
    imageSrc: "/images/showcase/slide-cafe-hub.jpg",
    fallbackEmoji: "🍽️",
    accentClass: "bg-leaf-soft text-on-leaf-soft",
    icon: <UtensilsCrossed className="w-4 h-4" />,
  },
  {
    id: "shop-qr",
    badge: "Digital Menu & UPI QR",
    title: "Share your live storefront link & accept direct UPI orders",
    description:
      "Get a public shop link, printable storefront & table QR codes, and real-time order tracking with zero commission.",
    ctaLabel: "View My Shop & QR",
    route: "my-shop",
    imageSrc: "/images/showcase/slide-shop-qr.jpg",
    fallbackEmoji: "🏪",
    accentClass: "bg-sky text-on-sky",
    icon: <QrCode className="w-4 h-4" />,
  },
  {
    id: "autopilot",
    badge: "Autopilot & Margin Guard",
    title: "Automate WhatsApp broadcasts & protect your profits",
    description:
      "Schedule AI WhatsApp campaigns for opted-in regulars, check discount margins before posting, and track daily growth.",
    ctaLabel: "Explore Autopilot",
    route: "automations",
    imageSrc: "/images/showcase/slide-autopilot.svg",
    fallbackEmoji: "🚀",
    accentClass: "bg-leaf text-on-leaf",
    icon: <Workflow className="w-4 h-4" />,
  },
];

export const FeatureSlideshow: React.FC = () => {
  const { navigate } = useApp();
  const [activeIdx, setActiveIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % SHOWCASE_SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [isPaused]);

  const slide = SHOWCASE_SLIDES[activeIdx] ?? SHOWCASE_SLIDES[0];

  const goPrev = () => {
    setActiveIdx((prev) => (prev - 1 + SHOWCASE_SLIDES.length) % SHOWCASE_SLIDES.length);
  };

  const goNext = () => {
    setActiveIdx((prev) => (prev + 1) % SHOWCASE_SLIDES.length);
  };

  return (
    <section
      aria-label="MarketMate AI Features Slideshow"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] overflow-hidden"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 px-5 pt-4 pb-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-leaf uppercase tracking-wider">
          <Sparkles className="w-3.5 h-3.5 text-marigold" />
          <span>Explore MarketMate AI ({activeIdx + 1}/{SHOWCASE_SLIDES.length})</span>
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            aria-label={isPaused ? "Play slideshow" : "Pause slideshow"}
            className="w-8 h-8 rounded-full bg-light-background border border-light-outline flex items-center justify-center cursor-pointer"
          >
            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous feature slide"
            className="w-8 h-8 rounded-full bg-light-background border border-light-outline flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next feature slide"
            className="w-8 h-8 rounded-full bg-light-background border border-light-outline flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Slide Body */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 p-4 sm:p-5 pt-2 items-stretch">
        <div className="sm:col-span-6 relative rounded-[20px] overflow-hidden border-2 border-light-outline bg-peach/30 aspect-video sm:aspect-auto sm:min-h-[230px] w-full">
          <SafeImage
            src={slide.imageSrc}
            alt={slide.title}
            fallbackEmoji={slide.fallbackEmoji}
            className="w-full h-full object-cover"
            fallbackClassName="w-full h-full"
          />
        </div>

        <div className="sm:col-span-6 flex flex-col justify-center space-y-3 py-1">
          <div>
            <span
              className={`px-3 py-1 rounded-full border-2 border-light-outline text-xs font-bold inline-flex items-center gap-1.5 ${slide.accentClass}`}
            >
              {slide.icon}
              <span>{slide.badge}</span>
            </span>
          </div>
          <h2 className="font-display text-lg sm:text-xl lg:text-2xl font-bold leading-snug">
            {slide.title}
          </h2>
          <p className="text-sm text-light-on-surface-secondary leading-relaxed">
            {slide.description}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => navigate(slide.route)}
              className="min-h-11 px-5 rounded-full bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-sm inline-flex items-center gap-2 hover:brightness-95 active:translate-y-0.5 transition-all cursor-pointer"
            >
              <span>{slide.ctaLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {/* Slide Dots */}
            <div className="flex items-center gap-1.5" role="tablist" aria-label="Feature slides">
              {SHOWCASE_SLIDES.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === activeIdx}
                  aria-label={`Show ${s.badge}`}
                  onClick={() => setActiveIdx(idx)}
                  className={`h-2.5 rounded-full border border-light-outline transition-all cursor-pointer ${
                    idx === activeIdx ? "w-7 bg-marigold" : "w-2.5 bg-light-background"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
