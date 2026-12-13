# Mustefa Usman OCCD Soft Drinks Distribution, Inventory & Mobile Sales Management System

A configurable, production-grade multi-branch distribution platform designed for **Mustefa Usman OCCD**, covering public brand presence, branch warehouse operations, vehicle sales loading and reconciliation, and branch direct counter sales.

Built with **Modular Monolith & Clean/Hexagonal Architecture** principles.

---

## Workspace Structure

```text
mustefa-usman-occd/
├── apps/
│   ├── website/      # Public OCCD company website (Next.js - Port 3002)
│   ├── web/          # Main internal business system (Next.js - Port 3000)
│   │                 # (Super Admin, Branch Admin, Finance, and Driver touch portal)
│   └── api/          # Express backend (Port 4000: Hexagonal Architecture, Drizzle ORM, Pino)
│
├── packages/
│   ├── contracts/         # Shared API DTOs, schemas, and contracts
│   ├── config/            # Shared business constants and platform tokens
│   ├── eslint-config/     # Centralized ESLint configurations
│   └── typescript-config/ # Strict shared tsconfig bases
│
├── infrastructure/
│   ├── docker/       # PostgreSQL 16 Alpine container configuration
│   ├── postgres/     # Database initialization scripts
│   └── scripts/      # Automation and migration execution scripts
│
└── docs/
    ├── architecture/ # Architecture overviews, dependency rules, module boundaries
    ├── database/     # Database principles and single-database multi-module schema guide
    └── decisions/    # Architecture Decision Records (ADRs)
```

---

## Getting Started

### Prerequisites

- Node.js >= 20.0.0
- pnpm >= 9.0.0
- PostgreSQL 16 (Docker, a native install, or the portable helper in `scripts/postgres.ps1`)

### Setup

1. **Clone repository and copy environment variables:**
   ```bash
   cp .env.example .env
   cp .env.example apps/api/.env
   cp .env.example apps/web/.env.local
   ```

2. **Install dependencies:**
   ```bash
   pnpm install
   ```

3. **Start PostgreSQL (pick one):**
   ```bash
   # Option A - Docker
   docker compose -f infrastructure/docker/docker-compose.yml up -d

   # Option B - portable local install (Windows)
   powershell -ExecutionPolicy Bypass -File scripts/postgres.ps1 start
   ```

4. **Run database migrations and seed demo data:**
   ```bash
   pnpm --filter @occd/api db:migrate
   pnpm --filter @occd/api db:reset-clean
   ```

5. **Start all services in development mode:**
   ```bash
   pnpm dev
   ```

   Use `pnpm`, not `npm run dev` inside each app: `pnpm dev` starts the API,
   portal, and website together on ports 4000, 3000, and 3002. If a port is
   already in use, stop the old dev server first (`EADDRINUSE`).

### Demo accounts (after `db:reset-clean`)

| Username | Password | Role |
|---|---|---|
| `superadmin` | `SuperAdmin123!` | SUPER_ADMIN |
| `robe_admin` | `RobeAdmin123!` | BRANCH_ADMIN (Bale Robe) |
| `ginir_admin` | `GinirAdmin123!` | BRANCH_ADMIN (Ginir) |
| `sales_abebe` | `SalesPass123!` | SALES |
| `cashier_tigist` | `CashierPass123!` | CASHIER |
| `driver_bekele` | `DriverPass123!` | DRIVER |

---

## Deploying on Vercel

The repository deploys as **three independent Vercel projects** from the same
Git repository. Set each project's **Root Directory** in Vercel; do not deploy
the repository root.

| Project | Root Directory | Framework | Production URL |
|---|---|---|---|
| API | `apps/api` | Express | `https://mustefa-usman-occd-api.vercel.app` |
| Portal | `apps/web` | Next.js | `https://mustefa-usman-occd-web.vercel.app` |
| Website | `apps/website` | Next.js | `https://mustefa-usman-occd.vercel.app` |

### API project

Environment variables (Vercel → Project → Settings → Environment Variables):

| Variable | Value |
|---|---|
| `DATABASE_URL` | Hosted PostgreSQL URL (Neon/Supabase/Vercel Postgres). `POSTGRES_URL` also works. |
| `JWT_SECRET` | Unique random string, at least 32 characters |
| `NODE_ENV` | `production` |
| `CORS_ORIGIN` | `https://mustefa-usman-occd-web.vercel.app` (add custom domains) |
| `JWT_EXPIRES_IN` | `7d` |

The API refuses to start in production with the placeholder `JWT_SECRET`.
Serverless instances automatically use a single pooled database connection and
disable prepared statements.

Run migrations and the seed once against the hosted database from your machine.
Use the **direct/non-pooling** connection string for one-off migrations (for
Vercel Postgres/Neon that is `POSTGRES_URL_NON_POOLING`):

```bash
DATABASE_URL="postgres://...direct..." pnpm --filter @occd/api db:migrate
DATABASE_URL="postgres://...direct..." pnpm --filter @occd/api db:reset-clean
```

### Portal project

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_API_URL` | `https://mustefa-usman-occd-api.vercel.app/api/v1` |

If `NEXT_PUBLIC_API_URL` is unset, the build falls back to that production URL.
Never point it at `localhost` on Vercel. Redeploy the portal after changing it,
because Next.js inlines the value at build time.

### Website project

No environment variables are required.

---

## Services & Ports

| Service | Port | Description |
|---|---|---|
| **Public Website** | `http://localhost:3002` | Public OCCD Company Portal (`apps/website`) |
| **Admin & Driver Web App** | `http://localhost:3000` | Operational System (`apps/web` & `/driver`) |
| **API Backend** | `http://localhost:4000` | Express API (`/api/v1/health`) |
| **PostgreSQL** | `localhost:5432` | Primary Database (`occd_db`) |

---

## Architectural Rules

1. **Clean/Hexagonal Architecture:**
   - Presentation (Controllers/Routes) → Application (Use Cases) → Domain (Entities, Rules).
   - Infrastructure implements repository interfaces and ports defined in Domain/Application.
2. **Persistence Agnosticism:**
   - Domain layer strictly contains zero references to Drizzle, SQL, or drivers.
3. **Module Isolation:**
   - No business module can directly access or query another module's database tables or repositories.
   - Cross-module interactions occur strictly via Application Read Ports or Domain Events.
4. **Independent Public Website:**
   - `apps/website` contains public marketing pages and never imports internal business or database logic.
5. **Integrated Driver Role:**
   - Driver experience is a role-specific, mobile/tablet touch view within `apps/web` (`/driver`), consuming the same unified backend API.