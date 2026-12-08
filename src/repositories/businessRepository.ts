import type { CollectionReference, Firestore } from "firebase-admin/firestore";
import type { BusinessDoc } from "../types/domain";
import { ConflictError } from "../types/errors";
import { slugSchema } from "../types/schemas";
import {
  FirestoreOwnedRepository,
  InMemoryOwnedRepository,
  type ListOptions,
  type OwnedRepository,
} from "./baseRepository";
import { createEntityConverter } from "./converters";

export type BusinessCreatePayload = Omit<
  BusinessDoc,
  "id" | "ownerId" | "createdAt" | "updatedAt"
>;
export type BusinessUpdatePatch = Partial<BusinessCreatePayload>;

export interface BusinessRepository extends OwnedRepository<BusinessDoc> {
  assertOwnedBusiness(ownerId: string, businessId: string): Promise<BusinessDoc>;
  isSlugAvailable(slug: string, excludeBusinessId?: string): Promise<boolean>;
  findBySlug(slug: string): Promise<BusinessDoc | null>;
}

function assertValidSlug(slug: string): string {
  const parsed = slugSchema.safeParse(slug);
  if (!parsed.success) {
    throw new ConflictError("Business slug format is invalid.");
  }
  return parsed.data;
}

export class FirestoreBusinessRepository implements BusinessRepository {
  private readonly base: FirestoreOwnedRepository<BusinessDoc>;
  private readonly collection: CollectionReference<BusinessDoc>;

  constructor(db: Firestore) {
    const converter = createEntityConverter<BusinessDoc>();
    this.base = new FirestoreOwnedRepository<BusinessDoc>(db, "businesses", converter);
    this.collection = db.collection("businesses").withConverter(converter);
  }

  getById(ownerId: string, id: string): Promise<BusinessDoc> {
    return this.base.getById(ownerId, id);
  }

  assertOwnedBusiness(ownerId: string, businessId: string): Promise<BusinessDoc> {
    return this.base.getById(ownerId, businessId);
  }

  listByOwner(ownerId: string, options?: ListOptions): Promise<BusinessDoc[]> {
    return this.base.listByOwner(ownerId, options);
  }

  async findBySlug(slug: string): Promise<BusinessDoc | null> {
    const normalized = assertValidSlug(slug);
    const snap = await this.collection
      .where("slug", "==", normalized)
      .limit(1)
      .get();
    if (snap.empty) return null;
    return snap.docs[0]?.data() ?? null;
  }

  async isSlugAvailable(slug: string, excludeBusinessId?: string): Promise<boolean> {
    const existing = await this.findBySlug(slug);
    if (!existing) return true;
    return excludeBusinessId ? existing.id === excludeBusinessId : false;
  }

  async create(
    ownerId: string,
    payload: BusinessCreatePayload,
    customId?: string
  ): Promise<BusinessDoc> {
    const slug = assertValidSlug(payload.slug);
    const available = await this.isSlugAvailable(slug);
    if (!available) {
      throw new ConflictError("This shop web address (slug) is already taken.");
    }
    return this.base.create(ownerId, { ...payload, slug }, customId);
  }

  async update(
    ownerId: string,
    id: string,
    patch: BusinessUpdatePatch
  ): Promise<BusinessDoc> {
    if (patch.slug !== undefined) {
      const slug = assertValidSlug(patch.slug);
      const available = await this.isSlugAvailable(slug, id);
      if (!available) {
        throw new ConflictError("This shop web address (slug) is already taken.");
      }
      return this.base.update(ownerId, id, { ...patch, slug });
    }
    return this.base.update(ownerId, id, patch);
  }

  delete(ownerId: string, id: string): Promise<void> {
    return this.base.delete(ownerId, id);
  }
}

export class InMemoryBusinessRepository implements BusinessRepository {
  private readonly base = new InMemoryOwnedRepository<BusinessDoc>();
  private readonly slugIndex = new Map<string, string>(); // slug -> businessId

  getById(ownerId: string, id: string): Promise<BusinessDoc> {
    return this.base.getById(ownerId, id);
  }

  assertOwnedBusiness(ownerId: string, businessId: string): Promise<BusinessDoc> {
    return this.base.getById(ownerId, businessId);
  }

  listByOwner(ownerId: string, options?: ListOptions): Promise<BusinessDoc[]> {
    return this.base.listByOwner(ownerId, options);
  }

  async findBySlug(slug: string): Promise<BusinessDoc | null> {
    const normalized = assertValidSlug(slug);
    const id = this.slugIndex.get(normalized);
    if (!id) return null;
    // Internal lookup across owners solely for slug conflict checks
    const all = Array.from(this.allRecords.values());
    return all.find((b) => b.id === id) ?? null;
  }

  private readonly allRecords = new Map<string, BusinessDoc>();

  async isSlugAvailable(slug: string, excludeBusinessId?: string): Promise<boolean> {
    const normalized = assertValidSlug(slug);
    const ownerBusinessId = this.slugIndex.get(normalized);
    if (!ownerBusinessId) return true;
    return excludeBusinessId ? ownerBusinessId === excludeBusinessId : false;
  }

  async create(
    ownerId: string,
    payload: BusinessCreatePayload,
    customId?: string
  ): Promise<BusinessDoc> {
    const slug = assertValidSlug(payload.slug);
    if (!(await this.isSlugAvailable(slug))) {
      throw new ConflictError("This shop web address (slug) is already taken.");
    }
    const created = await this.base.create(ownerId, { ...payload, slug }, customId);
    this.slugIndex.set(slug, created.id);
    this.allRecords.set(created.id, structuredClone(created));
    return created;
  }

  async update(
    ownerId: string,
    id: string,
    patch: BusinessUpdatePatch
  ): Promise<BusinessDoc> {
    const existing = await this.base.getById(ownerId, id);
    let nextPatch = patch;
    if (patch.slug !== undefined) {
      const slug = assertValidSlug(patch.slug);
      if (!(await this.isSlugAvailable(slug, id))) {
        throw new ConflictError("This shop web address (slug) is already taken.");
      }
      nextPatch = { ...patch, slug };
    }
    const updated = await this.base.update(ownerId, id, nextPatch);
    if (existing.slug !== updated.slug) {
      this.slugIndex.delete(existing.slug);
      this.slugIndex.set(updated.slug, updated.id);
    }
    this.allRecords.set(updated.id, structuredClone(updated));
    return updated;
  }

  async delete(ownerId: string, id: string): Promise<void> {
    const existing = await this.base.getById(ownerId, id);
    await this.base.delete(ownerId, id);
    this.slugIndex.delete(existing.slug);
    this.allRecords.delete(id);
  }

  clear(): void {
    this.base.clear();
    this.slugIndex.clear();
    this.allRecords.clear();
  }
}
