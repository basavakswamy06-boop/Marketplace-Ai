import React, { useState } from "react";
import { Plus, Repeat, X } from "lucide-react";
import { AppShell } from "../components/AppShell";
import { useApp } from "../context/AppContext";
import type { OrderItem } from "../types";

export const OrdersEnquiries: React.FC = () => {
  const { orders, addOrder, cycleOrderStatus, showToast } = useApp();
  const [showAddModal, setShowAddModal] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [summary, setSummary] = useState("");
  const [totalInr, setTotalInr] = useState("180");

  const statusStyles: Record<OrderItem["status"], string> = {
    New: "bg-marigold text-on-marigold",
    Confirmed: "bg-sky text-on-sky",
    Done: "bg-leaf-soft text-on-leaf-soft",
  };

  const handleLogOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !summary.trim()) return;
    const total = Number(totalInr) || 0;
    addOrder({
      customerName: customerName.trim(),
      summary: `${summary.trim()} • ₹${total}`,
      totalInr: total,
      status: "New",
    });
    setCustomerName("");
    setSummary("");
    setTotalInr("180");
    setShowAddModal(false);
    showToast("New order logged!");
  };

  return (
    <AppShell activeNav="orders" maxWidthClass="max-w-xl lg:max-w-6xl">
      <header className="flex items-center justify-between gap-2">
        <h1 className="font-display text-[32px] leading-[38px] font-bold">
          Orders
        </h1>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="min-h-12 px-4 rounded-full bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-base inline-flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-5 h-5" strokeWidth={2.5} />
          <span>Got an order</span>
        </button>
      </header>

      {/* Orders List with Interactive Status Controls */}
      <section className="space-y-3">
        {orders.map((order) => (
          <article
            key={order.id}
            className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_4px_0_rgba(27,31,75,0.1)] p-4 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="font-display text-lg font-bold">
                  {order.customerName}
                </span>
                {order.source === "qr_storefront" && (
                  <span className="px-2.5 py-0.5 rounded-full bg-peach border border-light-outline text-[11px] font-bold">
                    QR Storefront
                  </span>
                )}
                {order.paymentMethod && (
                  <span className="px-2.5 py-0.5 rounded-full bg-light-background border border-light-outline text-[11px] font-bold">
                    {order.paymentMethod}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  cycleOrderStatus(order.id);
                  showToast("Order status updated");
                }}
                title="Tap to update status"
                className={`min-h-10 px-4 rounded-full border-2 border-light-outline font-semibold text-sm cursor-pointer transition-colors ${
                  statusStyles[order.status]
                }`}
              >
                {order.status}
              </button>
            </div>
            <p className="text-base tabular-nums">{order.summary}</p>
            {order.customerPhone && (
              <p className="text-xs font-semibold text-light-on-surface-secondary">
                Phone: {order.customerPhone}
              </p>
            )}
          </article>
        ))}
      </section>

      {/* Subtle Subscription Card for Regulars */}
      <section className="bg-peach rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-2">
        <div className="flex items-center gap-2">
          <Repeat className="w-6 h-6" strokeWidth={2} />
          <h2 className="font-display text-lg font-bold">
            Daily &amp; Weekly Regulars
          </h2>
        </div>
        <p className="text-base">
          6 customers get morning coffee or tiffin every weekday automatically.
        </p>
      </section>

      {showAddModal && (
        <div
          className="fixed inset-0 bg-[#1B1F4B]/40 z-50 flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Log new order"
        >
          <form
            onSubmit={handleLogOrder}
            className="max-w-md w-full bg-light-surface rounded-[32px] border-2 border-light-outline shadow-[0_6px_0_#1B1F4B] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold">Log an order</h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="min-h-10 min-w-10 rounded-full bg-light-background border-2 border-light-outline flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Customer name"
              className="w-full min-h-12 px-4 rounded-[18px] bg-light-background border-2 border-light-outline text-base"
            />

            <input
              type="text"
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Items (e.g. 2 Iced Lattes, Pickup 5 PM)"
              className="w-full min-h-12 px-4 rounded-[18px] bg-light-background border-2 border-light-outline text-base"
            />

            <input
              type="number"
              required
              value={totalInr}
              onChange={(e) => setTotalInr(e.target.value)}
              placeholder="Amount in ₹"
              className="w-full min-h-12 px-4 rounded-[18px] bg-light-background border-2 border-light-outline text-base tabular-nums"
            />

            <button
              type="submit"
              className="w-full min-h-12 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-base cursor-pointer"
            >
              Save order
            </button>
          </form>
        </div>
      )}
    </AppShell>
  );
};
