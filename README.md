# MarketMate AI

**Smart AI Marketing, Visual Studio, Digital Menu & QR/UPI Storefront for Local Shops, Restaurants, and Cafés.**

- **Live App (Firebase Hosting):** https://gen-lang-client-0057040830.web.app
- **GitHub Repository:** https://github.com/basavakswamy06-boop/Marketplace-Ai

---

## Overview

MarketMate AI helps local shop owners, restaurants, cafés, bakeries, and neighborhood businesses create studio-grade product visuals, write multilingual marketing campaigns, protect their profit margins, and accept direct QR/UPI orders—without needing a designer or marketing agency.

---

## Key Features

### 1. AI Marketing & Snap-to-Post
- **Snap & Promote (`SnapCamera` → `AiProcessing` → `SnapResult`):** Photograph a dish or product (or pick from your catalog) and generate 3 caption styles (*Friendly & Warm*, *Weekend Buzz*, *Quick & Crisp*), a price poster preview, and a 15-second Instagram Reel script.
- **Voice / Magic Command (`MagicCommandSheet`):** Speak or type a promotion request in English, Hindi, Kannada, Tamil, Telugu, Marathi, or Bengali to generate a single post or a full weekly campaign plan.
- **Home Feature Slideshow (`FeatureSlideshow`):** Interactive 5-slide showcase on the Home dashboard highlighting each core workflow with direct deep links.

### 2. Creative Product Image Studio & Brand Kit
- **Product Image Creator (`ProductImageCreatorModal` & `productImageGenerator.ts`):**
  - **Studio Art:** Instant, zero-cost product artwork tailored to the product name, category, icon, badge (`FRESH PICK`, `BESTSELLER`, `SPECIAL`, `HANDMADE`, `NEW`), and optional `₹` price tag across 5 themes (*Studio Glow*, *Festive Bazaar*, *Fresh Organic*, *Royal Boutique*, *Pop Art Sky*).
  - **AI Create:** Generates product images via Firebase AI Logic / Gemini (`POSTER_IMAGE`) with free-tier Gemini SVG illustration fallback.
  - **Upload:** Upload and auto-resize photos from your device.
- **Brand Studio (`BrandStudioScreen`):** Design custom SVG/PNG business logos, copy AI-written Instagram bios, and export 1:1 Instagram Post, 4:5 Poster, and 9:16 Reel Cover PNGs.

### 3. Restaurant & Café Growth Hub (`RestaurantPromoStudio`)
- **Meal-Time Campaigns (Dayparts):** Targeted promo copy for *Morning Brew & Breakfast* (`7:30–10:30 AM`), *Office Lunch Rush* (`11:30 AM–2:30 PM`), *Evening Chai & Snacks* (`4:00–6:30 PM`), and *Dinner & Family Takeaway* (`7:00–10:00 PM`).
- **Margin-Safe Combo Builder:** Bundle 2–3 menu items, preview combined cost and live margin percentage with **Margin Guard**, add the combo directly to the menu with generated artwork, or launch a combo promo.
- **Printable Table QR Tents:** Generate and download printable `1080×1350` PNG Table Tent / Counter QR posters with optional guest Wi-Fi details. Scanning a table QR opens `/#/shop/<slug>?table=<Table>` and tags orders with the table number.
- **Google Review Booster:** Save your Google Maps review link and send post-meal WhatsApp review requests in one tap.

### 4. Connected Channels (Auto Copy & Paste)
- **WhatsApp, Instagram, Facebook & Zomato (`ConnectedChannelsCard`, `ChannelPublishBar`):**
  - Link your WhatsApp Business number, Instagram `@handle`, Facebook Page URL, and Zomato listing URL in **Settings** or **WhatsApp Autopilot**.
  - One tap formats the Post, Reel script, or dish update for that platform, automatically copies it to your clipboard, and opens the target app ready to paste.

### 5. Digital Storefront, Orders, Margins & Analytics
- **Public Shop & UPI QR (`MyShopQr`, `PublicShopPage`):** Shareable storefront (`/#/shop/<slug>`), printable storefront QR, and dynamic UPI payment QR generation (`upi://pay?...`).
- **Safe-Profit Margin Guard (`OffersMargin`):** Validates discounts against product cost prices and uses AI to suggest profitable alternatives.
- **WhatsApp Autopilot (`AutomationStudioScreen`):** Build scheduled n8n AI agents for opted-in customer segments and export ready-to-import n8n workflow JSON.
- **Insights & Analytics (`InsightsAnalytics`):** Shop health score, revenue/conversion tracking, and AI retail coach recommendations.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons
- **Backend:** Express (`server.ts`, `src/routes/`), Zod validation, Pino logger, Helmet, Express Rate Limit
- **AI & Cloud:** `@google/genai`, Firebase Auth, Cloud Firestore, Firebase AI Logic (`firebase/ai`), Firebase Hosting
- **Testing:** Vitest, Supertest

---

## Project Structure

```text
├── public/images/showcase/   # Home slideshow feature illustrations
├── src/
│   ├── ai/                   # Server-side Gemini client, prompts, schemas, orchestrator
│   ├── components/           # AppShell, FeatureSlideshow, ProductImageCreatorModal, ChannelPublishBar, etc.
│   ├── config/               # Env schema, Firebase client/admin, model constants
│   ├── context/              # AppContext & AuthContext
│   ├── data/                 # Sample presets, templates, plans, n8n workflow template
│   ├── lib/                  # Analytics, pricing, segmentation, trustGuard
│   ├── middleware/           # Auth, anti-bot, rate limiting, security, validation
│   ├── packs/                # Business pack definitions & registry
│   ├── repositories/         # Firestore repositories & public shop projection
│   ├── routes/               # Express v1 API & legacy Gemini routes
│   ├── screens/              # All application screens (Home, Products, BrandStudio, RestaurantPromoStudio, etc.)
│   ├── services/             # AI workflow, business, operations, quota, Firebase AI client
│   ├── types/                # Domain, API, frontend types & Zod schemas
│   └── utils/                # Product image generator, connected channels, QR/UPI, analytics engine
├── tests/                    # Phase 1–5 unit & API integration tests
├── firebase.json             # Firebase Hosting & Firestore configuration
└── server.ts                 # Express + Vite dev/prod server entry point
```

---

## Getting Started Locally

### Prerequisites
- Node.js 20+
- npm

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment
Copy `.env.example` to `.env` and fill in your keys (such as `GEMINI_API_KEY` and `FIREBASE_PROJECT_ID` if running the Express backend):
```bash
cp .env.example .env
```

### 3. Run in Development
```bash
npm run dev
```
The app and API server run at `http://localhost:3000`.

### 4. Build & Test
```bash
npm run build
npm test
```

### 5. Deploy Frontend to Firebase Hosting
```bash
npm run build
npx -y firebase-tools@latest deploy --only hosting --project gen-lang-client-0057040830
```
