# DotOne Pay

A next-generation global FinTech platform combining digital banking, cryptocurrency, and virtual card services into a single secure ecosystem.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/dotone-pay run dev` — run the frontend (port 24777)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React 18 + Vite + Tailwind CSS + Framer Motion + Wouter
- API: Express 5 + Zod validation
- DB: PostgreSQL + Drizzle ORM
- API codegen: Orval (from OpenAPI spec in `lib/api-spec/openapi.yaml`)
- React Query via generated hooks in `@workspace/api-client-react`

## Where things live

- `lib/api-spec/openapi.yaml` — single source of truth for all API contracts
- `lib/db/src/schema/` — Drizzle schema (users, wallets, transactions, crypto, cards, kyc)
- `artifacts/api-server/src/routes/` — Express route handlers (users, wallets, transactions, crypto, cards, kyc, dashboard)
- `artifacts/dotone-pay/src/` — React frontend
- `lib/api-client-react/src/generated/` — generated React Query hooks (do not edit manually)
- `lib/api-zod/src/generated/` — generated Zod schemas (do not edit manually)

## Product

**DotOne Pay** enables users to:
- Manage multi-currency wallets (USD, EUR, GBP, AED, and more)
- Send and receive money globally with fee transparency
- Buy, hold, and sell cryptocurrencies (BTC, ETH, SOL, BNB, XRP, ADA, DOGE)
- Issue and manage Visa/Mastercard virtual cards with spend limits and freeze controls
- Track all financial activity in a unified transaction history
- Complete KYC verification directly in-app
- View real-time exchange rates and crypto market data

## Architecture decisions

- Single demo user (id=1) — no auth in first build; auth layer to be added later
- Crypto prices and exchange rates are simulated/static with small random jitter to feel live
- OpenAPI-first: spec → codegen → hooks; never hand-write types the codegen produces
- `noImplicitReturns: true` in tsconfig — all Express handlers must explicitly return response values

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Always run `pnpm --filter @workspace/api-spec run codegen` after changing `lib/api-spec/openapi.yaml`
- Run `pnpm --filter @workspace/db run push` after changing `lib/db/src/schema/`
- Route order matters in `wallets.ts`: `/wallets/exchange-rates` must be registered before `/wallets/:id`
- All Express route handlers need explicit `return` before `res.json()` due to `noImplicitReturns: true`

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
