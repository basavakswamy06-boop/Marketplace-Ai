import type {
  BusinessDoc,
  ProductDoc,
  PublicShopProduct,
  PublicShopSnapshot,
} from "../types/domain";

/**
 * Projects private BusinessDoc + ProductDoc[] into a strictly sanitised
 * PublicShopSnapshot suitable for writing to `publicShops/{slug}`.
 *
 * Security invariants:
 * - NEVER emits ownerId, costPrice, monthlyBudget, minMarginPercent,
 *   bannedWords, preferredPhrases, goal, customPack, or inactive products.
 * - Strictly respects business.publicFields visibility toggles.
 */
export function buildPublicShopSnapshot(
  business: BusinessDoc,
  products: ProductDoc[],
  now: Date = new Date()
): PublicShopSnapshot {
  const pf = business.publicFields;

  const publicProducts: PublicShopProduct[] = products
    .filter((p) => p.active === true)
    .map((p) => {
      const item: PublicShopProduct = {
        id: p.id,
        name: p.name,
        category: p.category,
        description: p.description,
        iconKey: p.iconKey,
        isBestSeller: p.isBestSeller,
        soldOut: p.soldOut,
      };
      if (pf.showPrices) {
        item.price = p.price;
      }
      if (p.imageUrl) {
        item.imageUrl = p.imageUrl;
      }
      return item;
    });

  const snapshot: PublicShopSnapshot = {
    slug: business.slug,
    name: business.name,
    type: business.type,
    packId: business.packId,
    isOpen: business.isOpen,
    primaryColor: business.brand.primaryColor,
    products: publicProducts,
    updatedAt: now.toISOString(),
  };

  if (pf.showArea && business.area) {
    snapshot.area = business.area;
  }
  if (pf.showCity && business.city) {
    snapshot.city = business.city;
  }
  if (pf.showDescription && business.description) {
    snapshot.description = business.description;
  }
  if (pf.showHours && Object.keys(business.hours).length > 0) {
    snapshot.hours = structuredClone(business.hours);
  }
  if (pf.showSpecialToday && business.specialToday) {
    snapshot.specialToday = business.specialToday;
  }
  if (pf.showWhatsapp && business.whatsappNumber) {
    snapshot.whatsappNumber = business.whatsappNumber;
  }
  if (pf.showLogo && business.brand.logoUrl) {
    snapshot.logoUrl = business.brand.logoUrl;
  }

  return snapshot;
}
