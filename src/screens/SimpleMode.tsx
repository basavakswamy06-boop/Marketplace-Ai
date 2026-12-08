import React from "react";
import { DoorOpen, Mic } from "lucide-react";
import { useApp } from "../context/AppContext";

export const SimpleMode: React.FC = () => {
  const { quickStatus, setQuickStatus, navigate, showToast } = useApp();
  const isOpen = quickStatus !== "sold-out";

  const toggleOpen = () => {
    const next = isOpen ? "sold-out" : "open";
    setQuickStatus(next);
    showToast(next === "open" ? "Shop is now Open" : "Shop marked Closed");
  };

  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 max-w-md md:max-w-xl mx-auto w-full px-5 py-6 flex flex-col justify-between gap-5">
        {/* Top Bar: Shop Open/Closed Toggle + Exit Simple Mode */}
        <header className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={toggleOpen}
            className={`min-h-14 px-5 rounded-full border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-display text-xl font-bold inline-flex items-center gap-2 cursor-pointer ${
              isOpen
                ? "bg-leaf text-on-leaf"
                : "bg-chilli-soft text-on-chilli-soft"
            }`}
          >
            <DoorOpen className="w-7 h-7" strokeWidth={2} />
            <span>{isOpen ? "Shop Open" : "Shop Closed"}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate("home")}
            className="min-h-12 px-4 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-base inline-flex items-center cursor-pointer"
          >
            Full view
          </button>
        </header>

        {/* Big Mic Button */}
        <section className="bg-peach rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-6 text-center space-y-4">
          <button
            type="button"
            onClick={() => navigate("magic-command")}
            aria-label="Tap and speak"
            className="w-28 h-28 mx-auto rounded-full bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_6px_0_#1B1F4B] flex items-center justify-center hover:brightness-95 active:translate-y-0.5 transition-all cursor-pointer"
          >
            <Mic className="w-12 h-12" strokeWidth={2} />
          </button>
          <h1 className="font-display text-2xl font-bold">Tap &amp; speak</h1>
        </section>

        {/* ONLY 3 Huge Buttons (20px+ text + friendly illustration) */}
        <section className="space-y-4">
          <button
            type="button"
            onClick={() => navigate("promote")}
            className="w-full min-h-24 p-5 rounded-[28px] bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_6px_0_#1B1F4B] flex items-center gap-4 text-left hover:-translate-y-0.5 transition-transform cursor-pointer"
          >
            <span className="w-14 h-14 rounded-full bg-light-surface border-2 border-light-outline flex items-center justify-center text-3xl shrink-0">
              📣
            </span>
            <div>
              <span className="font-display text-2xl font-bold block">
                Promote
              </span>
              <span className="text-xl">Make a post or offer</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate("orders")}
            className="w-full min-h-24 p-5 rounded-[28px] bg-sky text-on-sky border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] flex items-center gap-4 text-left hover:-translate-y-0.5 transition-transform cursor-pointer"
          >
            <span className="w-14 h-14 rounded-full bg-light-surface border-2 border-light-outline flex items-center justify-center text-3xl shrink-0">
              🛍️
            </span>
            <div>
              <span className="font-display text-2xl font-bold block">
                Orders
              </span>
              <span className="text-xl">See &amp; log orders</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate("customers")}
            className="w-full min-h-24 p-5 rounded-[28px] bg-light-surface border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] flex items-center gap-4 text-left hover:-translate-y-0.5 transition-transform cursor-pointer"
          >
            <span className="w-14 h-14 rounded-full bg-peach border-2 border-light-outline flex items-center justify-center text-3xl shrink-0">
              👋
            </span>
            <div>
              <span className="font-display text-2xl font-bold block">
                Customers
              </span>
              <span className="text-xl">Message regulars</span>
            </div>
          </button>
        </section>
      </main>
    </div>
  );
};
