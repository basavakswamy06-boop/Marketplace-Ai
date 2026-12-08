# MarketMate AI — Backend Architecture (Phase 1 Foundation)

## Runtime Choice
- **Node.js + Express (`server.ts` + `src/server/createApp.ts`)** with **Firebase Admin SDK** (`firebase-admin`) and **Gemini API** (`@google/genai`, server-side only).
- Chosen because this environment provides a full persistent Node.js server runtime (`tsx server.ts` / `node server.ts` on port 3000) capable of hosting both the Express REST API (`/api/*`) and SPA frontend cleanly, with direct `supertest` testability.

## Directory Layout
- `/src/config`: Boot-time Zod env validation (`env.ts`), centralized Gemini model constants (`models.ts`), rate limits/quotas (`constants.ts`), redacted `pino` logger (`logger.ts`), and singleton Firebase Admin SDK (`firebase.ts`).
- `/src/middleware`: Request correlation ID (`requestId.ts`), Helmet CSP + allow-list CORS + HTTPS enforcement (`security.ts`), Firebase ID token verification (`auth.ts`), Zod request validation (`validate.ts`), per-IP/per-user rate limiting (`rateLimit.ts`), and central safe error handling (`errorHandler.ts`).
- `/src/repositories`: Owner-isolated repository base (`baseRepository.ts`) enforcing `ownerId` checks on every read and mutation.
- `/src/routes`: Modular Express routers (`health.ts`, `index.ts`).
- `/src/services`, `/src/ai`, `/src/lib`, `/src/packs`: Domain layers populated in Phases 2–5.
- `/src/types`: Consistent API envelope (`{ok, data, error, warnings}`), typed `AppError` hierarchy, and shared types.
- `/tests`: Vitest + Supertest unit and integration test suites.
- `firestore.rules`, `storage.rules`, `firebase-blueprint.json`: Deny-by-default security rules and data blueprint.
