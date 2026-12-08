import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Loader2, Mic, Plus, Sparkles, Store, Trash2 } from "lucide-react";
import { useApp } from "../context/AppContext";
import { useAuth } from "../context/AuthContext";
import { BUSINESS_PRESETS } from "../data/sampleData";
import {
  parseOnboardingWithFirebaseAI,
  runFirebaseAiWithServerFallback,
} from "../services/firebaseAiClient";
import type { ProductItem } from "../types";
import {
  detectBusinessTypeFromText,
  parseOnboardingTranscriptLocally,
} from "../utils/onboardingVoiceParser";
import { createProductArtworkDataUrl, inferProductEmoji } from "../utils/productImageGenerator";

const SPEECH_LANG_MAP: Record<string, string> = {
  English: "en-IN",
  Hindi: "hi-IN",
  Kannada: "kn-IN",
  Tamil: "ta-IN",
  Telugu: "te-IN",
  Marathi: "mr-IN",
  Bengali: "bn-IN",
};

interface SpeechRecognitionResultItem {
  transcript: string;
}

interface SpeechRecognitionResult {
  isFinal?: boolean;
  0: SpeechRecognitionResultItem;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous?: boolean;
  onresult: ((ev: { results: ArrayLike<SpeechRecognitionResult> }) => void) | null;
  onerror: ((ev?: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type DraftProduct = Omit<ProductItem, "id" | "enquiries">;

export const Onboarding: React.FC = () => {
  const {
    shop,
    products,
    language,
    navigate,
    showToast,
    completeOnboarding,
  } = useApp();
  const { user, signOutUser } = useAuth();

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [showAiHelper, setShowAiHelper] = useState(false);
  const [autoLaunchOnVoice, setAutoLaunchOnVoice] = useState(true);
  const [isParsing, setIsParsing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [voiceInput, setVoiceInput] = useState("");

  const [formState, setFormState] = useState({
    ownerName: shop.ownerName,
    shopName: shop.shopName,
    businessType: shop.businessType || "Local Shop",
    location: shop.location,
    whatYouSell: shop.whatYouSell,
    timings: shop.timings || "9:00 AM – 9:00 PM",
    phone: shop.phone,
  });

  const [draftProducts, setDraftProducts] = useState<DraftProduct[]>(() =>
    products.length > 0
      ? products.map(({ id: _id, enquiries: _enq, ...rest }) => rest)
      : []
  );

  const [newProdName, setNewProdName] = useState("");
  const [newProdPrice, setNewProdPrice] = useState("");
  const [newProdCost, setNewProdCost] = useState("");
  const [newProdDesc, setNewProdDesc] = useState("");

  useEffect(() => {
    setFormState((prev) => ({
      ...prev,
      ownerName: shop.ownerName || prev.ownerName,
      shopName: shop.shopName || prev.shopName,
      businessType: shop.businessType || prev.businessType,
      location: shop.location || prev.location,
      whatYouSell: shop.whatYouSell || prev.whatYouSell,
      timings: shop.timings || prev.timings,
      phone: shop.phone || prev.phone,
    }));
  }, [shop]);

  const parseWithGemini = async (transcript: string, autoCreate = false) => {
    const clean = transcript.trim();
    if (!clean) return;
    setIsParsing(true);
    setErrorMsg(null);

    const localParsed = parseOnboardingTranscriptLocally(clean, {
      ownerName: formState.ownerName,
      shopName: formState.shopName,
      businessType: formState.businessType,
      location: formState.location,
      timings: formState.timings,
    });

    let merged = localParsed;

    try {
      const payload = {
        transcript: clean,
        language,
        businessType: localParsed.businessType || formState.businessType,
      };
      const aiData = await runFirebaseAiWithServerFallback(
        () => parseOnboardingWithFirebaseAI(payload),
        "/api/gemini/parse-onboarding",
        payload
      );

      const resolvedType = aiData.businessType
        ? detectBusinessTypeFromText(aiData.businessType, localParsed.businessType)
        : localParsed.businessType;

      const aiProducts: DraftProduct[] =
        Array.isArray(aiData.products) && aiData.products.length > 0
          ? aiData.products
              .filter((p) => p?.name && p.name.trim().length > 0)
              .slice(0, 6)
              .map((p) => {
                const name = p.name.trim();
                const price = Math.max(10, Number(p.price) || 150);
                const emoji = inferProductEmoji(name, resolvedType, "🛍️");
                return {
                  name,
                  description: p.description?.trim() || `Fresh ${name.toLowerCase()}`,
                  price,
                  costPrice: Math.max(5, Math.round(price * 0.55)),
                  emoji,
                  imageUrl: createProductArtworkDataUrl({
                    productName: name,
                    businessType: resolvedType,
                    emoji,
                    price,
                  }),
                  inStock: true,
                };
              })
          : localParsed.products;

      merged = {
        ownerName: aiData.ownerName?.trim() || localParsed.ownerName,
        shopName: aiData.shopName?.trim() || localParsed.shopName,
        businessType: resolvedType,
        location: aiData.location?.trim() || localParsed.location,
        whatYouSell: aiData.whatYouSell?.trim() || localParsed.whatYouSell,
        timings: aiData.timings?.trim() || localParsed.timings,
        products: aiProducts,
      };
    } catch {
      // Seamless local fallback — never show an error to the user
      merged = localParsed;
    } finally {
      setIsParsing(false);
    }

    const nextForm = {
      ...formState,
      ownerName: merged.ownerName,
      shopName: merged.shopName,
      businessType: merged.businessType,
      location: merged.location,
      whatYouSell: merged.whatYouSell,
      timings: merged.timings,
    };
    setFormState(nextForm);
    if (merged.products.length > 0) {
      setDraftProducts(merged.products);
    }

    if (autoCreate) {
      setIsSaving(true);
      try {
        await completeOnboarding({
          shop: {
            ...shop,
            ownerName: nextForm.ownerName,
            shopName: nextForm.shopName,
            businessType: nextForm.businessType,
            location: nextForm.location,
            whatYouSell: nextForm.whatYouSell,
            timings: nextForm.timings,
            phone: nextForm.phone,
          },
          products: merged.products.length > 0 ? merged.products : draftProducts,
        });
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Filled your shop details! Review below and tap Save & Launch My Shop."
        );
      } finally {
        setIsSaving(false);
      }
    } else {
      showToast("All business details & starter items filled!");
    }
  };

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup errors
      }
    };
  }, []);

  const toggleSpeak = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!Rec) {
      setShowAiHelper(true);
      showToast("Voice mic unavailable in this browser — type 1 line below to auto-create!");
      return;
    }

    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      return;
    }

    try {
      const recognition = new Rec();
      recognitionRef.current = recognition;
      recognition.lang = SPEECH_LANG_MAP[language] || "en-IN";
      recognition.interimResults = true;
      recognition.continuous = false;
      setShowAiHelper(true);
      setIsListening(true);

      let latestTranscript = "";
      let handledFinal = false;

      recognition.onresult = (event) => {
        const parts: string[] = [];
        let isFinal = false;
        for (let i = 0; i < event.results.length; i += 1) {
          const res = event.results[i];
          if (res?.[0]?.transcript) {
            parts.push(res[0].transcript);
          }
          if (res?.isFinal) {
            isFinal = true;
          }
        }
        latestTranscript = parts.join(" ").trim();
        if (latestTranscript) {
          setVoiceInput(latestTranscript);
        }
        if (isFinal && latestTranscript && !handledFinal) {
          handledFinal = true;
          setIsListening(false);
          void parseWithGemini(latestTranscript, autoLaunchOnVoice);
        }
      };

      recognition.onerror = (ev) => {
        setIsListening(false);
        setShowAiHelper(true);
        const errCode = ev?.error || "";
        if (errCode === "not-allowed" || errCode === "service-not-allowed") {
          showToast("Mic permission blocked — type 1 line below to auto-fill & launch!");
        } else if (errCode === "no-speech") {
          showToast("Didn't catch that — tap mic again or type 1 line below.");
        } else {
          showToast("Type 1 line below and tap Fill & Launch!");
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        if (latestTranscript && !handledFinal) {
          handledFinal = true;
          void parseWithGemini(latestTranscript, autoLaunchOnVoice);
        }
      };

      recognition.start();
    } catch {
      setIsListening(false);
      setShowAiHelper(true);
      showToast("Type 1 line below to auto-fill your shop!");
    }
  };

  const handleAddDraftProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newProdName.trim();
    if (!name) return;
    const price = Math.max(1, Number(newProdPrice) || 100);
    const costPrice = Math.max(0, Number(newProdCost) || Math.round(price * 0.55));
    setDraftProducts((prev) => [
      ...prev,
      {
        name,
        description: newProdDesc.trim() || `Fresh ${name}`,
        price,
        costPrice,
        emoji: "🛍️",
        inStock: true,
      },
    ]);
    setNewProdName("");
    setNewProdPrice("");
    setNewProdCost("");
    setNewProdDesc("");
  };

  const handleSelectCategory = (presetId: string) => {
    const preset = BUSINESS_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setFormState((prev) => ({
      ...prev,
      businessType: preset.label,
      whatYouSell: prev.whatYouSell || preset.sampleShop.whatYouSell || "",
    }));
  };

  const handleLoadStarterProducts = () => {
    const preset =
      BUSINESS_PRESETS.find((p) => p.label === formState.businessType) ||
      BUSINESS_PRESETS[0];
    const items = preset.sampleProducts.slice(0, 3).map(({ id: _id, enquiries: _e, ...rest }) => rest);
    setDraftProducts(items);
    showToast(`Added starter ${preset.label} items — customize prices or names below.`);
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!formState.shopName.trim()) {
      setErrorMsg("Please enter your shop or business name.");
      return;
    }

    let finalProducts = [...draftProducts];
    if (newProdName.trim()) {
      const price = Math.max(1, Number(newProdPrice) || 100);
      const costPrice = Math.max(0, Number(newProdCost) || Math.round(price * 0.55));
      finalProducts.push({
        name: newProdName.trim(),
        description: newProdDesc.trim() || `Fresh ${newProdName.trim()}`,
        price,
        costPrice,
        emoji: "🛍️",
        inStock: true,
      });
    }

    if (finalProducts.length === 0) {
      setErrorMsg("Please add at least 1 product or service you sell.");
      return;
    }

    setIsSaving(true);
    try {
      await completeOnboarding({
        shop: {
          ...shop,
          ownerName: formState.ownerName.trim() || shop.ownerName,
          shopName: formState.shopName.trim(),
          businessType: formState.businessType.trim() || "Local Shop",
          location: formState.location.trim(),
          whatYouSell:
            formState.whatYouSell.trim() ||
            finalProducts.map((p) => p.name).join(", "),
          timings: formState.timings.trim() || "9:00 AM – 9:00 PM",
          phone: formState.phone.trim(),
        },
        products: finalProducts,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Could not save your shop details to Firestore. Please try again."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen pb-28">
      <main className="max-w-md md:max-w-2xl mx-auto px-5 pt-6 space-y-6">
        <header className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate("business-type")}
            className="min-h-11 px-4 rounded-full bg-light-surface border-2 border-light-outline inline-flex items-center gap-2 font-semibold text-sm cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={2} />
            <span>Categories</span>
          </button>
          {user && (
            <button
              type="button"
              onClick={() => signOutUser()}
              className="min-h-11 px-4 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-xs cursor-pointer"
            >
              Sign out ({user.email})
            </button>
          )}
        </header>

        {/* Welcome Banner with exact logged-in user's name */}
        <section className="bg-peach rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-6 space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-surface border border-light-outline text-xs font-bold">
            <Store className="w-3.5 h-3.5 text-marigold" />
            <span>Real-time Shop Setup</span>
          </span>
          <h1 className="font-display text-[30px] leading-[36px] font-bold">
            Welcome, {formState.ownerName || "Shop Owner"}!
          </h1>
          <p className="text-base text-light-on-surface-secondary">
            Tell us about your business and products. MarketMate AI will tailor captions, offers, and promotions specifically for your shop.
          </p>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={toggleSpeak}
              className={`min-h-10 px-4 rounded-full bg-marigold text-on-marigold border-2 border-light-outline font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer ${
                isListening ? "ring-4 ring-leaf" : ""
              }`}
            >
              <Mic className="w-4 h-4" />
              <span>{isListening ? "Listening..." : "Speak to auto-fill"}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAiHelper((v) => !v)}
              className="min-h-10 px-4 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-marigold" />
              <span>{showAiHelper ? "Hide AI auto-fill" : "Type 1-line intro for AI"}</span>
            </button>
          </div>

          {showAiHelper && (
            <div className="space-y-2.5 pt-2">
              <textarea
                rows={2}
                value={voiceInput}
                onChange={(e) => setVoiceInput(e.target.value)}
                placeholder={`e.g. I run ${formState.shopName} in Indiranagar selling fresh cakes at 180 and coffee at 120, open 9 AM to 9 PM`}
                className="w-full p-3 rounded-[16px] bg-light-surface border-2 border-light-outline text-sm"
              />
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoLaunchOnVoice}
                  onChange={(e) => setAutoLaunchOnVoice(e.target.checked)}
                  className="accent-leaf w-4 h-4"
                />
                <span>Automatically create &amp; launch my profile after voice/AI fill</span>
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isParsing || isSaving || !voiceInput.trim()}
                  onClick={() => void parseWithGemini(voiceInput, false)}
                  className="min-h-10 px-4 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {isParsing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-marigold" />}
                  <span>{isParsing ? "Filling..." : "Fill details only"}</span>
                </button>
                <button
                  type="button"
                  disabled={isParsing || isSaving || !voiceInput.trim()}
                  onClick={() => void parseWithGemini(voiceInput, true)}
                  className="min-h-10 px-4 rounded-full bg-leaf text-on-leaf border-2 border-light-outline font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {isParsing || isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  <span>{isSaving ? "Creating shop..." : "Auto-Fill & Create Profile"}</span>
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Business Details Form */}
        <form onSubmit={handleConfirm} className="space-y-6">
          <section className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-4">
            <h2 className="font-display text-xl font-bold">1. Your Business Details</h2>

            <div className="flex flex-wrap gap-2">
              {BUSINESS_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectCategory(preset.id)}
                  className={`px-3 py-1.5 rounded-full border-2 text-xs font-semibold cursor-pointer ${
                    formState.businessType === preset.label
                      ? "bg-marigold text-on-marigold border-light-outline"
                      : "bg-light-background border-light-outline-soft"
                  }`}
                >
                  {preset.emoji} {preset.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-semibold mb-1">Your name</label>
                <input
                  type="text"
                  required
                  value={formState.ownerName}
                  onChange={(e) => setFormState((s) => ({ ...s, ownerName: e.target.value }))}
                  className="w-full min-h-11 px-3.5 rounded-[12px] bg-light-background border-2 border-light-outline"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1">Shop / Business name</label>
                <input
                  type="text"
                  required
                  value={formState.shopName}
                  onChange={(e) => setFormState((s) => ({ ...s, shopName: e.target.value }))}
                  placeholder="e.g. Fresh Brews & Bites"
                  className="w-full min-h-11 px-3.5 rounded-[12px] bg-light-background border-2 border-light-outline"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1">Business category</label>
                <input
                  type="text"
                  required
                  value={formState.businessType}
                  onChange={(e) => setFormState((s) => ({ ...s, businessType: e.target.value }))}
                  placeholder="e.g. Bakery, Clothing, Café"
                  className="w-full min-h-11 px-3.5 rounded-[12px] bg-light-background border-2 border-light-outline"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1">City / Area</label>
                <input
                  type="text"
                  value={formState.location}
                  onChange={(e) => setFormState((s) => ({ ...s, location: e.target.value }))}
                  placeholder="e.g. Koramangala, Bengaluru"
                  className="w-full min-h-11 px-3.5 rounded-[12px] bg-light-background border-2 border-light-outline"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1">Timings</label>
                <input
                  type="text"
                  value={formState.timings}
                  onChange={(e) => setFormState((s) => ({ ...s, timings: e.target.value }))}
                  placeholder="e.g. 9 AM – 9 PM"
                  className="w-full min-h-11 px-3.5 rounded-[12px] bg-light-background border-2 border-light-outline"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1">WhatsApp / Phone</label>
                <input
                  type="tel"
                  value={formState.phone}
                  onChange={(e) => setFormState((s) => ({ ...s, phone: e.target.value }))}
                  placeholder="e.g. +91 98765 43210"
                  className="w-full min-h-11 px-3.5 rounded-[12px] bg-light-background border-2 border-light-outline"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1">What do you sell? (short summary)</label>
              <input
                type="text"
                value={formState.whatYouSell}
                onChange={(e) => setFormState((s) => ({ ...s, whatYouSell: e.target.value }))}
                placeholder="e.g. Handmade soaps, gift hampers, skincare"
                className="w-full min-h-11 px-3.5 rounded-[12px] bg-light-background border-2 border-light-outline"
              />
            </div>
          </section>

          {/* Products Section */}
          <section className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-bold">2. Your Products or Services</h2>
                <p className="text-xs font-semibold text-light-on-surface-secondary">
                  Add the items you want MarketMate AI to promote for you.
                </p>
              </div>
              <button
                type="button"
                onClick={handleLoadStarterProducts}
                className="min-h-9 px-3 rounded-full bg-sky text-on-sky border border-light-outline text-xs font-semibold cursor-pointer"
              >
                Use starter items
              </button>
            </div>

            {draftProducts.length > 0 && (
              <ul className="space-y-2">
                {draftProducts.map((item, idx) => (
                  <li
                    key={`${item.name}-${idx}`}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[14px] bg-light-background border border-light-outline"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate">
                        {item.emoji} {item.name} — ₹{item.price}
                      </p>
                      <p className="text-xs text-light-on-surface-secondary truncate">
                        {item.description} · Cost ₹{item.costPrice}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftProducts((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`Remove ${item.name}`}
                      className="w-8 h-8 rounded-full bg-chilli-soft text-on-chilli-soft border border-light-outline flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="p-3.5 rounded-[18px] bg-light-background border-2 border-dashed border-light-outline space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={newProdName}
                  onChange={(e) => setNewProdName(e.target.value)}
                  placeholder="Product name *"
                  className="sm:col-span-1 min-h-10 px-3 rounded-[10px] bg-light-surface border border-light-outline text-sm"
                />
                <input
                  type="number"
                  min="1"
                  value={newProdPrice}
                  onChange={(e) => setNewProdPrice(e.target.value)}
                  placeholder="Price (₹) *"
                  className="min-h-10 px-3 rounded-[10px] bg-light-surface border border-light-outline text-sm"
                />
                <input
                  type="number"
                  min="0"
                  value={newProdCost}
                  onChange={(e) => setNewProdCost(e.target.value)}
                  placeholder="Cost (₹, optional)"
                  className="min-h-10 px-3 rounded-[10px] bg-light-surface border border-light-outline text-sm"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={newProdDesc}
                  onChange={(e) => setNewProdDesc(e.target.value)}
                  placeholder="Short description (optional)"
                  className="flex-1 min-w-0 min-h-10 px-3 rounded-[10px] bg-light-surface border border-light-outline text-sm"
                />
                <button
                  type="button"
                  onClick={handleAddDraftProduct}
                  className="min-h-10 px-4 rounded-full bg-marigold text-on-marigold border-2 border-light-outline font-semibold text-xs inline-flex items-center justify-center gap-1 shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add item</span>
                </button>
              </div>
            </div>
          </section>

          {errorMsg && (
            <div
              role="alert"
              className="bg-chilli-soft text-on-chilli-soft rounded-[18px] border-2 border-light-outline px-4 py-3 text-sm font-semibold"
            >
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={isSaving}
            className="w-full min-h-13 px-6 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-base inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Saving your shop...</span>
              </>
            ) : (
              <>
                <Check className="w-5 h-5" strokeWidth={2.5} />
                <span>Save &amp; Launch My Shop</span>
              </>
            )}
          </button>
        </form>
      </main>
    </div>
  );
};
