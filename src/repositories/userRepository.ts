import type { CollectionReference, Firestore } from "firebase-admin/firestore";
import type { PlanTier, UserDoc } from "../types/domain";
import { NotFoundError } from "../types/errors";
import { assertValidOwnerId } from "./baseRepository";
import { createEntityConverter } from "./converters";

export type UserProfilePatch = Partial<
  Pick<
    UserDoc,
    "displayName" | "phone" | "language" | "onboardingDone" | "simpleMode" | "textScale"
  >
>;

export interface UserRepository {
  getByUid(uid: string): Promise<UserDoc | null>;
  ensureUser(
    uid: string,
    defaults: Pick<UserDoc, "displayName" | "language"> & { phone?: string }
  ): Promise<UserDoc>;
  updateProfile(uid: string, patch: UserProfilePatch): Promise<UserDoc>;
  setPlanServerOnly(uid: string, plan: PlanTier): Promise<UserDoc>;
}

function sanitizeUserPatch(patch: UserProfilePatch): UserProfilePatch {
  const allowedKeys: ReadonlyArray<keyof UserProfilePatch> = [
    "displayName",
    "phone",
    "language",
    "onboardingDone",
    "simpleMode",
    "textScale",
  ];
  const clean: Record<string, unknown> = {};
  for (const key of allowedKeys) {
    const val = (patch as Record<string, unknown>)[key];
    if (val !== undefined) {
      clean[key] = val;
    }
  }
  return clean as UserProfilePatch;
}

export class FirestoreUserRepository implements UserRepository {
  private readonly collection: CollectionReference<UserDoc>;

  constructor(db: Firestore) {
    this.collection = db
      .collection("users")
      .withConverter(createEntityConverter<UserDoc>());
  }

  async getByUid(uid: string): Promise<UserDoc | null> {
    assertValidOwnerId(uid);
    const snap = await this.collection.doc(uid).get();
    return snap.exists ? (snap.data() ?? null) : null;
  }

  async ensureUser(
    uid: string,
    defaults: Pick<UserDoc, "displayName" | "language"> & { phone?: string }
  ): Promise<UserDoc> {
    assertValidOwnerId(uid);
    const existing = await this.getByUid(uid);
    if (existing) return existing;

    const now = new Date().toISOString();
    const doc: UserDoc = {
      id: uid,
      displayName: defaults.displayName,
      phone: defaults.phone,
      language: defaults.language,
      onboardingDone: false,
      plan: "free",
      simpleMode: false,
      textScale: 1,
      createdAt: now,
      updatedAt: now,
    };
    await this.collection.doc(uid).set(doc);
    return doc;
  }

  async updateProfile(uid: string, patch: UserProfilePatch): Promise<UserDoc> {
    assertValidOwnerId(uid);
    const existing = await this.getByUid(uid);
    if (!existing) {
      throw new NotFoundError("User profile not found.");
    }
    const safePatch = sanitizeUserPatch(patch);
    const updated: UserDoc = {
      ...existing,
      ...safePatch,
      id: existing.id,
      plan: existing.plan,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };
    await this.collection.doc(uid).set(updated);
    return updated;
  }

  async setPlanServerOnly(uid: string, plan: PlanTier): Promise<UserDoc> {
    assertValidOwnerId(uid);
    const existing = await this.getByUid(uid);
    if (!existing) {
      throw new NotFoundError("User profile not found.");
    }
    const updated: UserDoc = {
      ...existing,
      plan,
      updatedAt: new Date().toISOString(),
    };
    await this.collection.doc(uid).set(updated);
    return updated;
  }
}

export class InMemoryUserRepository implements UserRepository {
  private readonly store = new Map<string, UserDoc>();

  async getByUid(uid: string): Promise<UserDoc | null> {
    assertValidOwnerId(uid);
    const found = this.store.get(uid);
    return found ? structuredClone(found) : null;
  }

  async ensureUser(
    uid: string,
    defaults: Pick<UserDoc, "displayName" | "language"> & { phone?: string }
  ): Promise<UserDoc> {
    assertValidOwnerId(uid);
    const existing = this.store.get(uid);
    if (existing) return structuredClone(existing);

    const now = new Date().toISOString();
    const doc: UserDoc = {
      id: uid,
      displayName: defaults.displayName,
      phone: defaults.phone,
      language: defaults.language,
      onboardingDone: false,
      plan: "free",
      simpleMode: false,
      textScale: 1,
      createdAt: now,
      updatedAt: now,
    };
    this.store.set(uid, structuredClone(doc));
    return structuredClone(doc);
  }

  async updateProfile(uid: string, patch: UserProfilePatch): Promise<UserDoc> {
    assertValidOwnerId(uid);
    const existing = this.store.get(uid);
    if (!existing) {
      throw new NotFoundError("User profile not found.");
    }
    const safePatch = sanitizeUserPatch(patch);
    const updated: UserDoc = {
      ...existing,
      ...safePatch,
      id: existing.id,
      plan: existing.plan,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };
    this.store.set(uid, structuredClone(updated));
    return structuredClone(updated);
  }

  async setPlanServerOnly(uid: string, plan: PlanTier): Promise<UserDoc> {
    assertValidOwnerId(uid);
    const existing = this.store.get(uid);
    if (!existing) {
      throw new NotFoundError("User profile not found.");
    }
    const updated: UserDoc = {
      ...existing,
      plan,
      updatedAt: new Date().toISOString(),
    };
    this.store.set(uid, structuredClone(updated));
    return structuredClone(updated);
  }

  clear(): void {
    this.store.clear();
  }
}
