import React, { useState } from "react";
import { Copy, Loader2, MessageCircle, Plus, Send, Sparkles, X } from "lucide-react";
import { AppShell } from "../components/AppShell";
import { useApp } from "../context/AppContext";
import {
  generateCustomerMessageWithFirebaseAI,
  runFirebaseAiWithServerFallback,
} from "../services/firebaseAiClient";

export const CustomerSegments: React.FC = () => {
  const {
    customers,
    toggleCustomerConsent,
    addCustomer,
    loyaltyStamps,
    setLoyaltyStamps,
    shop,
    language,
    products,
    openWhatsAppSheet,
    showToast,
  } = useApp();

  const [showComposer, setShowComposer] = useState(false);
  const [draftMsg, setDraftMsg] = useState(
    `Hi! ${products[0]?.name || shop.whatYouSell || "Today's special"} is ready at ${shop.shopName} today. Reply here to reserve yours!`
  );
  const [aiLoading, setAiLoading] = useState(false);
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [newName, setNewName] = useState("");
  const [newTag, setNewTag] = useState<"Regular" | "Nearby" | "VIP">("Regular");

  const consentedCount = customers.filter((c) => c.whatsappOk).length;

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
          <h1 className="font-display text-[32px] leading-[38px] font-bold">
            Customers
          </h1>
          <p className="text-sm font-semibold text-leaf">
            Consent saved · {consentedCount} WhatsApp ready
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddCustomer(true)}
          className="min-h-11 px-4 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" strokeWidth={2.5} />
          <span>Add customer</span>
        </button>
      </header>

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
