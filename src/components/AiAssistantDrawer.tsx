import React, { useState } from "react";
import { Bot, Loader2, Send, Sparkles, X } from "lucide-react";
import { useApp } from "../context/AppContext";
import { askAppAssistantWithFirebaseAI } from "../services/firebaseAiClient";

interface ChatMsg {
  role: "assistant" | "user";
  text: string;
}

function buildLocalGuideFallback(question: string, shopName: string): string {
  const q = question.toLowerCase();
  if (q.includes("n8n") || q.includes("autopilot") || q.includes("automat") || q.includes("schedule")) {
    return `Open "WhatsApp Autopilot" (Growth Plan) from Home or the sidebar! Create an AI agent with a goal, audience, and schedule, connect your n8n Webhook URL (or download our ready-made n8n workflow JSON), and Gemini AI will auto-write and dispatch scheduled WhatsApp broadcasts.`;
  }
  if (q.includes("plan") || q.includes("price") || q.includes("upgrade") || q.includes("premium") || q.includes("watermark")) {
    return `Open "Plans" from the Home header or sidebar! Free gives 5 products & 60 AI calls/mo; Starter (₹299/mo) unlocks 50 products, 300 AI calls & watermark-free exports; Growth (₹799/mo) unlocks unlimited products, AI Raster Photos & white-label shop pages.`;
  }
  if (q.includes("logo") || q.includes("image") || q.includes("brand") || q.includes("poster")) {
    return `Open "Logos & Images" from Home or the sidebar! You can design a custom vector logo (or click "AI Design Custom SVG Logo"), set it as your shop avatar, copy your Instagram bio, and create downloadable PNG posters and 9:16 Reel covers.`;
  }
  if (q.includes("instagram") || q.includes("reel")) {
    return `To post an Instagram Post or Reel for ${shopName}, open Templates (or Snap/Magic AI), pick a post/reel card, and tap "Post on Instagram" or "Open Reel Studio". You can edit the 3-scene Reel script, download the 9:16 cover PNG, copy your caption + hashtags, and post directly on Instagram.`;
  }
  if (q.includes("template")) {
    return `Tap "Templates" on the Home screen or sidebar. Pick any of your products at the top, choose a New Arrival, Weekend Deal Reel, Behind-the-Scenes Reel, or WhatsApp template, and click "AI Rewrite" or "Post on Instagram".`;
  }
  if (q.includes("offer") || q.includes("profit") || q.includes("margin")) {
    return `Open "Offers" from the sidebar or Home screen to test discounts against your cost price. If an offer loses money, tap "Fix with AI" and MarketMate AI will suggest a profitable price.`;
  }
  if (q.includes("product") || q.includes("shop")) {
    return `Go to "Products" to add or toggle stock for your items, or "My Shop & QR" to share your @handle link and printable QR code with customers.`;
  }
  return `Welcome to ${shopName}'s MarketMate Studio! Use "Templates" for ready-made Instagram Posts, Reels, and WhatsApp promos, "AI Post & Week Writer" to generate custom campaigns, and "Products" or "Offers" to manage your catalog and safe margins.`;
}

