# Database Design Principles & Persistence Architecture

## 1. Single PostgreSQL Database with Logical Isolation

For the MVP and foreseeable production scaling of **Mustefa Usman OCCD**, the platform runs on a **Single PostgreSQL Database** (`occd_db`).

### Why Single Database?

- **Transactional Integrity:** Operations like vehicle loading or sales reconciliation require atomic updates across multiple tables (e.g., warehouse stock reduction + vehicle stock creation + movement log). Running distributed transactions (2PC/Saga) across separate databases for an MVP introduces enormous operational overhead and failure modes.
- **Relational Consistency:** Foreign keys, unique constraints, and PostgreSQL ACID guarantees ensure financial records are never orphaned.
- **Operational Simplicity:** Simplified backup, restore, replication, and indexing strategies for on-premise or cloud hosting in Ethiopia.

### Logical Boundaries

Even though tables reside in one database, schema ownership is strictly separated by module:

- `products_*` tables are owned by the `products` module.
- `inventory_*` tables are owned by the `inventory` module.
- `sales_*` tables are owned by the `sales` module.
- `reconciliation_*` tables are owned by the `reconciliation` module.

No module may write to or directly query another module's tables.

---

## 2. Immutable Stock Movement History

Inventory is never tracked purely as a static mutable integer. A static quantity alone cannot answer: _"Who removed 50 crates of Coca-Cola on Tuesday morning?"_

### The Balance + Movement Pattern

```text
┌───────────────────────────────┐
│     Inventory Balance Table   │  (Current cached fast-read balance)
│  branch_id / vehicle_id       │
│  variant_id                   │
│  quantity_on_hand             │
└───────────────┬───────────────┘
                │
                │ Verified against
                ▼
┌───────────────────────────────┐
│   Inventory Movement Table    │  (Append-only, immutable audit log)
│  movement_id                  │
│  type: LOAD, SALE, RETURN...  │
│  quantity_delta (+ / -)       │
│  source / destination         │
│  performed_by_user_id         │
│  reference_id (sale/op/adj)   │
│  created_at                   │
└───────────────────────────────┘
```

Any stock change MUST produce an immutable stock movement record within the same transaction.

---

## 3. Vehicle Operations Lifecycle

Vehicle sales operations follow a stateful lifecycle rather than loose sales:

```text
SCHEDULED ──► ACTIVE (Stock Loaded) ──► COMPLETED (Returned) ──► RECONCILED (Settled)
                                                                 │
                                                                 └──► DISCREPANCY_FLAGGED
```

Each operation captures:

- `driver_id` and `vehicle_id`
- `loaded_at`, `closed_at`, `reconciled_at`
- Initial loaded stock snapshot
- Final returned physical stock
- Reconciled amounts (Cash, Transfer, Credit)
- Discrepancy delta (Stock variance, Cash variance)

---

## 4. Drizzle ORM Schema Organization

In `apps/api/src/infrastructure/database/schema/`:

- Schemas are modularized by domain context (`products.schema.ts`, `inventory.schema.ts`, etc.).
- Central `index.ts` re-exports all schemas for Drizzle client initialization and migration generation.
- Drizzle Kit manages version-controlled SQL migrations located in `migrations/`.
