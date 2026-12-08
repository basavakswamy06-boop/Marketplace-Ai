import {
  BUSINESS_PACK_IDS,
  type BusinessDoc,
  type BusinessModuleKey,
  type BusinessPack,
  type BusinessPackId,
} from "../types/domain";
import { NotFoundError } from "../types/errors";
import { BUSINESS_PACKS } from "./definitions";

export function isValidBusinessPackId(value: string): value is BusinessPackId {
  return (BUSINESS_PACK_IDS as readonly string[]).includes(value);
}

/**
 * Returns the static pack definition for a known business pack ID.
 */
export function getBusinessPack(packId: BusinessPackId): BusinessPack {
  const pack = BUSINESS_PACKS[packId];
  if (!pack) {
    throw new NotFoundError(`Unknown business pack: ${packId}`);
  }
  return pack;
}

/**
 * Lists all available business packs in canonical picker order.
 */
export function listBusinessPacks(): BusinessPack[] {
  return BUSINESS_PACK_IDS.map((id) => BUSINESS_PACKS[id]);
}

/**
 * Resolves the effective BusinessPack for a given BusinessDoc.
 * If packId === "other" and the owner has confirmed a custom AI-generated pack draft,
 * its labels, products, offers, posting times, festivals, voice commands, channels,
 * tone defaults, and emphasised modules transparently power all downstream features.
 *
 * Downstream services (onboarding, content, campaigns, offers) MUST call this helper
 * instead of hardcoding any business-type checks.
 */
export function resolveEffectivePack(
  business: Pick<BusinessDoc, "packId" | "customPack">
): BusinessPack {
  const basePack = getBusinessPack(business.packId);
  if (business.packId !== "other" || !business.customPack) {
    return basePack;
  }

  const custom = business.customPack;
  return {
    id: "other",
    requiresCustomGeneration: false,
    labels: custom.labels,
    defaultCategories: custom.defaultCategories,
    defaultMinMarginPercent: custom.defaultMinMarginPercent,
    sampleProducts: custom.sampleProducts,
    suggestedOfferTypes: custom.suggestedOfferTypes,
    bestPostingTimes: custom.bestPostingTimes,
    relevantFestivals: custom.relevantFestivals,
    exampleVoiceCommands: custom.exampleVoiceCommands,
    defaultChannels: custom.defaultChannels,
    toneDefaults: custom.toneDefaults,
    emphasisedModules: custom.emphasisedModules,
  };
}

export function hasEmphasisedModule(
  pack: BusinessPack,
  moduleKey: BusinessModuleKey
): boolean {
  return pack.emphasisedModules.includes(moduleKey);
}
