import crypto from "crypto";
import type { CollectionReference, Firestore } from "firebase-admin/firestore";
import { REPOSITORY_LIMITS } from "../config/constants";
import { BadRequestError, ForbiddenError, NotFoundError } from "../types/errors";
import {
  assertValidDocumentId,
  assertValidOwnerId,
  type ListOptions,
  type OwnedDocument,
} from "./baseRepository";
import type { BusinessRepository } from "./businessRepository";
import { createEntityConverter } from "./converters";

export type SubcollectionCreatePayload<T extends OwnedDocument> = Omit<
  T,
  "id" | "ownerId" | "createdAt" | "updatedAt"
>;

export type SubcollectionUpdatePatch<T extends OwnedDocument> = Partial<
  SubcollectionCreatePayload<T>
>;

/**
 * Storage-agnostic repository for every subcollection under `businesses/{bid}/{subcollection}`.
 * Enforces double ownership checks:
 *   1. Parent business `businesses/{bid}` exists and belongs to `ownerId`.
 *   2. Child document `ownerId` matches `ownerId`.
 */
export interface BusinessSubcollectionRepository<T extends OwnedDocument> {
  getById(ownerId: string, businessId: string, docId: string): Promise<T>;
  list(ownerId: string, businessId: string, options?: ListOptions): Promise<T[]>;
  create(
    ownerId: string,
    businessId: string,
    payload: SubcollectionCreatePayload<T>,
    customId?: string
  ): Promise<T>;
  update(
    ownerId: string,
    businessId: string,
    docId: string,
    patch: SubcollectionUpdatePatch<T>
  ): Promise<T>;
  delete(ownerId: string, businessId: string, docId: string): Promise<void>;
}

function normalizeLimit(limit?: number): number {
  if (limit === undefined) return REPOSITORY_LIMITS.DEFAULT_LIST_LIMIT;
  if (!Number.isInteger(limit) || limit < 1) {
    throw new BadRequestError("limit must be a positive integer.");
  }
  return Math.min(limit, REPOSITORY_LIMITS.MAX_LIST_LIMIT);
}

function stripImmutableFields(patch: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(patch)) {
    if (key === "id" || key === "ownerId" || key === "createdAt") continue;
    if (value !== undefined) {
      clean[key] = value;
    }
  }
  return clean;
}

export class FirestoreBusinessSubcollectionRepository<T extends OwnedDocument>
  implements BusinessSubcollectionRepository<T>
{
  private readonly converter = createEntityConverter<T>();

  constructor(
    private readonly db: Firestore,
    private readonly businessRepo: BusinessRepository,
    private readonly subcollectionName: string
  ) {}

  private collectionFor(businessId: string): CollectionReference<T> {
    return this.db
      .collection("businesses")
      .doc(businessId)
      .collection(this.subcollectionName)
      .withConverter(this.converter);
  }

  async getById(ownerId: string, businessId: string, docId: string): Promise<T> {
    assertValidOwnerId(ownerId);
    assertValidDocumentId(businessId, "businessId");
    assertValidDocumentId(docId, "docId");

    await this.businessRepo.assertOwnedBusiness(ownerId, businessId);

    const snap = await this.collectionFor(businessId).doc(docId).get();
    if (!snap.exists) {
      throw new NotFoundError();
    }
    const data = snap.data();
    if (!data) {
      throw new NotFoundError();
    }
    if (data.ownerId !== ownerId) {
      throw new ForbiddenError();
    }
    return data;
  }

  async list(
    ownerId: string,
    businessId: string,
    options?: ListOptions
  ): Promise<T[]> {
    assertValidOwnerId(ownerId);
    assertValidDocumentId(businessId, "businessId");
    const limit = normalizeLimit(options?.limit);

    await this.businessRepo.assertOwnedBusiness(ownerId, businessId);

    const snap = await this.collectionFor(businessId)
      .where("ownerId", "==", ownerId)
      .limit(limit)
      .get();

    return snap.docs
      .map((doc) => doc.data())
      .filter((doc) => doc.ownerId === ownerId);
  }

  async create(
    ownerId: string,
    businessId: string,
    payload: SubcollectionCreatePayload<T>,
    customId?: string
  ): Promise<T> {
    assertValidOwnerId(ownerId);
    assertValidDocumentId(businessId, "businessId");
    await this.businessRepo.assertOwnedBusiness(ownerId, businessId);

    const id = customId ?? crypto.randomUUID().replace(/-/g, "");
    assertValidDocumentId(id, "docId");

    const now = new Date().toISOString();
    const record = {
      ...stripImmutableFields(payload as Record<string, unknown>),
      id,
      ownerId,
      createdAt: now,
      updatedAt: now,
    } as T;

    await this.collectionFor(businessId).doc(id).set(record);
    return record;
  }

  async update(
    ownerId: string,
    businessId: string,
    docId: string,
    patch: SubcollectionUpdatePatch<T>
  ): Promise<T> {
    const existing = await this.getById(ownerId, businessId, docId);
    const now = new Date().toISOString();
    const safePatch = stripImmutableFields(patch as Record<string, unknown>);

    const updated = {
      ...existing,
      ...safePatch,
      id: existing.id,
      ownerId: existing.ownerId,
      createdAt: existing.createdAt,
      updatedAt: now,
    } as T;

    await this.collectionFor(businessId).doc(docId).set(updated);
    return updated;
  }

  async delete(ownerId: string, businessId: string, docId: string): Promise<void> {
    await this.getById(ownerId, businessId, docId);
    await this.collectionFor(businessId).doc(docId).delete();
  }
}

