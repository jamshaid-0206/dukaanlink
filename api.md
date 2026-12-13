# DukaanLink — REST API Module Boundaries & Contracts

> **Base Path:** `/api/v1` (with `/api/health` preserved for infrastructure probes)  
> **Transport:** JSON over HTTPS; `httpOnly` JWT cookie (`dukaanlink_token`) + optional `Authorization: Bearer <token>` header.  
> **Validation:** All payloads validated via shared Zod schemas from `@dukaanlink/shared`.

---

## 1. Standard Response & Error Envelopes

### Success Envelope
```json
{
  "success": true,
  "message": "Optional human-readable summary",
  "data": {},
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 42,
    "marketCode": "UNASSIGNED_MARKET"
  }
}
```

### Error Envelope
```json
{
  "success": false,
  "code": "MOQ_NOT_MET",
  "message": "Quantity for Basmati Rice 25kg must be at least 5.",
  "details": {
    "quantity": ["Minimum order quantity is 5"]
  }
}
```

> **Localization Note:** `code` is a stable machine-readable key mapped to English/Urdu messages in `apps/web/src/i18n/locales/{en,ur}/validation.json`.

---

## 2. API Module Boundaries

### 2.1 System & Market Configuration (`/api/v1/market`, `/api/health`)
| Method & Path | Access | Purpose |
| :--- | :--- | :--- |
| `GET /api/health` | Public | Service & MongoDB connection health |
| `GET /api/v1/market/config` | Public | Active external market metadata (bilingual name, zones, currency, locales, support info — **no secrets**) |

### 2.2 Authentication & Profile (`/api/v1/auth`, `/api/v1/users`)
| Method & Path | Access | Purpose |
| :--- | :--- | :--- |
| `POST /api/v1/auth/register` | Public (rate-limited) | Register `retailer` or `wholesaler` in active market |
| `POST /api/v1/auth/login` | Public (rate-limited) | Authenticate & issue JWT |
| `POST /api/v1/auth/logout` | Authenticated | Clear auth cookie |
| `GET /api/v1/auth/me` | Authenticated | Current user + business profile + verification status |
| `PATCH /api/v1/users/me/profile` | Authenticated | Update business profile (address, zone, phone) |
| `PATCH /api/v1/users/me/preferences` | Authenticated | Persist `preferredLocale` (`en` \| `ur`) |

### 2.3 Categories & Canonical Products (`/api/v1/categories`, `/api/v1/products`)
| Method & Path | Access | Purpose |
| :--- | :--- | :--- |
| `GET /api/v1/categories` | Public / Auth | Active bilingual categories |
| `POST /api/v1/admin/categories` | `super_admin` | Create category (`en` & `ur` labels) |
| `PATCH /api/v1/admin/categories/:id` | `super_admin` | Update or deactivate category |
| `GET /api/v1/products` | `retailer`, `super_admin` | Browse approved wholesale offers with search, category, zone, price, and MOQ filters |
| `GET /api/v1/products/:productId` | `retailer`, `super_admin` | Product detail + all verified wholesaler offers for side-by-side price/MOQ comparison |

### 2.4 Wholesaler Offers & Inventory (`/api/v1/wholesaler/offers`)
| Method & Path | Access | Purpose |
| :--- | :--- | :--- |
| `GET /api/v1/wholesaler/offers` | `wholesaler` | List own offers with `stockQty`, `reservedQty`, `availableQty`, and moderation status |
| `POST /api/v1/wholesaler/offers` | `wholesaler` | Create new wholesale offer (enters `pending` moderation) |
| `PATCH /api/v1/wholesaler/offers/:id` | `wholesaler` | Update price, MOQ, or active toggle (owner-scoped) |
| `PATCH /api/v1/wholesaler/offers/:id/stock` | `wholesaler` | Atomic stock adjustment (cannot drop below `reservedQty`) |

### 2.5 Retailer Cart & Checkout (`/api/v1/cart`, `/api/v1/checkout`)
| Method & Path | Access | Purpose |
| :--- | :--- | :--- |
| `GET /api/v1/cart` | `retailer` | Fetch server-validated cart with live prices, MOQ warnings, and stock availability |
| `PUT /api/v1/cart/items` | `retailer` | Add or update offer quantity |
| `DELETE /api/v1/cart/items/:offerId` | `retailer` | Remove line item |
| `POST /api/v1/checkout/sessions` | `retailer` | Requires `Idempotency-Key` header; validates MOQs, atomically reserves inventory, creates `awaiting_payment` order(s), and initiates online payment gateway session |

