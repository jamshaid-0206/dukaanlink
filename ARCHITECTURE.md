# DukaanLink — System Architecture & Workspace Audit

> **Status:** Architectural Specification (Pre-Foundation Approval)  
> **Scope:** Single configurable local commercial market, instant order confirmation on verified online payment, bilingual English (`en`) and Urdu (`ur`, RTL) from launch, three server-enforced roles (`retailer`, `wholesaler`, `super_admin`).

---

## 1. Existing Workspace Audit

An audit of `C:\Users\DEll\.gemini\antigravity\scratch\dukaanlink` identified **78 source/config files** split across `client/` and `server/`. Both packages compile cleanly (`tsc` and `vite build`), and local MongoDB (`mongodb://127.0.0.1:27017/dukaanlink`) is reachable via `GET /api/health`.

### 1.1 Existing Dependencies & Gaps

| Package | Currently Installed | Missing / Required by Target Architecture |
| :--- | :--- | :--- |
| **Root** | Helper scripts (`npm --prefix`) only | `workspaces` configuration (`apps/*`, `packages/*`) for shared TypeScript contracts |
| **Client** | `react@18.3.1`, `react-dom`, `react-router-dom@6.28`, `lucide-react`, `tailwindcss@3.4.17`, `vite@6.0.5`, `typescript@5.7.2` | `@tanstack/react-query`, `i18next`, `react-i18next`, `zod`, Urdu font support (`Noto Nastaliq Urdu` / `Noto Sans Arabic`) |
| **Server** | `express@4.21.2`, `mongoose@8.9.2`, `zod@3.24.1`, `jsonwebtoken`, `bcryptjs`, `helmet`, `cors`, `cookie-parser`, `morgan`, `dotenv`, `tsx` | `express-rate-limit`, payment gateway adapter interface + raw-body webhook verification, external market config loader |
| **Shared** | None (types duplicated between `client/src/types` and `server/src/types`) | `packages/shared` for Zod schemas, role/permission matrices, state machine transitions, and localized field types |

### 1.2 Reusable Code Inventory

No working files will be deleted without justification. Existing assets fall into three buckets:

- **Reuse directly (move into `apps/web` & `apps/api`):**
  - Design system tokens (`tokens.css`, `tailwind.config.ts`) and all 11 UI primitives (`BrandMark`, `Button`, `Input`, `Select`, `Textarea`, `Badge`, `Card`, `Alert`, `DataTable`, `PageHeader`, `StatCard`).
  - Editorial photography (`client/public/images/hero-wholesale.jpg`).
  - Server primitives (`env.ts`, `db.ts`, `ApiError.ts`, `jwt.ts`, `validate.ts`, `errorHandler.ts`, `auth.ts`, `auth.service.ts`, `auth.controller.ts`, `health.routes.ts`, `contact.routes.ts`).
- **Refactor in place (preserve working behavior, extend for confirmed architecture):**
  - `DashboardLayout.tsx` & `PublicLayout.tsx`: convert directional spacing (`pl/pr/ml/mr/left/right`) to CSS logical properties (`ps/pe/ms/me/start/end`) for RTL Urdu, add `EN | اردو` switcher, and read market name/currency from runtime market config.
  - `RetailerDashboard.tsx`, `WholesalerDashboard.tsx`, `AdminDashboard.tsx`: replace manual `useEffect`/`useState` fetching with TanStack Query hooks.
  - `User.ts`, `Category.ts`, `Product.ts`, `Order.ts`: evolve to support `super_admin` role naming, bilingual `{ en, ur }` catalog fields, multi-wholesaler `WholesaleOffer` comparison, `InventoryReservation`, `PaymentTransaction`, and `marketCode` scoping.
- **Replace / consolidate:**
  - Duplicate `client/src/types/auth.ts` and `server/src/types/auth.ts` → consolidate into `@dukaanlink/shared`.

---

## 2. Scalable Monorepo Structure

Using native **npm workspaces** (zero extra build-orchestrator overhead while cleanly sharing TypeScript types and Zod validators):

