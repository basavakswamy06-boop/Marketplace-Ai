import type { CollectionReference, Firestore } from "firebase-admin/firestore";
import type { PublicShopSnapshot } from "../types/domain";
import { BadRequestError } from "../types/errors";
import { slugSchema } from "../types/schemas";
import { createPublicShopConverter } from "./converters";

export interface PublicShopRepository {
  getBySlug(slug: string): Promise<PublicShopSnapshot | null>;
  publishSnapshot(snapshot: PublicShopSnapshot): Promise<PublicShopSnapshot>;
  deleteBySlug(slug: string): Promise<void>;
}

function validateSlug(slug: string): string {
  const parsed = slugSchema.safeParse(slug);
  if (!parsed.success) {
    throw new BadRequestError("Invalid shop slug.");
  }
  return parsed.data;
}

/**
 * Server-written repository for `publicShops/{slug}`.
 * Public shop pages MUST read exclusively through this repository, never `businesses/{bid}`.
 */
export class FirestorePublicShopRepository implements PublicShopRepository {
  private readonly collection: CollectionReference<PublicShopSnapshot>;

  constructor(db: Firestore) {
    this.collection = db
      .collection("publicShops")
      .withConverter(createPublicShopConverter());
  }

  async getBySlug(slug: string): Promise<PublicShopSnapshot | null> {
    const clean = validateSlug(slug);
    const snap = await this.collection.doc(clean).get();
    return snap.exists ? (snap.data() ?? null) : null;
  }

  async publishSnapshot(snapshot: PublicShopSnapshot): Promise<PublicShopSnapshot> {
    const clean = validateSlug(snapshot.slug);
    const normalized: PublicShopSnapshot = { ...snapshot, slug: clean };
    await this.collection.doc(clean).set(normalized);
    return normalized;
  }

  async deleteBySlug(slug: string): Promise<void> {
    const clean = validateSlug(slug);
    await this.collection.doc(clean).delete();
  }
}

export class InMemoryPublicShopRepository implements PublicShopRepository {
  private readonly store = new Map<string, PublicShopSnapshot>();

  async getBySlug(slug: string): Promise<PublicShopSnapshot | null> {
    const clean = validateSlug(slug);
    const found = this.store.get(clean);
    return found ? structuredClone(found) : null;
  }

  async publishSnapshot(snapshot: PublicShopSnapshot): Promise<PublicShopSnapshot> {
    const clean = validateSlug(snapshot.slug);
    const normalized: PublicShopSnapshot = { ...snapshot, slug: clean };
    this.store.set(clean, structuredClone(normalized));
    return structuredClone(normalized);
  }

  async deleteBySlug(slug: string): Promise<void> {
    const clean = validateSlug(slug);
    this.store.delete(clean);
  }

  clear(): void {
    this.store.clear();
  }
}
