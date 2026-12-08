import React from "react";
import { CalendarDays, Camera, LayoutTemplate, Mic, Palette, Sparkles, Tag, UtensilsCrossed, Workflow } from "lucide-react";
import { AppShell } from "../components/AppShell";
import { useApp } from "../context/AppContext";

export const PromoteHub: React.FC = () => {
  const { navigate, activeDraft } = useApp();

  const cards = [
    {
      title: "Café & Restaurant Growth Hub",
      subtitle: "Meal-time promos, combo builder, Table QR tents & Google review booster.",
      bg: "bg-marigold text-on-marigold",
      iconBg: "bg-light-surface",
      icon: <UtensilsCrossed className="w-7 h-7" strokeWidth={2} />,
      action: () => navigate("restaurant-promo"),
    },
    {
      title: "Professional Templates",
      subtitle: "Ready-to-post Instagram Posts, Reels & WhatsApp cards.",
      bg: "bg-sky text-on-sky",
      iconBg: "bg-light-surface",
      icon: <LayoutTemplate className="w-7 h-7" strokeWidth={2} />,
      action: () => navigate("templates"),
    },
    {
      title: "Logos, Images & Brand Kit",
      subtitle: "Design custom business logos, posters & IG Reel covers.",
      bg: "bg-peach text-on-peach",
      iconBg: "bg-light-surface",
      icon: <Palette className="w-7 h-7" strokeWidth={2} />,
      action: () => navigate("brand-studio"),
    },
    {
      title: "WhatsApp Autopilot (n8n)",
      subtitle: "Scheduled AI agents that message consented customers automatically.",
      bg: "bg-leaf-soft text-on-leaf-soft",
      iconBg: "bg-light-surface text-light-on-background",
      icon: <Workflow className="w-7 h-7" strokeWidth={2} />,
      action: () => navigate("automations"),
    },
    {
      title: "Snap a product photo",
      subtitle: "Take a photo & get instant captions and a price poster.",
      bg: "bg-marigold text-on-marigold",
      iconBg: "bg-light-surface",
      icon: <Camera className="w-7 h-7" strokeWidth={2} />,
      action: () => navigate("snap-camera"),
    },
    {
      title: "Ask MarketMate by voice",
      subtitle: "Say what you want to sell or promote today.",
      bg: "bg-peach text-on-peach",
      iconBg: "bg-light-surface",
      icon: <Mic className="w-7 h-7" strokeWidth={2} />,
      action: () => navigate("magic-command"),
    },
    {
      title: "Plan this week's posts",
      subtitle: "4 simple scheduled posts for WhatsApp & Instagram.",
      bg: "bg-sky text-on-sky",
      iconBg: "bg-light-surface",
      icon: <CalendarDays className="w-7 h-7" strokeWidth={2} />,
      action: () => navigate("campaign-planner"),
    },
    {
      title: "Make a safe-profit offer",
      subtitle: "Check discount margins before sharing deals.",
      bg: "bg-leaf-soft text-on-leaf-soft",
      iconBg: "bg-light-surface text-light-on-background",
      icon: <Tag className="w-7 h-7" strokeWidth={2} />,
      action: () => navigate("offers"),
    },
  ];

  return (
    <AppShell activeNav="promote" maxWidthClass="max-w-xl lg:max-w-6xl">
      <header className="space-y-1">
        <span className="text-sm font-semibold text-light-on-surface-secondary">
          Promote your shop
        </span>
        <h1 className="font-display text-[32px] leading-[38px] font-bold">
          How would you like to promote?
        </h1>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {cards.map((card) => (
          <button
            key={card.title}
            type="button"
            onClick={card.action}
            className={`${card.bg} rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 text-left flex items-start gap-4 hover:-translate-y-0.5 transition-transform cursor-pointer`}
          >
            <span
              className={`w-14 h-14 rounded-full ${card.iconBg} border-2 border-light-outline flex items-center justify-center shrink-0`}
            >
              {card.icon}
            </span>
            <div className="space-y-1">
              <h2 className="font-display text-xl font-bold">{card.title}</h2>
              <p className="text-sm opacity-90">{card.subtitle}</p>
            </div>
          </button>
        ))}
      </section>

      <section className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 flex items-center justify-between gap-4">
        <div>
          <span className="text-sm font-semibold text-leaf block">
            Current draft ready
          </span>
          <h2 className="font-display text-lg font-bold">
            {activeDraft.productName} · ₹{activeDraft.priceInr}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => navigate("snap-result")}
          className="min-h-12 px-5 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-sm inline-flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>Open draft</span>
        </button>
      </section>
    </AppShell>
  );
};
