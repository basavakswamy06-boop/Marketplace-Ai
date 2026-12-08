import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { getPlanDefinition, type PlanDefinition } from "../data/plansData";
import {
  BUSINESS_PRESETS,
  INITIAL_CAMPAIGN_POSTS,
  INITIAL_CAMPAIGN_RESULTS,
  INITIAL_CUSTOMERS,
  INITIAL_DRAFT,
  INITIAL_OFFERS,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_SHOP,
  INITIAL_TASKS,
  INITIAL_WEEK_STRIP,
} from "../data/sampleData";
import {
  deriveUserDisplayName,
  ensureFirestoreUserDoc,
  makeShopSlug,
  saveFirestoreBusinessDoc,
  saveFirestoreSubItem,
  subscribePublicShopOrders,
  subscribeUserWorkspace,
  syncPublicShopStorefront,
  updateFirestoreUserDoc,
  updatePublicShopOrderStatus,
} from "../services/firestoreSync";
import type {
  ActionTask,
  ActivePostDraft,
  BillingCycle,
  CampaignPost,
  CampaignResultSummary,
  CustomerContact,
  FeedPostItem,
  LanguageCode,
  OfferTag,
  OrderItem,
  PlanTier,
  ProductItem,
  ScreenRoute,
  ShopProfile,
  ShopQuickStatus,
  UsageCounters,
  WeekDot,
} from "../types";
import { useAuth } from "./AuthContext";
import { createProductArtworkDataUrl, inferProductEmoji } from "../utils/productImageGenerator";

export interface PendingAiJob {
  mode: "snap" | "magic";
  imageBase64?: string;
  mimeType?: string;
  previewImageUrl?: string;
  productNameHint?: string;
  commandText?: string;
}

export interface OnboardingSubmission {
  shop: ShopProfile;
  products: Array<Omit<ProductItem, "id" | "enquiries">>;
  language?: LanguageCode;
}

interface WhatsAppRequest {
  isOpen: boolean;
  title: string;
  message: string;
  recipientPhone?: string;
}

export interface InstagramSheetRequest {
  isOpen: boolean;
  mode: "post" | "reel";
  productName: string;
  priceInr: number;
  headline: string;
  caption: string;
  hashtags: string;
  reelHook?: string;
  reelScenes?: string[];
  emoji?: string;
}

interface AppContextValue {
  route: ScreenRoute;
  publicShopSlug: string | null;
  openPublicShop: (slug?: string) => void;
  navigate: (next: ScreenRoute) => void;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  shop: ShopProfile;
  updateShop: (patch: Partial<ShopProfile>) => void;
  applyBusinessPreset: (presetId: string) => void;
  quickStatus: ShopQuickStatus;
  setQuickStatus: (status: ShopQuickStatus) => void;
  products: ProductItem[];
  addProduct: (item: Omit<ProductItem, "id" | "enquiries">) => void;
  updateProduct: (id: string, patch: Partial<ProductItem>) => void;
  toggleProductStock: (id: string) => void;
  activeDraft: ActivePostDraft;
  setActiveDraft: (draft: ActivePostDraft) => void;
  campaignPosts: CampaignPost[];
  addCampaignPost: (post: Omit<CampaignPost, "id">) => void;
  setCampaignPosts: React.Dispatch<React.SetStateAction<CampaignPost[]>>;
  campaignResults: CampaignResultSummary[];
  addCampaignResult: (result: Omit<CampaignResultSummary, "id">) => void;
  preferredCampaignAudience: string | null;
  setPreferredCampaignAudience: (audience: string | null) => void;
  campaignActivated: boolean;
  activateCampaign: () => void;
  weekStrip: WeekDot[];
  customers: CustomerContact[];
  toggleCustomerConsent: (id: string) => void;
  addCustomer: (customer: Omit<CustomerContact, "id">) => void;
  loyaltyStamps: number;
  setLoyaltyStamps: React.Dispatch<React.SetStateAction<number>>;
  offers: OfferTag[];
  updateOffer: (id: string, patch: Partial<OfferTag>) => void;
  addOffer: (offer: Omit<OfferTag, "id">) => void;
  orders: OrderItem[];
  addOrder: (order: Omit<OrderItem, "id">) => void;
  cycleOrderStatus: (id: string) => void;
  tasks: ActionTask[];
  toggleTask: (id: string) => void;
  pendingAiJob: PendingAiJob | null;
  setPendingAiJob: (job: PendingAiJob | null) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  whatsappSheet: WhatsAppRequest;
  openWhatsAppSheet: (opts: Omit<WhatsAppRequest, "isOpen">) => void;
  closeWhatsAppSheet: () => void;
  instagramSheet: InstagramSheetRequest;
  openInstagramSheet: (opts: Omit<InstagramSheetRequest, "isOpen">) => void;
  closeInstagramSheet: () => void;
  feedPosts: FeedPostItem[];
  publishFeedPost: (post: Omit<FeedPostItem, "id">) => void;
  resetDemoData: () => void;
  workspaceLoading: boolean;
  needsOnboarding: boolean;
  completeOnboarding: (submission: OnboardingSubmission) => Promise<void>;
  plan: PlanTier;
  planInfo: PlanDefinition;
  billingCycle: BillingCycle;
  usageCounters: UsageCounters;
  incrementUsage: (kind: "ai" | "export") => void;
  upgradePlan: (nextPlan: PlanTier, cycle: BillingCycle) => Promise<void>;
  purchasedAddons: string[];
  purchaseAddon: (addonId: string, title: string) => void;
}

