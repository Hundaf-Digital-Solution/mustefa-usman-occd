# Milestone 3: Discovery & Architecture Planning Report

## Warehouse Inventory Management

**Project:** Mustefa Usman OCCD Soft Drinks Distribution System  
**Milestone:** Milestone 3 — Warehouse Inventory Management  
**Phase:** Discovery & Architecture Planning  
**Status:** Completed & Documented — **SYSTEM STOPPED**  
**Date:** September 9, 2026

---

## 1. Executive Summary

Milestone 3 establishes the **Warehouse Inventory Management** bounded context for the Mustefa Usman OCCD Soft Drinks Distribution System. Building upon the verified foundation of **Milestone 1 (Database & Core Domain Foundation)**, **Milestone 2A (Authentication Core)**, and **Milestone 2B (Product Catalog & Master Data)**, this milestone provides the core warehouse stock capabilities required for central branch distribution depots.

### Primary Responsibilities of Milestone 3:

1. **Branch Warehouse Stock Balances**: Managing real-time stock levels of active product packaging variants across regional branch depots (Bale Robe and Ginir, with zero-friction onboarding for future branches).
2. **Immutable Stock Movement Ledger**: Guaranteeing an append-only audit trail for every physical inventory quantity change.
3. **Units of Measure & Crate Conversions**: Standardizing storage in **Base Units (individual bottles/pieces)** while projecting physical crate breakdowns (`X crates + Y loose bottles`) across all domain logic, APIs, and user interfaces.
4. **Authorized Inventory Operations**: Implementing Opening Balances, Stock Receipts, Authorized Adjustments (damage, breakage, count corrections), and Inter-Branch Transfers.
5. **Strict Multi-Tenant Branch Scoping & RBAC**: Enforcing authoritative server-side branch boundary isolation across `SUPER_ADMIN`, `BRANCH_ADMIN`, `FINANCE`, and `DRIVER` roles.
6. **ACID Transaction & Concurrency Guarantees**: Protecting stock balances against race conditions using PostgreSQL row-level locking (`SELECT ... FOR UPDATE`) and atomic balance-ledger persistence.

### Strict Scope Boundaries (Out of Scope for Milestone 3):

- **Vehicle Mobile Inventory & Driver Loading/Unloading**: Explicitly deferred to **Milestone 4 (Driver / Mobile Sales & Vehicle Loading)**.
- **Direct-Store Delivery (DSD) & Counter Sales Depletions**: Explicitly deferred to **Milestone 5 (Sales Management & Customer Credit)**.
- **Driver Settlement, Cash Collection & Discrepancy Reconciliation**: Explicitly deferred to **Milestone 6 (Daily Reconciliation & Settlement)**.
- **Deposit / Financial General Ledger Accounting**: Explicitly deferred to downstream accounting modules.

---

## 2. Existing Architecture Findings

### 2.1 Database Schema & Pre-Migrated Tables `[CONFIRMED FROM EXISTING CODE]`

Inspection of `apps/api/src/infrastructure/database/schema/inventory.schema.ts` and migration `0000_flimsy_proudstar.sql` confirms that the foundational database schema for inventory was already defined and migrated into PostgreSQL 16 during Milestone 1:

1. **`inventory_warehouse_balances`**:
   - `id`: `uuid` primary key (default random UUID).
   - `branch_id`: `uuid` foreign key -> `branches(id)` with `onDelete: "restrict"`.
   - `variant_id`: `uuid` foreign key -> `product_variants(id)` with `onDelete: "restrict"`.
   - `quantity_on_hand`: `integer` default `0`, `notNull`.
   - `quantity_reserved`: `integer` default `0`, `notNull`.
   - `updated_at`: `timestamp with time zone` default `now()`, `notNull`.
   - Constraints & Indexes:
     - `uq_warehouse_balance_branch_variant`: Unique index on `(branch_id, variant_id)`.
     - B-tree indexes on `branch_id` and `variant_id`.

2. **`inventory_movements`**:
   - `id`: `uuid` primary key (default random UUID).
   - `movement_type`: `varchar(50)` representing `StockMovementType`, `notNull`.
   - `variant_id`: `uuid` foreign key -> `product_variants(id)` with `onDelete: "restrict"`.
   - `quantity_delta`: `integer` signed quantity change, `notNull`.
   - `source_branch_id`: `uuid` foreign key -> `branches(id)`.
   - `source_vehicle_id`: `uuid` foreign key -> `vehicles(id)`.
   - `destination_branch_id`: `uuid` foreign key -> `branches(id)`.
   - `destination_vehicle_id`: `uuid` foreign key -> `vehicles(id)`.
   - `performed_by_user_id`: `uuid` foreign key -> `users(id)`.
   - `reference_type`: `varchar(50)` (e.g., `"MANUAL_ADJUSTMENT"`, `"TRANSFER"`, `"PURCHASE_RECEIPT"`).
   - `reference_id`: `uuid` foreign key / correlation identifier.
   - `batch_number`: `varchar(100)` optional manufacturer batch/lot number.
   - `notes`: `text` optional description or justification.
   - `created_at`: `timestamp with time zone` default `now()`, `notNull`.
   - Indexes:
     - B-tree indexes on `variant_id`, `movement_type`, `created_at`, `reference_id`, `source_branch_id`, `destination_branch_id`.

