import React, { useState } from "react";
import { ArrowUpRight, Camera, Mic, Sparkles, X } from "lucide-react";
import { useApp } from "../context/AppContext";

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
}

export const MagicCommandSheet: React.FC = () => {
  const { navigate, setPendingAiJob, products, shop, showToast } = useApp();
  const [commandInput, setCommandInput] = useState("");
  const [isListening, setIsListening] = useState(false);

  const featuredItem = products[0]?.name || shop.whatYouSell || "our special item";

  const toggleListening = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!Rec) {
      setIsListening((prev) => !prev);
      if (!isListening) {
        showToast("Voice input not supported in this browser — type or pick an example below.");
      }
      return;
    }

    if (isListening) {
      setIsListening(false);
      return;
    }

    try {
      const recognition = new Rec();
      recognition.lang = "en-IN";
      recognition.interimResults = false;
      setIsListening(true);
      recognition.onresult = (event) => {
        const text = event.results[0]?.[0]?.transcript || "";
        if (text) setCommandInput(text);
      };
      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleSubmit = () => {
    const text = commandInput.trim() || `Promote ${featuredItem} at ${shop.shopName} this weekend`;
    const firstImg = products.find((p) => p.imageUrl)?.imageUrl;
    setPendingAiJob({
      mode: "magic",
      commandText: text,
      previewImageUrl: firstImg,
    });
    navigate("ai-processing");
  };

  const examples = [
    {
      text: `Promote ${featuredItem} this weekend`,
      bg: "bg-light-surface text-light-on-background",
    },
    {
      text: `Plan this week's posts for ${shop.shopName}`,
      bg: "bg-sky text-on-sky",
    },
    {
      text: `Make a special ${shop.businessType} offer`,
      bg: "bg-peach text-on-peach",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 max-w-md md:max-w-xl mx-auto w-full px-5 py-6 flex flex-col justify-between gap-6">
        {/* Top Close */}
        <header className="flex items-center justify-between">
          <span className="text-sm font-semibold text-light-on-surface-secondary">
            Magic Orb
          </span>
          <button
            type="button"
            onClick={() => navigate("home")}
            aria-label="Close"
            className="min-h-12 min-w-12 px-4 rounded-full bg-light-surface border-2 border-light-outline inline-flex items-center justify-center gap-2 font-semibold text-sm cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={2} />
            <span>Close</span>
          </button>
        </header>

        {/* Hero Question + Breathing Orb */}
        <section className="text-center space-y-6">
          <h1 className="font-display text-[32px] leading-[38px] sm:text-[36px] sm:leading-[42px] font-bold">
            What should we promote today?
          </h1>

          <div className="flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={toggleListening}
              aria-label="Tap mic to speak"
              className={`orb-breathing w-28 h-28 rounded-full bg-marigold text-on-marigold border-2 border-light-outline flex items-center justify-center cursor-pointer ${
                isListening ? "ring-4 ring-leaf" : ""
              }`}
            >
              <Mic className="w-11 h-11" strokeWidth={2} />
            </button>
            <p className="font-semibold text-base">
              {isListening ? "Listening... speak now" : "Tap mic to speak"}
            </p>
          </div>
        </section>

        {/* Text Field + 3 Example Commands */}
        <section className="space-y-4">
          <div className="space-y-2">
            <label
              htmlFor="commandInput"
              className="block font-semibold text-sm text-light-on-surface-secondary"
            >
              Or type your request
            </label>
            <input
              id="commandInput"
              type="text"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSubmit();
              }}
              placeholder={`e.g. Promote ${featuredItem} this weekend`}
              className="w-full min-h-12 px-4 py-3 rounded-[18px] bg-light-surface border-2 border-light-outline text-base placeholder:text-light-on-surface-secondary focus:outline-none focus:ring-4 focus:ring-marigold/40"
            />
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-sm text-light-on-surface-secondary">
              Try one of these:
            </p>
            <div className="flex flex-col gap-2.5">
              {examples.map((ex) => (
                <button
                  key={ex.text}
                  type="button"
                  onClick={() => setCommandInput(ex.text)}
                  className={`w-full min-h-12 px-4 py-2.5 rounded-full ${ex.bg} border-2 border-light-outline shadow-[0_4px_0_rgba(27,31,75,0.1)] text-left font-semibold text-base flex items-center justify-between gap-2 cursor-pointer hover:-translate-y-0.5 transition-transform`}
                >
                  <span className="truncate">&ldquo;{ex.text}&rdquo;</span>
                  <ArrowUpRight className="w-5 h-5 shrink-0" strokeWidth={2} />
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Bottom Actions */}
        <footer className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate("snap-camera")}
            className="min-h-12 px-4 py-3 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-base inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Camera className="w-5 h-5" strokeWidth={2} />
            <span>Photo</span>
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="flex-1 min-h-12 py-3 px-6 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_5px_0_#1B1F4B] font-semibold text-base inline-flex items-center justify-center gap-2 hover:brightness-95 active:translate-y-0.5 transition-all cursor-pointer"
          >
            <Sparkles className="w-5 h-5" strokeWidth={2} />
            <span>Make my post</span>
          </button>
        </footer>
      </main>
    </div>
  );
};