```text
dukaanlink/
├── package.json                     # npm workspaces root ("apps/*", "packages/*")
├── architecture.md                  # System architecture & audit (this file)
├── business-rules.md                # RBAC, state machines, market & commerce rules
├── api.md                           # REST API module boundaries & contracts
├── config/
│   └── markets/
│       ├── market.schema.json       # JSON Schema for external market configs
│       └── default-market.example.json # External market template (active market selected via env)
├── packages/
│   └── shared/                      # @dukaanlink/shared (pure TS, zero runtime framework deps)
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── types/               # Roles, LocalizedText, MarketConfig, API envelopes
│           ├── constants/           # Order/Payment/Inventory/Verification state enums
│           ├── permissions/         # Canonical RBAC permission matrix
│           └── schemas/             # Shared Zod request/form validation schemas
├── apps/
│   ├── web/                         # React + TypeScript + Vite + Tailwind + TanStack Query
│   │   ├── public/images/
│   │   └── src/
│   │       ├── app/                 # Providers (QueryClient, Auth, Market, I18n) & AppRouter
│   │       ├── components/          # ui/ primitives & layout/ shells (RTL-safe)
│   │       ├── features/            # Vertical domain modules (auth, catalog, cart, orders,
│   │       │                        # inventory, verification, moderation, admin, complaints)
│   │       ├── i18n/                # i18next setup + locales/{en,ur}/*.json
│   │       ├── lib/                 # apiClient, queryKeys, formatters (currency/date/RTL)
│   │       └── styles/              # tokens.css & index.css
│   └── api/                         # Node.js + Express + Mongoose + Zod
│       └── src/
│           ├── config/              # env.ts, db.ts, marketConfig.ts (external loader)
│           ├── middleware/          # authenticate, authorize, requireMarket, validate, rateLimit
│           ├── modules/             # Cohesive backend domain modules:
│           │   ├── auth/
│           │   ├── market/
│           │   ├── users/
│           │   ├── categories/
│           │   ├── products/        # Canonical products + wholesaler offers
│           │   ├── inventory/       # Stock ledger & checkout reservations
│           │   ├── cart/
│           │   ├── orders/          # Checkout, instant confirmation, fulfillment lifecycle
│           │   ├── payments/        # Gateway adapter interface + signed webhooks
│           │   ├── complaints/
│           │   ├── billing/         # Subscriptions & commission records
│           │   ├── dashboard/
│           │   └── contact/
│           └── shared/              # ApiError, jwt, auditLogger, pagination helpers
└── scripts/                         # Seeders (super_admin bootstrap, market sync)
```

---

## 3. Frontend & Backend Boundaries

| Concern | Frontend (`apps/web`) | Backend (`apps/api`) | Shared (`packages/shared`) |
| :--- | :--- | :--- | :--- |
| **Authentication & RBAC** | Route guards for UX navigation only; stores no privilege logic | Verifies JWT, active account, market scope, and role permissions on **every** endpoint | Canonical `Role` and `Permission` types |
| **Data Fetching & State** | TanStack Query for all server state; minimal React context for Auth, Locale, and Market Config | Stateless REST handlers returning typed JSON envelopes | API response & pagination types |
| **Validation** | Immediate client-side form UX validation using shared Zod schemas | Authoritative Zod validation + MongoDB schema constraints + transactional invariants | Shared Zod schemas |
| **Pricing, MOQ & Totals** | Displays live prices/subtotals from API responses | **Single source of truth** for unit prices, MOQ checks, commissions, and payment amounts | Money/quantity constraints |
| **Payment Gateway** | Initiates checkout & redirects/renders gateway UI using backend-issued session | Holds gateway secrets, signs requests, verifies webhook signatures, and confirms orders atomically | Payment status enums |
| **Market Configuration** | Fetches public `GET /api/market/config` on boot (name, zones, currency, locales) | Loads external market file via `MARKET_CONFIG_PATH` / `ACTIVE_MARKET_CODE` env vars | `MarketConfig` Zod schema |

---

## 4. Database Collections & Relationships (MongoDB / Mongoose)