3. **`inventory_vehicle_balances`**:
   - Already declared for mobile vehicle stock (`vehicle_id`, `variant_id`, `quantity_on_hand`). Reserved for Milestone 4.

### 2.2 Product Catalog Read Port `[CONFIRMED FROM EXISTING CODE]`

Inspection of `apps/api/src/modules/products/application/ports/product-read.port.ts` confirms that the Product Catalog exposes an inter-module boundary read port:

- `getVariantById(variantId: string): Promise<ProductVariantReadModel | null>`
- `getVariantBySku(sku: string): Promise<ProductVariantReadModel | null>`
- `getVariantsByIds(variantIds: string[]): Promise<ProductVariantReadModel[]>`
- `getActiveCatalogVariants(): Promise<ProductVariantReadModel[]>`
- Read model returns: `variantId`, `productId`, `productCode`, `productName`, `categoryId`, `categoryCode`, `categoryName`, `brandId`, `brandCode`, `brandName`, `sku`, `variantName`, `packagingType`, `sizeVolume`, `unitsPerCrate`, `unitPrice`, `isActive`.

### 2.3 Branch & User Model `[CONFIRMED FROM EXISTING CODE]`

- `branchesTable` in `apps/api/src/infrastructure/database/schema/branches.schema.ts` holds physical operating locations (`BALE_ROBE`, `GINIR`).
- In `apps/api/src/infrastructure/database/seed.ts`, each branch is seeded with its depot address (e.g. `"Bale Robe Branch Warehouse Depot"`).
- There is currently **no separate `warehouses` table**; each branch represents an operational distribution depot with an integrated central warehouse.
- Users in `usersTable` have an optional `branchId`. `SUPER_ADMIN` has `branchId = null` (organization-wide), whereas `BRANCH_ADMIN` and `DRIVER` are bound to a specific branch UUID.

### 2.4 Authentication & Authorization Middleware `[CONFIRMED FROM EXISTING CODE]`

- `authMiddleware.requireAuth`: Statelessly validates Bearer JWT access tokens and injects `{ userId, sessionId }`.
- `authMiddleware.requireRole(...allowedRoles)`: Resolves authoritative user from database and validates role against `SYSTEM_ROLES` (`SUPER_ADMIN`, `BRANCH_ADMIN`, `DRIVER`, `FINANCE`).
- `authMiddleware.requireBranchAccess(extractor)`: Authoritatively validates that non-super-admins can only access their assigned `branchId`.

### 2.5 Current Transaction Architecture `[CONFIRMED FROM EXISTING CODE]`

- Database client in `apps/api/src/infrastructure/database/client.ts` uses `postgres-js` with Drizzle ORM (`db`).
- Current modules (`products`, `auth`) execute isolated single-statement queries without an application-level transaction port.
- **Clean Architecture Gap**: Inventory requires atomic balance updates and movement logging. Importing Drizzle directly into use cases violates the architectural boundary. A dedicated transaction port or unit of work must be introduced.

---

## 3. Inventory Domain Model

```
+-----------------------------------------------------------------------------------+
|                              BRANCH DEPOT (e.g. Bale Robe)                        |
|                                                                                   |
|  +-------------------------------------+   +------------------------------------+ |
|  |     Warehouse Inventory Balance     |   |       Stock Movement Ledger        | |
|  |-------------------------------------|   |------------------------------------| |
|  | branchId: UUID                      |   | id: UUID                           | |
|  | variantId: UUID                     |   | movementType: StockMovementType    | |
|  | quantityOnHand: 2,420 base units    |   | quantityDelta: +240 base units     | |
|  | quantityReserved: 0 base units      |   | sourceBranchId: null               | |
|  | availableQuantity: 2,420 base units |   | destinationBranchId: Bale Robe     | |
|  |                                     |   | performedByUserId: User UUID       | |
|  | [Domain Projection: 100 crates +    |   | referenceType: "PURCHASE_RECEIPT"  | |
|  |                    20 loose bottles]|   | notes: "EABSC Factory Delivery"    | |
|  +-------------------------------------+   +------------------------------------+ |
+-----------------------------------------------------------------------------------+
                                          |
                                          | consumes (Inter-Module Boundary)
                                          v
                  +-----------------------------------------------+
                  |               ProductReadPort                 |
                  |-----------------------------------------------|
                  | sku: "CC-RGB-350"                             |
                  | packagingType: "RGB"                          |
                  | unitsPerCrate: 24                             |
                  | isActive: true                                |
                  +-----------------------------------------------+
```

### Domain Entities:

1. **`WarehouseInventoryBalanceEntity`**:
   - Encapsulates stock for a specific `(branchId, variantId)` pair.
   - Enforces invariant: `quantityOnHand >= 0` and `quantityReserved >= 0`.
   - Computes derived business property: `availableQuantity = quantityOnHand - quantityReserved`.
   - Computes physical packaging breakdown: `crates = Math.floor(quantityOnHand / unitsPerCrate)`, `looseUnits = quantityOnHand % unitsPerCrate`.
   - Methods:
     - `applyDelta(delta: number): void`
     - `reserve(amount: number): void`
     - `releaseReservation(amount: number): void`

2. **`InventoryMovementEntity`**:
   - Represents an immutable transaction event.
   - Invariants:
     - `quantityDelta !== 0`.
     - Valid `movementType`.
     - Mandatory `reason` or `notes` for manual adjustments.
     - For transfers: `sourceBranchId !== destinationBranchId`.
     - Immutable: no setter methods or mutation operations.

