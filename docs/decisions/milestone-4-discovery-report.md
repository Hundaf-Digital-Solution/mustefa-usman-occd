# Milestone 4: Vehicle Fleet & Mobile Inventory Loading

## Discovery & Architecture Planning Report

**Document Status:** Complete & Implementation-Ready  
**Date:** September 9, 2026  
**System:** Mustefa Usman OCCD Soft Drinks Distribution, Inventory & Mobile Sales Management System  
**Milestone Focus:** Vehicle Fleet Management, Driver-Vehicle Operations, and Mobile Inventory Staging  
**Classification:** Architecture Decision Record & Milestone Specification

---

## 1. Executive Summary

Milestone 3 successfully established an authoritative, high-integrity warehouse inventory core utilizing integer Base Units (individual bottles/pieces), materialized balances, immutable audit movements, pessimistic row-level locking, and physical crate projections derived dynamically from `ProductReadPort`.

**Milestone 4: Vehicle Fleet & Mobile Inventory Loading** extends this foundation to the delivery fleet. In commercial soft drink distribution across regional depots (Bale Robe and Ginir), wholesale inventory does not remain stationary; it is loaded onto delivery trucks (such as Isuzu NPR and FSR vehicles) and dispatched into the field under the stewardship of sales drivers.

This discovery report inspects the active codebase, evaluates architectural trade-offs, and defines the complete specification for:

1. **Vehicle Asset Domain & Lifecycle Management**
2. **Dynamic Driver-to-Vehicle Assignment Model**
3. **Disjoint Materialized Vehicle Inventory Balances** (`inventory_vehicle_balances`)
4. **Atomic Warehouse-to-Vehicle Loading Workflows**
5. **Vehicle-to-Warehouse Return & Damage Reconciliation Workflows**
6. **Integration with the Append-Only Movement Ledger** (`LOAD_VEHICLE`, `UNLOAD_VEHICLE`, `RETURN_DAMAGE`)
7. **Deadlock-Free Two-Phase Pessimistic Row Locking**
8. **Strict Server-Side Branch Isolation & RBAC**
9. **Touch-Optimized Driver Mobile-Responsive Web Interface**

All architectural decisions in this document are explicitly classified as:

- `[CONFIRMED FROM EXISTING CODE]`
- `[RECOMMENDED ARCHITECTURE]`
- `[OPEN BUSINESS DECISION]`

---

## 2. Existing Architecture Findings

A rigorous inspection of the current workspace revealed the following baseline capabilities:

| Component / Layer            | Existing State in Codebase                   | Discovery Finding & Architectural Impact                                                                                                                                                                                                                                                 |
| ---------------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Vehicles Table**           | `apps/api/.../schema/vehicles.schema.ts`     | `[CONFIRMED FROM EXISTING CODE]` Table exists with `id`, `branchId` (FK to branches), `plateNumber` (unique), `model`, `capacityCrates`, `isActive`, timestamps. Lacks an explicit `code` (fleet unit #) and operational status enum.                                                    |
| **Drivers Table**            | `apps/api/.../schema/drivers.schema.ts`      | `[CONFIRMED FROM EXISTING CODE]` Table exists with `id`, `userId` (unique FK to users), `branchId` (FK to branches), `assignedVehicleId` (FK to vehicles, nullable, `onDelete: set null`), `licenseNumber` (unique), `licenseExpiry`, `isActive`.                                        |
| **Vehicle Balances Table**   | `apps/api/.../schema/inventory.schema.ts`    | `[CONFIRMED FROM EXISTING CODE]` `inventory_vehicle_balances` already exists! Columns: `id`, `vehicleId`, `variantId`, `quantityOnHand`, `updatedAt`, with unique index on `(vehicleId, variantId)`.                                                                                     |
| **Movement Ledger**          | `apps/api/.../schema/inventory.schema.ts`    | `[CONFIRMED FROM EXISTING CODE]` `inventory_movements` table already contains `sourceVehicleId` and `destinationVehicleId` nullable foreign keys, and `packages/config` already defines `LOAD_VEHICLE`, `UNLOAD_VEHICLE`, `RETURN_DAMAGE`, and `RETURN_STOCK` in `STOCK_MOVEMENT_TYPES`. |
| **Product Isolation**        | `apps/api/.../product-read.port.ts`          | `[CONFIRMED FROM EXISTING CODE]` `ProductReadPort` is active and provides `getVariantById`, `getVariantsByIds`, and `getActiveCatalogVariants` with `unitsPerCrate` and catalog metadata. Downstream contexts must never query product tables directly.                                  |
| **Warehouse Read Port**      | `apps/api/.../inventory-read.port.ts`        | `[CONFIRMED FROM EXISTING CODE]` `InventoryReadPort` provides `getAvailableStock`, `checkStockAvailability`, and `getWarehouseBalances` for inter-module verification.                                                                                                                   |
| **Transaction Architecture** | `apps/api/.../inventory-transaction.port.ts` | `[CONFIRMED FROM EXISTING CODE]` Application layer relies on `InventoryTransactionPort.runInTransaction(work: (uow) => Promise<T>)`, implemented by `DrizzleInventoryTransactionAdapter`. Repositories support `.for("update")`.                                                         |
| **Security & Auth**          | `apps/api/src/modules/auth/`                 | `[CONFIRMED FROM EXISTING CODE]` JWT contains minimal claims (`sub`, `sid`). `requireAuth`, `requireRole`, and `requireBranchAccess` are enforced. `DRIVER` role is canonical in `@occd/config`.                                                                                         |
| **Driver Frontend**          | `apps/web/src/app/driver/page.tsx`           | `[CONFIRMED FROM EXISTING CODE]` Dedicated emerald-themed driver layout exists, protected by `SYSTEM_ROLES.DRIVER`.                                                                                                                                                                      |

---

## 3. Vehicle Domain Model

### 3.1 Entity Definition & Invariants

`[RECOMMENDED ARCHITECTURE]`
The delivery vehicle represents a physical mobile warehouse container belonging directly to a regional branch hub (e.g. Bale Robe Depot or Ginir Depot).

```mermaid
classDiagram
    class Vehicle {
        +UUID id
        +UUID branchId
        +String code
        +String plateNumber
        +String model
        +Integer capacityCrates
        +VehicleStatus status
        +Boolean isActive
        +DateTime createdAt
        +DateTime updatedAt
        +assignDriver(driverId)
        +unassignDriver()
        +validateLoadingCapacity(crates)
        +transitionStatus(newStatus)
    }
```

### 3.2 Key Fields & Invariants

1. **Branch Ownership:** `[CONFIRMED FROM EXISTING CODE]`
   - Every vehicle belongs strictly to a single regional branch (`branchId` references `branches.id` with `onDelete: restrict`).
   - Vehicles never operate across branches without formal transfer/reassignment by Super Admin.
2. **Fleet Unit Code:** `[RECOMMENDED ARCHITECTURE]`
   - Add an operational fleet code (e.g. `TRK-ROBE-01`, `TRK-GINIR-02`) unique per branch, serving as human-readable identifiers on gate passes, loading manifests, and driver key tags.
3. **Plate Number:** `[CONFIRMED FROM EXISTING CODE]`
   - Official government registration plate (e.g. `ET-3-48210`). Must be globally unique across the entire fleet.
4. **Physical Rated Capacity:** `[CONFIRMED FROM EXISTING CODE]`
   - `capacityCrates` (integer): Represents the maximum physical crate capacity of the truck bed (e.g. 350 crates for an Isuzu NPR, 500 crates for an Isuzu FSR).
   - Invariant: A vehicle loading document cannot exceed `capacityCrates` unless explicitly flagged with a warehouse supervisor overload authorization.
5. **Vehicle Asset Status:** `[RECOMMENDED ARCHITECTURE]`
   - `status`: `ACTIVE` | `MAINTENANCE` | `INACTIVE` | `RETIRED` (see Section 11).

---

## 4. Driver Assignment Model

### 4.1 Relationship Analysis

`[RECOMMENDED ARCHITECTURE]`
We evaluated four potential relationships between Drivers and Vehicles:

- **Option A (Permanent 1-to-1):** Inflexible. In real operations, drivers take sick leave, vehicles undergo mechanical servicing, and relief drivers cover routes.
- **Option B (Dynamic 1-to-1 Active Assignment):** **RECOMMENDED.** At any given point in time, an active vehicle has at most ONE primary driver, and a driver is assigned to at most ONE active vehicle. Drivers can be reassigned when operational needs change.
- **Option C (Multiple drivers concurrently on one vehicle):** Problematic for financial and inventory accountability. One driver must be legally and operationally accountable for the stock on the truck.
- **Option D (Vehicle operates without an assigned driver):** Allowed during warehouse loading and staging (e.g. night-shift warehouse crew loads trucks before drivers arrive in the morning). However, a vehicle _cannot be dispatched out the gate_ without an assigned driver.

### 4.2 Assignment Invariants

1. **Branch Alignment Invariant:** `[RECOMMENDED ARCHITECTURE]`
   - A driver and a vehicle can be paired **ONLY IF** both belong to the exact same `branchId`:
     $$\text{driver.branchId} == \text{vehicle.branchId}$$
   - Any attempt to assign a Bale Robe driver to a Ginir truck is rejected with a 403 Forbidden / Domain Invariant Violation.
2. **Mutual Exclusivity Invariant:** `[RECOMMENDED ARCHITECTURE]`
   - If Driver $D_1$ is actively assigned to Vehicle $V_1$, assigning $D_1$ to Vehicle $V_2$ automatically terminates or requires unassigning the previous assignment on $V_1$.
   - A vehicle undergoing maintenance (`MAINTENANCE`) cannot have an active driver assigned.
3. **Driver License Validity Invariant:** `[RECOMMENDED ARCHITECTURE]`
   - A driver whose `licenseExpiry` is in the past cannot be assigned to an active vehicle.

---

## 5. Vehicle Inventory Architecture

### 5.1 Architectural Comparison of Alternatives

`[RECOMMENDED ARCHITECTURE]`

| Option       | Architecture Concept                                                    | Pros                                                                                                                             | Cons                                                                                                                            | Verdict                 |
| ------------ | ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| **Option A** | **Materialized Vehicle Balance Table** (`inventory_vehicle_balances`)   | Instant $O(1)$ stock checks during route sales; explicit pessimistic row locking; matches existing schema; zero calculation lag. | Requires synchronized atomic updates between warehouse and vehicle.                                                             | **CHOSEN ARCHITECTURE** |
| **Option B** | **Generic Location Balances** (`inventory_balances` with `location_id`) | Single unified balance table.                                                                                                    | Polymorphic foreign keys; mixes warehouse reservation rules with mobile truck rules; high risk of lock contention.              | REJECTED                |
| **Option C** | **Driver Inventory** (Stock tied to `driver_id`)                        | Follows driver identity.                                                                                                         | Physically incorrect. Stock is physically secured in the truck bed. If relief driver steps in, stock doesn't follow the person. | REJECTED                |
| **Option D** | **Event-Sourced Ledger Summation** (No balance table)                   | Only append movements.                                                                                                           | $O(N)$ query latency on every mobile sale; high risk of overdraft under poor mobile connectivity.                               | REJECTED                |

### 5.2 Mathematical Anti-Double-Counting Invariant

`[RECOMMENDED ARCHITECTURE]`
All inventory balances are maintained in **Integer Base Units** (bottles/pieces).

At all times, across any regional branch $B$:
$$\text{Total System Stock}_{B, V} = \text{WarehouseOnHand}_{B, V} + \sum_{k \in \text{Vehicles}_B} \text{VehicleOnHand}_{k, V}$$

During any loading operation of quantity $Q$:
$$\Delta \text{WarehouseOnHand} = -Q$$
$$\Delta \text{VehicleOnHand} = +Q$$
$$\Delta \text{Total System Stock} = (-Q) + (+Q) = 0$$

Conservation of mass is mathematically guaranteed.

---

## 6. Vehicle Loading Workflow

### 6.1 Loading Lifecycle & Document State Machine

`[RECOMMENDED ARCHITECTURE]`

```mermaid
stateDiagram-v2
    [*] --> DRAFT: Create Loading Manifest (Branch Admin / Loader)
    DRAFT --> CONFIRMED: Gate Verification & Confirm Stock Loading
    DRAFT --> CANCELLED: Void Staging Manifest
    CONFIRMED --> [*]: Vehicle Mobile Stock Available for Sales
```

1. **Document Initiation (`DRAFT`):**
   - Loader or Branch Admin selects target `vehicleId` and specifies line items (product variants, crates, loose units).
   - System calculates base units ($Q = \text{crates} \times \text{unitsPerCrate} + \text{looseUnits}$).
   - System validates truck bed capacity: $\sum \text{crates} \le \text{vehicle.capacityCrates}$.
   - System verifies stock availability at source warehouse: $\text{availableQuantity} \ge Q$.
2. **Physical Loading & Atomic Commitment (`CONFIRMED`):**
   - Warehouse crew physically stages crates onto the truck; driver verifies bottle counts.
   - Commitment triggers an atomic database transaction:
     - Warehouse balance locked and deducted.
     - Vehicle balance locked and credited.
     - Loading document marked `CONFIRMED`.
     - `LOAD_VEHICLE` movement ledger entries appended.
3. **Cancellation (`CANCELLED`):**
   - A `DRAFT` loading can be cancelled with zero inventory side-effects.
   - A `CONFIRMED` loading cannot be cancelled; any physical discrepancy must be handled via a formal Vehicle Return or Stock Adjustment.

---

## 7. Vehicle Return Workflow

### 7.1 Evening Reconciliation & Return Lifecycle

`[RECOMMENDED ARCHITECTURE]`
When a delivery truck returns to the depot at the end of a sales route:

```mermaid
flowchart TD
    A[Vehicle Returns to Depot] --> B[Physical Offload & Count]
    B --> C{Item Classification}
    C -->|Saleable Unsold Stock| D[Return to Warehouse On-Hand: UNLOAD_VEHICLE]
    C -->|Road / Transit Breakage| E[Record Damage Bay Write-off: RETURN_DAMAGE]
    C -->|Unaccounted Shortage| F[Flag Discrepancy / Driver Shortage Claim]
    D --> G[Atomically Deduct Vehicle Balance & Credit Warehouse Balance]
    E --> H[Atomically Deduct Vehicle Balance with Zero Warehouse Credit]
```

### 7.2 Return Categories

1. **Saleable Full Stock:** Unsold bottles returned in sound condition.
   - $\Delta \text{VehicleBalance} = -Q$
   - $\Delta \text{WarehouseBalance} = +Q$
   - Movement: `UNLOAD_VEHICLE` (or `RETURN_STOCK`)
2. **Damaged Bottles / Transit Breakage:** Bottles broken due to rough terrain, transit vibration, or handling.
   - $\Delta \text{VehicleBalance} = -Q$
   - $\Delta \text{WarehouseBalance} = 0$ (Written off, or credited to segregated damage/scrap holding)
   - Movement: `RETURN_DAMAGE`
3. **Unaccounted Discrepancy:** If the physical count is less than expected remaining vehicle stock, the return document records a shortage discrepancy for driver reconciliation (Milestone 5).

---

## 8. Inventory Movement Integration

`[CONFIRMED FROM EXISTING CODE]`
Milestone 4 integrates directly with the existing append-only `inventory_movements` table.

| Movement Type    | Source Ref        | Dest Ref               | Quantity Delta                               | Financial / Operational Intent                                |
| ---------------- | ----------------- | ---------------------- | -------------------------------------------- | ------------------------------------------------------------- |
| `LOAD_VEHICLE`   | `sourceBranchId`  | `destinationVehicleId` | Negative for warehouse, Positive for vehicle | Warehouse stock staged and transferred to delivery truck      |
| `UNLOAD_VEHICLE` | `sourceVehicleId` | `destinationBranchId`  | Negative for vehicle, Positive for warehouse | Unsold sound stock returned from vehicle into depot warehouse |
| `RETURN_DAMAGE`  | `sourceVehicleId` | Null / Damage Bay      | Negative for vehicle                         | Transit breakage written off from vehicle inventory           |
| `RETURN_STOCK`   | `sourceVehicleId` | `destinationBranchId`  | Negative for vehicle, Positive for warehouse | Customer exchange or full return to warehouse                 |

---

## 9. Transaction & Concurrency Strategy

### 9.1 Deadlock-Free Two-Phase Pessimistic Locking

`[RECOMMENDED ARCHITECTURE]`
Loading and return operations involve two distinct balance tables:

- `inventory_warehouse_balances`
- `inventory_vehicle_balances`

To guarantee that concurrent transactions never deadlock:

> [!IMPORTANT]
> **Strict Global Lock Hierarchy Rule:**
>
> 1. Always acquire row locks on `inventory_warehouse_balances` FIRST.
> 2. Always acquire row locks on `inventory_vehicle_balances` SECOND.
> 3. When locking multiple variants, ALWAYS sort `variant_ids` in ascending lexicographical order prior to executing queries.

### 9.2 Execution Pseudo-Code

```sql
BEGIN;
  -- Phase 1: Lock Warehouse Balance
  SELECT * FROM inventory_warehouse_balances
  WHERE branch_id = $branchId AND variant_id = $variantId
  FOR UPDATE;

  -- Phase 2: Lock Vehicle Balance
  SELECT * FROM inventory_vehicle_balances
  WHERE vehicle_id = $vehicleId AND variant_id = $variantId
  FOR UPDATE;

  -- Verify sufficient available warehouse stock
  IF (warehouse.quantity_on_hand - warehouse.quantity_reserved) < $units THEN
    ROLLBACK;
    RAISE EXCEPTION 'Insufficient warehouse stock';
  END IF;

  -- Phase 3: Mutate Balances
  UPDATE inventory_warehouse_balances
  SET quantity_on_hand = quantity_on_hand - $units, updated_at = NOW()
  WHERE id = $warehouseBalanceId;

  INSERT INTO inventory_vehicle_balances (vehicle_id, variant_id, quantity_on_hand, updated_at)
  VALUES ($vehicleId, $variantId, $units, NOW())
  ON CONFLICT (vehicle_id, variant_id) DO UPDATE
  SET quantity_on_hand = inventory_vehicle_balances.quantity_on_hand + $units, updated_at = NOW();

  -- Phase 4: Append Audit Movements
  INSERT INTO inventory_movements (...);

  -- Phase 5: Finalize Document
  UPDATE vehicle_loading_documents SET status = 'CONFIRMED', confirmed_at = NOW() WHERE id = $docId;
COMMIT;
```

---

## 10. Branch Authorization Model

`[CONFIRMED FROM EXISTING CODE]`
The system enforces strict server-side branch resolution to prevent horizontal privilege escalation.

| Role           | Branch Access Rule                                        | Fleet / Vehicle Scope                                              | Loading & Inventory Actions                                                                                                    |
| -------------- | --------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `SUPER_ADMIN`  | Organization-Wide (Bale Robe, Ginir, future branches)     | All vehicles and drivers                                           | Create/edit vehicles, assign drivers across any branch, perform/view loadings and returns.                                     |
| `BRANCH_ADMIN` | Strictly isolated to `user.branchId`                      | Vehicles & drivers where `branchId == user.branchId`               | Manage local branch fleet, assign local drivers, create and confirm loadings/returns for local branch depot.                   |
| `DRIVER`       | Strictly isolated to `user.branchId` and assigned vehicle | Only their currently assigned vehicle (`driver.assignedVehicleId`) | View vehicle mobile stock balance, review assigned loading sheets, acknowledge inbound loadings. Cannot access other vehicles. |
| `FINANCE`      | Organization-Wide Read-Only                               | All vehicles                                                       | Audit access to vehicle inventory balances, loading documents, and movement ledgers. No mutation allowed.                      |

---

## 11. Vehicle Lifecycle

### 11.1 Lifecycle States & Transition Rules

`[RECOMMENDED ARCHITECTURE]`

```mermaid
stateDiagram-v2
    [*] --> ACTIVE: Fleet Commissioning
    ACTIVE --> MAINTENANCE: Scheduled Service / Mechanical Breakdown
    MAINTENANCE --> ACTIVE: Service Completed & Inspected
    ACTIVE --> INACTIVE: Temporary Decommission / Reserve
    INACTIVE --> ACTIVE: Re-commissioned
    ACTIVE --> RETIRED: Permanent Scrap / Sold
    MAINTENANCE --> RETIRED: Beyond Economical Repair
    RETIRED --> [*]
```

### 11.2 Lifecycle Invariants

1. **Zero-Balance Maintenance Invariant:**
   - A vehicle **CANNOT** enter `MAINTENANCE` or `RETIRED` status if it holds stock ($\text{quantityOnHand} > 0$). All bottles must be offloaded to warehouse depot prior to status transition.
2. **Active Status Requirement for Loading:**
   - Loading sheets can only be confirmed for vehicles whose status is strictly `ACTIVE`.

---

## 12. Database Schema Proposal

### 12.1 Existing Tables Reused Without Breaking Changes

- `branchesTable` (`branches.schema.ts`)
- `usersTable` (`users.schema.ts`)
- `productVariantsTable` (`products.schema.ts`)
- `inventoryMovementsTable` (`inventory.schema.ts`)
- `inventoryWarehouseBalancesTable` (`inventory.schema.ts`)
- `inventoryVehicleBalancesTable` (`inventory.schema.ts`)

### 12.2 Enhancements to Existing Tables

1. **`vehiclesTable` (`vehicles.schema.ts`):** `[RECOMMENDED ARCHITECTURE]`
   - Add `code`: `varchar(50)` (e.g. `TRK-ROBE-01`), unique per branch.
   - Add `status`: `varchar(30)` default `'ACTIVE'` (`ACTIVE`, `MAINTENANCE`, `INACTIVE`, `RETIRED`).
   - Keep `plateNumber`, `capacityCrates`, `model`, `branchId`, `isActive`.

2. **`driversTable` (`drivers.schema.ts`):** `[CONFIRMED FROM EXISTING CODE]`
   - Keep existing structure: `id`, `userId`, `branchId`, `assignedVehicleId`, `licenseNumber`, `licenseExpiry`, `isActive`.

### 12.3 New Tables Required

`[RECOMMENDED ARCHITECTURE]`

#### 1. `vehicle_loading_documents`

- **Purpose:** Primary header document for warehouse-to-vehicle loading events.
- **Columns:**
  - `id`: `uuid` PK defaultRandom
  - `documentNumber`: `varchar(64)` NOT NULL UNIQUE (e.g. `VLD-ROBE-2026-0001`)
  - `branchId`: `uuid` NOT NULL REFERENCES `branches(id)`
  - `vehicleId`: `uuid` NOT NULL REFERENCES `vehicles(id)`
  - `driverId`: `uuid` NOT NULL REFERENCES `drivers(id)`
  - `status`: `varchar(30)` NOT NULL DEFAULT `'DRAFT'` (`DRAFT`, `CONFIRMED`, `CANCELLED`)
  - `totalCrates`: `integer` NOT NULL DEFAULT 0
  - `totalBaseUnits`: `integer` NOT NULL DEFAULT 0
  - `loadedByUserId`: `uuid` NOT NULL REFERENCES `users(id)`
  - `confirmedByUserId`: `uuid` NULL REFERENCES `users(id)`
  - `confirmedAt`: `timestamp with time zone` NULL
  - `notes`: `text` NULL
  - `createdAt`: `timestamp with time zone` NOT NULL DEFAULT NOW()
  - `updatedAt`: `timestamp with time zone` NOT NULL DEFAULT NOW()
- **Indexes:** `branchId`, `vehicleId`, `driverId`, `status`, `createdAt`.

#### 2. `vehicle_loading_lines`

- **Purpose:** Line items manifest for loaded product variants.
- **Columns:**
  - `id`: `uuid` PK defaultRandom
  - `loadingDocumentId`: `uuid` NOT NULL REFERENCES `vehicle_loading_documents(id)` ON DELETE CASCADE
  - `variantId`: `uuid` NOT NULL REFERENCES `product_variants(id)`
  - `crates`: `integer` NOT NULL DEFAULT 0
  - `looseUnits`: `integer` NOT NULL DEFAULT 0
  - `totalUnits`: `integer` NOT NULL (Base Units: $\text{crates} \times \text{unitsPerCrate} + \text{looseUnits}$)
  - `batchNumber`: `varchar(100)` NULL
  - `createdAt`: `timestamp with time zone` NOT NULL DEFAULT NOW()
- **Indexes:** `loadingDocumentId`, `variantId`.

#### 3. `vehicle_return_documents`

- **Purpose:** Evening return and stock offloading header document.
- **Columns:**
  - `id`: `uuid` PK defaultRandom
  - `documentNumber`: `varchar(64)` NOT NULL UNIQUE (e.g. `VRD-ROBE-2026-0001`)
  - `branchId`: `uuid` NOT NULL REFERENCES `branches(id)`
  - `vehicleId`: `uuid` NOT NULL REFERENCES `vehicles(id)`
  - `driverId`: `uuid` NOT NULL REFERENCES `drivers(id)`
  - `status`: `varchar(30)` NOT NULL DEFAULT `'CONFIRMED'` (`CONFIRMED`, `CANCELLED`)
  - `totalSaleableUnits`: `integer` NOT NULL DEFAULT 0
  - `totalDamagedUnits`: `integer` NOT NULL DEFAULT 0
  - `receivedByUserId`: `uuid` NOT NULL REFERENCES `users(id)`
  - `notes`: `text` NULL
  - `createdAt`: `timestamp with time zone` NOT NULL DEFAULT NOW()

#### 4. `vehicle_return_lines`

- **Purpose:** Line items manifest for returned stock.
- **Columns:**
  - `id`: `uuid` PK defaultRandom
  - `returnDocumentId`: `uuid` NOT NULL REFERENCES `vehicle_return_documents(id)` ON DELETE CASCADE
  - `variantId`: `uuid` NOT NULL REFERENCES `product_variants(id)`
  - `returnType`: `varchar(30)` NOT NULL (`SALEABLE`, `DAMAGED`)
  - `crates`: `integer` NOT NULL DEFAULT 0
  - `looseUnits`: `integer` NOT NULL DEFAULT 0
  - `totalUnits`: `integer` NOT NULL
  - `batchNumber`: `varchar(100)` NULL
  - `createdAt`: `timestamp with time zone` NOT NULL DEFAULT NOW()

---

## 13. API Proposal

`[RECOMMENDED ARCHITECTURE]`

### 13.1 Fleet Management Endpoints

- `GET /api/v1/fleet/vehicles`
  - **Purpose:** List fleet vehicles with optional filtering by `branchId`, `status`, `search`.
  - **Roles:** `SUPER_ADMIN`, `BRANCH_ADMIN`, `FINANCE`.
- `GET /api/v1/fleet/vehicles/:id`
  - **Purpose:** Retrieve vehicle profile, rated crate capacity, and current driver assignment.
  - **Roles:** `SUPER_ADMIN`, `BRANCH_ADMIN`, `DRIVER`, `FINANCE`.
- `POST /api/v1/fleet/vehicles`
  - **Purpose:** Register new fleet delivery vehicle.
  - **Roles:** `SUPER_ADMIN`, `BRANCH_ADMIN`.
- `PUT /api/v1/fleet/vehicles/:id`
  - **Purpose:** Update vehicle details (model, capacity, status).
  - **Roles:** `SUPER_ADMIN`, `BRANCH_ADMIN`.
- `POST /api/v1/fleet/vehicles/:id/assign-driver`
  - **Purpose:** Assign or reassign a driver to a vehicle.
  - **Roles:** `SUPER_ADMIN`, `BRANCH_ADMIN`.
- `POST /api/v1/fleet/vehicles/:id/unassign-driver`
  - **Purpose:** Release assigned driver from vehicle.
  - **Roles:** `SUPER_ADMIN`, `BRANCH_ADMIN`.

### 13.2 Vehicle Inventory Endpoints

- `GET /api/v1/fleet/vehicles/:id/inventory`
  - **Purpose:** Get live vehicle stock balances with physical crate breakdowns.
  - **Roles:** `SUPER_ADMIN`, `BRANCH_ADMIN`, `DRIVER` (scoped to own vehicle), `FINANCE`.
- `GET /api/v1/fleet/my-vehicle/inventory`
  - **Purpose:** Driver shortcut endpoint returning active mobile stock on their assigned truck.
  - **Roles:** `DRIVER`.

### 13.3 Vehicle Loading Endpoints

- `GET /api/v1/fleet/loadings`
  - **Purpose:** List loading documents with branch, vehicle, and date filters.
  - **Roles:** `SUPER_ADMIN`, `BRANCH_ADMIN`, `DRIVER`, `FINANCE`.
- `GET /api/v1/fleet/loadings/:id`
  - **Purpose:** Get loading document detail with line items.
  - **Roles:** `SUPER_ADMIN`, `BRANCH_ADMIN`, `DRIVER`, `FINANCE`.
- `POST /api/v1/fleet/loadings`
  - **Purpose:** Create & confirm loading sheet; executes atomic balance transfer under row locks.
  - **Roles:** `SUPER_ADMIN`, `BRANCH_ADMIN`.

### 13.4 Vehicle Return Endpoints

- `GET /api/v1/fleet/returns`
  - **Purpose:** List vehicle return documents.
  - **Roles:** `SUPER_ADMIN`, `BRANCH_ADMIN`, `DRIVER`, `FINANCE`.
- `POST /api/v1/fleet/returns`
  - **Purpose:** Execute vehicle stock return/damage reconciliation.
  - **Roles:** `SUPER_ADMIN`, `BRANCH_ADMIN`.

---

## 14. Shared Contracts Plan

`[RECOMMENDED ARCHITECTURE]`
Contracts will be organized within `@occd/contracts`:
`packages/contracts/src/fleet/`

1. `vehicle.contract.ts`:
   - `VehicleDtoSchema`, `CreateVehicleInputSchema`, `UpdateVehicleInputSchema`, `AssignDriverInputSchema`
   - `VehicleStatusEnum`
2. `vehicle-inventory.contract.ts`:
   - `VehicleBalanceDtoSchema`, `VehicleInventoryQuerySchema`
3. `vehicle-loading.contract.ts`:
   - `VehicleLoadingLineItemSchema`, `RecordVehicleLoadingInputSchema`, `VehicleLoadingDocumentDtoSchema`
   - `VehicleReturnLineItemSchema`, `RecordVehicleReturnInputSchema`, `VehicleReturnDocumentDtoSchema`

---

## 15. Mobile / Driver UI Architecture

`[RECOMMENDED ARCHITECTURE]`

- **Target Platform:** Responsive, touch-optimized web UI under `/driver/*` inside `apps/web`.
- **Target Resolutions:** 360px to 430px smartphone screens (Android/iOS) and 768px tablet screens.
- **UI Design System:**
  - High contrast dark mode (`bg-slate-900`, `bg-slate-950`).
  - Large touch targets (minimum 44px $\times$ 44px tap areas).
  - Clear physical crate breakdown badges (e.g. `50 cr + 4 pcs`).
  - Real-time remaining mobile stock display.
  - Fast offline-tolerant viewing and quick confirmation workflows.
- No native React Native app required at this stage; clean web architecture leaves API completely open for native mobile app integration in future releases.

---

## 16. Authorization Matrix

`[CONFIRMED FROM EXISTING CODE]`

| Operation / Endpoint      | SUPER_ADMIN | BRANCH_ADMIN |      DRIVER      |  FINANCE   |
| ------------------------- | :---------: | :----------: | :--------------: | :--------: |
| List All Vehicles         |     YES     |  OWN BRANCH  | OWN VEHICLE ONLY | YES (Read) |
| Create / Edit Vehicle     |     YES     |  OWN BRANCH  |        NO        |     NO     |
| Assign / Unassign Driver  |     YES     |  OWN BRANCH  |        NO        |     NO     |
| View Vehicle Balances     |     YES     |  OWN BRANCH  | OWN VEHICLE ONLY | YES (Read) |
| Create & Confirm Loading  |     YES     |  OWN BRANCH  |        NO        |     NO     |
| Acknowledge Loading Sheet |     YES     |  OWN BRANCH  |   OWN VEHICLE    |     NO     |
| Record Vehicle Returns    |     YES     |  OWN BRANCH  |        NO        |     NO     |
| View Movement Ledger      |     YES     |  OWN BRANCH  |  OWN TRUCK LOGS  | YES (Read) |

---

## 17. Testing Strategy

`[RECOMMENDED ARCHITECTURE]`

### Unit Tests

- **Vehicle Domain Invariants:**
  - Plate number format validation.
  - Positive capacity requirement.
  - Disallow maintenance transition with positive stock.
- **Driver Assignment Invariants:**
  - Branch matching validation (reject cross-branch assignment).
  - Mutual exclusivity validation.
- **Crate Breakdown & Loading Calculation:**
  - Accurate conversion of crates + loose units to base units via `ProductReadPort`.
  - Prevent loading exceeding vehicle rated capacity.

### Application Use Case Tests (with In-Memory Doubles)

- Create vehicle and assign driver.
- Confirm loading: warehouse balance decreases, vehicle balance increases, `LOAD_VEHICLE` movement logged.
- Attempt loading exceeding warehouse stock: abort and rollback.
- Confirm return: vehicle balance decreases, warehouse balance increases, `UNLOAD_VEHICLE` movement logged.
- Record damage: vehicle balance decreases, warehouse balance unchanged, `RETURN_DAMAGE` movement logged.

### Concurrency & Integration Tests (PostgreSQL 16)

- Concurrent loading of the same variant onto two trucks: verifies row locking and prevents negative warehouse balance.
- Lock acquisition order verification: warehouse locked prior to vehicle.
- RBAC and branch isolation verification.

---

## 18. Milestone 4 Bounded Slice Plan

`[RECOMMENDED ARCHITECTURE]`

```mermaid
graph TD
    S1[Slice 1: Discovery & Architecture] --> S2[Slice 2: Shared Contracts]
    S2 --> S3[Slice 3: Fleet Domain & Ports]
    S3 --> S4[Slice 4: Database Schemas & Infrastructure]
    S4 --> S5[Slice 5: Application Use Cases]
    S5 --> S6[Slice 6: Presentation Controllers & API]
    S6 --> S7[Slice 7: Full Automated Verification]
    S7 --> S8[Slice 8: Frontend Fleet & Driver Mobile UI]
```

### Slice 1: Discovery & Architecture Planning (THIS ARTIFACT)

- **Scope:** Complete analysis of existing code, domain modeling, transaction strategy, and discovery report.
- **Deliverables:** `docs/decisions/milestone-4-discovery-report.md`.
- **STOP Condition:** No code changes made. Awaiting authorization for Slice 2.

### Slice 2: Shared Contracts (`packages/contracts`, `packages/config`)

- **Scope:** Define Zod schemas and TypeScript DTOs for vehicles, driver assignments, vehicle balances, loading manifests, and return manifests.
- **Files:** `packages/contracts/src/fleet/`, `packages/config/src/constants.ts`.
- **STOP Condition:** Contracts build, typecheck clean, zero errors.

### Slice 3: Fleet & Vehicle Inventory Domain Layer & Application Ports (`apps/api`)

- **Scope:** Domain entities (`VehicleEntity`, `DriverEntity`, `VehicleInventoryBalanceEntity`), calculation logic, and repository ports.
- **Files:** `apps/api/src/modules/fleet/domain/`, `apps/api/src/modules/fleet/application/ports/`.
- **STOP Condition:** Domain unit tests passing, typecheck clean.

### Slice 4: Database Schemas & Infrastructure Repositories (`apps/api`)

- **Scope:** Drizzle tables for loading documents & lines, vehicle return documents & lines, repository implementations, and transaction unit of work adapter.
- **Files:** `apps/api/src/infrastructure/database/schema/fleet.schema.ts`, `apps/api/src/modules/fleet/infrastructure/`.
- **STOP Condition:** Infrastructure tests passing against PostgreSQL 16 container.

### Slice 5: Vehicle Loading & Return Application Use Cases (`apps/api`)

- **Scope:** Application use cases orchestrating vehicle creation, driver assignment, loading execution, and evening return processing.
- **Files:** `apps/api/src/modules/fleet/application/use-cases/`.
- **STOP Condition:** Application use case unit tests passing.

### Slice 6: Presentation Controllers & API Routes (`apps/api`)

- **Scope:** Express controllers, route definitions, auth guards, branch context resolution, and integration into `apps/api/src/app/routes.ts`.
- **Files:** `apps/api/src/modules/fleet/presentation/`.
- **STOP Condition:** Presentation tests passing with 200/400/401/403/404 assertions.

### Slice 7: Automated Integration, Concurrency & RBAC Verification (`apps/api`)

- **Scope:** End-to-end integration test suite verifying the complete fleet loading lifecycle, multi-truck concurrency, overdraft rejection, and role-based permissions.
- **Files:** `apps/api/tests/fleet.test.ts`.
- **STOP Condition:** 100% tests passing across the workspace.

### Slice 8: Frontend Fleet Management & Driver Mobile UI (`apps/web`)

- **Scope:** Fleet management table, driver assignment modal, warehouse loading manifest modal, and touch-optimized driver mobile interface (`/driver/inventory`).
- **Files:** `apps/web/src/components/fleet/`, `apps/web/src/app/admin/fleet/`, `apps/web/src/app/branch/fleet/`, `apps/web/src/app/driver/`.
- **STOP Condition:** Production build, lint, typecheck, and test suites passing. Milestone 4 completion.

---

## 19. Risks & Open Business Decisions

1. **Gate Pass / Security Inspection Workflow:** `[OPEN BUSINESS DECISION]`
   - Does physical depot exit require a dedicated "Gate Pass" verification step by a security officer, or is the warehouse supervisor's loading confirmation sufficient?
   - _Recommendation for MVP:_ Loading document confirmation by the warehouse supervisor serves as authoritative gate authorization.
2. **Empty Returnable Glass Bottle (RGB) Crates Tracking:** `[OPEN BUSINESS DECISION]`
   - When full RGB crates are loaded, physical plastic crates with bottles leave the warehouse. When trucks return, do they return empty crates collected from customer retailers?
   - _Recommendation for MVP:_ Track full bottle quantities in Milestone 4; handle reverse-logistics empty shell deposit accounting in Milestone 5 (Sales & Empties Return).
3. **Supervisor Overload Override:** `[OPEN BUSINESS DECISION]`
   - If a truck's rated capacity is 350 crates, can a supervisor override loading 360 crates for short local routes?
   - _Recommendation for MVP:_ Soft warning with optional supervisor acknowledgment.

---

## 20. Exact Files Expected Per Slice

- **Slice 1:** `docs/decisions/milestone-4-discovery-report.md`
- **Slice 2:** `packages/contracts/src/fleet/vehicle.contract.ts`, `packages/contracts/src/fleet/vehicle-loading.contract.ts`, `packages/contracts/src/fleet/index.ts`
- **Slice 3:** `apps/api/src/modules/fleet/domain/vehicle.entity.ts`, `apps/api/src/modules/fleet/domain/vehicle-inventory.entity.ts`, `apps/api/src/modules/fleet/application/ports/vehicle-repository.port.ts`, `apps/api/src/modules/fleet/application/ports/vehicle-loading-repository.port.ts`
- **Slice 4:** `apps/api/src/infrastructure/database/schema/fleet-documents.schema.ts`, `apps/api/src/modules/fleet/infrastructure/drizzle-vehicle.repository.ts`, `apps/api/src/modules/fleet/infrastructure/drizzle-vehicle-inventory.repository.ts`
- **Slice 5:** `apps/api/src/modules/fleet/application/use-cases/create-vehicle.use-case.ts`, `apps/api/src/modules/fleet/application/use-cases/assign-driver.use-case.ts`, `apps/api/src/modules/fleet/application/use-cases/load-vehicle.use-case.ts`, `apps/api/src/modules/fleet/application/use-cases/return-vehicle-stock.use-case.ts`
- **Slice 6:** `apps/api/src/modules/fleet/presentation/fleet.controller.ts`, `apps/api/src/modules/fleet/presentation/fleet.routes.ts`
- **Slice 7:** `apps/api/tests/fleet.test.ts`
- **Slice 8:** `apps/web/src/components/fleet/VehicleListTable.tsx`, `apps/web/src/components/fleet/VehicleLoadingModal.tsx`, `apps/web/src/app/admin/fleet/page.tsx`, `apps/web/src/app/branch/fleet/page.tsx`, `apps/web/src/app/driver/page.tsx`

---

## 21. Acceptance Criteria for Milestone 4

1. **Asset Integrity:** Every vehicle belongs to a single branch with unique plate and fleet codes.
2. **Single Active Assignment:** A vehicle cannot have more than one active driver; a driver cannot be assigned to more than one active vehicle; driver and vehicle branches must match.
3. **Conservation of Stock:** $\Delta \text{Warehouse} + \Delta \text{Vehicle} = 0$ on all loadings and sound returns.
4. **Capacity Enforcement:** Loadings cannot exceed vehicle rated crate capacity without explicit supervisor override.
5. **Two-Phase Deadlock-Free Locking:** Warehouse locked before Vehicle in all transactions; variant IDs sorted lexicographically.
6. **Immutable Movements:** All loadings and returns append corresponding records to `inventory_movements`.
7. **Branch Isolation:** Strict server-side branch resolution ensures users cannot view or mutate other branches' vehicles or stock.
8. **Driver Mobile Experience:** Drivers can cleanly inspect their loaded vehicle inventory and loading history from mobile touch viewports.
9. **Quality Verification:** 100% test pass rate, 0 typecheck errors, 0 lint errors, and successful production build.

---

Milestone 4 Discovery complete. No code changes made. System stopped. Awaiting authorization for Slice 2 — Shared Contracts.