All operational collections carry `marketCode` (indexed) so the platform serves one configured local commercial market cleanly while remaining structurally ready for future markets without schema rewrites.

```mermaid
erDiagram
    MARKET_CONFIG ||--o{ USER : scopes
    USER ||--o{ WHOLESALE_OFFER : publishes
    CATEGORY ||--o{ PRODUCT : classifies
    PRODUCT ||--o{ WHOLESALE_OFFER : "offered via"
    USER ||--o{ CART : owns
    USER ||--o{ CHECKOUT_SESSION : initiates
    CHECKOUT_SESSION ||--o{ ORDER : creates
    CHECKOUT_SESSION ||--o{ INVENTORY_RESERVATION : holds
    CHECKOUT_SESSION ||--|| PAYMENT_TRANSACTION : "paid via"
    USER ||--o{ ORDER : "places (retailer)"
    USER ||--o{ ORDER : "fulfills (wholesaler)"
    ORDER ||--o{ COMPLAINT : references
    ORDER ||--o{ COMMISSION_RECORD : generates
    USER ||--o{ SUBSCRIPTION_RECORD : holds
    USER ||--o{ AUDIT_LOG : performs
```

### Collection Summary

1. **`users`**: `_id`, `marketCode`, `fullName`, `email` (unique), `phone`, `passwordHash` (`select: false`), `role` (`retailer` | `wholesaler` | `super_admin`), `preferredLocale` (`en` | `ur`), `isActive`, `businessProfile` (`businessName`, `zoneCode`, `address`, `registrationNumber`, `verificationStatus`, `verifiedBy`, `verifiedAt`, `rejectionReason`).
2. **`categories`**: `_id`, `marketCode`, `slug` (unique per market), `name: { en, ur }`, `description: { en, ur }`, `parentId`, `isActive`, `sortOrder`.
3. **`products`** (Canonical grocery SKUs for price comparison): `_id`, `marketCode`, `categoryId`, `canonicalSku` (unique per market), `brand`, `name: { en, ur }`, `unitLabel: { en, ur }` (e.g., `25 kg bag`), `imageUrl`, `isActive`.
4. **`wholesale_offers`** (Wholesaler-specific price, MOQ & stock against a canonical `Product`): `_id`, `marketCode`, `productId`, `wholesalerId`, `wholesalerSku`, `wholesalePrice` (integer minor units or verified PKR number), `moq`, `stockQty`, `reservedQty`, `moderationStatus` (`pending` | `approved` | `rejected`), `moderationNote`, `isActive`. *(Compound unique index: `{ wholesalerId, productId }`.)*
5. **`inventory_reservations`**: `_id`, `marketCode`, `offerId`, `checkoutSessionId`, `retailerId`, `quantity`, `status` (`active` | `committed` | `released` | `expired`), `expiresAt` (TTL/sweeper index).
6. **`carts`**: `_id`, `marketCode`, `retailerId` (unique), `items: [{ offerId, quantity }]`, `updatedAt`.
7. **`checkout_sessions`**: `_id`, `marketCode`, `retailerId`, `idempotencyKey` (unique), `status` (`pending_payment` | `paid` | `expired` | `failed`), `totalAmount`, `currency`, `orderIds[]`, `expiresAt`.
8. **`orders`**: `_id`, `orderNumber` (unique), `marketCode`, `checkoutSessionId`, `retailerId`, `wholesalerId`, `items[]` (immutable price/unit/name snapshot at purchase), `subtotal`, `commissionAmount`, `totalAmount`, `paymentStatus`, `orderStatus`, `deliveryZoneCode`, `deliveryAddress`, `statusHistory[]`.
9. **`payment_transactions`**: `_id`, `marketCode`, `checkoutSessionId`, `gatewayProvider`, `gatewayReference` (unique sparse), `idempotencyKey`, `amount`, `currency`, `status`, `webhookEvents[]` (deduplicated by gateway event ID), `verifiedAt`, `failureReason`.
10. **`complaints`**: `_id`, `marketCode`, `orderId`, `raisedByUserId`, `againstUserId`, `category`, `description`, `status` (`open` | `under_review` | `resolved` | `dismissed`), `resolutionNote`, `resolvedBy`.
11. **`subscription_records`** & **`commission_records`**: Financial ledger records tied to `wholesalerId` / `orderId` for Super Admin accounting.
12. **`contact_inquiries`** & **`audit_logs`**: Public onboarding inquiries and immutable admin/financial audit trail.