---

## 4. Units of Measure Decision `[RECOMMENDED ARCHITECTURE]`

### Analysis of Evaluated Options:

- **Option A (Loose Units Only)**: Fails physical warehouse usability. Beverage distribution warehouse staff count and trade in crates (e.g. 500 crates of Coca-Cola 350ml). Forcing staff to calculate 12,000 bottles in their head leads to operational error.
- **Option B (Crates Only)**: Fails operational reality. Broken bottles, sampling, damaged singles, and retail counter sales occur in loose bottles. Cannot express 10 crates and 3 bottles.
- **Option C (Dual Stored Columns: crates AND bottles)**: Creates a dual-state synchronization hazard. If a transaction deducts 5 bottles when loose count is 2, complex loan/borrow logic between columns creates race conditions.

### Selected Architecture: Base-Unit Storage + Domain Crate Projections

1. **Database Storage**:
   - Stock quantities (`quantity_on_hand`, `quantity_reserved`, `quantity_delta`) are stored strictly as **integer Base Units (individual bottles/pieces)**.
   - Eliminates floating-point rounding errors and synchronization hazards.
2. **Domain & DTO Crate Projections**:
   - Using `unitsPerCrate` obtained from `ProductReadPort`:
     - `totalUnits`: `quantityOnHand`
     - `crates`: `Math.floor(quantityOnHand / unitsPerCrate)`
     - `looseUnits`: `quantityOnHand % unitsPerCrate`
     - `displayQuantity`: `${crates} crates, ${looseUnits} units` (e.g. `"10 crates, 8 bottles"`)
3. **Input Flexibility**:
   - Stock adjustments, receipts, and transfers accept either:
     - `units`: direct integer count, OR
     - `{ crates: number, looseUnits?: number }`, which the domain automatically transforms into `totalUnits = (crates * unitsPerCrate) + (looseUnits || 0)`.

---

## 5. Asset / Empty Bottle / Crate Decision `[RECOMMENDED ARCHITECTURE]`

Beverage distribution in Ethiopia heavily relies on Returnable Glass Bottles (RGB) and plastic shells (crates).

1. **Milestone 3 Handling**:
   - The Product Catalog already includes packaging types `ASSET_SHELL` and `ASSET_BOTTLE`.
   - Physical warehouse quantities of empty shells and empty bottles are tracked in `inventory_warehouse_balances` and `inventory_movements` exactly like product variants (e.g., counting how many empty shells or loose returnable glass bottles are physically sitting in the Bale Robe depot).
   - Base unit for `ASSET_SHELL` has `unitsPerCrate = 1`.
2. **Deferred Capabilities (Milestones 4, 5, 6)**:
   - Monetary deposit accounting (e.g., charging 300 ETB deposit per crate of empties).
   - 1-to-1 bottle exchange reconciliation during customer sales.
   - Driver empty bottle return tracking upon trip completion.
   - _Rationale_: These belong to sales agreements and reconciliation settlements, not core warehouse stock balance tracking.

---

## 6. Branch / Warehouse Model `[CONFIRMED FROM EXISTING CODE]`

1. **Current 1-to-1 Branch-to-Depot Mapping**:
   - In OCCD's regional distribution model, each Branch represents a physical regional operating location with an integrated central warehouse depot (`BALE_ROBE` and `GINIR`).
   - The existing database table `inventory_warehouse_balances` explicitly scopes balance records by `branch_id`.
2. **Future Branch Extensibility**:
   - Adding a future branch (e.g. `SHASHEMENE` or `DODOLA`) requires only inserting a new record into `branchesTable`.
   - All inventory tables, unique indexes (`(branch_id, variant_id)`), and movement queries automatically support new branches without database schema alterations.
3. **Multi-Warehouse Per Branch Evaluation**:
   - If a branch later requires multiple physical warehouses (e.g., "Main Depot" vs "Overflow Shed"), a `warehouses` table can be introduced as a child of `branches`.
   - For Milestone 3, introducing a separate `warehouses` table would require altering the pre-existing, tested `inventory_warehouse_balances` table. Therefore, treating the branch as the warehouse location is the most cohesive, zero-friction architectural fit.

---

## 7. Inventory Ledger vs Mutable Balance Decision `[RECOMMENDED ARCHITECTURE]`

### Evaluation:

- **Option A (Mutable Balance Only)**: Zero auditability. Any theft, shrinkage, or database bug cannot be traced. Unacceptable for commercial beverage distribution.
- **Option B (Event Sourcing / Ledger Only, calculate via `SUM`)**: Excellent auditability, but running aggregate `SUM(quantity_delta)` across hundreds of thousands of movement records on every page load or stock validation causes severe database latency and locking contention.
- **Option C (Materialized Real-Time Balance + Immutable Append-Only Ledger)**:
  - Confirmed as the optimal architecture and already established in Milestone 1 schema!
  - `inventory_warehouse_balances`: High-performance, O(1) indexed read model for current stock levels, order validation, and low-stock alerts.
  - `inventory_movements`: Append-only, immutable forensic audit trail recording `who`, `what`, `when`, `why`, `source`, `destination`, and `quantityDelta`.
  - Atomicity guaranteed via ACID database transactions.

---

