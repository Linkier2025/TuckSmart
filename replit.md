# TuckSmart POS

TuckSmart is a mobile-first, local-first point-of-sale app for Zimbabwean tuckshop owners.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/tucksmart-pos/src/App.tsx` — application shell, local data model, navigation, and core POS flows.
- `artifacts/tucksmart-pos/src/index.css` — responsive visual system and mobile/desktop layout.
- `attached_assets/` — original TuckSmart brief and reference screens.

## Architecture decisions

- The first build is local-first: sales, stock, credit, change owed, cash movements, profile, and session state persist in browser localStorage.
- All money is stored as numeric dollar values and formatted at the UI boundary to two decimal places.
- Credit collections write both a payment record and a cash transaction so today's sales and drawer balance stay separate and auditable.

## Product

- Dashboard with daily sales/profit, cash drawer, credit, change owed, recent sales, and quick actions.
- Fast checkout with cash, credit, mobile money, partial credit, and change-owed flows.
- Stock CRUD and quantity adjustment with low-stock alerts.
- Money in/out with insufficient-funds protection, credit/change settlement, reports, and profile editing.

## User preferences

- Keep the experience simple, friendly, mobile-first, and focused on daily shop operations.

## Gotchas

- The app intentionally does not require the API server for the core prototype; this keeps recording available without internet.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
