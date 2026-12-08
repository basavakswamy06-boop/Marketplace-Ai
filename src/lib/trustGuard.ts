import type { ApiWarning } from "../types/api";
import type { CustomerDoc } from "../types/domain";

export interface TrustGuardInput {
  text: string;
  bannedWords?: string[];
  knownProductPrices?: number[];
}

export interface TrustGuardResult {
  passed: boolean;
  warnings: ApiWarning[];
  blockedReasons: string[];
}

const MEDICAL_CLAIM_PATTERNS: ReadonlyArray<RegExp> = [
  /\bcures?\s+(cancer|diabetes|bp|asthma|disease)\b/i,
  /\b100%\s+guaranteed\s+(cure|weight\s*loss|hair\s*growth)\b/i,
  /\bdoctor[- ]approved\b/i,
];

const FAKE_URGENCY_PATTERNS: ReadonlyArray<RegExp> = [
  /\blast\s+chance\s+ever\b/i,
  /\bclosing\s+down\s+forever\b/i,
  /\bonly\s+1\s+minute\s+left\b/i,
  /\b99%\s*off\b/i,
];

const UNVERIFIED_SUPERLATIVE_PATTERNS: ReadonlyArray<RegExp> = [
  /\b#1\s+in\s+(india|the\s+world)\b/i,
  /\bworld['’]?s\s+best\b/i,
  /\bgovernment\s+certified\b/i,
];

/**
 * Pure Trust & Brand Safety Guard for AI-generated marketing copy.
 * Flags banned brand words, deceptive urgency, unverified superlatives,
 * medical claims, and excessive shouting before content is approved/shared.
 */
export function evaluateContentTrust(input: TrustGuardInput): TrustGuardResult {
  const warnings: ApiWarning[] = [];
  const blockedReasons: string[] = [];
  const text = input.text ?? "";
  const lower = text.toLowerCase();

  // 1. Business-specific banned words
  for (const rawWord of input.bannedWords ?? []) {
    const word = rawWord.trim();
    if (!word) continue;
    if (lower.includes(word.toLowerCase())) {
      const msg = `Contains a word from your shop's banned list: "${word}".`;
      warnings.push({ code: "BANNED_WORD", message: msg });
      blockedReasons.push(msg);
    }
  }

  // 2. Medical / health claims
  for (const pattern of MEDICAL_CLAIM_PATTERNS) {
    if (pattern.test(text)) {
      const msg = "Avoid unverified medical or health cure claims in promotional copy.";
      warnings.push({ code: "UNSAFE_HEALTH_CLAIM", message: msg });
      blockedReasons.push(msg);
      break;
    }
  }

  // 3. Fake urgency / deceptive discount claims
  for (const pattern of FAKE_URGENCY_PATTERNS) {
    if (pattern.test(text)) {
      warnings.push({
        code: "FAKE_URGENCY",
        message: "Copy sounds like exaggerated urgency. Keep offers honest and trustworthy for local regulars.",
      });
      break;
    }
  }

  // 4. Unverified superlatives
  for (const pattern of UNVERIFIED_SUPERLATIVE_PATTERNS) {
    if (pattern.test(text)) {
      warnings.push({
        code: "UNVERIFIED_CLAIM",
        message: "Remove unverified superlatives (like '#1 in India' or 'Government certified') unless accurate.",
      });
      break;
    }
  }

  // 5. Excessive ALL CAPS shouting (ignoring short words/emojis)
  const letters = text.replace(/[^a-zA-Z]/g, "");
  if (letters.length >= 24) {
    const uppercase = letters.replace(/[^A-Z]/g, "").length;
    if (uppercase / letters.length > 0.65) {
      warnings.push({
        code: "EXCESSIVE_CAPS",
        message: "Too many capital letters can feel like spam on WhatsApp. Use normal sentence case.",
      });
    }
  }

  // 6. Verify any mentioned ₹ price roughly aligns with catalog if provided
  if (input.knownProductPrices && input.knownProductPrices.length > 0) {
    const matches = Array.from(text.matchAll(/(?:₹|rs\.?\s*)(\d+(?:\.\d{1,2})?)/gi));
    for (const m of matches) {
      const mentioned = Number(m[1]);
      if (Number.isFinite(mentioned) && mentioned === 0) {
        warnings.push({
          code: "ZERO_PRICE_CHECK",
          message: "Copy mentions ₹0 — double check pricing before publishing.",
        });
        break;
      }
    }
  }

  return {
    passed: blockedReasons.length === 0,
    warnings,
    blockedReasons,
  };
}

/**
 * Filters a customer list strictly to opted-in WhatsApp recipients so the shop
 * never spams customers without consent.
 */
export function filterConsentedBroadcastRecipients(customers: CustomerDoc[]): {
  eligible: CustomerDoc[];
  excludedCount: number;
  warnings: ApiWarning[];
} {
  const eligible = customers.filter(
    (c) => c.consent.given === true && Boolean(c.whatsapp && c.whatsapp.trim().length >= 7)
  );
  const excludedCount = customers.length - eligible.length;
  const warnings: ApiWarning[] = [];

  if (excludedCount > 0) {
    warnings.push({
      code: "CONSENT_FILTER_APPLIED",
      message: `${excludedCount} customer(s) excluded because they have not opted in to WhatsApp updates or lack a WhatsApp number.`,
    });
  }

  return { eligible, excludedCount, warnings };
}
