import { FieldValue, type CollectionReference, type Firestore } from "firebase-admin/firestore";
import type { UsageDoc } from "../types/domain";
import { BadRequestError } from "../types/errors";
import { assertValidOwnerId } from "./baseRepository";
import { createEntityConverter } from "./converters";

export type UsageMetricField =
  | "textCalls"
  | "posterGenerations"
  | "visionExtractions"
  | "voiceCommands";

const MONTH_KEY_PATTERN = /^\d{6}$/;

export function formatUsageMonthKey(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}${month}`;
}

export function buildUsageDocId(ownerId: string, monthKey: string): string {
  assertValidOwnerId(ownerId);
  if (!MONTH_KEY_PATTERN.test(monthKey)) {
    throw new BadRequestError("monthKey must be in YYYYMM format.");
  }
  return `${ownerId}_${monthKey}`;
}

export interface UsageRepository {
  getMonthlyUsage(ownerId: string, monthKey?: string): Promise<UsageDoc>;
  incrementMetric(
    ownerId: string,
    field: UsageMetricField,
    delta?: number,
    monthKey?: string
  ): Promise<UsageDoc>;
}

function emptyUsage(ownerId: string, monthKey: string, nowIso: string): UsageDoc {
  return {
    id: buildUsageDocId(ownerId, monthKey),
    ownerId,
    monthKey,
    textCalls: 0,
    posterGenerations: 0,
    visionExtractions: 0,
    voiceCommands: 0,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export class FirestoreUsageRepository implements UsageRepository {
  private readonly collection: CollectionReference<UsageDoc>;

  constructor(private readonly db: Firestore) {
    this.collection = db
      .collection("usage")
      .withConverter(createEntityConverter<UsageDoc>());
  }

  async getMonthlyUsage(
    ownerId: string,
    monthKey: string = formatUsageMonthKey()
  ): Promise<UsageDoc> {
    const id = buildUsageDocId(ownerId, monthKey);
    const snap = await this.collection.doc(id).get();
    if (!snap.exists) {
      return emptyUsage(ownerId, monthKey, new Date().toISOString());
    }
    return snap.data() ?? emptyUsage(ownerId, monthKey, new Date().toISOString());
  }

  async incrementMetric(
    ownerId: string,
    field: UsageMetricField,
    delta = 1,
    monthKey: string = formatUsageMonthKey()
  ): Promise<UsageDoc> {
    if (!Number.isInteger(delta) || delta < 1) {
      throw new BadRequestError("Usage increment delta must be a positive integer.");
    }
    const id = buildUsageDocId(ownerId, monthKey);
    const nowIso = new Date().toISOString();
    const rawRef = this.db.collection("usage").doc(id);

    await this.db.runTransaction(async (tx) => {
      const snap = await tx.get(rawRef);
      if (!snap.exists) {
        const initial = emptyUsage(ownerId, monthKey, nowIso);
        initial[field] = delta;
        const { id: _id, ...payload } = initial;
        tx.set(rawRef, payload);
      } else {
        tx.update(rawRef, {
          [field]: FieldValue.increment(delta),
          updatedAt: nowIso,
        });
      }
    });

    return this.getMonthlyUsage(ownerId, monthKey);
  }
}

export class InMemoryUsageRepository implements UsageRepository {
  private readonly store = new Map<string, UsageDoc>();

  async getMonthlyUsage(
    ownerId: string,
    monthKey: string = formatUsageMonthKey()
  ): Promise<UsageDoc> {
    const id = buildUsageDocId(ownerId, monthKey);
    const found = this.store.get(id);
    if (!found) {
      return emptyUsage(ownerId, monthKey, new Date().toISOString());
    }
    return structuredClone(found);
  }

  async incrementMetric(
    ownerId: string,
    field: UsageMetricField,
    delta = 1,
    monthKey: string = formatUsageMonthKey()
  ): Promise<UsageDoc> {
    if (!Number.isInteger(delta) || delta < 1) {
      throw new BadRequestError("Usage increment delta must be a positive integer.");
    }
    const id = buildUsageDocId(ownerId, monthKey);
    const nowIso = new Date().toISOString();
    const current = this.store.get(id) ?? emptyUsage(ownerId, monthKey, nowIso);
    const updated: UsageDoc = {
      ...current,
      [field]: current[field] + delta,
      updatedAt: nowIso,
    };
    this.store.set(id, structuredClone(updated));
    return structuredClone(updated);
  }

  clear(): void {
    this.store.clear();
  }
}
