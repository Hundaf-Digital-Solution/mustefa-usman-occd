# Milestone 5 — Sales Workflows & Customer Credit Management

## Slice 1: Discovery & Architecture Planning Report

**Project:** Mustefa Usman OCCD Soft Drinks Distribution System  
**Milestone:** Milestone 5 — Sales Workflows & Customer Credit Management  
**Date:** 2026-09-09  
**Status:** ARCHITECTURE DESIGN COMPLETED & FROZEN  
**Author:** Antigravity AI Engineering Pair

---

### 1. Business Context & Strategic Objectives

Mustefa Usman OCCD distributes soft drinks across the Bale Robe and Ginir territories via two distinct commercial channels:

1. **Vehicle Route Sales (Direct-Store Delivery / Van Sales):**
   - Delivery drivers/sales reps drive loaded trucks directly to customer retail locations (kiosks, restaurants, cafes, hotels, local distributors).
   - Sales are transacted on-the-spot from mobile stock previously loaded onto the vehicle in Milestone 4.
   - Real-time stock balance deduction from `inventory_vehicle_balances` in Base Units.
   - Transaction logging in `inventory_movements` ledger with `movement_type = 'SALE_VEHICLE'`.

2. **Branch Depot Counter Sales (Cash & Carry / Direct Pick-Up):**
   - Customers, local bulk buyers, and walk-in retailers buy soft drinks directly at the branch depot.
   - Sales are processed by Depot Cashiers or Branch Admins.
   - Real-time stock balance deduction directly from `inventory_warehouse_balances` in Base Units.
   - Transaction logging in `inventory_movements` ledger with `movement_type = 'SALE_COUNTER'`.

3. **Customer Credit & Account Management:**
   - In beverage distribution, customers frequently purchase on credit (e.g. pay after selling stock, or pay 50% deposit with remainder paid on next visit).
   - Every customer has a designated `credit_limit` and a live `current_credit_balance`.
   - When a sale has an unpaid remainder (`outstanding_amount > 0`), the customer's credit balance is atomically increased.
   - Strict server-side credit ceiling enforcement: If `current_credit_balance + outstanding_amount > credit_limit`, the transaction is blocked.
   - Debt settlement: Customers can make debt repayments anytime (`RECORD_PAYMENT`), which reduces their `current_credit_balance` and generates an official payment receipt (`PAY-{branchCode}-{seq}`).

---

### 2. Domain Entities & Invariants

#### A. Sale & Sale Items

- **Channel Isolation:**
  - `VEHICLE`: Requires `vehicleId` and `driverId`. Deducts from `inventory_vehicle_balances`.
  - `BRANCH_COUNTER`: Forbids `vehicleId` and `driverId`. Deducts from `inventory_warehouse_balances`.
- **Financial Arithmetic:**
  - `totalAmount = sum(item.quantity * item.unitPrice)`
  - `netAmount = totalAmount - discountAmount` (where `discountAmount >= 0` and `netAmount >= 0`)
  - `outstandingAmount = netAmount - paidAmount` (where `0 <= paidAmount <= netAmount`)
  - `paymentStatus`:
    - `PAID` if `outstandingAmount == 0`
    - `PARTIAL` if `0 < paidAmount < netAmount`
    - `PENDING` if `paidAmount == 0`
- **Integer Base Units:**
  - Line items store `quantity` strictly as integer Base Units (individual bottles/cans).
  - Conversion from crates is computed using `variant.units_per_crate`.
- **Pricing Snapshot:**
  - `unitPrice` is snapshotted onto `sale_items` at transaction time, preserving historic ledger integrity even if catalog prices change later.

#### B. Customer Credit Invariant

- `current_credit_balance >= 0` (cannot be negative; overpayments tracked or credited).
- `current_credit_balance <= credit_limit` (strictly enforced unless explicit administrative bypass or limit update).
- Atomic credit balance adjustments using database row-level locking (`.for("update")`).

#### C. Payment Receipts

- Unique sequential identifier: `PAY-${branchCode}-{seq}` (or `REC-${branchCode}-{seq}`).
- Supported methods: `CASH`, `CREDIT`, `BANK_TRANSFER`, `MOBILE_TRANSFER` (Telebirr / CBE Birr).
- Linkage: Can be linked directly to a specific `saleId` or applied as a general customer account balance settlement.

---

### 3. Concurrency, Pessimistic Locking & Deadlock Prevention

Like Milestone 4's vehicle loading protocol, sales workflows touch multiple tables concurrently under high-frequency operational conditions:

```
                  ┌─────────────────────────────────────┐
                  │          SALE TRANSACTION           │
                  └──────────────────┬──────────────────┘
                                     │
           Step 1: Lock Customer Record (.for("update"))
                                     │
           Step 2: Lock Stock Balances in Lexicographical Variant Order
                   - For VEHICLE: vehicle_stock_balances (.for("update"))
                   - For COUNTER: warehouse_stock_balances (.for("update"))
                                     │
           Step 3: Validate Stock Availability & Credit Limits
                                     │
           Step 4: Persist Sale Header & Sale Lines
                                     │
           Step 5: Deduct Balances & Log Movement Ledger Entries
                                     │
           Step 6: If paidAmount > 0, Persist Payment Receipt
                                     │
           Step 7: Commit Transaction
```

**Two-Phase Locking (2PL) Rule:**
Variant balances must always be locked in deterministic ascending UUID order:
`[...variantIds].sort()`. This completely prevents deadlock between concurrent sales or concurrent vehicle load/unload operations.

---

### 4. Milestone 5 Slices Breakdown

1. **Slice 1: Discovery & Architecture Planning** (`docs/decisions/milestone-5-discovery-report.md`) — [COMPLETE]
2. **Slice 2: Shared Contracts (`packages/contracts`)** — Customer, Sale, Payment DTOs & Validation Schemas
3. **Slice 3: Domain Layer & Application Ports (`apps/api`)** — Sale, SaleItem, Customer, Payment entities & ports
4. **Slice 4: Database Infrastructure & Repositories (`apps/api`)** — Drizzle repositories with row-level locks
5. **Slice 5: Application Use Cases (`apps/api`)** — Process Route Sale, Process Counter Sale, Customer CRUD, Record Payment
6. **Slice 6 & 7: Presentation Controllers, API Routes & Tests (`apps/api`)** — REST endpoints & comprehensive integration tests
7. **Slice 8: Web UI & Touch-First Driver Sales Workflow (`apps/web`)** — Customer directory, Counter POS, Driver touch selling screen