## 8. Stock Movement Model `[RECOMMENDED ARCHITECTURE]`

### Canonical Movement Types for Milestone 3:

1. `OPENING_BALANCE`: Initial warehouse balance setup when a branch or product is initialized.
2. `ADJUSTMENT_ADD`: Positive stock adjustment (e.g. inventory count surplus, found goods). Mandatory reason.
3. `ADJUSTMENT_SUBTRACT`: Negative stock adjustment (e.g. warehouse breakage, expired stock, shrinkage). Mandatory reason.
4. `TRANSFER_OUT`: Stock dispatched from source branch warehouse. Decreases `source_branch_id` balance.
5. `TRANSFER_IN`: Stock received at destination branch warehouse. Increases `destination_branch_id` balance.

### Movement Types Deferred to Later Milestones:

- `LOAD_VEHICLE` & `UNLOAD_VEHICLE`: Milestone 4 (Vehicle loading and morning staging).
- `SALE_VEHICLE` & `SALE_COUNTER`: Milestone 5 (Direct sales fulfillment).
- `RETURN_DAMAGE` & `RETURN_STOCK`: Milestone 6 (Daily driver trip reconciliation).

### Factory / Supplier Stock Receipts `[OPEN BUSINESS DECISION]`:

- Factory shipments arriving from the bottler (East African Bottling Share Company) can either be modeled as:
  - **Option 1**: Adding `PURCHASE_RECEIPT` (or `FACTORY_RECEIPT`) to `STOCK_MOVEMENT_TYPES` in `@occd/config`.
  - **Option 2**: Recording as `TRANSFER_IN` with `sourceBranchId = null` and `referenceType = "FACTORY_DELIVERY"`.
- **Recommendation**: Add `PURCHASE_RECEIPT` to `STOCK_MOVEMENT_TYPES` in `@occd/config` during Slice 2 to provide clean domain semantics for incoming supplier inventory.

---

## 9. Concurrency & Transaction Strategy `[RECOMMENDED ARCHITECTURE]`

### Concurrency Hazards:

In a multi-user distribution depot, two users (e.g., warehouse manager adjusting stock while a transfer is being received) might update the same variant balance concurrently. A naive `read -> calculate -> write` pattern results in lost updates and potential negative inventory.

### Mitigation Architecture:

1. **Pessimistic Row-Level Locking (`FOR UPDATE`)**:
   - When mutating stock for `(branchId, variantId)`, the repository executes:
     ```sql
     SELECT id, quantity_on_hand, quantity_reserved
     FROM inventory_warehouse_balances
     WHERE branch_id = $1 AND variant_id = $2
     FOR UPDATE;
     ```
   - Any concurrent transaction attempting to modify the same branch-variant balance is blocked until the first transaction commits or rolls back.
2. **Database Level Check Constraints**:
   - Add database check constraint:
     `CHECK (quantity_on_hand >= 0)`
     `CHECK (quantity_reserved >= 0)`
   - Guarantees at the database kernel level that inventory can never become negative, even in edge cases.
3. **Transaction Port / Unit of Work**:
   - To preserve Clean Architecture without importing Drizzle into use cases, define `InventoryTransactionPort` in `application/ports/`:
     ```typescript
     export interface InventoryTransactionPort {
       runInTransaction<T>(
         work: (uow: InventoryUnitOfWork) => Promise<T>,
       ): Promise<T>;
     }

     export interface InventoryUnitOfWork {
       balances: InventoryWarehouseBalanceRepositoryPort;
       movements: InventoryMovementRepositoryPort;
     }
     ```
   - In the infrastructure layer, `DrizzleInventoryTransactionAdapter` wraps execution in `db.transaction(async (tx) => { ... })` and instantiates transactional repository instances backed by `tx`.

---

## 10. Database Schema Proposal `[CONFIRMED FROM EXISTING CODE]`

The existing tables in `apps/api/src/infrastructure/database/schema/inventory.schema.ts` are 100% sufficient and already migrated.

```typescript
// inventory_warehouse_balances
export const inventoryWarehouseBalancesTable = pgTable(
  "inventory_warehouse_balances",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branchesTable.id, { onDelete: "restrict" }),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariantsTable.id, { onDelete: "restrict" }),
    quantityOnHand: integer("quantity_on_hand").default(0).notNull(),
    quantityReserved: integer("quantity_reserved").default(0).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("uq_warehouse_balance_branch_variant").on(
      table.branchId,
      table.variantId,
    ),
    index("idx_warehouse_balance_branch").on(table.branchId),
    index("idx_warehouse_balance_variant").on(table.variantId),
  ],
);

// inventory_movements
export const inventoryMovementsTable = pgTable(
  "inventory_movements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    movementType: varchar("movement_type", { length: 50 })
      .$type<StockMovementType>()
      .notNull(),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariantsTable.id, { onDelete: "restrict" }),
    quantityDelta: integer("quantity_delta").notNull(),
    sourceBranchId: uuid("source_branch_id").references(
      () => branchesTable.id,
      { onDelete: "restrict" },
    ),
    sourceVehicleId: uuid("source_vehicle_id").references(
      () => vehiclesTable.id,
      { onDelete: "restrict" },
    ),
    destinationBranchId: uuid("destination_branch_id").references(
      () => branchesTable.id,
      { onDelete: "restrict" },
    ),
    destinationVehicleId: uuid("destination_vehicle_id").references(
      () => vehiclesTable.id,
      { onDelete: "restrict" },
    ),
    performedByUserId: uuid("performed_by_user_id").references(
      () => usersTable.id,
      { onDelete: "restrict" },
    ),
    referenceType: varchar("reference_type", { length: 50 }),
    referenceId: uuid("reference_id"),
    batchNumber: varchar("batch_number", { length: 100 }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_inventory_movements_variant").on(table.variantId),
    index("idx_inventory_movements_type").on(table.movementType),
    index("idx_inventory_movements_created_at").on(table.createdAt),
    index("idx_inventory_movements_ref").on(table.referenceId),
    index("idx_inventory_movements_source_branch").on(table.sourceBranchId),
    index("idx_inventory_movements_dest_branch").on(table.destinationBranchId),
  ],
);
```

