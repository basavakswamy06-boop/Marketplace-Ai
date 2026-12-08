import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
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
} from "../../src/data/sampleData";
import { getPlanDefinition } from "../../src/data/plansData";

const mockAppState = {
  route: "home" as const,
  publicShopSlug: null,
  openPublicShop: vi.fn(),
  navigate: vi.fn(),
  language: "English" as const,
  setLanguage: vi.fn(),
  shop: INITIAL_SHOP,
  updateShop: vi.fn(),
  applyBusinessPreset: vi.fn(),
  quickStatus: "open" as const,
  setQuickStatus: vi.fn(),
  products: INITIAL_PRODUCTS,
  addProduct: vi.fn(),
  updateProduct: vi.fn(),
  toggleProductStock: vi.fn(),
  activeDraft: INITIAL_DRAFT,
  setActiveDraft: vi.fn(),
  campaignPosts: INITIAL_CAMPAIGN_POSTS,
  addCampaignPost: vi.fn(),
  setCampaignPosts: vi.fn(),
  campaignResults: INITIAL_CAMPAIGN_RESULTS,
  addCampaignResult: vi.fn(),
  preferredCampaignAudience: null,
  setPreferredCampaignAudience: vi.fn(),
  campaignActivated: false,
  activateCampaign: vi.fn(),
  weekStrip: INITIAL_WEEK_STRIP,
  customers: INITIAL_CUSTOMERS,
  toggleCustomerConsent: vi.fn(),
  addCustomer: vi.fn(),
  loyaltyStamps: 4,
  setLoyaltyStamps: vi.fn(),
  offers: INITIAL_OFFERS,
  updateOffer: vi.fn(),
  addOffer: vi.fn(),
  orders: INITIAL_ORDERS,
  addOrder: vi.fn(),
  cycleOrderStatus: vi.fn(),
  tasks: INITIAL_TASKS,
  toggleTask: vi.fn(),
  pendingAiJob: null,
  setPendingAiJob: vi.fn(),
  toastMessage: null,
  showToast: vi.fn(),
  whatsappSheet: { isOpen: false, title: "", message: "" },
  openWhatsAppSheet: vi.fn(),
  closeWhatsAppSheet: vi.fn(),
  instagramSheet: {
    isOpen: false,
    mode: "post" as const,
    productName: "",
    priceInr: 100,
    headline: "",
    caption: "",
    hashtags: "",
  },
  openInstagramSheet: vi.fn(),
  closeInstagramSheet: vi.fn(),
  feedPosts: [],
  publishFeedPost: vi.fn(),
  resetDemoData: vi.fn(),
  workspaceLoading: false,
  needsOnboarding: false,
  completeOnboarding: vi.fn(),
  plan: "free" as const,
  planInfo: getPlanDefinition("free"),
  billingCycle: "monthly" as const,
  usageCounters: { aiCallsUsed: 12, exportsUsed: 3 },
  incrementUsage: vi.fn(),
  upgradePlan: vi.fn(),
  purchasedAddons: [],
  purchaseAddon: vi.fn(),
};

vi.mock("../../src/context/AppContext", () => ({
  useApp: () => mockAppState,
}));

vi.mock("../../src/context/AuthContext", () => ({
  useAuth: () => ({
    user: null,
    authLoading: false,
    authError: null,
    demoBypass: true,
    setDemoBypass: vi.fn(),
    clearAuthError: vi.fn(),
    signInWithEmail: vi.fn(),
    signUpWithEmail: vi.fn(),
    signInWithGoogle: vi.fn(),
    signOutUser: vi.fn(),
    getIdToken: vi.fn().mockResolvedValue(null),
  }),
}));

import { BillingScreen } from "../../src/screens/BillingScreen";
import { CampaignPlanner } from "../../src/screens/CampaignPlanner";
import { CustomerSegments } from "../../src/screens/CustomerSegments";
import { InsightsAnalytics } from "../../src/screens/InsightsAnalytics";
import { OffersMargin } from "../../src/screens/OffersMargin";
import { SettingsScreen } from "../../src/screens/SettingsScreen";

describe("Phase 6: Prototype Feature & Accessibility UI Verification", () => {
  it("renders CampaignPlanner with product & target audience generator and campaign results optimization", () => {
    const html = renderToStaticMarkup(React.createElement(CampaignPlanner));
    expect(html).toContain("Suggest Campaign by Product &amp; Target Audience");
    expect(html).toContain("Campaign Results &amp; Improvement Suggestions");
    expect(html).toContain("Generate Tailored Campaign");
    expect(html).toContain("aria-label=\"Main navigation\"");
  });

  it("renders CustomerSegments as a full Customer Segmentation Dashboard", () => {
    const html = renderToStaticMarkup(React.createElement(CustomerSegments));
    expect(html).toContain("Customer Segmentation Dashboard");
    expect(html).toContain("Repeat Regulars");
    expect(html).toContain("Nearby Walk-In Neighbours");
    expect(html).toContain("Identify groups with AI");
  });

  it("renders OffersMargin with AI-recommended margin-safe promotional offers", () => {
    const html = renderToStaticMarkup(React.createElement(OffersMargin));
    expect(html).toContain("Recommended Promotional Offers &amp; Discounts");
    expect(html).toContain("100% Margin Guarded");
    expect(html).toContain("+ Add Offer");
  });

  it("renders InsightsAnalytics with KPIs, funnel, and campaign improvement loop", () => {
    const html = renderToStaticMarkup(React.createElement(InsightsAnalytics));
    expect(html).toContain("Live Business Analytics");
    expect(html).toContain("Conversion Funnel");
    expect(html).toContain("Campaign Results &amp; Improvement Suggestions");
    expect(html).toContain("Product Demand &amp; Margin Performance");
  });

  it("renders BillingScreen with revenue model, target customers, competitor comparison, and expansion plan", () => {
    const html = renderToStaticMarkup(React.createElement(BillingScreen));
    expect(html).toContain("Target Customers");
    expect(html).toContain("Competitor Comparison");
    expect(html).toContain("How MarketMate AI Expands to More Businesses");
    expect(html).toContain("Marketing Agency");
  });

  it("renders SettingsScreen with business profile, target audience, and marketing goal fields", () => {
    const html = renderToStaticMarkup(React.createElement(SettingsScreen));
    expect(html).toContain("Shop Setup &amp; Language");
    expect(html).toContain("Target Audience");
    expect(html).toContain("Primary Marketing Goal");
  });
});
