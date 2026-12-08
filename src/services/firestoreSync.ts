import type { User } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { firebaseAuth, firebaseDb } from "../config/firebaseClient";
import type {
  CampaignPost,
  CustomerContact,
  FeedPostItem,
  LanguageCode,
  OfferTag,
  OrderItem,
  ProductItem,
  ShopProfile,
  ShopQuickStatus,
} from "../types";
import type { BusinessPackId } from "../types/domain";
import { isSafeCustomQrDataUrl } from "../utils/qrAndUpi";

export interface FirestoreUserRecord {
  displayName: string;
  email?: string;
  phone?: string;
  language: LanguageCode;
  onboardingDone: boolean;
  plan: "free" | "starter" | "growth";
  simpleMode: boolean;
  textScale: number;
  activeBusinessId?: string;
}

export interface FirestoreBusinessRecord {
  ownerId: string;
  packId: BusinessPackId;
  name: string;
  ownerName?: string;
  type: string;
  area?: string;
  description?: string;
  timings?: string;
  language: LanguageCode;
  isOpen: boolean;
  quickStatus?: ShopQuickStatus;
  specialToday?: string;
  loyaltyRule?: string;
  slug: string;
  whatsappNumber?: string;
  upiId?: string;
  customUpiQrUrl?: string;
  avatarUrl?: string;
}

export interface PublicStorefrontProduct {
  id: string;
  name: string;
  description: string;
  price: number;
  imageUrl?: string;
  emoji: string;
  inStock: boolean;
}

export interface PublicStorefrontSnapshot {
  slug: string;
  name: string;
  type: string;
  area?: string;
  description?: string;
  timings?: string;
  isOpen: boolean;
  quickStatus?: ShopQuickStatus;
  specialToday?: string;
  loyaltyRule?: string;
  whatsappNumber?: string;
  upiId?: string;
  customUpiQrUrl?: string;
  avatarUrl?: string;
  products: PublicStorefrontProduct[];
  updatedAt?: unknown;
}

export function deriveUserDisplayName(user: User): string {
  const fromProfile = user.displayName?.trim();
  if (fromProfile) return fromProfile;
  const fromEmail = user.email?.split("@")[0]?.trim();
  if (fromEmail) {
    return fromEmail
      .replace(/[._-]+/g, " ")
      .replace(/\b\w/g, (ch) => ch.toUpperCase());
  }
  return "Shop Owner";
}

export function makeShopSlug(shopName: string, uid: string): string {
  const base = shopName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const suffix = uid.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 6) || "shop";
  const slug = base ? `${base}-${suffix}` : `shop-${suffix}`;
  return slug.length >= 3 ? slug : `shop-${suffix}`;
}

export function resolvePackIdFromLabel(label: string): BusinessPackId {
  const l = label.toLowerCase();
  if (l.includes("bakery") || l.includes("cake")) return "bakery";
  if (l.includes("snack") || l.includes("chaat")) return "snacks";
  if (l.includes("flower") || l.includes("florist")) return "flowers";
  if (l.includes("pan") || l.includes("tea") || l.includes("chai") || l.includes("caf")) {
    return "pan_tea";
  }
  if (l.includes("grocery") || l.includes("kirana")) return "grocery";
  if (l.includes("home") || l.includes("kitchen") || l.includes("tiffin")) return "home_kitchen";
  if (l.includes("restaurant") || l.includes("food") || l.includes("eatery")) return "restaurant";
  return "other";
}