---

## 11. ProductReadPort Integration `[CONFIRMED FROM EXISTING CODE]`

The Inventory module strictly consumes the existing `ProductReadPort` (`apps/api/src/modules/products/application/ports/product-read.port.ts`):

1. **Variant Existence & Active Verification**:
   - `getVariantById(variantId)`:
     - Throws `NotFoundError` if variant does not exist.
     - Enforces invariant: If `variant.isActive === false`, rejects positive stock adjustments and receipts (`BusinessRuleError: Inactive product variant cannot receive new inventory`).
2. **Crate Conversion & Packaging Data**:
   - Retrieves `unitsPerCrate` to project crate breakdowns and parse crate-based inputs into base units.
   - Retrieves `sku`, `variantName`, `sizeVolume`, `packagingType` for rich inventory responses and movement logging.
3. **Batch Enrichment**:
   - `getVariantsByIds(variantIds)`: Used in warehouse inventory listing to enrich rows without N+1 query overhead.
4. **Catalog Initialization**:
   - `getActiveCatalogVariants()`: Used when setting up opening balances for a branch.

---

## 12. API Design `[RECOMMENDED ARCHITECTURE]`

All endpoints are mounted under `/api/v1/inventory` with strict authentication and role guards.

### Endpoints:

1. `GET /api/v1/inventory/balances`
   - **Purpose**: List warehouse stock balances with crate breakdown and variant details.
   - **Access**: `SUPER_ADMIN` (any branch), `BRANCH_ADMIN` (own branch only), `FINANCE` (any branch).
   - **Query**: `branchId` (required for Super Admin / Finance), `search`, `packagingType`, `lowStockOnly`, `page`, `limit`.
   - **Response**: Paginated `WarehouseBalanceDTO` with `crates`, `looseUnits`, and `availableQuantity`.

2. `GET /api/v1/inventory/balances/:variantId`
   - **Purpose**: Get real-time stock balance and current status for a specific variant at a branch.
   - **Access**: `SUPER_ADMIN`, `BRANCH_ADMIN` (own branch), `FINANCE`.
   - **Query**: `branchId`.

3. `POST /api/v1/inventory/adjustments`
   - **Purpose**: Record an authorized physical stock adjustment (Breakage, Count Correction, Loss).
   - **Access**: `SUPER_ADMIN`, `BRANCH_ADMIN` (own branch).
   - **Request Body**:
     ```json
     {
       "branchId": "uuid",
       "variantId": "uuid",
       "adjustmentType": "ADJUSTMENT_ADD" | "ADJUSTMENT_SUBTRACT",
       "crates": 2,
       "looseUnits": 4,
       "reason": "DAMAGED_IN_WAREHOUSE",
       "notes": "Forklift mishap on Pallet 4"
     }
     ```
   - **Response**: `201 Created` with updated `WarehouseBalanceDTO` and `StockMovementDTO`.

4. `POST /api/v1/inventory/receipts`
   - **Purpose**: Receive factory or supplier shipments into warehouse inventory.
   - **Access**: `SUPER_ADMIN`, `BRANCH_ADMIN` (own branch).
   - **Request Body**:
     ```json
     {
       "branchId": "uuid",
       "items": [
         {
           "variantId": "uuid",
           "crates": 100,
           "looseUnits": 0,
           "batchNumber": "LOT-2026-09"
         }
       ],
       "supplierReference": "EABSC-INV-99218",
       "notes": "Direct factory delivery from Addis Ababa plant"
     }
     ```

5. `POST /api/v1/inventory/transfers`
   - **Purpose**: Transfer warehouse stock between branches (e.g. Bale Robe -> Ginir).
   - **Access**: `SUPER_ADMIN` (any branch), `BRANCH_ADMIN` (source branch must be assigned branch).
   - **Request Body**:
     ```json
     {
       "sourceBranchId": "uuid",
       "destinationBranchId": "uuid",
       "items": [{ "variantId": "uuid", "crates": 50, "looseUnits": 0 }],
       "notes": "Inter-branch rebalance"
     }
     ```

6. `GET /api/v1/inventory/movements`
   - **Purpose**: Paginated audit trail of inventory movements.
   - **Access**: `SUPER_ADMIN`, `BRANCH_ADMIN` (own branch), `FINANCE`.
   - **Query**: `branchId`, `variantId`, `movementType`, `startDate`, `endDate`, `page`, `limit`.

7. `POST /api/v1/inventory/opening-balance`
   - **Purpose**: Initialize opening inventory balances when onboarding a branch.
   - **Access**: `SUPER_ADMIN` only.

