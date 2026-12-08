import React, { useState } from "react";
import { Check, Copy, ExternalLink, MessageCircle, X } from "lucide-react";

interface WhatsAppSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  message: string;
  recipientPhone?: string;
  onShared?: () => void;
}

export const WhatsAppSheet: React.FC<WhatsAppSheetProps> = ({
  isOpen,
  onClose,
  title,
  message,
  recipientPhone,
  onShared,
}) => {
  const [text, setText] = useState(message);
  const [copied, setCopied] = useState(false);

  React.useEffect(() => {
    setText(message);
    setCopied(false);
  }, [message, isOpen]);

  if (!isOpen) return null;

  const cleanPhone = recipientPhone ? recipientPhone.replace(/\D/g, "") : "";
  const waHref = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(true);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-[#1B1F4B]/45 z-50 flex items-end sm:items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="max-w-md w-full bg-light-surface rounded-[32px] border-2 border-light-outline shadow-[0_6px_0_#1B1F4B] p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-9 h-9 rounded-full bg-leaf-soft text-on-leaf-soft border-2 border-light-outline flex items-center justify-center">
              <MessageCircle className="w-5 h-5" strokeWidth={2} />
            </span>
            <h2 className="font-display text-2xl font-bold">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-11 min-w-11 rounded-full bg-light-background border-2 border-light-outline flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={2} />
          </button>
        </div>

        <textarea
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full p-3.5 rounded-[18px] bg-light-background border-2 border-light-outline text-base text-light-on-background focus:outline-none focus:ring-4 focus:ring-marigold/40"
        />

        <div className="flex gap-3">
          <button
            type="button"
            onClick={handleCopy}
            className="min-h-12 px-4 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-base inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-5 h-5 text-leaf" strokeWidth={2.5} />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-5 h-5" strokeWidth={2} />
                <span>Copy</span>
              </>
            )}
          </button>

          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              onShared?.();
              onClose();
            }}
            className="flex-1 min-h-12 px-5 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-base inline-flex items-center justify-center gap-2"
          >
            <span>Open WhatsApp</span>
            <ExternalLink className="w-4 h-4" strokeWidth={2} />
          </a>
        </div>
      </div>
    </div>
  );
};
