# MarketMate AI — Business Packs & Data Model (Phase 2)

## Business Packs (`/src/packs`)
All onboarding, content generation, campaign planning, offer suggestions, and voice command prompts read strictly from the resolved `BusinessPack` (`resolveEffectivePack(business)`). Business-type logic is never hard-coded inside services, AI prompts, or routes.

Supported pack IDs:
- `restaurant` — emphasises `daily_specials`, `combo_deals`, `bulk_party_orders`, `quick_catalog`
- `bakery` — emphasises `pre_orders`, `fresh_batch_alerts`, `festival_hampers`, `quick_catalog`
- `snacks` — emphasises `fresh_batch_alerts`, `combo_deals`, `festival_hampers`, `daily_specials`
- `flowers` — emphasises `pre_orders`, `festival_hampers`, `subscriptions`, `whatsapp_reorder`
- `pan_tea` — emphasises `loyalty_stamps`, `combo_deals`, `fresh_batch_alerts`, `daily_specials`
- `grocery` — emphasises `whatsapp_reorder`, `daily_specials`, `combo_deals`, `quick_catalog`
- `home_kitchen` — emphasises `subscriptions`, `pre_orders`, `daily_specials`, `whatsapp_reorder`
- `other` — owner describes their business; `generateCustomPackDraft()` generates a Zod-validated `CustomBusinessPackDraft` using Gemini Flash (with deterministic fallback), which the owner confirms via `confirmCustomPackDraft()` before saving on `businesses/{bid}.customPack`.

## Firestore Collections & Ownership Model
Every private document stores `ownerId` (= Firebase Auth `uid`), `createdAt`, and `updatedAt` (ISO-8601 strings via typed Firestore converters).

### Top-Level Collections
- `users/{uid}` — Owner preferences & server-managed `plan` (`free | starter | growth`)
- `businesses/{bid}` — Shop configuration, brand voice, hours, `publicFields` toggles, unique `slug`, optional `customPack`
- `publicShops/{slug}` — **Server-written sanitised snapshot ONLY** produced by `buildPublicShopSnapshot(business, products)`. Excludes `ownerId`, `costPrice`, margins, budgets, `bannedWords`, and inactive products. Public pages read ONLY this collection.
- `usage/{uid}_{yyyymm}` — **Server-written** monthly AI quota counters.

### Business Subcollections (`businesses/{bid}/*`)
Every read/write verifies BOTH parent `businesses/{bid}.ownerId === auth.uid` AND child `doc.ownerId === auth.uid`:
- `products/{pid}`
- `contentItems/{cid}`
- `campaigns/{id}`
- `segments/{id}`
- `offers/{id}`
- `customers/{id}`
- `orders/{id}`
- `loyalty/{customerId}`
- `subscriptions/{id}`
- `sales/{id}`
- `campaignResults/{id}`
- `insights/{id}` (server-written)
- `events/{id}` (server-written)
- `agentRuns/{id}` (server-written)
