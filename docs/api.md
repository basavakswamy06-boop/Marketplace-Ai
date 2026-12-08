# MarketMate AI — REST API Reference

All API responses return a uniform JSON envelope:
```json
{
  "ok": true,
  "data": { ... },
  "error": null,
  "warnings": []
}
```
Private endpoints require `Authorization: Bearer <Firebase ID Token>`. Every business resource enforces strict `ownerId` isolation.

## Health & Packs (Public)
- `GET /api/health` / `GET /api/v1/health` — Service health probe
- `GET /api/v1/packs` — List all 8 typed business packs
- `GET /api/v1/packs/:packId` — Get one business pack configuration
- `GET /api/v1/public/shops/:slug` — Public shop page snapshot (reads ONLY sanitised `publicShops/{slug}`)

## Custom Pack AI (`other` Pack)
- `POST /api/v1/packs/other/draft` — Generate unconfirmed custom pack draft from owner description (auth + quota)
- `POST /api/v1/packs/other/confirm` — Validate and confirm edited custom pack draft

## User & Quotas (Authenticated)
- `GET /api/v1/users/me` — Get or initialize owner profile
- `PATCH /api/v1/users/me` — Update displayName, phone, language, onboardingDone, simpleMode, textScale (`plan` is server-only)
- `GET /api/v1/users/me/usage` — View monthly AI & poster quota usage and remaining limits

## Businesses (Owner-Scoped)
- `GET /api/v1/businesses` — List owner's shops
- `POST /api/v1/businesses` — Onboard shop (auto-seeds pack sample products + publishes `publicShops/{slug}`)
- `GET /api/v1/businesses/:bid` — Get shop profile
- `PATCH /api/v1/businesses/:bid` — Update shop profile / open status / specialToday (auto-syncs `publicShops/{slug}`)
- `DELETE /api/v1/businesses/:bid` — Delete shop & public snapshot
- `POST /api/v1/businesses/:bid/publish-shop` — Force re-publish sanitised public shop snapshot

## Catalog, Offers, CRM, Orders & Analytics (Owner-Scoped)
- `GET/POST /api/v1/businesses/:bid/products`, `PATCH/DELETE /api/v1/businesses/:bid/products/:id`
- `GET/POST /api/v1/businesses/:bid/content`, `PATCH /api/v1/businesses/:bid/content/:id` (Trust Guard checked)
- `GET/POST /api/v1/businesses/:bid/campaigns`, `GET/POST /api/v1/businesses/:bid/campaigns/:id/results`
- `GET/POST /api/v1/businesses/:bid/segments`, `POST /api/v1/businesses/:bid/segments/refresh`
- `GET/POST /api/v1/businesses/:bid/offers`, `POST /api/v1/businesses/:bid/offers/preview` (Margin Guard)
- `GET/POST /api/v1/businesses/:bid/customers` (tracks explicit WhatsApp consent)
- `GET/POST /api/v1/businesses/:bid/orders`, `PATCH /api/v1/businesses/:bid/orders/:id` (marking `done` logs sales)
- `GET /api/v1/businesses/:bid/loyalty`, `POST /api/v1/businesses/:bid/loyalty/:customerId/stamp`, `POST .../redeem`
- `GET/POST /api/v1/businesses/:bid/subscriptions`, `PATCH /api/v1/businesses/:bid/subscriptions/:id`
- `GET/POST /api/v1/businesses/:bid/sales`
- `GET /api/v1/businesses/:bid/insights` (data-backed sales summary + insights)

## Gemini AI & Magic Command Orchestrator (Auth + AI Rate Limit + Quota)
- `POST /api/v1/businesses/:bid/ai/command` — Natural-language/voice command orchestrator (with confirmation gate & `agentRuns` audit)
- `POST /api/v1/businesses/:bid/ai/snap` — Snap photo -> product extraction + captions + optional poster
- `POST /api/v1/businesses/:bid/ai/content` — Pack-tailored captions, statuses, broadcasts, replies
- `POST /api/v1/businesses/:bid/ai/poster` — Promotional poster image generation
- `POST /api/v1/businesses/:bid/ai/campaign-plan` — Multi-day campaign calendar generator
- `POST /api/v1/businesses/:bid/ai/ledger-scan` — Vision extraction of handwritten sales register
- `POST /api/v1/businesses/:bid/ai/local-events` — Upcoming local festival & event hooks
- `GET /api/v1/businesses/:bid/ai/runs` — Server audit log of past AI command runs