export class InMemoryBusinessSubcollectionRepository<T extends OwnedDocument>
  implements BusinessSubcollectionRepository<T>
{
  // Map<businessId, Map<docId, T>>
  private readonly store = new Map<string, Map<string, T>>();

  constructor(private readonly businessRepo: BusinessRepository) {}

  private bucket(businessId: string): Map<string, T> {
    let map = this.store.get(businessId);
    if (!map) {
      map = new Map<string, T>();
      this.store.set(businessId, map);
    }
    return map;
  }

  async getById(ownerId: string, businessId: string, docId: string): Promise<T> {
    assertValidOwnerId(ownerId);
    assertValidDocumentId(businessId, "businessId");
    assertValidDocumentId(docId, "docId");

    await this.businessRepo.assertOwnedBusiness(ownerId, businessId);

    const record = this.bucket(businessId).get(docId);
    if (!record) {
      throw new NotFoundError();
    }
    if (record.ownerId !== ownerId) {
      throw new ForbiddenError();
    }
    return structuredClone(record);
  }

  async list(
    ownerId: string,
    businessId: string,
    options?: ListOptions
  ): Promise<T[]> {
    assertValidOwnerId(ownerId);
    assertValidDocumentId(businessId, "businessId");
    const limit = normalizeLimit(options?.limit);

    await this.businessRepo.assertOwnedBusiness(ownerId, businessId);

    const results: T[] = [];
    for (const record of this.bucket(businessId).values()) {
      if (record.ownerId === ownerId) {
        results.push(structuredClone(record));
        if (results.length >= limit) break;
      }
    }
    return results;
  }

  async create(
    ownerId: string,
    businessId: string,
    payload: SubcollectionCreatePayload<T>,
    customId?: string
  ): Promise<T> {
    assertValidOwnerId(ownerId);
    assertValidDocumentId(businessId, "businessId");
    await this.businessRepo.assertOwnedBusiness(ownerId, businessId);

    const id = customId ?? crypto.randomUUID().replace(/-/g, "");
    assertValidDocumentId(id, "docId");

    const now = new Date().toISOString();
    const record = {
      ...stripImmutableFields(payload as Record<string, unknown>),
      id,
      ownerId,
      createdAt: now,
      updatedAt: now,
    } as T;

    this.bucket(businessId).set(id, structuredClone(record));
    return structuredClone(record);
  }

  async update(
    ownerId: string,
    businessId: string,
    docId: string,
    patch: SubcollectionUpdatePatch<T>
  ): Promise<T> {
    const existing = await this.getById(ownerId, businessId, docId);
    const now = new Date().toISOString();
    const safePatch = stripImmutableFields(patch as Record<string, unknown>);

    const updated = {
      ...existing,
      ...safePatch,
      id: existing.id,
      ownerId: existing.ownerId,
      createdAt: existing.createdAt,
      updatedAt: now,
    } as T;

    this.bucket(businessId).set(docId, structuredClone(updated));
    return structuredClone(updated);
  }

  async delete(ownerId: string, businessId: string, docId: string): Promise<void> {
    await this.getById(ownerId, businessId, docId);
    this.bucket(businessId).delete(docId);
  }

  clear(): void {
    this.store.clear();
  }
}