export const AiAssistantDrawer: React.FC = () => {
  const {
    route,
    shop,
    products,
    language,
    navigate,
    openInstagramSheet,
  } = useApp();

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: "assistant",
      text: `Hi ${shop.ownerName}! I'm your MarketMate AI Guide. Ask me how to use Templates, post Instagram Reels, share on WhatsApp, or grow ${shop.shopName}.`,
    },
  ]);

  const starterQuestions = [
    "How do I create a business logo?",
    "How do I post an Instagram Reel?",
    "What is in Starter & Growth plans?",
    "How do Safe-Profit Offers work?",
  ];

  const askQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, { role: "user", text: trimmed }]);
    setInput("");
    setLoading(true);

    try {
      const answer = await askAppAssistantWithFirebaseAI({
        question: trimmed,
        currentRoute: route,
        ownerName: shop.ownerName,
        shopName: shop.shopName,
        businessType: shop.businessType,
        productCount: products.length,
        language,
      });
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: answer || buildLocalGuideFallback(trimmed, shop.shopName),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: buildLocalGuideFallback(trimmed, shop.shopName),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Floating AI Guide Trigger */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open MarketMate AI Guide"
          className="no-print fixed bottom-24 right-4 lg:bottom-6 lg:right-6 z-40 min-h-12 px-4 rounded-full bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-sm inline-flex items-center gap-2 hover:brightness-95 active:translate-y-0.5 transition-all cursor-pointer"
        >
          <Bot className="w-5 h-5" />
          <span>AI Guide</span>
        </button>
      )}

      {/* Assistant Drawer Modal */}
      {isOpen && (
        <div
          className="no-print fixed bottom-4 right-4 left-4 sm:left-auto sm:w-96 z-50 bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_8px_0_#1B1F4B] flex flex-col max-h-[80vh] overflow-hidden"
          role="dialog"
          aria-modal="false"
          aria-label="MarketMate AI Guide"
        >
          <header className="bg-peach px-4 py-3.5 border-b-2 border-light-outline flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-full bg-marigold text-on-marigold border-2 border-light-outline flex items-center justify-center">
                <Bot className="w-5 h-5" />
              </span>
              <div>
                <h2 className="font-display text-base font-bold leading-tight">
                  MarketMate AI Guide
                </h2>
                <span className="text-xs font-semibold text-light-on-surface-secondary">
                  App helper for @{shop.slug}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close AI Guide"
              className="w-9 h-9 rounded-full bg-light-surface border-2 border-light-outline flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </header>

          {/* Quick Jump Shortcuts */}
          <div className="px-4 py-2 bg-light-background border-b border-light-outline-soft flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                navigate("templates");
                setIsOpen(false);
              }}
              className="px-2.5 py-1 rounded-full bg-light-surface border border-light-outline text-xs font-semibold cursor-pointer"
            >
              Templates
            </button>
            <button
              type="button"
              onClick={() => {
                navigate("brand-studio");
                setIsOpen(false);
              }}
              className="px-2.5 py-1 rounded-full bg-light-surface border border-light-outline text-xs font-semibold cursor-pointer"
            >
              Logos &amp; Images
            </button>
            <button
              type="button"
              onClick={() => {
                const p = products[0];
                openInstagramSheet({
                  mode: "reel",
                  productName: p?.name || shop.whatYouSell || "Shop Special",
                  priceInr: p?.price ?? 180,
                  headline: `Fresh at ${shop.shopName}`,
                  caption: `Visit @${shop.slug} for ${p?.name || shop.whatYouSell || "today's special"}!`,
                  hashtags: "#shoplocal #reelsindia #smallbusiness",
                  emoji: p?.emoji || "✨",
                });
                setIsOpen(false);
              }}
              className="px-2.5 py-1 rounded-full bg-light-surface border border-light-outline text-xs font-semibold cursor-pointer"
            >
              IG Reel Studio
            </button>
            <button
              type="button"
              onClick={() => {
                navigate("automations");
                setIsOpen(false);
              }}
              className="px-2.5 py-1 rounded-full bg-light-surface border border-light-outline text-xs font-semibold cursor-pointer"
            >
              n8n Autopilot
            </button>
            <button
              type="button"
              onClick={() => {
                navigate("billing");
                setIsOpen(false);
              }}
              className="px-2.5 py-1 rounded-full bg-marigold/30 border border-light-outline text-xs font-semibold cursor-pointer"
            >
              Plans
            </button>
          </div>

          {/* Chat Thread */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-[18px] text-sm leading-relaxed border ${
                  m.role === "user"
                    ? "bg-marigold/25 border-light-outline ml-6 font-medium"
                    : "bg-light-background border-light-outline-soft mr-4"
                }`}
              >
                {m.role === "assistant" && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-leaf mb-1">
                    <Sparkles className="w-3 h-3" />
                    <span>AI Assistant</span>
                  </span>
                )}
                <p>{m.text}</p>
              </div>
            ))}

            {loading && (
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-light-on-surface-secondary px-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Thinking...</span>
              </div>
            )}

            <div className="flex flex-wrap gap-1.5 pt-1">
              {starterQuestions.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => askQuestion(q)}
                  className="px-2.5 py-1 rounded-full bg-sky/60 text-on-sky border border-light-outline text-xs font-semibold text-left cursor-pointer hover:bg-sky"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void askQuestion(input);
            }}
            className="p-3 border-t-2 border-light-outline bg-light-background flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything about the app..."
              className="flex-1 min-h-10 px-3 rounded-full bg-light-surface border-2 border-light-outline text-sm"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send question"
              className="w-10 h-10 rounded-full bg-leaf text-on-leaf border-2 border-light-outline flex items-center justify-center shrink-0 disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
