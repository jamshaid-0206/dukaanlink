# DukaanLink — B2B Wholesale Grocery Marketplace

DukaanLink connects verified local wholesalers with independent kiryana retailers within a single configurable local commercial market, with bilingual English (`en`) and Urdu (`ur`, RTL) support and instant order confirmation upon verified online payment.

## Documentation

- [architecture.md](architecture.md) — Workspace audit, monorepo layout, database relationships, external market config, and localization/RTL architecture.
- [business-rules.md](business-rules.md) — Server-enforced RBAC matrix (`retailer`, `wholesaler`, `super_admin`), MOQ/pricing rules, and payment/inventory/order state machines.
- [api.md](api.md) — Versioned `/api/v1` REST contracts, error envelopes, idempotency, and TanStack Query keys.

## Monorepo Structure

```text
dukaanlink/
├── apps/
│   ├── web/               # @dukaanlink/web — React, TS, Vite, Tailwind, TanStack Query, i18next
│   └── api/               # @dukaanlink/api — Express, TS, Mongoose, Zod, JWT, rate limiting
├── packages/
│   └── shared/            # @dukaanlink/shared — Shared Zod schemas, RBAC matrix, state enums
├── config/
│   └── markets/           # External JSON market configuration (never hardcoded in source)
└── package.json           # npm workspaces root
```

## Local Setup

1. **Environment Variables**
   - Copy `apps/api/.env.example` to `apps/api/.env` and set `MONGODB_URI`, `JWT_SECRET`, and `MARKET_CONFIG_PATH`.
   - Optionally copy `apps/web/.env.example` to `apps/web/.env`.

2. **Install & Build**
   ```bash
   npm install
   npm run build
   ```

3. **Run Development Servers**
   - API (`http://localhost:5000`): `npm run dev:api`
   - Web (`http://localhost:5173`): `npm run dev:web`
