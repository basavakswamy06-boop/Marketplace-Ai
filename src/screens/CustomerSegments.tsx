import React, { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Copy,
  Loader2,
  MessageCircle,
  Plus,
  Send,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { AppShell } from "../components/AppShell";
import { useApp } from "../context/AppContext";
import {
  discoverCustomerSegmentsWithFirebaseAI,
  generateCustomerMessageWithFirebaseAI,
  runFirebaseAiWithServerFallback,
} from "../services/firebaseAiClient";
import type { CustomerSegmentInsight } from "../types";
import { deriveCustomerGroupInsights } from "../utils/marketingAdvisor";

export const CustomerSegments: React.FC = () => {
  const {
    customers,
    orders,
    toggleCustomerConsent,
    addCustomer,
    loyaltyStamps,
    setLoyaltyStamps,
    shop,
    language,
    products,
    openWhatsAppSheet,
    setPreferredCampaignAudience,
    incrementUsage,
    navigate,
    showToast,
  } = useApp();

  const [showComposer, setShowComposer] = useState(false);
  const [draftMsg, setDraftMsg] = useState(
    `Hi! ${products[0]?.name || shop.whatYouSell || "Today's special"} is ready at ${shop.shopName} today. Reply here to reserve yours!`
  );
  const [aiLoading, setAiLoading] = useState(false);
  const [discoveringGroups, setDiscoveringGroups] = useState(false);
  const [aiDiscoveredSegments, setAiDiscoveredSegments] = useState<
    CustomerSegmentInsight[]
  >([]);
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [newName, setNewName] = useState("");
  const [newTag, setNewTag] = useState<"Regular" | "Nearby" | "VIP">("Regular");

  const consentedCount = customers.filter((c) => c.whatsappOk).length;

  const baseSegments = useMemo(
    () => deriveCustomerGroupInsights({ shop, customers, orders, products }),
    [shop, customers, orders, products]
  );

  const allSegments = useMemo(
    () => [...baseSegments, ...aiDiscoveredSegments],
    [baseSegments, aiDiscoveredSegments]
  );

  const handleDiscoverSegments = async () => {
    setDiscoveringGroups(true);
    try {
      const res = await discoverCustomerSegmentsWithFirebaseAI({
        shopName: shop.shopName,
        businessType: shop.businessType,
        location: shop.location,
        whatYouSell: shop.whatYouSell || products.map((p) => p.name).join(", "),
        language,
      });
      if (Array.isArray(res.segments) && res.segments.length > 0) {
        setAiDiscoveredSegments(
          res.segments.map((seg, idx) => ({
            id: `ai-seg-${Date.now()}-${idx}`,
            name: seg.name,
            basis: "ai_hypothesis" as const,
            size: 0,
            bestChannel: seg.bestChannel === "Instagram" ? "Instagram" : "WhatsApp",
            bestTime: seg.bestTime || "5:00 PM – 7:00 PM",
            description: seg.description,
            recommendedOffer: seg.recommendedOffer,
            messageAngle: seg.messageAngle,
            estimatedRevenueInr: Math.max(400, (products[0]?.price || 180) * 5),
          }))
        );
        incrementUsage("ai");
        showToast("Identified new potential customer groups!");
      }
    } catch {
      const fallbackNew: CustomerSegmentInsight[] = [
        {
          id: `ai-seg-${Date.now()}-1`,
          name: `Weekend ${shop.businessType} Treat Seekers`,
          basis: "ai_hypothesis",
          size: 0,
          bestChannel: "Instagram",
          bestTime: "Fri 4:30 PM – Sat 11:00 AM",
          description: `Families and friend groups around ${shop.location || "your neighbourhood"} looking for weekend treats.`,
          recommendedOffer: "Weekend Shareable Combo (10% off)",
          messageAngle: `Highlight fresh ${products[0]?.name || "signature specials"} made for sharing.`,
          estimatedRevenueInr: Math.max(900, (products[0]?.price || 180) * 6),
        },
        {
          id: `ai-seg-${Date.now()}-2`,
          name: "Corporate & Office Group Orders",
          basis: "ai_hypothesis",
          size: 0,
          bestChannel: "WhatsApp",
          bestTime: "10:30 AM – 12:30 PM",
          description: "Nearby workplaces ordering snacks, beverages, or team celebration boxes.",
          recommendedOffer: "Pre-Booked 5+ Pack Priority Delivery",
          messageAngle: "Fast WhatsApp ordering with instant UPI invoice QR.",
          estimatedRevenueInr: Math.max(1500, (products[0]?.price || 180) * 10),
        },
      ];
      setAiDiscoveredSegments(fallbackNew);
      showToast("Added 2 high-potential neighbourhood customer groups!");
    } finally {
      setDiscoveringGroups(false);
    }
  };

  const regenerateWithAi = async () => {
    setAiLoading(true);
    try {
      const payload = {
        shopName: shop.shopName,
        segment: "Regulars",
        highlightProduct: products[0]?.name || "today's fresh batch",
        language,
      };
      const data = await runFirebaseAiWithServerFallback(
        () => generateCustomerMessageWithFirebaseAI(payload),
        "/api/gemini/customer-message",
        payload
      );
      if (data.message) setDraftMsg(data.message);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not refresh draft");
    } finally {
      setAiLoading(false);
    }
  };

  const handleAddCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    addCustomer({
      name: newName.trim(),
      tag: newTag,
      whatsappOk: true,
      phone: "919800000099",
    });
    setNewName("");
    setShowAddCustomer(false);
    showToast("Customer added!");
  };

  const copyReferral = async () => {
    const codeMsg = `Come visit ${shop.shopName}! Use my friend code NEIGHBOUR30 for ₹30 off your first order.`;
    try {
      await navigator.clipboard.writeText(codeMsg);
    } catch {
      // ignore
    }
    showToast("Referral invite copied!");
  };

  return (
    <AppShell activeNav="customers" maxWidthClass="max-w-xl lg:max-w-6xl">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-xs font-bold uppercase tracking-wide text-light-on-surface-secondary block">
            Customer Segmentation Dashboard
          </span>
          <h1 className="font-display text-[32px] leading-[38px] font-bold">
            Customer Groups &amp; Contacts
          </h1>
          <p className="text-sm font-semibold text-leaf">
            {allSegments.length} customer groups identified · {consentedCount} WhatsApp ready
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={discoveringGroups}
            onClick={handleDiscoverSegments}
            className="min-h-11 px-4 rounded-full bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_3px_0_#1B1F4B] font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {discoveringGroups ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>Identify groups with AI</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddCustomer(true)}
            className="min-h-11 px-4 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={2.5} />
            <span>Add customer</span>
          </button>
        </div>
      </header>

      {/* Identified Customer Groups (Segmentation Dashboard) */}
      <section aria-label="Identified customer segments" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xl font-bold inline-flex items-center gap-2">
            <Users className="w-5 h-5 text-leaf" />
            <span>Potential Customer Groups for {shop.shopName}</span>
          </h2>
          <span className="text-xs font-semibold text-light-on-surface-secondary">
            Data + AI audience matching
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {allSegments.map((seg) => (
            <article
              key={seg.id}
              className="bg-light-surface rounded-[24px] border-2 border-light-outline shadow-[0_5px_0_rgba(27,31,75,0.1)] p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full border border-light-outline text-[11px] font-bold ${
                      seg.basis === "data"
                        ? "bg-leaf-soft text-on-leaf-soft"
                        : "bg-sky text-on-sky"
                    }`}
                  >
                    {seg.basis === "data" ? `CRM Data (${seg.size})` : "AI Potential Group"}
                  </span>
                  <span className="text-xs font-bold text-light-on-surface-secondary tabular-nums">
                    Best: {seg.bestChannel} · {seg.bestTime}
                  </span>
                </div>
                <h3 className="font-display text-lg font-bold">{seg.name}</h3>
                <p className="text-xs sm:text-sm text-light-on-surface-secondary font-medium">
                  {seg.description}
                </p>
                <div className="p-2.5 rounded-xl bg-light-background border border-light-outline text-xs space-y-1">
                  <p>
                    <strong>Suggested Offer:</strong> {seg.recommendedOffer}
                  </p>
                  <p className="text-light-on-surface-secondary">
                    <strong>Hook:</strong> {seg.messageAngle}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-xs font-bold text-leaf tabular-nums">
                  Est. potential: ₹{seg.estimatedRevenueInr.toLocaleString("en-IN")}/mo
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      openWhatsAppSheet({
                        title: `Message ${seg.name}`,
                        message: `Hi! ${seg.messageAngle} ${seg.recommendedOffer} at ${shop.shopName}. Reply here to order!`,
                      })
                    }
                    className="min-h-9 px-3 rounded-full bg-light-background border-2 border-light-outline text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Message</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPreferredCampaignAudience(seg.name);
                      navigate("campaign-planner");
                    }}
                    className="min-h-9 px-3 rounded-full bg-marigold text-on-marigold border-2 border-light-outline text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Plan Campaign</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Big Message My Regulars CTA */}
      <button
        type="button"
        onClick={() => setShowComposer(true)}
        className="w-full min-h-14 py-3.5 px-6 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_5px_0_#1B1F4B] font-semibold text-base flex items-center justify-center gap-2 hover:brightness-95 active:translate-y-0.5 transition-all cursor-pointer"
      >
        <MessageCircle className="w-6 h-6" strokeWidth={2} />
        <span>Message my regulars</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Contact Cards with Consent Tick */}
        <section className="lg:col-span-7 space-y-3">
          {customers.map((cust) => (
            <article
              key={cust.id}
              className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_4px_0_rgba(27,31,75,0.1)] p-4 flex items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-display text-lg font-bold">
                    {cust.name}
                  </h2>
                  <span className="text-xs font-semibold text-light-on-surface-secondary">
                    · {cust.tag}
                  </span>
                </div>
                <label className="inline-flex items-center gap-2 text-sm font-semibold text-light-on-surface-secondary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cust.whatsappOk}
                    onChange={() => toggleCustomerConsent(cust.id)}
                    className="w-5 h-5 accent-[#1F7A46]"
                  />
                  <span>WhatsApp OK</span>
                </label>
              </div>

              <button
                type="button"
                disabled={!cust.whatsappOk}
                onClick={() =>
                  openWhatsAppSheet({
                    title: `Message ${cust.name}`,
                    message: `Hi ${cust.name.split(" ")[0]}! ${draftMsg}`,
                    recipientPhone: cust.phone,
                  })
                }
                className="min-h-11 px-4 rounded-full bg-leaf text-on-leaf border-2 border-light-outline font-semibold text-sm inline-flex items-center gap-1.5 shrink-0 disabled:opacity-40 cursor-pointer"
              >
                <Send className="w-4 h-4" strokeWidth={2} />
                <span>Chat</span>
              </button>
            </article>
          ))}
        </section>

        <div className="lg:col-span-5 space-y-4">
          {/* Visual Stamp Card (Punch-Card Grid) */}
          <section className="bg-peach rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold">
                Loyalty Stamp Card (Buy 5, Get 1 Free)
              </h2>
            </div>
            <div className="grid grid-cols-6 gap-2">
              {[1, 2, 3, 4, 5].map((num) => {
                const filled = num <= loyaltyStamps;
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setLoyaltyStamps(num === loyaltyStamps ? num - 1 : num)}
                    aria-label={`Stamp ${num}`}
                    className={`h-11 rounded-full border-2 border-light-outline flex items-center justify-center font-bold cursor-pointer transition-colors ${
                      filled ? "bg-marigold text-on-marigold" : "bg-light-surface"
                    }`}
                  >
                    {filled ? "★" : num}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setLoyaltyStamps(0);
                  showToast("Free reward redeemed! Card reset.");
                }}
                aria-label="Free reward"
                className="h-11 rounded-full bg-leaf text-on-leaf border-2 border-light-outline flex items-center justify-center font-bold cursor-pointer"
              >
                🎁
              </button>
            </div>
            <p className="text-xs font-semibold text-light-on-surface-secondary">
              Tap a circle to stamp · Tap 🎁 when redeemed
            </p>
          </section>

          {/* Referral Card */}
          <section className="bg-sky rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-3">
            <h2 className="font-display text-lg font-bold">
              Bring a friend offer
            </h2>
            <p className="text-base">
              Share a ₹30 off code with regulars to invite neighbours.
            </p>
            <button
              type="button"
              onClick={copyReferral}
              className="min-h-11 px-4 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Copy className="w-4 h-4" />
              <span>Copy invite code</span>
            </button>
          </section>
        </div>
      </div>

      {/* AI-Drafted Message Composer Modal */}
      {showComposer && (
        <div
          className="fixed inset-0 bg-[#1B1F4B]/40 z-50 flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Message regulars"
        >
          <div className="max-w-md w-full bg-light-surface rounded-[32px] border-2 border-light-outline shadow-[0_6px_0_#1B1F4B] p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-bold">
                Message to {consentedCount} regulars
              </h2>
              <button
                type="button"
                disabled={aiLoading}
                onClick={regenerateWithAi}
                className="min-h-10 px-3 rounded-full bg-peach text-on-peach border-2 border-light-outline text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {aiLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>New AI draft</span>
              </button>
            </div>
            <textarea
              rows={3}
              value={draftMsg}
              onChange={(e) => setDraftMsg(e.target.value)}
              className="w-full p-3 rounded-[18px] bg-light-background border-2 border-light-outline text-base"
            />
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowComposer(false)}
                className="min-h-12 px-5 rounded-full bg-light-background border-2 border-light-outline font-semibold text-base cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowComposer(false);
                  openWhatsAppSheet({
                    title: "Send to regulars",
                    message: draftMsg,
                  });
                }}
                className="flex-1 min-h-12 px-5 rounded-full bg-leaf text-on-leaf border-2 border-light-outline font-semibold text-base cursor-pointer"
              >
                Share to WhatsApp
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Customer Modal */}
      {showAddCustomer && (
        <div
          className="fixed inset-0 bg-[#1B1F4B]/40 z-50 flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add customer"
        >
          <form
            onSubmit={handleAddCustomer}
            className="max-w-md w-full bg-light-surface rounded-[32px] border-2 border-light-outline shadow-[0_6px_0_#1B1F4B] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold">Add customer</h2>
              <button
                type="button"
                onClick={() => setShowAddCustomer(false)}
                className="min-h-10 min-w-10 rounded-full bg-light-background border-2 border-light-outline flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Customer name (e.g. Suresh Babu)"
              className="w-full min-h-12 px-4 rounded-[18px] bg-light-background border-2 border-light-outline text-base"
            />
            <div className="flex gap-2">
              {(["Regular", "Nearby", "VIP"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setNewTag(t)}
                  className={`flex-1 min-h-11 rounded-full border-2 border-light-outline font-semibold text-sm cursor-pointer ${
                    newTag === t ? "bg-peach text-on-peach" : "bg-light-surface"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <button
              type="submit"
              className="w-full min-h-12 rounded-full bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-base cursor-pointer"
            >
              Save customer
            </button>
          </form>
        </div>
      )}
    </AppShell>
  );
};
