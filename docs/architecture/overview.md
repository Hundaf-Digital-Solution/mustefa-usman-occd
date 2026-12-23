# System Architecture Overview

## 1. Executive Summary

The **Mustefa Usman OCCD Soft Drinks Distribution, Inventory & Mobile Sales Management System** is a production-grade multi-branch operational platform engineered to track inventory, mobile vehicle sales, counter sales, payments, credit, and daily driver reconciliation.

The system addresses the core challenge of beverage distribution: once sales vehicles depart branch warehouses loaded with stock, accountability must be preserved until drivers return, stock is physically counted, cash/transfers are received, and balances are reconciled.

---

## 2. Monorepo Structure & Organization

The codebase is organized as a **Modular Monolith** using **pnpm workspaces** and **Turborepo**:

```text
occd-distribution/
├── apps/
│   ├── website/      # Public OCCD company website (Next.js - Port 3002)
│   ├── web/          # Main operational web system (Next.js - Port 3000)
│   │                 # (Super Admin, Branch Admin, Finance, and Driver touch portal)
│   └── api/          # Express backend API (Port 4000)
│
├── packages/
│   ├── contracts/    # Shared API DTOs, Zod schemas, validation contracts
│   ├── config/       # Shared system enums, constants, currency defaults
│   ├── eslint-config/# Centralized ESLint configurations
│   └── typescript-config/ # Strict shared tsconfig files
│
├── infrastructure/
│   ├── docker/       # PostgreSQL 16 Alpine container configuration
│   ├── postgres/     # PostgreSQL database initialization scripts
│   └── scripts/      # Automation and migration execution scripts
│
└── docs/             # Complete architectural documentation & ADRs
```

---

## 3. High-Level Operational Flows

### Channel 1: Vehicle Sales & Mobile Distribution

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Branch Admin
    actor Driver as Driver / Salesperson
    actor Customer as Customer (Retailer)
    participant Warehouse as Branch Warehouse
    participant Vehicle as Vehicle Inventory
    participant System as OCCD Platform

    Admin->>System: Initialize Vehicle Operation (Vehicle + Driver)
    Admin->>Warehouse: Pick Products for Loading
    Admin->>System: Confirm Loading Stock (Warehouse -qty, Vehicle +qty)
    Driver->>System: View Loaded Stock on Mobile/Web (/driver)
    Driver->>Customer: Deliver and Record Sale (Cash / Credit / Bank Transfer)
    System->>Vehicle: Real-time Vehicle Stock Reduction
    Driver->>Admin: Return to Branch at End of Day
    Admin->>System: Physical Return Stock Entry & Cash Verification
    System->>System: Calculate Expected vs Actual (Discrepancy Detection)
    Admin->>System: Authorize Adjustments & Close Daily Reconciliation
```

### Channel 2: Branch Direct Counter Sales

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Walk-in Customer
    actor Admin as Branch Admin
    participant Warehouse as Branch Warehouse
    participant System as OCCD Platform

    Customer->>Admin: Requests products at Branch Counter
    Admin->>System: Opens Direct Counter Sale
    Admin->>System: Selects Customer & Payment Method (Cash/Credit/Transfer)
    System->>Warehouse: Deducts Warehouse Stock Immediately
    System->>System: Records Sale & Financial Record to Consolidated Reports
```

---

## 4. Key Architectural Pillars

1. **Modular Monolith:** Single unified deployable backend with strict internal logical boundaries.
2. **Hexagonal Architecture:** Domain logic is decoupled from frameworks, transport (HTTP/Express), and persistence (Drizzle/Postgres).
3. **Explicit Cross-Module Ports:** No module queries or mutates another module's database tables or repositories directly.
4. **Single Relational Database:** One PostgreSQL database providing ACID guarantees, atomic transactions, and relational integrity.
5. **Integrated Driver Role:** Driver user experience is part of `apps/web` (`/driver`), maintaining touch-first ergonomics without the overhead of maintaining an isolated frontend deployment.
6. **Decoupled Public Presence:** `apps/website` is a standalone marketing frontend that communicates solely through external API contracts where needed.
