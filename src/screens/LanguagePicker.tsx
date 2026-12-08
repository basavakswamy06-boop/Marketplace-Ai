import React, { useState } from "react";
import { ArrowRight, ChevronDown, ChevronUp, Languages, Plus, Volume2 } from "lucide-react";
import { useApp } from "../context/AppContext";
import { LANGUAGE_LABELS } from "../data/sampleData";
import type { LanguageCode } from "../types";

const PRIMARY_LANGS: Array<{
  code: LanguageCode;
  nativeName: string;
  englishName: string;
  glyph: string;
  glyphBg: string;
  hearLabel: string;
  speechLang: string;
}> = [
  {
    code: "English",
    nativeName: "English",
    englishName: "English",
    glyph: "A",
    glyphBg: "bg-light-surface",
    hearLabel: "Hear",
    speechLang: "en-IN",
  },
  {
    code: "Hindi",
    nativeName: "हिंदी",
    englishName: "Hindi",
    glyph: "अ",
    glyphBg: "bg-sky",
    hearLabel: "सुनें",
    speechLang: "hi-IN",
  },
  {
    code: "Kannada",
    nativeName: "ಕನ್ನಡ",
    englishName: "Kannada",
    glyph: "ಕ",
    glyphBg: "bg-leaf-soft text-on-leaf-soft",
    hearLabel: "ಕೇಳಿ",
    speechLang: "kn-IN",
  },
];

const MORE_LANGS: Array<{
  code: LanguageCode;
  nativeName: string;
  englishName: string;
  glyph: string;
  speechLang: string;
}> = [
  { code: "Tamil", nativeName: "தமிழ்", englishName: "Tamil", glyph: "த", speechLang: "ta-IN" },
  { code: "Telugu", nativeName: "తెలుగు", englishName: "Telugu", glyph: "తె", speechLang: "te-IN" },
  { code: "Marathi", nativeName: "मराठी", englishName: "Marathi", glyph: "म", speechLang: "mr-IN" },
  { code: "Bengali", nativeName: "বাংলা", englishName: "Bengali", glyph: "ব", speechLang: "bn-IN" },
];

export const LanguagePicker: React.FC = () => {
  const { language, setLanguage, navigate, showToast } = useApp();
  const [showMore, setShowMore] = useState(
    MORE_LANGS.some((l) => l.code === language)
  );
  const [speakingLang, setSpeakingLang] = useState<string | null>(null);

  const speakGreeting = (code: LanguageCode, speechLang: string) => {
    setSpeakingLang(code);
    const phrase =
      LANGUAGE_LABELS[code]?.spokenGreeting ??
      "Welcome to MarketMate AI!";
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(phrase);
        utter.lang = speechLang;
        utter.onend = () => setSpeakingLang(null);
        utter.onerror = () => setSpeakingLang(null);
        window.speechSynthesis.speak(utter);
      } catch {
        setSpeakingLang(null);
      }
    }
    showToast(`Playing voice greeting in ${code}`);
    setTimeout(() => setSpeakingLang(null), 2200);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 max-w-md md:max-w-xl mx-auto w-full px-5 py-8 flex flex-col justify-between gap-6">
        <header className="space-y-2 text-center">
          <div className="w-16 h-16 mx-auto rounded-full bg-marigold border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] flex items-center justify-center">
            <Languages className="w-8 h-8 text-on-marigold" strokeWidth={2} />
          </div>
          <h1 className="font-display text-[32px] leading-[38px] font-bold">
            Choose your language
          </h1>
          <p className="text-base text-light-on-surface-secondary">
            Tap the speaker to hear it aloud.
          </p>
        </header>

        <section className="grid grid-cols-1 gap-4">
          {PRIMARY_LANGS.map((item) => {
            const isSelected = language === item.code;
            return (
              <div
                key={item.code}
                className={`rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-4 flex items-center justify-between gap-3 transition-colors ${
                  isSelected ? "bg-peach" : "bg-light-surface"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setLanguage(item.code)}
                  className="flex-1 min-h-12 flex items-center gap-3 text-left cursor-pointer"
                >
                  <span
                    className={`w-12 h-12 rounded-full border-2 border-light-outline flex items-center justify-center font-display text-lg font-bold shrink-0 ${item.glyphBg}`}
                  >
                    {item.glyph}
                  </span>
                  <div>
                    <span className="font-display text-2xl font-bold block">
                      {item.nativeName}
                    </span>
                    <span className="text-sm font-semibold text-light-on-surface-secondary">
                      {isSelected ? "Selected" : item.englishName}
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => speakGreeting(item.code, item.speechLang)}
                  aria-label={`Listen to ${item.englishName}`}
                  className={`min-h-12 min-w-12 px-4 rounded-full border-2 border-light-outline flex items-center gap-1.5 font-semibold text-sm cursor-pointer shrink-0 ${
                    speakingLang === item.code
                      ? "bg-marigold text-on-marigold"
                      : isSelected
                        ? "bg-light-surface"
                        : "bg-light-background"
                  }`}
                >
                  <Volume2 className="w-6 h-6" strokeWidth={2} />
                  <span>{item.hearLabel}</span>
                </button>
              </div>
            );
          })}

          {/* More Languages Accordion */}
          <div className="bg-sky rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowMore((prev) => !prev)}
              className="w-full p-4 min-h-16 flex items-center justify-between text-left cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="w-12 h-12 rounded-full bg-light-surface border-2 border-light-outline flex items-center justify-center shrink-0">
                  <Plus className="w-6 h-6" strokeWidth={2} />
                </span>
                <div>
                  <span className="font-display text-2xl font-bold block">
                    More languages
                  </span>
                  <span className="text-sm font-semibold text-light-on-surface-secondary">
                    தமிழ், తెలుగు, मराठी, বাংলা
                  </span>
                </div>
              </div>
              {showMore ? (
                <ChevronUp className="w-6 h-6 shrink-0" strokeWidth={2} />
              ) : (
                <ChevronDown className="w-6 h-6 shrink-0" strokeWidth={2} />
              )}
            </button>

            {showMore && (
              <div className="px-4 pb-4 grid grid-cols-2 gap-2.5">
                {MORE_LANGS.map((lang) => {
                  const isSelected = language === lang.code;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => {
                        setLanguage(lang.code);
                        speakGreeting(lang.code, lang.speechLang);
                      }}
                      className={`min-h-12 p-3 rounded-[18px] border-2 border-light-outline flex items-center gap-2.5 text-left cursor-pointer ${
                        isSelected ? "bg-marigold text-on-marigold" : "bg-light-surface"
                      }`}
                    >
                      <span className="w-9 h-9 rounded-full bg-peach border border-light-outline flex items-center justify-center font-display font-bold shrink-0">
                        {lang.glyph}
                      </span>
                      <div className="min-w-0">
                        <span className="font-display font-bold block text-base truncate">
                          {lang.nativeName}
                        </span>
                        <span className="text-xs font-semibold text-light-on-surface-secondary">
                          {isSelected ? "Selected" : lang.englishName}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        <button
          type="button"
          onClick={() => navigate("business-type")}
          className="w-full min-h-14 py-3.5 px-6 rounded-full bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_5px_0_#1B1F4B] font-semibold text-base flex items-center justify-center gap-2 hover:brightness-95 active:translate-y-0.5 transition-all cursor-pointer"
        >
          <span>Continue</span>
          <ArrowRight className="w-5 h-5" strokeWidth={2} />
        </button>
      </main>
    </div>
  );
};