---

## 13. Frontend Architecture (`apps/web`) `[RECOMMENDED ARCHITECTURE]`

1. **Branch Administrator Inventory Hub** (`apps/web/src/app/branch/inventory/page.tsx`):
   - Real-time KPI cards: Total Crate Capacity, Total Bottles on Hand, Low Stock SKUs, Empties on Hand.
   - Searchable, filterable stock table showing:
     - Product & Variant name, SKU, Packaging badge (RGB, PET, CAN).
     - Quantity on Hand formatted as: `X crates (Y bottles)`.
     - Reserved units and Net Available.
   - Action modals:
     - "Receive Stock" modal.
     - "Stock Adjustment" modal (damage/breakage/count correction).
   - Tab for "Recent Movements" audit feed.
2. **Super Admin Organization Inventory Dashboard** (`apps/web/src/app/admin/inventory/page.tsx`):
   - Multi-branch switcher (`Bale Robe Depot`, `Ginir Depot`, `Consolidated`).
   - "Inter-Branch Transfer" wizard modal.
   - Organization-wide low-stock alerts.
   - Comprehensive audit log viewer.
3. **Finance Inspection View** (`apps/web/src/app/finance/inventory/page.tsx`):
   - Read-only stock balances and audit trail for inventory valuation and reconciliation checks.

---

## 14. Shared Contracts Plan (`packages/contracts`) `[RECOMMENDED ARCHITECTURE]`

Target location: `packages/contracts/src/inventory/inventory.contract.ts`

### Key DTOs & Schemas:

- `WarehouseBalanceDTO`: Variant info, branchId, quantityOnHand, quantityReserved, availableQuantity, crates, looseUnits, displayQuantity, updatedAt.
- `InventoryMovementDTO`: ID, movementType, variantId, variantSku, variantName, quantityDelta, deltaCrates, sourceBranchName, destBranchName, performedByUserName, referenceType, referenceId, batchNumber, notes, createdAt.
- `StockAdjustmentInputSchema`: Zod schema validating `branchId`, `variantId`, `adjustmentType`, `units` or `(crates + looseUnits)`, `reason`, `notes`.
- `StockReceiptInputSchema`: Zod schema for receiving batches.
- `StockTransferInputSchema`: Zod schema validating `sourceBranchId !== destinationBranchId`, array of items, notes.
- `OpeningBalanceInputSchema`: Zod schema for initializing stock.
- `InventoryQuerySchema`: Zod schema for filtering balances.
- `MovementQuerySchema`: Zod schema for filtering movement logs.

---

## 15. Authorization Matrix `[CONFIRMED FROM EXISTING CODE]`

| Operation                        | `SUPER_ADMIN` |        `BRANCH_ADMIN`         |      `FINANCE`      |      `DRIVER`       |
| -------------------------------- | :-----------: | :---------------------------: | :-----------------: | :-----------------: |
| List Any Branch Inventory        |  **ALLOWED**  |      **FORBIDDEN** (403)      | **ALLOWED** (Read)  | **FORBIDDEN** (403) |
| List Own Branch Inventory        |  **ALLOWED**  |          **ALLOWED**          | **ALLOWED** (Read)  | **FORBIDDEN** (403) |
| View Stock Movements             |  **ALLOWED**  |   **ALLOWED** (Own Branch)    | **ALLOWED** (Read)  | **FORBIDDEN** (403) |
| Record Stock Adjustment          |  **ALLOWED**  |   **ALLOWED** (Own Branch)    | **FORBIDDEN** (403) | **FORBIDDEN** (403) |
| Receive Stock (Factory/Supplier) |  **ALLOWED**  |   **ALLOWED** (Own Branch)    | **FORBIDDEN** (403) | **FORBIDDEN** (403) |
| Inter-Branch Transfer            |  **ALLOWED**  | **ALLOWED** (From Own Branch) | **FORBIDDEN** (403) | **FORBIDDEN** (403) |
| Initialize Opening Balance       |  **ALLOWED**  |      **FORBIDDEN** (403)      | **FORBIDDEN** (403) | **FORBIDDEN** (403) |

---

## 16. Testing Strategy

### 1. Domain Tests (`apps/api/tests/inventory-domain.test.ts`)

- Invariant: `quantityOnHand` cannot become negative.
- Invariant: `quantityDelta` must not be 0 in stock adjustment.
- Invariant: Crate calculations: `(100 units, unitsPerCrate=24) -> 4 crates + 4 loose units`.
- Invariant: Transfer source and destination branches cannot be identical.
- Invariant: Manual adjustment requires non-empty reason.

### 2. Application Use Cases Tests (`apps/api/tests/inventory-use-cases.test.ts`)

- `RecordStockAdjustmentUseCase`:
  - Enforces `ProductReadPort` existence check (404 on missing variant).
  - Enforces inactive variant invariant: throws `BusinessRuleError` if variant is inactive.
  - Verifies atomic transaction orchestration (balance update + movement log).
- `TransferStockUseCase`:
  - Verifies source branch balance sufficiency.
  - Verifies atomic deduction from source and addition to destination.
- `ReceiveStockUseCase`:
  - Verifies multi-item receipt and lot tracking.

### 3. Infrastructure & Concurrency Tests (`apps/api/tests/inventory-infrastructure.test.ts`)

