import crypto from "crypto";
import type {
  CollectionReference,
  DocumentData,
  Firestore,
  FirestoreDataConverter,
  QueryDocumentSnapshot,
} from "firebase-admin/firestore";
import { ID_PATTERN, REPOSITORY_LIMITS } from "../config/constants";
import { BadRequestError, ForbiddenError, NotFoundError } from "../types/errors";

export interface OwnedDocument {
  id: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface ListOptions {
  limit?: number;
}

/**
 * Storage-agnostic persistence adapter for owner-scoped documents.
 * Implemented by FirestoreOwnedRepository (production) and InMemoryOwnedRepository (unit tests).
 */
export interface OwnedRepository<T extends OwnedDocument> {
  getById(ownerId: string, id: string): Promise<T>;
  listByOwner(ownerId: string, options?: ListOptions): Promise<T[]>;
  create(
    ownerId: string,
    payload: Omit<T, "id" | "ownerId" | "createdAt" | "updatedAt">,
    customId?: string
  ): Promise<T>;
  update(
    ownerId: string,
    id: string,
    patch: Partial<Omit<T, "id" | "ownerId" | "createdAt" | "updatedAt">>
  ): Promise<T>;
  delete(ownerId: string, id: string): Promise<void>;
}

export function assertValidDocumentId(id: string, label = "id"): void {
  if (!ID_PATTERN.test(id)) {
    throw new BadRequestError(`Invalid ${label} format.`);
  }
}

export function assertValidOwnerId(ownerId: string): void {
  if (!ownerId || !ID_PATTERN.test(ownerId)) {
    throw new ForbiddenError("Invalid owner identity.");
  }
}

function normalizeLimit(limit?: number): number {
  if (limit === undefined) return REPOSITORY_LIMITS.DEFAULT_LIST_LIMIT;
  if (!Number.isInteger(limit) || limit < 1) {
    throw new BadRequestError("limit must be a positive integer.");
  }
  return Math.min(limit, REPOSITORY_LIMITS.MAX_LIST_LIMIT);
}

/**
 * Strips immutable system fields from update payloads so callers can never tamper with
 * ownerId, id, or createdAt even if untrusted keys slip through.
 */
function stripImmutableFields<T extends Record<string, unknown>>(
  patch: T
): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(patch)) {
    if (key === "id" || key === "ownerId" || key === "createdAt") continue;
    if (value !== undefined) {
      clean[key] = value;
    }
  }
  return clean;
}

/**
 * Typed Firestore repository enforcing strict ownerId checks on every read and write.
 * Because the Firebase Admin SDK bypasses Firestore security rules, this layer is
 * the mandatory server-side authorization boundary.
 */
export class FirestoreOwnedRepository<T extends OwnedDocument>
  implements OwnedRepository<T>
{
  private readonly collection: CollectionReference<T>;

  constructor(
    db: Firestore,
    collectionPath: string,
    converter?: FirestoreDataConverter<T>
  ) {
    const base = db.collection(collectionPath);
    this.collection = base.withConverter(
      converter ?? FirestoreOwnedRepository.defaultConverter<T>()
    );
  }

  private static defaultConverter<U extends OwnedDocument>(): FirestoreDataConverter<U> {
    return {
      toFirestore(model: U): DocumentData {
        const { id: _id, ...rest } = model;
        return rest;
      },
      fromFirestore(snapshot: QueryDocumentSnapshot): U {
        return {
          ...(snapshot.data() as Omit<U, "id">),
          id: snapshot.id,
        } as U;
      },
    };
  }

  async getById(ownerId: string, id: string): Promise<T> {
    assertValidOwnerId(ownerId);
    assertValidDocumentId(id);

    const snap = await this.collection.doc(id).get();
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

  async listByOwner(ownerId: string, options?: ListOptions): Promise<T[]> {
    assertValidOwnerId(ownerId);
    const limit = normalizeLimit(options?.limit);

    const snap = await this.collection
      .where("ownerId", "==", ownerId)
      .limit(limit)
      .get();

    return snap.docs
      .map((doc) => doc.data())
      .filter((doc) => doc.ownerId === ownerId);
  }

  async create(
    ownerId: string,
    payload: Omit<T, "id" | "ownerId" | "createdAt" | "updatedAt">,
    customId?: string
  ): Promise<T> {
    assertValidOwnerId(ownerId);
    const id = customId ?? crypto.randomUUID().replace(/-/g, "");
    assertValidDocumentId(id);

    const now = new Date().toISOString();
    const record = {
      ...stripImmutableFields(payload as Record<string, unknown>),
      id,
      ownerId,
      createdAt: now,
      updatedAt: now,
    } as T;

    await this.collection.doc(id).set(record);
    return record;
  }

  async update(
    ownerId: string,
    id: string,
    patch: Partial<Omit<T, "id" | "ownerId" | "createdAt" | "updatedAt">>
  ): Promise<T> {
    const existing = await this.getById(ownerId, id);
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

    await this.collection.doc(id).set(updated);
    return updated;
  }

  async delete(ownerId: string, id: string): Promise<void> {
    await this.getById(ownerId, id);
    await this.collection.doc(id).delete();
  }
}

/**
 * In-memory implementation sharing identical ownerId isolation semantics for fast,
 * deterministic unit tests without requiring external credentials.
 */
export class InMemoryOwnedRepository<T extends OwnedDocument>
  implements OwnedRepository<T>
{
  private readonly store = new Map<string, T>();

  async getById(ownerId: string, id: string): Promise<T> {
    assertValidOwnerId(ownerId);
    assertValidDocumentId(id);

    const record = this.store.get(id);
    if (!record) {
      throw new NotFoundError();
    }
    if (record.ownerId !== ownerId) {
      throw new ForbiddenError();
    }
    return structuredClone(record);
  }

  async listByOwner(ownerId: string, options?: ListOptions): Promise<T[]> {
    assertValidOwnerId(ownerId);
    const limit = normalizeLimit(options?.limit);

    const results: T[] = [];
    for (const record of this.store.values()) {
      if (record.ownerId === ownerId) {
        results.push(structuredClone(record));
        if (results.length >= limit) break;
      }
    }
    return results;
  }

  async create(
    ownerId: string,
    payload: Omit<T, "id" | "ownerId" | "createdAt" | "updatedAt">,
    customId?: string
  ): Promise<T> {
    assertValidOwnerId(ownerId);
    const id = customId ?? crypto.randomUUID().replace(/-/g, "");
    assertValidDocumentId(id);

    const now = new Date().toISOString();
    const record = {
      ...stripImmutableFields(payload as Record<string, unknown>),
      id,
      ownerId,
      createdAt: now,
      updatedAt: now,
    } as T;

    this.store.set(id, structuredClone(record));
    return structuredClone(record);
  }

  async update(
    ownerId: string,
    id: string,
    patch: Partial<Omit<T, "id" | "ownerId" | "createdAt" | "updatedAt">>
  ): Promise<T> {
    const existing = await this.getById(ownerId, id);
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

    this.store.set(id, structuredClone(updated));
    return structuredClone(updated);
  }

  async delete(ownerId: string, id: string): Promise<void> {
    await this.getById(ownerId, id);
    this.store.delete(id);
  }

  clear(): void {
    this.store.clear();
  }
}
