# MarketMate AI — Smart Marketing Assistant for Small Businesses

**An affordable, AI-powered digital marketing platform that helps small businesses, local shops, cafés, restaurants, and home-based sellers create a business profile, generate multilingual promotional content, plan product- and audience-targeted campaigns, segment customers, recommend profit-safe offers, and optimize performance from campaign analytics—without hiring a marketing agency.**

- **Live App (Firebase Hosting):** https://gen-lang-client-0057040830.web.app
- **GitHub Repository:** https://github.com/basavakswamy06-boop/Marketplace-Ai

---

## 1. Problem Statement Alignment & Traceability Matrix

MarketMate AI directly implements all **7 Core Requirements** and **6 Expected Prototype Features** of the *MarketMate AI – Smart Marketing Assistant for Small Businesses* brief:

| Core Requirement | Expected Prototype Feature | Implementation in MarketMate AI |
| :--- | :--- | :--- |
| **1. Create a business profile** | Business registration / profile page + Product/service input | Voice & form onboarding ([`Onboarding.tsx`](src/screens/Onboarding.tsx)), category presets ([`BusinessTypePicker.tsx`](src/screens/BusinessTypePicker.tsx)), profile & target audience editor ([`SettingsScreen.tsx`](src/screens/SettingsScreen.tsx)), product catalog ([`ProductsScreen.tsx`](src/screens/ProductsScreen.tsx)), `POST/PATCH /api/v1/businesses` |
| **2. Generate social media captions & promotional content** | AI-based content generation | Snap-to-Post ([`SnapCamera.tsx`](src/screens/SnapCamera.tsx) → [`SnapResult.tsx`](src/screens/SnapResult.tsx)), Voice Magic Orb ([`MagicCommandSheet.tsx`](src/screens/MagicCommandSheet.tsx)), Templates ([`TemplatesScreen.tsx`](src/screens/TemplatesScreen.tsx)), Brand Kit & Posters ([`BrandStudioScreen.tsx`](src/screens/BrandStudioScreen.tsx)), `POST /api/v1/businesses/:bid/ai/content` |
| **3. Suggest marketing campaigns based on product & target audience** | Campaign planner | Interactive AI Campaign Strategist in [`CampaignPlanner.tsx`](src/screens/CampaignPlanner.tsx) + [`marketingAdvisor.ts`](src/utils/marketingAdvisor.ts) (`buildTailoredCampaignPlan`) + `POST /api/v1/businesses/:bid/ai/campaign-plan` |
| **4. Identify potential customer groups** | Customer segmentation dashboard | Full Segmentation Dashboard in [`CustomerSegments.tsx`](src/screens/CustomerSegments.tsx) (`deriveCustomerGroupInsights` + Gemini AI group discovery) + backend [`segmentation.ts`](src/lib/segmentation.ts) & `POST /api/v1/businesses/:bid/segments/refresh` |
| **5. Recommend promotional offers & discounts** | Margin-safe offer recommender | AI + deterministic Margin-Guarded Offer Recommender in [`OffersMargin.tsx`](src/screens/OffersMargin.tsx) (`recommendSafePromotionalOffers`) + [`pricing.ts`](src/lib/pricing.ts) & `POST /api/v1/businesses/:bid/offers/preview` |
| **6. Display basic marketing performance analytics** | Basic analytics dashboard | Live KPIs, Shop Health Score, Conversion Funnel, Weekly Momentum, Channel Mix & Product Matrix in [`InsightsAnalytics.tsx`](src/screens/InsightsAnalytics.tsx) + [`analyticsEngine.ts`](src/utils/analyticsEngine.ts) + `GET /api/v1/businesses/:bid/insights` |
| **7. Suggest improvements based on campaign results** | Campaign results tracking & AI optimization | Campaign Results Logger + CTR/Conversion/ROAS analysis + AI Coach Improvement Suggestions in [`CampaignPlanner.tsx`](src/screens/CampaignPlanner.tsx) & [`InsightsAnalytics.tsx`](src/screens/InsightsAnalytics.tsx) + [`analytics.ts`](src/lib/analytics.ts) |

---

## 2. Business Requirements Summary

Full details are also available in [`docs/business-plan.md`](docs/business-plan.md) and inside the in-app **Plans & Business Strategy** view ([`BillingScreen.tsx`](src/screens/BillingScreen.tsx)):

### Target Customers
- **Local Cafés, Bakeries & Restaurants:** Daily meal-time campaigns, margin-safe combos, printable Table QR tents, and Google review boosters.
- **Kirana, Grocery & Neighbourhood Retail Shops:** Festival offers, weekly WhatsApp catalog broadcasts, and repeat neighbourhood buyer loyalty.
- **Home Kitchens, Florists & Boutiques:** Low-cost product visuals, pre-order reminders, and direct zero-commission UPI QR storefronts.

### How the Platform Generates Revenue
- **Freemium SaaS Subscriptions:**
  - **Free (₹0/mo):** 5 products, 60 AI generations/mo, 15 poster exports/mo, QR storefront.
  - **Starter (₹299/mo or ₹2,990/yr):** 50 products, 300 AI generations/mo, 80 watermark-free HD exports/mo, Brand Kit & Campaign Planner.
  - **Growth (₹799/mo or ₹7,990/yr):** Unlimited products, 1,500 AI generations/mo, AI raster images, n8n WhatsApp Autopilot, white-label storefront.