- Row-level locking test: Launch 5 concurrent stock adjustments on the same `(branch_id, variant_id)` against local PostgreSQL.
- Verify zero lost updates and serialized consistency.
- Verify rollback: Simulated movement failure rolls back balance change.

### 4. End-to-End API Integration Tests (`apps/api/tests/inventory.test.ts`)

- Authentication guard: 401 on unauthenticated requests.
- RBAC guard: Branch Admin attempting cross-branch adjustment rejected with 403.
- Driver attempting warehouse adjustment rejected with 403.
- Finance role permitted to view balances but rejected on mutations (403).
- Super Admin successful multi-branch queries.
- Complete adjustment, transfer, and movement query lifecycle.

---

## 17. Milestone 3 Slice Breakdown

Following the rigorous sliced-delivery methodology established in Milestone 2B:

### Slice 1 — Discovery & Architecture Planning (THIS TASK)

- **Scope**: Complete architecture report, domain modeling, transaction strategy, and discovery.
- **Files**: `docs/decisions/milestone-3-discovery-report.md`.
- **Stop Condition**: Discovery complete. Awaiting user authorization for Slice 2.

### Slice 2 — Shared Contracts (`packages/contracts`)

- **Scope**: Zod schemas, TypeScript DTOs, and movement enums in `@occd/contracts`.
- **Files**: `packages/contracts/src/inventory/inventory.contract.ts`, `packages/contracts/src/index.ts`, `packages/config/src/constants.ts`.
- **Stop Condition**: Contracts package build, lint, and typecheck clean.

### Slice 3 — Domain Layer & Application Ports (`apps/api`)

- **Scope**: `WarehouseInventoryBalanceEntity`, `InventoryMovementEntity`, domain calculation rules, and repository/transaction ports (`InventoryWarehouseBalanceRepositoryPort`, `InventoryMovementRepositoryPort`, `InventoryTransactionPort`).
- **Files**: `apps/api/src/modules/inventory/domain/`, `apps/api/src/modules/inventory/application/ports/`, `apps/api/tests/inventory-domain.test.ts`.
- **Stop Condition**: Domain unit tests passing.

### Slice 4 — Infrastructure Repositories & Transaction Unit of Work (`apps/api`)

- **Scope**: Drizzle repository implementations with PostgreSQL row-level locking (`FOR UPDATE`) and `DrizzleInventoryTransactionAdapter`.
- **Files**: `apps/api/src/modules/inventory/infrastructure/`, `apps/api/tests/inventory-infrastructure.test.ts`.
- **Stop Condition**: Infrastructure tests passing against PostgreSQL container.

### Slice 5 — Application Use Cases (`apps/api`)

- **Scope**: Core inventory use cases (`GetWarehouseBalancesUseCase`, `RecordStockAdjustmentUseCase`, `ReceiveStockUseCase`, `TransferStockUseCase`, `ListMovementsUseCase`, `InitializeOpeningBalanceUseCase`).
- **Files**: `apps/api/src/modules/inventory/application/use-cases/`, `apps/api/tests/inventory-use-cases.test.ts`.
- **Stop Condition**: Application use cases unit tests passing.

### Slice 6 — Presentation Controller & Routes (`apps/api`)

- **Scope**: `InventoryController`, `inventory.routes.ts`, route mounting under `/api/v1/inventory`, input validation, and RBAC / branch isolation middleware wiring.
- **Files**: `apps/api/src/modules/inventory/presentation/`, `apps/api/src/app/routes.ts`, `apps/api/tests/inventory-presentation.test.ts`.
- **Stop Condition**: Presentation tests passing.

### Slice 7 — Automated Verification Tests (`apps/api`)

- **Scope**: Comprehensive end-to-end integration and RBAC test suite in `apps/api/tests/inventory.test.ts`.
- **Files**: `apps/api/tests/inventory.test.ts`, `docs/decisions/milestone-3-slice-7-report.md`.
- **Stop Condition**: All workspace tests passing (160+ tests).

### Slice 8 — Frontend Inventory UI (`apps/web`)

- **Scope**: Branch Admin inventory management view, Super Admin inventory dashboard, stock adjustment modal, stock receipt modal, and inter-branch transfer wizard.
- **Files**: `apps/web/src/app/branch/inventory/`, `apps/web/src/app/admin/inventory/`, `apps/web/src/components/inventory/`.
- **Stop Condition**: Frontend lint, typecheck, production build passing.

---

## 18. Risks & Open Business Decisions

1. **Factory / Bottler Supplier Shipments `[OPEN BUSINESS DECISION]`**:
   - _Question_: Should we introduce `PURCHASE_RECEIPT` into `STOCK_MOVEMENT_TYPES` in `@occd/config`, or utilize `TRANSFER_IN` with an external reference?
   - _Recommendation_: Introduce `PURCHASE_RECEIPT` in Slice 2. It is cleaner, self-describing, and separates incoming supplier shipments from internal branch transfers.
2. **Inter-Branch Transfer Mechanism `[OPEN BUSINESS DECISION]`**:
   - _Question_: For Milestone 3, should inter-branch transfers be executed in a single atomic transaction (immediate transfer from Bale Robe to Ginir), or two-step (in-transit status)?
   - _Recommendation_: For Milestone 3 warehouse inventory, support one-step atomic transfer (`TRANSFER_OUT` + `TRANSFER_IN`). If in-transit vehicle tracking between branches is needed later, it can be extended in Milestone 4.
