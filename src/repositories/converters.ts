import type {
  DocumentData,
  FirestoreDataConverter,
  QueryDocumentSnapshot,
} from "firebase-admin/firestore";
import type { PublicShopSnapshot } from "../types/domain";

interface TimestampLike {
  toDate: () => Date;
}

function isTimestampLike(value: unknown): value is TimestampLike {
  return (
    typeof value === "object" &&
    value !== null &&
    "toDate" in value &&
    typeof (value as TimestampLike).toDate === "function"
  );
}

/**
 * Recursively normalizes Firestore Timestamp values to ISO-8601 strings
 * so domain entities remain strictly typed and JSON-serializable.
 */
export function normalizeFirestoreValue(value: unknown): unknown {
  if (isTimestampLike(value)) {
    return value.toDate().toISOString();
  }
  if (Array.isArray(value)) {
    return value.map(normalizeFirestoreValue);
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = normalizeFirestoreValue(v);
      }
    }
    return out;
  }
  return value;
}

/**
 * Strips `undefined` entries recursively because Firestore rejects undefined field values.
 */
export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

/**
 * Generic typed Firestore converter for documents identified by `id`.
 */
export function createEntityConverter<T extends { id: string }>(): FirestoreDataConverter<T> {
  return {
    toFirestore(model: T): DocumentData {
      const { id: _id, ...rest } = model;
      return stripUndefinedDeep(rest) as DocumentData;
    },
    fromFirestore(snapshot: QueryDocumentSnapshot): T {
      const normalized = normalizeFirestoreValue(snapshot.data()) as Omit<T, "id">;
      return {
        ...normalized,
        id: snapshot.id,
      } as T;
    },
  };
}

/**
 * Typed Firestore converter for `publicShops/{slug}` snapshots.
 */
export function createPublicShopConverter(): FirestoreDataConverter<PublicShopSnapshot> {
  return {
    toFirestore(model: PublicShopSnapshot): DocumentData {
      return stripUndefinedDeep(model) as DocumentData;
    },
    fromFirestore(snapshot: QueryDocumentSnapshot): PublicShopSnapshot {
      const normalized = normalizeFirestoreValue(snapshot.data()) as PublicShopSnapshot;
      return {
        ...normalized,
        slug: normalized.slug || snapshot.id,
      };
    },
  };
}