### 2.6 Payments & Webhooks (`/api/v1/payments`)
| Method & Path | Access | Purpose |
| :--- | :--- | :--- |
| `GET /api/v1/payments/sessions/:checkoutSessionId` | `retailer` (owner) | Poll authoritative payment & instant confirmation status |
| `POST /api/v1/payments/webhooks/:provider` | Gateway (signed raw body) | Verifies gateway cryptographic signature, deduplicates event ID, marks payment `verified_paid`, commits inventory reservations, and **instantly confirms** order(s) |

### 2.7 Orders & Fulfillment (`/api/v1/orders`)
| Method & Path | Access | Purpose |
| :--- | :--- | :--- |
| `GET /api/v1/orders/retailer` | `retailer` | Active orders & purchase history (filterable by status/date) |
| `GET /api/v1/orders/wholesaler` | `wholesaler` | Confirmed incoming orders & sales history |
| `GET /api/v1/orders/:id` | Owner or `super_admin` | Full order detail, line items, payment receipt, and status timeline |
| `PATCH /api/v1/orders/:id/status` | `wholesaler` (owner) / `super_admin` | Advance valid fulfillment transition (`confirmed → packing → dispatched → delivered`) |

### 2.8 Admin Governance, Complaints & Billing (`/api/v1/admin`, `/api/v1/complaints`)
| Method & Path | Access | Purpose |
| :--- | :--- | :--- |
| `GET /api/v1/admin/users` | `super_admin` | Filter retailers & wholesalers by status/city/verification |
| `PATCH /api/v1/admin/users/:id/status` | `super_admin` | Activate or suspend account |
| `PATCH /api/v1/admin/wholesalers/:id/verify` | `super_admin` | Approve or reject wholesaler verification (with reason) |
| `GET /api/v1/admin/offers/pending` | `super_admin` | Moderation queue |
| `PATCH /api/v1/admin/offers/:id/moderate` | `super_admin` | Approve or reject offer |
| `GET /api/v1/admin/orders` | `super_admin` | Platform-wide order monitoring |
| `POST /api/v1/complaints` | `retailer` | Open complaint against a confirmed/delivered order |
| `GET /api/v1/complaints` | Scoped by role | Own complaints or all complaints (`super_admin`) |
| `PATCH /api/v1/admin/complaints/:id` | `super_admin` | Update status & resolution note |
| `GET /api/v1/admin/billing/records` | `super_admin` | Subscription & commission ledger |

### 2.9 Dashboards & Public Contact (`/api/v1/dashboard`, `/api/v1/contact`)
| Method & Path | Access | Purpose |
| :--- | :--- | :--- |
| `GET /api/v1/dashboard/retailer` | `retailer` | Real MongoDB order & catalog counts |
| `GET /api/v1/dashboard/wholesaler` | `wholesaler` | Real MongoDB listing, low-stock, & incoming order counts |
| `GET /api/v1/dashboard/admin` | `super_admin` | Real MongoDB account, verification, moderation, & order counts |
| `POST /api/v1/contact` | Public (rate-limited) | Persist public onboarding/support inquiry |

---

## 3. TanStack Query Key Conventions (`apps/web`)

```ts
export const queryKeys = {
  market: ['market', 'config'] as const,
  auth: { me: ['auth', 'me'] as const },
  dashboard: (role: string) => ['dashboard', role] as const,
  categories: ['categories'] as const,
  products: (filters: Record<string, unknown>) => ['products', filters] as const,
  productDetail: (id: string) => ['products', id] as const,
  wholesalerOffers: (filters: Record<string, unknown>) => ['wholesaler', 'offers', filters] as const,
  cart: ['cart'] as const,
  orders: (scope: 'retailer' | 'wholesaler' | 'admin', filters?: Record<string, unknown>) =>
    ['orders', scope, filters ?? {}] as const,
  orderDetail: (id: string) => ['orders', 'detail', id] as const,
  complaints: (filters?: Record<string, unknown>) => ['complaints', filters ?? {}] as const,
};
```

---

## 4. Security & Operational Controls

- **Idempotency:** Required on `POST /api/v1/checkout/sessions` and webhook handlers.
- **Rate Limiting:** Applied on `/auth/login`, `/auth/register`, and `/contact`.
- **Secrets Hygiene:** `JWT_SECRET`, `MONGODB_URI`, and payment gateway API/webhook secrets live strictly in server environment variables.
- **No Frontend-Only Guards:** Any unauthorized call returns `401 UNAUTHORIZED` or `403 FORBIDDEN_ROLE` from the server.