3. **Negative Stock Policy `[CONFIRMED FROM EXISTING CODE]`**:
   - Strictly forbidden. Inventory on hand cannot be less than 0. Any operation attempting to deduct more stock than available must fail with `422 BusinessRuleError: Insufficient stock`.

---

## 19. Exact Files Expected Per Slice

| Slice       | Module / Package                        | Expected Files                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ----------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Slice 1** | Documentation                           | `docs/decisions/milestone-3-discovery-report.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **Slice 2** | `packages/contracts`, `packages/config` | `packages/contracts/src/inventory/inventory.contract.ts`<br>`packages/contracts/src/index.ts`<br>`packages/config/src/constants.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **Slice 3** | `apps/api` (Domain & Ports)             | `apps/api/src/modules/inventory/domain/warehouse-balance.entity.ts`<br>`apps/api/src/modules/inventory/domain/inventory-movement.entity.ts`<br>`apps/api/src/modules/inventory/domain/inventory.types.ts`<br>`apps/api/src/modules/inventory/application/ports/warehouse-balance-repository.port.ts`<br>`apps/api/src/modules/inventory/application/ports/inventory-movement-repository.port.ts`<br>`apps/api/src/modules/inventory/application/ports/inventory-transaction.port.ts`<br>`apps/api/src/modules/inventory/application/ports/inventory-read.port.ts`<br>`apps/api/tests/inventory-domain.test.ts` |
| **Slice 4** | `apps/api` (Infrastructure)             | `apps/api/src/modules/inventory/infrastructure/drizzle-warehouse-balance.repository.ts`<br>`apps/api/src/modules/inventory/infrastructure/drizzle-inventory-movement.repository.ts`<br>`apps/api/src/modules/inventory/infrastructure/drizzle-inventory-transaction.adapter.ts`<br>`apps/api/src/modules/inventory/infrastructure/drizzle-inventory-read.adapter.ts`<br>`apps/api/tests/inventory-infrastructure.test.ts`                                                                                                                                                                                      |
| **Slice 5** | `apps/api` (Use Cases)                  | `apps/api/src/modules/inventory/application/use-cases/get-warehouse-balances.use-case.ts`<br>`apps/api/src/modules/inventory/application/use-cases/record-stock-adjustment.use-case.ts`<br>`apps/api/src/modules/inventory/application/use-cases/receive-stock.use-case.ts`<br>`apps/api/src/modules/inventory/application/use-cases/transfer-stock.use-case.ts`<br>`apps/api/src/modules/inventory/application/use-cases/list-movements.use-case.ts`<br>`apps/api/src/modules/inventory/application/use-cases/initialize-opening-balance.use-case.ts`<br>`apps/api/tests/inventory-use-cases.test.ts`         |
| **Slice 6** | `apps/api` (Presentation)               | `apps/api/src/modules/inventory/presentation/inventory.controller.ts`<br>`apps/api/src/modules/inventory/presentation/inventory.routes.ts`<br>`apps/api/src/app/routes.ts`<br>`apps/api/tests/inventory-presentation.test.ts`                                                                                                                                                                                                                                                                                                                                                                                  |
| **Slice 7** | `apps/api` (Verification)               | `apps/api/tests/inventory.test.ts`<br>`docs/decisions/milestone-3-slice-7-report.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **Slice 8** | `apps/web` (Frontend)                   | `apps/web/src/app/admin/inventory/page.tsx`<br>`apps/web/src/app/branch/inventory/page.tsx`<br>`apps/web/src/components/inventory/InventoryTable.tsx`<br>`apps/web/src/components/inventory/StockAdjustmentModal.tsx`<br>`apps/web/src/components/inventory/StockReceiptModal.tsx`<br>`apps/web/src/components/inventory/StockTransferModal.tsx`                                                                                                                                                                                                                                                               |

---

## 20. Acceptance Criteria

1. **Zero Database Migrations Required**: The existing database schema (`inventory_warehouse_balances`, `inventory_movements`) is completely utilized without structural rewrites.
2. **Clean Hexagonal Isolation**:
   - Inventory communicates with the Product Catalog strictly via `ProductReadPort`.
   - Inventory does not import Drizzle into use cases; database operations run through repository and transaction ports.
3. **Strict Non-Negative Invariant**: Warehouse quantity on hand can never become negative.
4. **Base-Unit Storage with Crate Projection**: All quantities are persisted as integer base units and converted to crate/loose unit representations in domain DTOs.
5. **Atomic Balance & Ledger Persistence**: Balance updates and movement log inserts succeed or fail together atomically in an ACID transaction.
6. **Concurrency Safety**: Concurrent updates to the same branch-variant stock lock cleanly without lost updates.
7. **RBAC & Branch Scoping**:
   - `SUPER_ADMIN`: Organization-wide access across all branch warehouses.
   - `BRANCH_ADMIN`: Scoped strictly to assigned branch; cross-branch access blocked with `403 Forbidden`.
   - `FINANCE`: Read-only access across all branches.
   - `DRIVER`: Strictly forbidden from warehouse stock mutations (403).
8. **100% Quality Gates**:
   - Monorepo build, lint, typecheck, and test suite pass with 0 errors.

---

Milestone 3 Discovery complete. No code changes made. System stopped. Awaiting authorization for Slice 1 — Shared Contracts.