- **Add-On Boost Packs:** Festival Campaign Pack (₹99), Local Discovery Spotlight (₹199/week), Custom Domain & WhatsApp Setup (₹499).
- **B2B Partnerships:** White-label merchant onboarding with POS providers and local merchant associations.

### How Small Businesses Benefit
- **Replaces ₹15,000–₹35,000/mo agencies** with instant, multilingual AI campaigns across 7 Indian languages.
- **Protects unit profitability** via automatic **Margin Guard** checks before publishing discounts.
- **Eliminates 18%–30% aggregator commissions** via direct shareable storefronts (`/#/shop/<slug>`) and dynamic UPI payment QR codes.

### Competitor Comparison

| Capability | MarketMate AI | Marketing Agency | Generic Design Tools | Delivery Aggregators |
| :--- | :--- | :--- | :--- | :--- |
| **Monthly Cost** | **₹0 – ₹799/mo** | ₹15,000 – ₹35,000/mo | ₹500 – ₹1,800/mo | 18% – 30% commission |
| **AI Copy + Visuals (7 Languages)** | **Built-in (1-tap / voice)** | Manual (days) | Templates only | None |
| **Product & Audience Campaign Planner** | **Automated** | Manual retainer | None | None |
| **Margin-Safe Offer Guard** | **Automatic SKU check** | Manual | None | Pushes deep discounts |
| **Direct Customer List & UPI QR** | **100% owner-owned** | Extra fee | None | Platform-locked |

### Expansion Plan
- **Pack-Driven Multi-Vertical Scaling:** Modular [`BusinessPack`](src/packs/definitions.ts) registry + AI custom pack generator ([`otherPackGenerator.ts`](src/packs/otherPackGenerator.ts)) enables rapid expansion to salons, pharmacies, coaching centers, and electronics stores.
- **Regional Language & Channel Growth:** Expand from 7 to 15+ Indian languages, WhatsApp Business Cloud API, ONDC catalog sync, and multi-branch franchise analytics.

---

## 3. Technology Stack

| Layer | Technologies Used |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons |
| **Backend** | Node.js, Express (`server.ts`, `src/server/createApp.ts`), Zod, Pino, Helmet, Express Rate Limit |
| **Database & Auth** | Firebase Authentication, Cloud Firestore (owner-isolated Security Rules in `firestore.rules`), Firebase Hosting |
| **AI** | Gemini API (`@google/genai` server-side + Firebase AI Logic `firebase/ai` client-side) |
| **Analytics** | Custom Analytics & Profitability Engine (`src/utils/analyticsEngine.ts`, `src/lib/analytics.ts`, `src/utils/marketingAdvisor.ts`) with CSV export |
| **Testing** | Vitest, Supertest, ESLint Security Rules check |

---

## 4. Key Features

- **Business Onboarding & Catalog:** Multilingual voice/text onboarding (`Onboarding.tsx`), 8 business packs + AI custom pack, product image studio (`ProductImageCreatorModal.tsx`).
- **AI Content & Brand Studio:** Snap-to-Post (`SnapCamera` → `SnapResult`), Voice Magic Orb (`MagicCommandSheet`), 1:1 / 4:5 / 9:16 posters & custom SVG/PNG logos (`BrandStudioScreen`), Restaurant & Café Daypart Hub (`RestaurantPromoStudio`).
- **Product & Audience Campaign Planner:** Select product + customer segment + goal to generate multi-day omnichannel campaigns, log results (views, enquiries, orders, revenue, spend), and get AI improvement recommendations (`CampaignPlanner.tsx`).
- **Customer Segmentation Dashboard:** Identifies data-backed & AI potential groups (`VIP Regulars`, `Repeat Regulars`, `Nearby Walk-Ins`, `WhatsApp Broadcast Ready`), consent tracking, and 1-click campaign launch (`CustomerSegments.tsx`).
- **Safe-Profit Offer Recommender & Margin Guard:** Recommends profitable combos/discounts and blocks loss-making promos (`OffersMargin.tsx`).
- **Analytics & AI Growth Coach:** Shop Health Score, Conversion Funnel, Weekly Momentum, Product Margin Matrix, Campaign Results Improvement Loop, Voice Brief, and CSV Export (`InsightsAnalytics.tsx`).
- **Public Storefront, Orders & UPI QR:** Shareable shop page (`/#/shop/<slug>`), table QR tents, dynamic `upi://pay` QR codes, and WhatsApp/n8n autopilot (`PublicShopPage.tsx`, `MyShopQr.tsx`, `AutomationStudioScreen.tsx`).

---

## 5. Getting Started Locally

### Prerequisites
- Node.js 20+
- npm

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment
Copy `.env.example` to `.env` and set your keys (`GEMINI_API_KEY`, `FIREBASE_PROJECT_ID`, etc.):
```bash
cp .env.example .env
```

### 3. Run in Development
```bash
npm run dev
```
The frontend and Express API server run at `http://localhost:3000`.

### 4. Test & Build
```bash
npm test
npm run build
npx eslint firestore.rules
```

### 5. Deploy to Firebase Hosting
```bash
npm run build
npx -y firebase-tools@latest deploy --only hosting --project gen-lang-client-0057040830
```