const VALID_ROUTES: ScreenRoute[] = [
  "language",
  "business-type",
  "onboarding",
  "home",
  "templates",
  "brand-studio",
  "automations",
  "billing",
  "magic-command",
  "simple-mode",
  "snap-camera",
  "ai-processing",
  "snap-result",
  "campaign-planner",
  "customers",
  "offers",
  "insights",
  "my-shop",
  "public-shop",
  "orders",
  "promote",
  "restaurant-promo",
  "products",
  "settings",
];

function parseHashLocation(): { route: ScreenRoute; publicShopSlug: string | null } {
  const raw = window.location.hash.replace(/^#\/?/, "").trim();
  const pathOnly = raw.split("?")[0];
  const shopMatch = pathOnly.match(/^shop\/([a-z0-9-]{3,80})$/i);
  if (shopMatch?.[1]) {
    return { route: "public-shop", publicShopSlug: shopMatch[1].toLowerCase() };
  }
  const asRoute = pathOnly as ScreenRoute;
  if (VALID_ROUTES.includes(asRoute)) {
    return { route: asRoute, publicShopSlug: null };
  }
  return { route: "home", publicShopSlug: null };
}

const STORAGE_KEY = "marketmate_bazaar_state_v1";

const AppContext = createContext<AppContextValue | null>(null);

function createEmptyShopForUser(ownerName: string, uid: string, avatarUrl?: string | null): ShopProfile {
  return {
    ownerName,
    shopName: `${ownerName}'s Shop`,
    businessType: "Local Shop",
    location: "",
    whatYouSell: "",
    timings: "9:00 AM – 9:00 PM",
    phone: "",
    slug: makeShopSlug(`${ownerName}-shop`, uid),
    avatarUrl: avatarUrl || "",
    loyaltyRule: "Buy 5 items, get 1 free treat!",
    specialText: "",
  };
}

function buildDraftFromShopAndProduct(
  shop: ShopProfile,
  product?: ProductItem
): ActivePostDraft {
  const name = product?.name || (shop.whatYouSell ? shop.whatYouSell.split(",")[0].trim() : "Today's Special");
  const price = product?.price ?? 150;
  return {
    id: `draft-${product?.id || "shop"}`,
    productName: name,
    priceInr: price,
    imageUrl: product?.imageUrl,
    emoji: product?.emoji || "✨",
    posterHeadline: `Fresh ${name} at ${shop.shopName}`,
    posterTagline: `Includes ${shop.shopName} & ₹${price} price tag.`,
    channel: "WhatsApp",
    captions: [
      {
        tone: "Friendly & Warm",
        text: `Fresh ${name} available today at ${shop.shopName} for ₹${price}! Message us on WhatsApp to order.`,
      },
      {
        tone: "Weekend Buzz",
        text: `Customer favourite at ${shop.shopName}: ${name} (₹${price}). Fresh batch ready now!`,
      },
      {
        tone: "Quick & Crisp",
        text: `${name} — ₹${price} at ${shop.shopName}.`,
      },
    ],
  };
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, demoBypass, getIdToken } = useAuth();

  const initialLocation = React.useMemo(() => parseHashLocation(), []);
  const [route, setRoute] = useState<ScreenRoute>(initialLocation.route);
  const [publicShopSlug, setPublicShopSlug] = useState<string | null>(
    initialLocation.publicShopSlug
  );
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.language) return parsed.language;
      }
    } catch {
      // ignore storage errors
    }
    return "English";
  });

  const [shop, setShop] = useState<ShopProfile>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.shop) return parsed.shop;
      }
    } catch {
      // ignore
    }
    return INITIAL_SHOP;
  });

  const [quickStatus, setQuickStatusState] = useState<ShopQuickStatus>("open");
  const [products, setProducts] = useState<ProductItem[]>(INITIAL_PRODUCTS);
  const [activeDraft, setActiveDraft] = useState<ActivePostDraft>(INITIAL_DRAFT);
  const [campaignPosts, setCampaignPosts] = useState<CampaignPost[]>(INITIAL_CAMPAIGN_POSTS);
  const [campaignResults, setCampaignResults] = useState<CampaignResultSummary[]>(
    INITIAL_CAMPAIGN_RESULTS
  );
  const [preferredCampaignAudience, setPreferredCampaignAudience] = useState<string | null>(null);
  const [campaignActivated, setCampaignActivated] = useState(false);
  const [weekStrip, setWeekStrip] = useState<WeekDot[]>(INITIAL_WEEK_STRIP);
  const [customers, setCustomers] = useState<CustomerContact[]>(INITIAL_CUSTOMERS);
  const [loyaltyStamps, setLoyaltyStamps] = useState<number>(4);
  const [offers, setOffers] = useState<OfferTag[]>(INITIAL_OFFERS);
  const [orders, setOrders] = useState<OrderItem[]>(INITIAL_ORDERS);
  const [publicQrOrders, setPublicQrOrders] = useState<OrderItem[]>([]);
  const [tasks, setTasks] = useState<ActionTask[]>(INITIAL_TASKS);
  const [pendingAiJob, setPendingAiJob] = useState<PendingAiJob | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [whatsappSheet, setWhatsappSheet] = useState<WhatsAppRequest>({
    isOpen: false,
    title: "Share to WhatsApp",
    message: "",
  });
  const [instagramSheet, setInstagramSheet] = useState<InstagramSheetRequest>({
    isOpen: false,
    mode: "post",
    productName: "",
    priceInr: 0,
    headline: "",
    caption: "",
    hashtags: "",
  });
  const [feedPosts, setFeedPosts] = useState<FeedPostItem[]>([]);

  const [workspaceLoading, setWorkspaceLoading] = useState<boolean>(false);
  const [needsOnboarding, setNeedsOnboarding] = useState<boolean>(false);
  const [hasCustomDraft, setHasCustomDraft] = useState<boolean>(false);
  const [plan, setPlan] = useState<PlanTier>("free");
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");
  const [usageCounters, setUsageCounters] = useState<UsageCounters>({
    aiCallsUsed: 0,
    exportsUsed: 0,
  });
  const [purchasedAddons, setPurchasedAddons] = useState<string[]>([]);

  const planInfo = getPlanDefinition(plan);

  useEffect(() => {
    const scopeKey = user?.uid || "demo";
    try {
      const savedPlan = localStorage.getItem(`marketmate_plan_${scopeKey}`);
      if (savedPlan === "free" || savedPlan === "starter" || savedPlan === "growth") {
        setPlan(savedPlan);
      }
      const savedUsage = localStorage.getItem(`marketmate_usage_${scopeKey}`);
      if (savedUsage) {
        const parsed = JSON.parse(savedUsage) as Partial<UsageCounters>;
        setUsageCounters({
          aiCallsUsed: Number(parsed.aiCallsUsed) || 0,
          exportsUsed: Number(parsed.exportsUsed) || 0,
        });
      } else {
        setUsageCounters({ aiCallsUsed: 0, exportsUsed: 0 });
      }
      const savedAddons = localStorage.getItem(`marketmate_addons_${scopeKey}`);
      if (savedAddons) {
        setPurchasedAddons(JSON.parse(savedAddons) as string[]);
      } else {
        setPurchasedAddons([]);
      }
    } catch {
      // ignore storage errors
    }
  }, [user?.uid]);

  // Persist local demo state only when in demo mode (not signed in as a real Firebase user)
  useEffect(() => {
    if (user) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ language, shop }));
    } catch {
      // ignore
    }
  }, [language, shop, user]);

  // Real-time Firestore synchronization for authenticated Firebase users
  useEffect(() => {
    if (!user) {
      setWorkspaceLoading(false);
      setNeedsOnboarding(false);
      if (demoBypass) {
        setShop(INITIAL_SHOP);
        setProducts(INITIAL_PRODUCTS);
        setActiveDraft(INITIAL_DRAFT);
        setCampaignPosts(INITIAL_CAMPAIGN_POSTS);
        setCustomers(INITIAL_CUSTOMERS);
        setOffers(INITIAL_OFFERS);
        setOrders(INITIAL_ORDERS);
      }
      return;
    }

    let cancelled = false;
    let unsub: (() => void) | null = null;
    const exactName = deriveUserDisplayName(user);

    setWorkspaceLoading(true);
    setHasCustomDraft(false);
    setShop(createEmptyShopForUser(exactName, user.uid, user.photoURL));
    setProducts([]);
    setOffers([]);
    setCustomers([]);
    setOrders([]);
    setPublicQrOrders([]);
    setCampaignPosts([]);
    setFeedPosts([]);

    let receivedUser = false;
    let receivedBiz = false;
    let latestOnboardingDone = false;
    let latestHasBiz = false;

    const finishInitialCheck = () => {
      if (cancelled || !receivedUser || !receivedBiz) return;
      setWorkspaceLoading(false);
      setNeedsOnboarding(!latestOnboardingDone || !latestHasBiz);
    };

    ensureFirestoreUserDoc(user)
      .then((userDoc) => {
        if (cancelled) return;
        latestOnboardingDone = Boolean(userDoc.onboardingDone);
        if (userDoc.language) {
          setLanguageState(userDoc.language);
        }

        unsub = subscribeUserWorkspace(user.uid, {
          onUser: (docData) => {
            if (cancelled) return;
            receivedUser = true;
            if (docData) {
              latestOnboardingDone = Boolean(docData.onboardingDone);
              if (docData.language) setLanguageState(docData.language);
              if (docData.plan && docData.plan !== "free") {
                setPlan(docData.plan);
              }
              setShop((prev) => ({
                ...prev,
                ownerName: docData.displayName || exactName,
                phone: docData.phone || prev.phone,
              }));
            }
            finishInitialCheck();
          },
          onBusiness: (biz) => {
            if (cancelled) return;
            receivedBiz = true;
            latestHasBiz = Boolean(biz);
            if (biz) {
              const resolvedSlug = biz.slug || makeShopSlug(biz.name || exactName, user.uid);
              let savedLocalLogo = "";
              try {
                savedLocalLogo = localStorage.getItem(`marketmate_logo_${resolvedSlug}`) || "";
              } catch {
                // ignore
              }
              setShop((prev) => ({
                ...prev,
                ownerName: biz.ownerName || prev.ownerName || exactName,
                shopName: biz.name || prev.shopName,
                businessType: biz.type || prev.businessType,
                location: biz.area || "",
                whatYouSell: biz.description || "",
                timings: biz.timings || "9:00 AM – 9:00 PM",
                phone: biz.whatsappNumber || prev.phone,
                slug: resolvedSlug,
                avatarUrl: savedLocalLogo || biz.avatarUrl || user.photoURL || "",
                loyaltyRule: biz.loyaltyRule || prev.loyaltyRule,
                specialText: biz.specialToday || "",
                upiId: biz.upiId || "",
                customUpiQrUrl: biz.customUpiQrUrl || "",
              }));
              if (biz.quickStatus) {
                setQuickStatusState(biz.quickStatus);
              }
            }
            finishInitialCheck();
          },
          onProducts: (items) => {
            if (cancelled) return;
            setProducts(items);
          },
          onOffers: (items) => {
            if (cancelled) return;
            setOffers(items);
          },
          onCustomers: (items) => {
            if (cancelled) return;
            setCustomers(items);
          },
          onOrders: (items) => {
            if (cancelled) return;
            setOrders(items);
          },
          onCampaigns: (items) => {
            if (cancelled) return;
            setCampaignPosts(items);
          },
          onContentItems: (items) => {
            if (cancelled) return;
            setFeedPosts(items);
          },
          onError: () => {
            if (cancelled) return;
            receivedUser = true;
            receivedBiz = true;
            finishInitialCheck();
          },
        });
      })
      .catch((err) => {
        console.warn("Unable to initialize Firestore user workspace:", err);
        if (!cancelled) {
          setWorkspaceLoading(false);
          setNeedsOnboarding(true);
        }
      });

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [user, demoBypass]);

  // Keep activeDraft in sync with the real user's shop and first product until they generate/edit one
  useEffect(() => {
    if (!user || hasCustomDraft) return;
    setActiveDraft(buildDraftFromShopAndProduct(shop, products[0]));
  }, [user, shop, products, hasCustomDraft]);

  // Real-time listener for incoming customer orders from publicShops/{slug}/orders + automatic storefront sync
  useEffect(() => {
    if (!shop.slug || shop.slug.length < 3) return;
    if (user && (workspaceLoading || needsOnboarding)) return;

    const timer = setTimeout(() => {
      if (user) {
        void syncPublicShopStorefront({ shop, products, quickStatus }).catch(() => {});
      } else {
        void fetch(`/api/public/shops/${encodeURIComponent(shop.slug)}/sync`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            slug: shop.slug,
            name: shop.shopName,
            type: shop.businessType,
            area: shop.location || undefined,
            description: shop.whatYouSell || undefined,
            timings: shop.timings || undefined,
            isOpen: quickStatus !== "sold-out",
            quickStatus,
            specialToday: shop.specialText || undefined,
            loyaltyRule: shop.loyaltyRule || undefined,
            whatsappNumber: shop.phone || undefined,
            upiId: shop.upiId?.trim() || undefined,
            avatarUrl: shop.avatarUrl && shop.avatarUrl.length <= 500 ? shop.avatarUrl : undefined,
            products: products.map((p) => ({
              id: p.id,
              name: p.name,
              description: p.description || "",
              price: p.price,
              ...(p.imageUrl && p.imageUrl.length <= 500 ? { imageUrl: p.imageUrl } : {}),
              emoji: p.emoji || "✨",
              inStock: p.inStock,
            })),
          }),
        }).catch(() => {});
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [user, workspaceLoading, needsOnboarding, shop, products, quickStatus]);

  useEffect(() => {
    if (!user || !shop.slug || shop.slug.length < 3 || workspaceLoading || needsOnboarding) {
      return;
    }
    return subscribePublicShopOrders(shop.slug, (items) => {
      setPublicQrOrders(items);
    });
  }, [user, shop.slug, workspaceLoading, needsOnboarding]);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashLocation();
      setRoute(parsed.route);
      setPublicShopSlug(parsed.publicShopSlug);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const navigate = useCallback((next: ScreenRoute) => {
    setRoute(next);
    setPublicShopSlug(null);
    window.location.hash = next;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const openPublicShop = useCallback(
    (targetSlug?: string) => {
      const clean = (targetSlug || shop.slug || "").trim().toLowerCase();
      setRoute("public-shop");
      setPublicShopSlug(clean || null);
      window.location.hash = clean ? `/shop/${clean}` : "public-shop";
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [shop.slug]
  );

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 2800);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const setLanguage = useCallback(
    (lang: LanguageCode) => {
      setLanguageState(lang);
      if (user) {
        void updateFirestoreUserDoc(user.uid, { language: lang }).catch(() => {});
      }
    },
    [user]
  );

  const updateShop = useCallback(
    (patch: Partial<ShopProfile>) => {
      setShop((prev) => {
        const next = { ...prev, ...patch };
        if (user) {
          void saveFirestoreBusinessDoc(user.uid, next, language, quickStatus).catch(() => {});
          if (patch.ownerName || patch.phone) {
            void updateFirestoreUserDoc(user.uid, {
              ...(patch.ownerName ? { displayName: patch.ownerName } : {}),
              ...(patch.phone ? { phone: patch.phone } : {}),
            }).catch(() => {});
          }
        }
        return next;
      });
    },
    [user, language, quickStatus]
  );

  const setQuickStatus = useCallback(
    (status: ShopQuickStatus) => {
      setQuickStatusState(status);
      if (user) {
        void saveFirestoreBusinessDoc(user.uid, shop, language, status).catch(() => {});
      }
    },
    [user, shop, language]
  );

  const applyBusinessPreset = useCallback(
    (presetId: string) => {
      const preset = BUSINESS_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      setShop((prev) => ({
        ...prev,
        businessType: preset.label,
        ...(user
          ? {
              whatYouSell: prev.whatYouSell || preset.sampleShop.whatYouSell || "",
              timings: prev.timings || preset.sampleShop.timings || "9:00 AM – 9:00 PM",
            }
          : preset.sampleShop),
      }));
      if (!user) {
        setProducts(preset.sampleProducts);
      }
    },
    [user]
  );

  const completeOnboarding = useCallback(
    async (submission: OnboardingSubmission) => {
      const targetLang = submission.language || language;
      const nextShop: ShopProfile = {
        ...submission.shop,
        slug:
          submission.shop.slug && submission.shop.slug.length >= 3
            ? submission.shop.slug
            : makeShopSlug(submission.shop.shopName, user?.uid || "shop"),
      };

      setShop(nextShop);
      if (submission.language) {
        setLanguageState(submission.language);
      }

      const createdProducts: ProductItem[] = submission.products.map((item, idx) => {
        const emoji = item.emoji && item.emoji !== "🛍️"
          ? item.emoji
          : inferProductEmoji(item.name, nextShop.businessType, item.emoji || "🛍️");
        return {
          ...item,
          emoji,
          imageUrl:
            item.imageUrl ||
            createProductArtworkDataUrl({
              productName: item.name,
              description: item.description,
              businessType: nextShop.businessType,
              emoji,
              price: item.price,
            }),
          id: `prod-${Date.now()}-${idx}`,
          enquiries: 0,
        };
      });
      setProducts(createdProducts);
      setActiveDraft(buildDraftFromShopAndProduct(nextShop, createdProducts[0]));
      setHasCustomDraft(false);

      if (user) {
        try {
          await saveFirestoreBusinessDoc(user.uid, nextShop, targetLang, quickStatus);
        } catch (err) {
          throw new Error(
            `Business profile save failed: ${err instanceof Error ? err.message : String(err)}`
          );
        }
        try {
          await Promise.all(
            createdProducts.map((p) => saveFirestoreSubItem(user.uid, "products", p))
          );
        } catch (err) {
          throw new Error(
            `Products save failed: ${err instanceof Error ? err.message : String(err)}`
          );
        }
        try {
          await updateFirestoreUserDoc(user.uid, {
            displayName: nextShop.ownerName || user.displayName || "Shop Owner",
            language: targetLang,
            ...(nextShop.phone ? { phone: nextShop.phone } : {}),
            onboardingDone: true,
          });
        } catch (err) {
          throw new Error(
            `User profile update failed: ${err instanceof Error ? err.message : String(err)}`
          );
        }
      }

      setNeedsOnboarding(false);
      showToast(`${nextShop.shopName} is live!`);
      navigate("home");
    },
    [language, navigate, quickStatus, showToast, user]
  );

  const addProduct = useCallback(
    (item: Omit<ProductItem, "id" | "enquiries">) => {
      const emoji = item.emoji && item.emoji !== "🍽️" && item.emoji !== "🛍️"
        ? item.emoji
        : inferProductEmoji(item.name, shop.businessType, item.emoji || "🛍️");
      const newItem: ProductItem = {
        ...item,
        emoji,
        imageUrl:
          item.imageUrl ||
          createProductArtworkDataUrl({
            productName: item.name,
            description: item.description,
            businessType: shop.businessType,
            emoji,
            price: item.price,
          }),
        id: `prod-${Date.now()}`,
        enquiries: 0,
      };
      setProducts((prev) => [newItem, ...prev]);
      if (user) {
        void saveFirestoreSubItem(user.uid, "products", newItem).catch(() => {});
      }
    },
    [shop.businessType, user]
  );

  const updateProduct = useCallback(
    (id: string, patch: Partial<ProductItem>) => {
      setProducts((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          const updated = { ...p, ...patch };
          if (user) {
            void saveFirestoreSubItem(user.uid, "products", updated).catch(() => {});
          }
          return updated;
        })
      );
    },
    [user]
  );

  const toggleProductStock = useCallback(
    (id: string) => {
      setProducts((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          const updated = { ...p, inStock: !p.inStock };
          if (user) {
            void saveFirestoreSubItem(user.uid, "products", updated).catch(() => {});
          }
          return updated;
        })
      );
    },
    [user]
  );

  const handleSetActiveDraft = useCallback((draft: ActivePostDraft) => {
    setHasCustomDraft(true);
    setActiveDraft(draft);
  }, []);

  const addCampaignPost = useCallback(
    (post: Omit<CampaignPost, "id">) => {
      const newPost: CampaignPost = { ...post, id: `camp-${Date.now()}` };
      setCampaignPosts((prev) => [newPost, ...prev]);
      if (user) {
        void saveFirestoreSubItem(user.uid, "campaigns", newPost).catch(() => {});
      }
    },
    [user]
  );

  const addCampaignResult = useCallback(
    (result: Omit<CampaignResultSummary, "id">) => {
      const entry: CampaignResultSummary = { ...result, id: `res-${Date.now()}` };
      setCampaignResults((prev) => [entry, ...prev]);
    },
    []
  );

  const activateCampaign = useCallback(() => {
    setCampaignActivated(true);
    setWeekStrip((prev) =>
      prev.map((d) => (d.status === "today" ? { ...d, status: "done" } : d))
    );
    showToast("Weekly campaign turned on! Reminders ready.");
  }, [showToast]);

  const toggleCustomerConsent = useCallback(
    (id: string) => {
      setCustomers((prev) =>
        prev.map((c) => {
          if (c.id !== id) return c;
          const updated = { ...c, whatsappOk: !c.whatsappOk };
          if (user) {
            void saveFirestoreSubItem(user.uid, "customers", updated).catch(() => {});
          }
          return updated;
        })
      );
    },
    [user]
  );

  const addCustomer = useCallback(
    (customer: Omit<CustomerContact, "id">) => {
      const newCust: CustomerContact = { ...customer, id: `cust-${Date.now()}` };
      setCustomers((prev) => [newCust, ...prev]);
      if (user) {
        void saveFirestoreSubItem(user.uid, "customers", newCust).catch(() => {});
      }
    },
    [user]
  );

  const updateOffer = useCallback(
    (id: string, patch: Partial<OfferTag>) => {
      setOffers((prev) =>
        prev.map((o) => {
          if (o.id !== id) return o;
          const updated = { ...o, ...patch };
          if (user) {
            void saveFirestoreSubItem(user.uid, "offers", updated).catch(() => {});
          }
          return updated;
        })
      );
    },
    [user]
  );

  const addOffer = useCallback(
    (offer: Omit<OfferTag, "id">) => {
      const newOffer: OfferTag = { ...offer, id: `offer-${Date.now()}` };
      setOffers((prev) => [newOffer, ...prev]);
      if (user) {
        void saveFirestoreSubItem(user.uid, "offers", newOffer).catch(() => {});
      }
    },
    [user]
  );

  const addOrder = useCallback(
    (order: Omit<OrderItem, "id">) => {
      const newOrder: OrderItem = { ...order, id: `ord-${Date.now()}` };
      setOrders((prev) => [newOrder, ...prev]);
      if (user) {
        void saveFirestoreSubItem(user.uid, "orders", newOrder).catch(() => {});
      }
    },
    [user]
  );

  const allOrders = React.useMemo(() => {
    const seen = new Set<string>();
    const combined: OrderItem[] = [];
    for (const o of [...publicQrOrders, ...orders]) {
      if (!seen.has(o.id)) {
        seen.add(o.id);
        combined.push(o);
      }
    }
    return combined;
  }, [publicQrOrders, orders]);

  const cycleOrderStatus = useCallback(
    (id: string) => {
      const nextMap: Record<OrderItem["status"], OrderItem["status"]> = {
        New: "Confirmed",
        Confirmed: "Done",
        Done: "New",
      };
      const qrMatch = publicQrOrders.find((o) => o.id === id);
      if (qrMatch) {
        const nextStatus = nextMap[qrMatch.status];
        setPublicQrOrders((prev) =>
          prev.map((o) => (o.id === id ? { ...o, status: nextStatus } : o))
        );
        if (user && shop.slug) {
          void updatePublicShopOrderStatus(shop.slug, id, nextStatus).catch(() => {});
        }
        return;
      }

      setOrders((prev) =>
        prev.map((o) => {
          if (o.id !== id) return o;
          const updated = { ...o, status: nextMap[o.status] };
          if (user) {
            void saveFirestoreSubItem(user.uid, "orders", updated).catch(() => {});
          }
          return updated;
        })
      );
    },
    [publicQrOrders, shop.slug, user]
  );

  const toggleTask = useCallback((id: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
    );
  }, []);

  const openWhatsAppSheet = useCallback((opts: Omit<WhatsAppRequest, "isOpen">) => {
    setWhatsappSheet({ ...opts, isOpen: true });
  }, []);

  const closeWhatsAppSheet = useCallback(() => {
    setWhatsappSheet((prev) => ({ ...prev, isOpen: false }));
  }, []);

  const openInstagramSheet = useCallback((opts: Omit<InstagramSheetRequest, "isOpen">) => {
    setInstagramSheet({ ...opts, isOpen: true });
  }, []);

  const closeInstagramSheet = useCallback(() => {
    setInstagramSheet((prev) => ({ ...prev, isOpen: false }));
  }, []);

  const publishFeedPost = useCallback(
    (post: Omit<FeedPostItem, "id">) => {
      const newPost: FeedPostItem = { ...post, id: `feed-${Date.now()}` };
      setFeedPosts((prev) => [newPost, ...prev]);
      if (user) {
        void saveFirestoreSubItem(user.uid, "contentItems", newPost).catch(() => {});
      }
      showToast(
        post.channel === "Instagram"
          ? `Saved ${post.format === "reel" ? "Instagram Reel" : "Instagram Post"} to your feed!`
          : "Saved post to your shop feed!"
      );
    },
    [showToast, user]
  );

  const incrementUsage = useCallback(
    (kind: "ai" | "export") => {
      const scopeKey = user?.uid || "demo";
      setUsageCounters((prev) => {
        const next: UsageCounters = {
          aiCallsUsed: kind === "ai" ? prev.aiCallsUsed + 1 : prev.aiCallsUsed,
          exportsUsed: kind === "export" ? prev.exportsUsed + 1 : prev.exportsUsed,
        };
        try {
          localStorage.setItem(`marketmate_usage_${scopeKey}`, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    [user?.uid]
  );

  const upgradePlan = useCallback(
    async (nextPlan: PlanTier, cycle: BillingCycle) => {
      const scopeKey = user?.uid || "demo";
      setPlan(nextPlan);
      setBillingCycle(cycle);
      try {
        localStorage.setItem(`marketmate_plan_${scopeKey}`, nextPlan);
      } catch {
        // ignore
      }

      if (user) {
        try {
          const token = await getIdToken();
          if (token) {
            await fetch("/api/v1/users/me/plan", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({ plan: nextPlan, billingCycle: cycle }),
            });
          }
        } catch {
          // Preview/local fallback already applied above
        }
      }

      const label = getPlanDefinition(nextPlan).name;
      showToast(`Switched to ${label} plan!`);
    },
    [getIdToken, showToast, user]
  );

  const purchaseAddon = useCallback(
    (addonId: string, title: string) => {
      const scopeKey = user?.uid || "demo";
      setPurchasedAddons((prev) => {
        if (prev.includes(addonId)) return prev;
        const next = [...prev, addonId];
        try {
          localStorage.setItem(`marketmate_addons_${scopeKey}`, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      showToast(`Activated "${title}" for your shop!`);
    },
    [showToast, user?.uid]
  );

  const resetDemoData = useCallback(() => {
    if (user) {
      setNeedsOnboarding(true);
      navigate("onboarding");
      showToast("Re-opened your shop & products setup.");
      return;
    }
    setLanguageState("English");
    setShop(INITIAL_SHOP);
    setQuickStatusState("open");
    setProducts(INITIAL_PRODUCTS);
    setActiveDraft(INITIAL_DRAFT);
    setCampaignPosts(INITIAL_CAMPAIGN_POSTS);
    setCampaignResults(INITIAL_CAMPAIGN_RESULTS);
    setPreferredCampaignAudience(null);
    setCampaignActivated(false);
    setWeekStrip(INITIAL_WEEK_STRIP);
    setCustomers(INITIAL_CUSTOMERS);
    setLoyaltyStamps(4);
    setOffers(INITIAL_OFFERS);
    setOrders(INITIAL_ORDERS);
    setTasks(INITIAL_TASKS);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    showToast("Sample shop data restored.");
  }, [navigate, showToast, user]);

  return (
    <AppContext.Provider
      value={{
        route,
        publicShopSlug,
        openPublicShop,
        navigate,
        language,
        setLanguage,
        shop,
        updateShop,
        applyBusinessPreset,
        quickStatus,
        setQuickStatus,
        products,
        addProduct,
        updateProduct,
        toggleProductStock,
        activeDraft,
        setActiveDraft: handleSetActiveDraft,
        campaignPosts,
        addCampaignPost,
        setCampaignPosts,
        campaignResults,
        addCampaignResult,
        preferredCampaignAudience,
        setPreferredCampaignAudience,
        campaignActivated,
        activateCampaign,
        weekStrip,
        customers,
        toggleCustomerConsent,
        addCustomer,
        loyaltyStamps,
        setLoyaltyStamps,
        offers,
        updateOffer,
        addOffer,
        orders: allOrders,
        addOrder,
        cycleOrderStatus,
        tasks,
        toggleTask,
        pendingAiJob,
        setPendingAiJob,
        toastMessage,
        showToast,
        whatsappSheet,
        openWhatsAppSheet,
        closeWhatsAppSheet,
        instagramSheet,
        openInstagramSheet,
        closeInstagramSheet,
        feedPosts,
        publishFeedPost,
        resetDemoData,
        workspaceLoading,
        needsOnboarding,
        completeOnboarding,
        plan,
        planInfo,
        billingCycle,
        usageCounters,
        incrementUsage,
        upgradePlan,
        purchasedAddons,
        purchaseAddon,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