export async function ensureFirestoreUserDoc(user: User): Promise<FirestoreUserRecord> {
  const userRef = doc(firebaseDb, "users", user.uid);
  const snap = await getDoc(userRef);
  if (snap.exists()) {
    const data = snap.data() as FirestoreUserRecord;
    const exactName = deriveUserDisplayName(user);
    if (!data.displayName || (user.displayName && data.displayName !== user.displayName)) {
      await updateDoc(userRef, {
        displayName: exactName,
        ...(user.email ? { email: user.email } : {}),
        updatedAt: serverTimestamp(),
      });
      return { ...data, displayName: exactName };
    }
    return data;
  }

  const initial: FirestoreUserRecord = {
    displayName: deriveUserDisplayName(user),
    ...(user.email ? { email: user.email } : {}),
    language: "English",
    onboardingDone: false,
    plan: "free",
    simpleMode: false,
    textScale: 1,
    activeBusinessId: user.uid,
  };

  await setDoc(userRef, {
    ...initial,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return initial;
}

export async function updateFirestoreUserDoc(
  uid: string,
  patch: Partial<Pick<FirestoreUserRecord, "displayName" | "phone" | "language" | "onboardingDone" | "simpleMode" | "textScale" | "activeBusinessId">>
): Promise<void> {
  const userRef = doc(firebaseDb, "users", uid);
  const cleanPatch = { ...patch };
  if (cleanPatch.displayName !== undefined) {
    cleanPatch.displayName = (cleanPatch.displayName.trim() || "Shop Owner").slice(0, 100);
  }
  if (cleanPatch.phone !== undefined) {
    cleanPatch.phone = cleanPatch.phone.trim().slice(0, 24);
  }
  if (cleanPatch.language !== undefined) {
    cleanPatch.language = (cleanPatch.language.trim() || "English").slice(0, 32) as LanguageCode;
  }
  await updateDoc(userRef, {
    ...cleanPatch,
    updatedAt: serverTimestamp(),
  });
}

export async function saveFirestoreBusinessDoc(
  uid: string,
  shop: ShopProfile,
  language: LanguageCode,
  quickStatus: ShopQuickStatus
): Promise<void> {
  const bizRef = doc(firebaseDb, "businesses", uid);
  const existing = await getDoc(bizRef);
  const payload = {
    ownerId: uid,
    packId: resolvePackIdFromLabel(shop.businessType),
    name: (shop.shopName.trim() || "My Local Shop").slice(0, 120),
    ownerName: (shop.ownerName.trim() || "Shop Owner").slice(0, 100),
    type: (shop.businessType.trim() || "Local Shop").slice(0, 60),
    area: shop.location.trim().slice(0, 120),
    description: shop.whatYouSell.trim().slice(0, 500),
    timings: shop.timings.trim().slice(0, 120),
    ...(shop.businessGoal?.trim() ? { goal: shop.businessGoal.trim().slice(0, 120) } : {}),
    language,
    isOpen: quickStatus !== "sold-out",
    quickStatus,
    specialToday: shop.specialText.trim().slice(0, 200),
    loyaltyRule: shop.loyaltyRule.trim().slice(0, 200),
    slug:
      shop.slug && /^[a-z0-9-]{3,80}$/.test(shop.slug.trim().toLowerCase())
        ? shop.slug.trim().toLowerCase()
        : makeShopSlug(shop.shopName, uid),
    whatsappNumber: shop.phone.trim().slice(0, 24),
    upiId: (shop.upiId?.trim() || "").slice(0, 120),
    avatarUrl: shop.avatarUrl && shop.avatarUrl.length <= 500 ? shop.avatarUrl : "",
    updatedAt: serverTimestamp(),
  };

  if (existing.exists()) {
    await updateDoc(bizRef, payload);
  } else {
    await setDoc(bizRef, {
      ...payload,
      createdAt: serverTimestamp(),
    });
  }
}

export async function saveFirestoreSubItem<T extends { id: string }>(
  uid: string,
  subcollection: "products" | "offers" | "customers" | "orders" | "campaigns" | "contentItems",
  item: T
): Promise<void> {
  const itemRef = doc(firebaseDb, "businesses", uid, subcollection, item.id);
  const cleanItem = Object.fromEntries(
    Object.entries(item).filter(([, val]) => val !== undefined)
  );
  await setDoc(
    itemRef,
    {
      ...cleanItem,
      ownerId: uid,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export function subscribeUserWorkspace(
  uid: string,
  callbacks: {
    onUser: (userDoc: FirestoreUserRecord | null) => void;
    onBusiness: (biz: FirestoreBusinessRecord | null) => void;
    onProducts: (items: ProductItem[]) => void;
    onOffers: (items: OfferTag[]) => void;
    onCustomers: (items: CustomerContact[]) => void;
    onOrders: (items: OrderItem[]) => void;
    onCampaigns: (items: CampaignPost[]) => void;
    onContentItems?: (items: FeedPostItem[]) => void;
    onError?: (err: Error) => void;
  }
): () => void {
  const unsubs: Unsubscribe[] = [];

  const handleError = (label: string) => (err: Error) => {
    console.warn(`Firestore listener (${label}) fallback:`, err.message);
    callbacks.onError?.(err);
  };

  const userRef = doc(firebaseDb, "users", uid);
  unsubs.push(
    onSnapshot(
      userRef,
      (snap) => callbacks.onUser(snap.exists() ? (snap.data() as FirestoreUserRecord) : null),
      handleError("user")
    )
  );

  const bizRef = doc(firebaseDb, "businesses", uid);
  unsubs.push(
    onSnapshot(
      bizRef,
      (snap) => callbacks.onBusiness(snap.exists() ? (snap.data() as FirestoreBusinessRecord) : null),
      handleError("business")
    )
  );

  const subscribeList = <T extends { id: string }>(
    subName: "products" | "offers" | "customers" | "orders" | "campaigns" | "contentItems",
    cb: (items: T[]) => void
  ) => {
    const colRef = collection(firebaseDb, "businesses", uid, subName);
    const ownerQuery = query(colRef, where("ownerId", "==", uid));
    unsubs.push(
      onSnapshot(
        ownerQuery,
        (snap) => {
          const rows = snap.docs.map((d) => ({ ...(d.data() as T), id: d.id }));
          cb(rows);
        },
        async (err) => {
          handleError(subName)(err);
          try {
            const fallbackSnap = await getDocs(ownerQuery);
            cb(fallbackSnap.docs.map((d) => ({ ...(d.data() as T), id: d.id })));
          } catch {
            // ignore secondary failure
          }
        }
      )
    );
  };

  subscribeList<ProductItem>("products", callbacks.onProducts);
  subscribeList<OfferTag>("offers", callbacks.onOffers);
  subscribeList<CustomerContact>("customers", callbacks.onCustomers);
  subscribeList<OrderItem>("orders", callbacks.onOrders);
  subscribeList<CampaignPost>("campaigns", callbacks.onCampaigns);
  if (callbacks.onContentItems) {
    subscribeList<FeedPostItem>("contentItems", callbacks.onContentItems);
  }

  return () => {
    unsubs.forEach((u) => u());
  };
}

/**
 * Strips private owner fields (`costPrice`, `ownerId`, `enquiries`) into a public-safe storefront snapshot.
 */
export function buildSanitizedStorefrontSnapshot(input: {
  shop: ShopProfile;
  products: ProductItem[];
  quickStatus: ShopQuickStatus;
}): PublicStorefrontSnapshot {
  const { shop, products, quickStatus } = input;
  const publicProducts: PublicStorefrontProduct[] = products.slice(0, 100).map((p) => {
    const clean: PublicStorefrontProduct = {
      id: p.id,
      name: p.name.trim().slice(0, 120),
      description: (p.description || "").trim().slice(0, 300),
      price: Math.max(0, Number(p.price) || 0),
      emoji: p.emoji || "✨",
      inStock: Boolean(p.inStock),
    };
    if (p.imageUrl && p.imageUrl.length <= 500) {
      clean.imageUrl = p.imageUrl;
    }
    return clean;
  });

  const snapshot: PublicStorefrontSnapshot = {
    slug: shop.slug.trim().toLowerCase(),
    name: shop.shopName.trim() || "My Local Shop",
    type: shop.businessType.trim() || "Local Shop",
    isOpen: quickStatus !== "sold-out",
    quickStatus,
    products: publicProducts,
  };

  if (shop.location?.trim()) snapshot.area = shop.location.trim().slice(0, 120);
  if (shop.whatYouSell?.trim()) snapshot.description = shop.whatYouSell.trim().slice(0, 300);
  if (shop.timings?.trim()) snapshot.timings = shop.timings.trim().slice(0, 120);
  if (shop.specialText?.trim()) snapshot.specialToday = shop.specialText.trim().slice(0, 200);
  if (shop.loyaltyRule?.trim()) snapshot.loyaltyRule = shop.loyaltyRule.trim().slice(0, 200);
  if (shop.phone?.trim()) {
    snapshot.whatsappNumber = shop.phone.trim().slice(0, 24);
  }
  if (shop.upiId?.trim()) snapshot.upiId = shop.upiId.trim().slice(0, 120);
  if (shop.customUpiQrUrl && isSafeCustomQrDataUrl(shop.customUpiQrUrl)) {
    snapshot.customUpiQrUrl = shop.customUpiQrUrl.trim();
  }
  if (shop.avatarUrl && shop.avatarUrl.length <= 500) snapshot.avatarUrl = shop.avatarUrl;

  return snapshot;
}

/**
 * Publishes the sanitized storefront snapshot to Firestore `publicShops/{slug}` and authenticated backend cache.
 */
export async function syncPublicShopStorefront(input: {
  shop: ShopProfile;
  products: ProductItem[];
  quickStatus: ShopQuickStatus;
}): Promise<PublicStorefrontSnapshot> {
  const snapshot = buildSanitizedStorefrontSnapshot(input);
  if (!snapshot.slug || snapshot.slug.length < 3) return snapshot;

  const uid = firebaseAuth.currentUser?.uid;
  if (uid) {
    // Claim immutable slug ownership first so another account cannot hijack this storefront slug
    const slugOwnerRef = doc(firebaseDb, "slugOwners", snapshot.slug);
    const slugOwnerSnap = await getDoc(slugOwnerRef).catch(() => null);
    if (!slugOwnerSnap?.exists()) {
      await setDoc(slugOwnerRef, {
        ownerId: uid,
        createdAt: serverTimestamp(),
      }).catch(() => {});
    }
  }

  const { customUpiQrUrl: _omitQr, ...firestorePublicSnapshot } = snapshot;
  await setDoc(doc(firebaseDb, "publicShops", snapshot.slug), {
    ...firestorePublicSnapshot,
    updatedAt: serverTimestamp(),
  });

  // Sync Express API cache with Firebase ID token so public REST endpoints enforce ownership
  try {
    const token = await firebaseAuth.currentUser?.getIdToken().catch(() => null);
    if (token) {
      void fetch(`/api/public/shops/${encodeURIComponent(snapshot.slug)}/sync`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(snapshot),
      }).catch(() => {});
    }
  } catch {
    // ignore background sync failure
  }

  return snapshot;
}

/**
 * Fetches a public storefront by exact slug (no authentication required).
 */
export async function fetchPublicShopStorefront(
  slug: string
): Promise<PublicStorefrontSnapshot | null> {
  const cleanSlug = slug.trim().toLowerCase();
  if (!/^[a-z0-9-]{3,80}$/.test(cleanSlug)) return null;

  try {
    const snap = await getDoc(doc(firebaseDb, "publicShops", cleanSlug));
    if (snap.exists()) {
      return snap.data() as PublicStorefrontSnapshot;
    }
  } catch {
    // Fall through to backend public API
  }

  try {
    const res = await fetch(`/api/public/shops/${encodeURIComponent(cleanSlug)}`);
    if (!res.ok) return null;
    const json = (await res.json()) as { ok?: boolean; data?: { shop?: PublicStorefrontSnapshot } };
    return json.data?.shop ?? null;
  } catch {
    return null;
  }
}

/**
 * Submits a customer walk-in / QR storefront order to `publicShops/{slug}/orders/{orderId}` and API.
 */
export async function submitPublicShopOrder(
  slug: string,
  input: {
    customerName: string;
    customerPhone?: string;
    summary: string;
    totalInr: number;
    paymentMethod: "UPI" | "Pay at Shop" | "WhatsApp";
    items?: Array<{ productId: string; qty: number }>;
    honeypot?: string;
    clientRenderedAt?: number;
  }
): Promise<OrderItem> {
  const cleanSlug = slug.trim().toLowerCase();
  const orderId = `qr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const cleanPhone = input.customerPhone?.trim().slice(0, 24) || "";

  // Validate with backend anti-bot & price-tampering guard when items are supplied
  if (input.items && input.items.length > 0) {
    try {
      const apiRes = await fetch(`/api/public/shops/${encodeURIComponent(cleanSlug)}/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: orderId,
          customerName: input.customerName.trim().slice(0, 100),
          customerPhone: cleanPhone || undefined,
          summary: input.summary.trim().slice(0, 400),
          totalInr: Math.max(1, Math.round(Number(input.totalInr) || 1)),
          paymentMethod: input.paymentMethod,
          items: input.items,
          website: input.honeypot ?? "",
          clientRenderedAt: input.clientRenderedAt,
        }),
      });
      if (apiRes.status === 400 || apiRes.status === 403 || apiRes.status === 429) {
        const errJson = (await apiRes.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        if (errJson?.error?.message) {
          throw new Error(errJson.error.message);
        }
      }
    } catch (err) {
      if (err instanceof Error && !err.message.includes("Failed to fetch")) {
        throw err;
      }
    }
  }

  const firestorePayload = {
    id: orderId,
    customerName: input.customerName.trim().slice(0, 100),
    ...(cleanPhone ? { customerPhone: cleanPhone } : {}),
    summary: input.summary.trim().slice(0, 400),
    totalInr: Math.max(1, Math.round(Number(input.totalInr) || 1)),
    status: "New" as const,
    paymentMethod: input.paymentMethod,
    source: "qr_storefront" as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(firebaseDb, "publicShops", cleanSlug, "orders", orderId), firestorePayload);
  } catch {
    // Allow API-backed offline/dev mode to complete when publicShops doc isn't in Firestore yet
  }

  return {
    id: orderId,
    customerName: firestorePayload.customerName,
    customerPhone: cleanPhone || undefined,
    summary: firestorePayload.summary,
    totalInr: firestorePayload.totalInr,
    status: "New",
    paymentMethod: input.paymentMethod,
    source: "qr_storefront",
  };
}

/**
 * Real-time listener for incoming customer QR storefront orders (owner-only via Firestore Rules).
 */
export function subscribePublicShopOrders(
  slug: string,
  onOrders: (orders: OrderItem[]) => void
): () => void {
  const cleanSlug = slug.trim().toLowerCase();
  if (!/^[a-z0-9-]{3,80}$/.test(cleanSlug)) return () => {};

  const colRef = collection(firebaseDb, "publicShops", cleanSlug, "orders");
  return onSnapshot(
    colRef,
    (snap) => {
      const items = snap.docs.map((d) => ({ ...(d.data() as OrderItem), id: d.id }));
      onOrders(items);
    },
    () => {
      // Ignore permission/non-existent errors before first public sync
    }
  );
}

/**
 * Updates order status (`New` -> `Confirmed` -> `Done`) for an incoming QR storefront order.
 */
export async function updatePublicShopOrderStatus(
  slug: string,
  orderId: string,
  status: OrderItem["status"]
): Promise<void> {
  const cleanSlug = slug.trim().toLowerCase();
  await updateDoc(doc(firebaseDb, "publicShops", cleanSlug, "orders", orderId), {
    status,
    updatedAt: serverTimestamp(),
  });
}