---

## 5. External Market Configuration Architecture

Market identity is **never hardcoded** in frontend or backend source files:

- Backend reads `MARKET_CONFIG_PATH` (defaulting to `config/markets/default-market.example.json` in dev) at startup and validates it with a strict Zod schema (`MarketConfigSchema`).
- Configurable fields: `marketCode`, `name: { en, ur }`, `city: { en, ur }`, `countryCode`, `currency` (`code`, `symbol`, `minorUnit`), `timezone`, `supportedLocales: ['en', 'ur']`, `defaultLocale`, `serviceZones: [{ code, name: { en, ur } }]`, `supportContact`, and `paymentGatewayProvider`.
- Exposed safely (without secrets) via `GET /api/market/config` for the React client.

---

## 6. Localization (`en` / `ur`) & RTL Architecture

1. **Libraries & Fonts**:
   - `i18next` + `react-i18next` with namespace bundles (`common`, `public`, `auth`, `retailer`, `wholesaler`, `admin`, `validation`).
   - English uses `Manrope` (headings) + `Inter` (UI/tables).
   - Urdu (`lang="ur"`) uses `Noto Sans Arabic` for crisp UI/table legibility (with `Noto Nastaliq Urdu` reserved strictly for optional editorial display accents, avoiding line-height clipping in dense B2B tables).
2. **Document Direction & Persistence**:
   - Switching language updates `document.documentElement.lang` (`en` | `ur`), `document.documentElement.dir` (`ltr` | `rtl`), localStorage, and—when authenticated—`PATCH /api/users/me/preferences` (`preferredLocale`).
3. **RTL-Safe Styling Rules**:
   - Use Tailwind logical utilities exclusively: `ms-*`/`me-*`, `ps-*`/`pe-*`, `start-*`/`end-*`, `text-start`/`text-end`, `border-s`/`border-e`.
   - Directional icons (e.g., `ArrowRight`, chevrons) apply `rtl:rotate-180`.
   - Tabular numbers, SKUs, order numbers, phone numbers, and currency amounts retain `dir="ltr"` + `tabular-nums` inside RTL cells so digits never reverse or misalign.
4. **Bilingual Domain Data**:
   - Categories, canonical products, units, and market zones store `{ en: string, ur: string }` in MongoDB with graceful fallback to `en` if an Urdu string is temporarily blank.
   - Server validation errors return stable machine-readable `code` values so the frontend can display localized Urdu/English error messages.

---

## 7. Unresolved Decisions (Explicitly Open — Not Invented)

The following decisions must be confirmed before implementing the affected Phase 2–4 modules:

1. **Target Commercial Market**: Exact market name, city, and commercial sub-zones/blocks for launch.
2. **Online Payment Gateway Provider**: Specific provider (e.g., PayFast, Safepay, JazzCash, EasyPaisa, Raast, Stripe), webhook signature header/algorithm, and refund API capabilities.
3. **Inventory Reservation Hold TTL**: Duration (e.g., 15 vs. 30 minutes) before an unpaid checkout reservation automatically expires.
4. **Multi-Wholesaler Checkout Policy**: Whether a single checkout session can span multiple wholesalers (one payment → multiple child `Order` documents) or is restricted to one wholesaler per checkout.
5. **Cancellation & Refund Policy**: Window for post-payment cancellation, whether partial line-item fulfillment is permitted, and automated vs. manual refund processing.
6. **Delivery Ownership & Fee Model**: Wholesaler-managed delivery vs. platform logistics, and delivery fee calculation rules.
7. **Commercial Fee & Tax Model**: Exact wholesaler subscription tiers, commission rate structure, and tax/invoicing requirements.
