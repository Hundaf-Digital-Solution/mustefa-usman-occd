# Module Boundaries and Ownership Strategy

## 1. Principle of Module Autonomy

In this modular monolith, each business module represents a self-contained bounded context. Modules own their state, business invariants, and operations.

### The Strict Isolation Rule

> **A module MUST NOT directly import or query another module's database tables or repository implementations.**

Violations such as:

```typescript
// VIOLATION: Sales directly querying Inventory table or repository
import { inventoryTable } from "../inventory/infrastructure/database/inventory.schema";
import { DrizzleInventoryRepository } from "../inventory/infrastructure/repositories/drizzle-inventory.repository";
```

are strictly prohibited.

---

## 2. Cross-Module Communication via Application Ports

When Module A requires data or capabilities from Module B, it must interact via an **Application Port** (Interface) exposed by Module B.

```text
┌───────────────────────────────────────────────────────────┐
│                      Module A (Sales)                     │
│                                                           │
│  [Use Case] ────────► [Calls InventoryReadPort]           │
└─────────────────────────────────────┬─────────────────────┘
                                      │ (interface call)
                                      ▼
┌───────────────────────────────────────────────────────────┐
│                    Module B (Inventory)                   │
│                                                           │
│  [InventoryReadPort (Interface)]                          │
│          ▲                                                │
│          │ (implements)                                   │
│  [InventoryQueryService (Infrastructure)]                 │
│          │                                                │
│          ▼                                                │
│  [Inventory Drizzle Tables / Queries]                     │
└───────────────────────────────────────────────────────────┘
```

This pattern guarantees:

- Module B controls how its data is exposed.
- Internal persistence schema changes in Module B do not break Module A.
- Testability: Module A can be unit tested by mocking `InventoryReadPort`.

---

## 3. The 15 Core Modules and Their Ownership

| Module               | Core Responsibility & State Ownership                                                                                        |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **`auth`**           | Session management, JWT generation/verification, login credentials, password hashing.                                        |
| **`users`**          | User entity, user profiles, branch association, status (active/inactive).                                                    |
| **`roles`**          | Role definitions (`SUPER_ADMIN`, `BRANCH_ADMIN`, `DRIVER`, `FINANCE`), permission mappings.                                  |
| **`branches`**       | Branch entities (`Bale Robe`, `Ginir`, future branches), branch metadata, warehouse configuration.                           |
| **`products`**       | Product catalog, categories, brands, variants/sizes (350ml, 500ml, 1L, etc.), base pricing.                                  |
| **`inventory`**      | Warehouse stock balances, vehicle stock balances, immutable stock movement history (`LOAD`, `SALE`, `RETURN`, `ADJUSTMENT`). |
| **`vehicles`**       | Vehicle assets, plate numbers, capacity, vehicle status, assignment history.                                                 |
| **`drivers`**        | Driver/salesperson profiles, licensing, branch assignment, operational status.                                               |
| **`customers`**      | Customer registry (retail shops, restaurants, hotels, cafes, walk-ins), customer contact details.                            |
| **`sales`**          | Sales transactions across channels (`VEHICLE`, `BRANCH_COUNTER`), line items, pricing snapshots.                             |
| **`payments`**       | Payment transaction records (`CASH`, `CREDIT`, `BANK_TRANSFER`, `MOBILE_TRANSFER`), receipts.                                |
| **`credit`**         | Customer credit accounts, credit limits, outstanding balances, payment settlements against credit.                           |
| **`reconciliation`** | Vehicle operation close-out, expected vs actual calculation, discrepancy flags, supervisor authorization.                    |
| **`reports`**        | Aggregated analytics, branch comparison, sales velocity, cross-branch consolidated reporting views.                          |
| **`audit`**          | Tamper-resistant append-only audit trail logging user actions, stock adjustments, and financial settlements.                 |

---

## 4. Dual Sales Channel Coordination

Both sales channels resolve to the same foundational sales records:

1. **Vehicle Sales:**
   - Linked to a `vehicle_operation_id`.
   - Inventory movements are charged against the specific **Vehicle Stock**.
   - Reconciled during daily driver vehicle close-out.
2. **Branch Counter Sales:**
   - `vehicle_operation_id` is null.
   - Inventory movements are charged directly against the **Branch Warehouse Stock**.
   - Verified during daily branch warehouse physical balance counts.
