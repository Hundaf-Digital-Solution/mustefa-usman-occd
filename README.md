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
- Docker & Docker Compose (for PostgreSQL)

### Setup

1. **Clone repository and copy environment variables:**
   ```bash
   cp .env.example .env
   cp .env.example apps/api/.env
   ```

2. **Install dependencies:**
   ```bash
   pnpm install
   ```

3. **Start PostgreSQL database:**
   ```bash
   docker compose -f infrastructure/docker/docker-compose.yml up -d
   ```

4. **Run database migrations:**
   ```bash
   pnpm --filter @occd/api db:migrate
   ```

5. **Start all services in development mode:**
   ```bash
   pnpm dev
   ```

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