import React from "react";
import {
  BarChart3,
  CalendarDays,
  Crown,
  Home,
  LayoutTemplate,
  LogIn,
  LogOut,
  Megaphone,
  Mic,
  Package,
  Palette,
  Settings,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Users,
  UtensilsCrossed,
  Workflow,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { useAuth } from "../context/AuthContext";
import { LANGUAGE_LABELS } from "../data/sampleData";
import type { ScreenRoute } from "../types";

interface AppShellProps {
  children: React.ReactNode;
  activeNav?: ScreenRoute;
  maxWidthClass?: string;
}

export const AppShell: React.FC<AppShellProps> = ({
  children,
  activeNav,
  maxWidthClass = "max-w-xl lg:max-w-6xl",
}) => {
  const { route, navigate, shop, language, orders, planInfo } = useApp();
  const { user, signOutUser, setDemoBypass } = useAuth();
  const labels = LANGUAGE_LABELS[language] ?? LANGUAGE_LABELS.English;
  const current = activeNav ?? route;

  const newOrdersCount = orders.filter((o) => o.status === "New").length;

  const sidebarItems: Array<{
    route: ScreenRoute;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { route: "home", label: labels.home, icon: <Home className="w-5 h-5" strokeWidth={2} /> },
    { route: "templates", label: "Templates", icon: <LayoutTemplate className="w-5 h-5" strokeWidth={2} /> },
    { route: "brand-studio", label: "Logos & Images", icon: <Palette className="w-5 h-5" strokeWidth={2} /> },
    { route: "automations", label: "WhatsApp Autopilot", icon: <Workflow className="w-5 h-5" strokeWidth={2} /> },
    { route: "promote", label: labels.promote, icon: <Megaphone className="w-5 h-5" strokeWidth={2} /> },
    { route: "restaurant-promo", label: "Café & Food Hub", icon: <UtensilsCrossed className="w-5 h-5" strokeWidth={2} /> },
    { route: "campaign-planner", label: "Week Plan", icon: <CalendarDays className="w-5 h-5" strokeWidth={2} /> },
    { route: "offers", label: "Offers", icon: <Tag className="w-5 h-5" strokeWidth={2} /> },
    {
      route: "orders",
      label: labels.orders,
      icon: <ShoppingBag className="w-5 h-5" strokeWidth={2} />,
      badge: newOrdersCount > 0 ? newOrdersCount : undefined,
    },
    { route: "customers", label: labels.customers, icon: <Users className="w-5 h-5" strokeWidth={2} /> },
    { route: "insights", label: "Report Card", icon: <BarChart3 className="w-5 h-5" strokeWidth={2} /> },
    { route: "products", label: "Products", icon: <Package className="w-5 h-5" strokeWidth={2} /> },
    { route: "my-shop", label: "My Shop & QR", icon: <Store className="w-5 h-5" strokeWidth={2} /> },
    { route: "billing", label: `Plans (${planInfo.name})`, icon: <Crown className="w-5 h-5" strokeWidth={2} /> },
  ];

  return (
    <div className="min-h-screen pb-28 lg:pb-0 lg:flex">
      {/* Desktop Left Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-68 lg:flex-col lg:justify-between bg-light-surface border-r-2 border-light-outline p-6 shrink-0 sticky top-0 h-screen">
        <div className="space-y-6 overflow-y-auto pr-1">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => navigate("home")}
              className="flex items-center gap-3 text-left cursor-pointer"
            >
              <div className="w-11 h-11 rounded-full bg-marigold border-2 border-light-outline flex items-center justify-center shrink-0">
                <Sparkles className="w-6 h-6 text-on-marigold" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <span className="font-display text-lg font-bold block leading-tight">
                  MarketMate
                </span>
                <span className="text-sm font-semibold text-light-on-surface-secondary truncate block max-w-[140px]">
                  @{shop.slug}
                </span>
              </div>
            </button>
            <button
              type="button"
              onClick={() => navigate("settings")}
              aria-label="Settings"
              className="w-10 h-10 rounded-full bg-light-background border-2 border-light-outline flex items-center justify-center shrink-0 hover:bg-peach transition-colors cursor-pointer"
            >
              <Settings className="w-5 h-5" strokeWidth={2} />
            </button>
          </div>

          <nav className="space-y-1.5" aria-label="Main navigation">
            {sidebarItems.map((item) => {
              const isActive = current === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => navigate(item.route)}
                  className={`w-full flex items-center justify-between min-h-11 px-4 rounded-[18px] font-semibold text-base transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? "bg-peach text-on-peach border-2 border-light-outline"
                      : "text-light-on-background hover:bg-light-surface-subtle border-2 border-transparent"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.badge ? (
                    <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-marigold text-on-marigold border border-light-outline tabular-nums">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 space-y-2.5">
          {user ? (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-[14px] bg-light-background border border-light-outline-soft">
              <div className="min-w-0">
                <span className="text-xs font-semibold text-leaf block">Signed in</span>
                <span className="text-xs font-semibold truncate block">
                  {user.displayName || user.email || "Shop Owner"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => signOutUser()}
                title="Sign out"
                aria-label="Sign out"
                className="w-8 h-8 rounded-full bg-light-surface border border-light-outline flex items-center justify-center shrink-0 hover:bg-chilli-soft transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setDemoBypass(false)}
              className="w-full min-h-10 px-3 rounded-full bg-light-background border-2 border-light-outline font-semibold text-xs flex items-center justify-center gap-1.5 hover:bg-peach transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In / Create Account</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate("magic-command")}
            className="w-full min-h-12 px-4 py-3 rounded-full bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-base flex items-center justify-center gap-2 hover:brightness-95 active:translate-y-0.5 transition-all cursor-pointer whitespace-nowrap"
          >
            <Mic className="w-5 h-5" strokeWidth={2} />
            <span>Ask MarketMate</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 pb-8 lg:pb-12">
        <main className={`${maxWidthClass} mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6`}>
          {children}
        </main>
      </div>

      {/* Consistent 5-Slot Mobile Bottom Tab Bar */}
      <nav
        className="no-print lg:hidden fixed bottom-0 inset-x-0 bg-light-surface border-t-2 border-light-outline px-3 py-1.5 flex items-center justify-between z-40"
        aria-label="Bottom navigation"
      >
        <button
          type="button"
          onClick={() => navigate("home")}
          className={`flex flex-col items-center gap-0.5 min-w-12 py-1 cursor-pointer ${
            current === "home" ? "text-light-on-background font-bold" : "text-light-on-surface-secondary"
          }`}
        >
          <Home className="w-6 h-6" strokeWidth={current === "home" ? 2.5 : 2} />
          <span className="text-xs font-semibold">{labels.home}</span>
        </button>

        <button
          type="button"
          onClick={() => navigate("promote")}
          className={`flex flex-col items-center gap-0.5 min-w-12 py-1 cursor-pointer ${
            current === "promote" || current === "campaign-planner" || current === "offers"
              ? "text-light-on-background font-bold"
              : "text-light-on-surface-secondary"
          }`}
        >
          <Megaphone className="w-6 h-6" strokeWidth={current === "promote" ? 2.5 : 2} />
          <span className="text-xs font-semibold">{labels.promote}</span>
        </button>

        <button
          type="button"
          onClick={() => navigate("magic-command")}
          aria-label="Ask AI"
          className="-mt-7 flex flex-col items-center gap-0.5 cursor-pointer"
        >
          <span className="w-15 h-15 rounded-full bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_5px_0_#1B1F4B,0_10px_20px_rgba(255,159,28,0.45)] flex items-center justify-center active:translate-y-0.5 transition-transform">
            <Sparkles className="w-7 h-7" strokeWidth={2} />
          </span>
          <span className="text-xs font-semibold">{labels.askAi}</span>
        </button>

        <button
          type="button"
          onClick={() => navigate("orders")}
          className={`relative flex flex-col items-center gap-0.5 min-w-12 py-1 cursor-pointer ${
            current === "orders" ? "text-light-on-background font-bold" : "text-light-on-surface-secondary"
          }`}
        >
          <ShoppingBag className="w-6 h-6" strokeWidth={current === "orders" ? 2.5 : 2} />
          <span className="text-xs font-semibold">{labels.orders}</span>
          {newOrdersCount > 0 && (
            <span className="absolute top-0.5 right-1 w-4 h-4 rounded-full bg-marigold text-on-marigold border border-light-outline text-[10px] font-bold flex items-center justify-center tabular-nums">
              {newOrdersCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => navigate("customers")}
          className={`flex flex-col items-center gap-0.5 min-w-12 py-1 cursor-pointer ${
            current === "customers" ? "text-light-on-background font-bold" : "text-light-on-surface-secondary"
          }`}
        >
          <Users className="w-6 h-6" strokeWidth={current === "customers" ? 2.5 : 2} />
          <span className="text-xs font-semibold">{labels.customers}</span>
        </button>
      </nav>
    </div>
  );
};
