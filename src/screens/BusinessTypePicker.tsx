import React from "react";
import { ArrowLeft, Mic } from "lucide-react";
import { useApp } from "../context/AppContext";
import { BUSINESS_PRESETS } from "../data/sampleData";

export const BusinessTypePicker: React.FC = () => {
  const { navigate, applyBusinessPreset, shop } = useApp();

  const handleSelect = (presetId: string) => {
    applyBusinessPreset(presetId);
    navigate("onboarding");
  };

  return (
    <div className="min-h-screen pb-10">
      <main className="max-w-md md:max-w-2xl mx-auto px-5 pt-6 space-y-6">
        <header className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate("language")}
            className="min-h-12 px-4 rounded-full bg-light-surface border-2 border-light-outline inline-flex items-center gap-2 font-semibold text-sm cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" strokeWidth={2} />
            <span>Language</span>
          </button>
          <span className="font-semibold text-sm text-light-on-surface-secondary">
            Step 2 of 3
          </span>
        </header>

        <div className="space-y-1">
          <h1 className="font-display text-[32px] leading-[38px] font-bold">
            What kind of shop do you run?
          </h1>
          <p className="text-base text-light-on-surface-secondary">
            We will set up sample posts and prices for your shop.
          </p>
        </div>

        <section className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
          {BUSINESS_PRESETS.map((preset) => {
            const isSelected = shop.businessType === preset.label;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelect(preset.id)}
                className={`${preset.cardClass} rounded-[28px] border-2 border-light-outline shadow-[0_5px_0_rgba(27,31,75,0.12)] p-4 flex flex-col items-center text-center gap-2 min-h-34 justify-center hover:-translate-y-0.5 transition-transform cursor-pointer ${
                  isSelected ? "ring-4 ring-marigold/60" : ""
                }`}
              >
                <span className="text-4xl" aria-hidden="true">
                  {preset.emoji}
                </span>
                <span className="font-display text-lg font-bold leading-snug">
                  {preset.label}
                </span>
                {preset.sublabel && (
                  <span className="text-sm font-medium text-light-on-surface-secondary">
                    {preset.sublabel}
                  </span>
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => navigate("onboarding")}
            className="bg-marigold text-on-marigold rounded-[28px] border-2 border-light-outline shadow-[0_5px_0_#1B1F4B] p-4 flex flex-col items-center text-center gap-2 min-h-34 justify-center hover:-translate-y-0.5 transition-transform cursor-pointer"
          >
            <Mic className="w-9 h-9" strokeWidth={2} />
            <span className="font-display text-lg font-bold">Other</span>
            <span className="text-sm font-semibold">Tell us by voice</span>
          </button>
        </section>
      </main>
    </div>
  );
};
