import { resolveEffectivePack } from "../packs/registry";
import {
  buildPublicShopSnapshot,
  type BusinessCreatePayload,
  type BusinessUpdatePatch,
  type DomainRepositories,
} from "../repositories";
import type {
  BusinessDoc,
  ProductDoc,
  PublicShopSnapshot,
} from "../types/domain";
import { NotFoundError } from "../types/errors";

export interface CreateBusinessOptions {
  seedSampleProducts?: boolean;
}

/**
 * Manages business onboarding, profile updates, pack-driven seeding,
 * and automatic synchronization of sanitised `publicShops/{slug}` snapshots.
 */
export class BusinessService {
  constructor(private readonly repos: DomainRepositories) {}

  async listForOwner(ownerId: string): Promise<BusinessDoc[]> {
    return this.repos.businesses.listByOwner(ownerId);
  }

  async getForOwner(ownerId: string, businessId: string): Promise<BusinessDoc> {
    return this.repos.businesses.getById(ownerId, businessId);
  }

  async createBusiness(
    ownerId: string,
    payload: BusinessCreatePayload,
    options: CreateBusinessOptions = {}
  ): Promise<{
    business: BusinessDoc;
    seededProducts: ProductDoc[];
    publicShop: PublicShopSnapshot;
  }> {
    const pack = resolveEffectivePack({
      packId: payload.packId,
      customPack: payload.customPack,
    });

    const normalizedPayload: BusinessCreatePayload = {
      ...payload,
      tone: payload.tone || pack.toneDefaults.primary,
      channels:
        payload.channels.length > 0 ? payload.channels : [...pack.defaultChannels],
      minMarginPercent:
        payload.minMarginPercent > 0
          ? payload.minMarginPercent
          : pack.defaultMinMarginPercent,
    };

    const business = await this.repos.businesses.create(ownerId, normalizedPayload);

    const seededProducts: ProductDoc[] = [];
    if (options.seedSampleProducts !== false) {
      for (const sample of pack.sampleProducts) {
        const created = await this.repos.products.create(ownerId, business.id, {
          name: sample.name,
          category: sample.category,
          price: sample.price,
          costPrice: sample.costPrice,
          description: sample.description,
          iconKey: sample.iconKey,
          isBestSeller: sample.isBestSeller,
          soldOut: false,
          active: true,
        });
        seededProducts.push(created);
      }
    }

    const publicShop = await this.syncPublicShop(ownerId, business.id, business, seededProducts);
    return { business, seededProducts, publicShop };
  }

  async updateBusiness(
    ownerId: string,
    businessId: string,
    patch: BusinessUpdatePatch
  ): Promise<{ business: BusinessDoc; publicShop: PublicShopSnapshot }> {
    const previous = await this.repos.businesses.getById(ownerId, businessId);
    const updated = await this.repos.businesses.update(ownerId, businessId, patch);

    if (previous.slug !== updated.slug) {
      await this.repos.publicShops.deleteBySlug(previous.slug);
    }

    const publicShop = await this.syncPublicShop(ownerId, businessId, updated);
    return { business: updated, publicShop };
  }

  async deleteBusiness(ownerId: string, businessId: string): Promise<void> {
    const existing = await this.repos.businesses.getById(ownerId, businessId);
    await this.repos.businesses.delete(ownerId, businessId);
    await this.repos.publicShops.deleteBySlug(existing.slug);
  }

  async syncPublicShop(
    ownerId: string,
    businessId: string,
    knownBusiness?: BusinessDoc,
    knownProducts?: ProductDoc[]
  ): Promise<PublicShopSnapshot> {
    const business =
      knownBusiness ?? (await this.repos.businesses.getById(ownerId, businessId));
    const products =
      knownProducts ?? (await this.repos.products.list(ownerId, businessId));
    const snapshot = buildPublicShopSnapshot(business, products);
    return this.repos.publicShops.publishSnapshot(snapshot);
  }

  /**
   * Public unauthenticated lookup reading EXCLUSIVELY from `publicShops/{slug}`.
   */
  async getPublicShopBySlug(slug: string): Promise<PublicShopSnapshot> {
    const shop = await this.repos.publicShops.getBySlug(slug);
    if (!shop) {
      throw new NotFoundError("Shop page not found.");
    }
    return shop;
  }
}
