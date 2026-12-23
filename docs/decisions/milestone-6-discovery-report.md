# MILESTONE 6 — FINANCE, ACCOUNTING & BANKING

# DISCOVERY & ARCHITECTURE REPORT

- **Project**: Mustefa Usman OCCD Soft Drinks Distribution System
- **Milestone**: 6 (Finance, Accounting & Banking Integration)
- **Status**: **DISCOVERY & ARCHITECTURE COMPLETED (READ-ONLY)**
- **Code Changes**: **ZERO (FORBIDDEN — NO SOURCE CODE, MIGRATIONS, OR PACKAGES MODIFIED)**
- **Author**: Senior Software Architect & Financial Systems Engineer
- **Date**: 2026-09-12

---

## 1. Executive Summary

Milestone 6 constitutes the financial backbone of the Mustefa Usman OCCD Soft Drinks Distribution System. Milestones 1 through 5 successfully established authentication, multi-branch depot infrastructure, warehouse inventory, mobile fleet loading/returns, customer accounts, counter sales, route sales, and payment receipts. However, the system currently operates on **commercial and operational records** without an underlying double-entry General Ledger (GL).

This Discovery and Architecture Phase provides an exhaustive, code-verified investigation of the existing system and delivers a comprehensive, production-grade architectural blueprint for:

1. **General Ledger (GL)** and unified **Chart of Accounts (COA)** with strict double-entry invariants ($\sum \text{Debits} = \sum \text{Credits}$).
2. **Cash Management** supporting multi-branch depot cash safes, daily driver route collections, and cashier handovers.
3. **Banking & Digital Money Integration** elevating informal string payment methods (`BANK_TRANSFER`, `MOBILE_TRANSFER`) into first-class financial accounts with deposit/withdrawal tracking and statement reconciliation.
4. **Accounts Receivable (AR) Subledger & Payment Allocation Engine** transitioning `customers.currentCreditBalance` from a mutable convenience column into a reconciled, audit-proof projection backed by immutable transaction history.
5. **Operating Expenses & Internal Transfers** enabling branch-level expense tracking, petty cash management, and safe-to-bank deposit workflows.
6. **Financial Reporting** delivering real-time Trial Balance, General Ledger, Balance Sheet, Income Statement (P&L), Cash/Bank Positions, and Customer Aging.

### Critical Discovery Findings

1. **Inventory Cost Basis Limitation (`EXISTING FACT`)**:
   The current product catalog (`product_variants.unitPrice`) tracks **selling price only**. There is **no purchase cost, wholesale acquisition price, standard cost, or weighted average cost** in the entire codebase. Consequently, **Cost of Goods Sold (COGS) and Inventory Asset Valuation cannot be calculated from existing data without fabricating figures**. Revenue can be recognized on sales, but inventory valuation must be formally modeled in a future Procurement & Costing milestone (Milestone 7).
2. **Customer Credit Balance Is Currently a Mutable Convenience Column (`EXISTING FACT`)**:
   `customers.currentCreditBalance` is updated directly in place via `customer.increaseCredit()` and `customer.decreaseCredit()`. It is not backed by an AR ledger, does not support negative balances (advances/overpayments are clamped to zero with `Math.max(0, balance - amount)`), and lacks multi-invoice payment allocation.
3. **Digital Payments Are Unlinked Text Strings (`EXISTING FACT`)**:
   In Milestone 5, digital payments store a string reference (`transactionReference: "TXN-123"`). There are no bank accounts, no mobile money accounts (Telebirr/CBE Birr), and no settlement verification.

---

## 2. Current System Architecture

The OCCD system is implemented as a **Clean / Hexagonal Modular Monolith** structured as follows:

```
mustefa-usman-occd/
├── apps/
│   ├── api/                 # Express + TypeScript Backend
│   │   └── src/
│   │       ├── app/         # Express App Factory, Routing, Global Middleware
│   │       ├── config/      # Environment, Database, Logger Configuration
│   │       ├── infrastructure/
│   │       │   └── database/
│   │       │       ├── client.ts       # PostgreSQL 16 connection pooling (postgres.js)
│   │       │       ├── schema/         # Drizzle ORM Table Definitions
│   │       │       └── migrations/     # Applied SQL Migrations (0000 to 0003)
│   │       ├── modules/
│   │       │   ├── auth/               # Identity, JWT, Sessions, RBAC
│   │       │   ├── branches/           # Branch directory & metadata
│   │       │   ├── products/           # Categories, Brands, Products, Variants
│   │       │   ├── inventory/          # Warehouse balances & stock movements
│   │       │   ├── fleet/              # Vehicles, Drivers, Loading & Returns
│   │       │   └── sales/              # Customers, Sales, Payments, Idempotency
│   │       └── shared/                 # Errors, Types, Value Objects
│   ├── web/                 # Next.js 15 App Router (Internal Operations Portal)
│   └── website/             # Next.js 15 Public Website
└── packages/
    ├── config/              # Shared constants, enums (Roles, Channels, Methods)
    ├── contracts/           # Shared Zod validation schemas & TypeScript DTOs
    ├── eslint-config/       # Unified linter rules
    └── typescript-config/   # Unified tsconfig presets
```

### Architectural Guarantees Already Present

- **Stateless Authentication**: JWT bearer tokens verified in-memory; authoritative server-side user resolution (`req.user.resolved`) on role/branch authorization.
- **Pessimistic Row-Level Locking**: Two-phase locking (`FOR UPDATE`) with lexicographical key sorting prevents deadlocks across inventory and sales.
- **Dedicated Document Sequences**: Monotonically increasing numbers (`SAL-{BRANCH}-{SEQ}`, `PAY-{BRANCH}-{SEQ}`) generated atomically via `document_sequences` upsert.
- **Operation-Level Idempotency**: Canonical SHA-256 payload hashing stored in `idempotency_keys` prevents double-submission on retries.
- **Branch Context Isolation**: Strict verification that non-superadmin users only access their assigned branch's data.

---

## 3. Existing Sales Financial Flow

### Current Implementation Flow (`EXISTING FACT`)

When a counter sale or route sale is submitted (`POST /api/v1/sales/counter` or `POST /api/v1/sales/route`), the system executes the following factual sequence:

```
Client POST Request
  ↓
1. Authentication & Role Guard (authMiddleware.requireRole)
  ↓
2. Authoritative Driver/Vehicle Resolution (for Route Sales; prevents driver spoofing)
  ↓
3. Idempotency Cache Check (computeRequestHash → DrizzleIdempotencyRepository.findExisting)
  ↓ (if key found with identical hash: immediate return 201 with cached SaleDto)
4. Product Catalog Resolution (ProductReadPort.getVariantsByIds; cross-boundary read port)
  ↓
5. Price Override Verification (driver price override rejected with 403; admin allowed)
  ↓
6. BEGIN PostgreSQL Transaction (db.transaction)
  ↓
  A. Lock Customer Row (customerRepo.findByIdForUpdate)
  ↓
  B. Enforce Customer Branch Isolation (customer.branchId === branch.id)
  ↓
  C. Lock Inventory Rows (warehouseBalances or vehicleBalances FOR UPDATE in lexicographical order)
  ↓
  D. Validate Physical Stock (availableOnHand >= requestedQuantity)
  ↓
  E. Generate Atomic Sale Number (saleRepo.generateNextSaleNumber via document_sequences)
  ↓
  F. Instantiate Sale Entity (netAmount = totalAmount - discountAmount, outstanding = net - paid)
  ↓
  G. Credit Check & Mutation (if outstanding > 0):
     - customer.canExtendCredit(outstanding) → fails if newBalance > creditLimit
     - customer.increaseCredit(outstanding) → updates customers.currentCreditBalance
     - customerRepo.save(customer, tx)
  ↓
  H. Deduct Stock Balances (balance.applyDelta(-quantity) → balanceRepo.save)
  ↓
  I. Append Physical Movement Ledger (inventoryMovementRepo.save: SALE_COUNTER / SALE_VEHICLE)
  ↓
  J. Save Sale Record (sales and sale_items tables)
  ↓
  K. Payment Receipt Recording (if paidAmount > 0):
     - paymentRepo.generateNextPaymentNumber(branch.code, tx)
     - Payment.create() → paymentRepo.save(payment, tx)
  ↓
  L. Persist Idempotency Record (txIdempotencyRepo.saveCompleted)
  ↓
7. COMMIT Transaction
  ↓
8. Return 201 Created with SaleDto
```

### Missing Accounting Steps (`ARCHITECTURAL RECOMMENDATION`)

At Step 6, the transaction commits **without any accounting entries**:

- No Accounts Receivable entry is posted.
- No Sales Revenue entry is posted.
- No Cash/Bank entry is posted for the upfront payment.
- No Sales Discount entry is posted for discounts given.

---

## 4. Existing Payment Financial Flow

### Current Implementation Flow (`EXISTING FACT`)

When a customer debt repayment is submitted (`POST /api/v1/payments`), `RecordPaymentUseCase` executes:

```
Client POST /payments
  ↓
1. Validate input (CreatePaymentInputSchema; amount > 0)
  ↓
2. Idempotency Check (idempotencyRepo.findExisting via SHA-256 hash)
  ↓
3. BEGIN PostgreSQL Transaction
  ↓
  A. Uniform Lock Ordering:
     - If input.saleId provided: Lock Sale Row (saleRepo.findByIdForUpdate)
     - Validate sale belongs to customer, is not PAID, and paymentAmount <= outstanding
     - Lock Customer Row (customerRepo.findByIdForUpdate)
  ↓
  B. Enforce Branch Isolation (customer.branchId === operatorBranchId for non-superadmins)
  ↓
  C. If saleId provided:
     - sale.recordPayment(paymentAmount)
     - Update paymentStatus ('PARTIAL' or 'PAID') and paidAmount
     - saleRepo.save(sale, tx)
  ↓
  D. Decrement Customer Credit:
     - customer.decreaseCredit(paymentAmount) [clamped to 0: Math.max(0, balance - amount)]
     - customerRepo.save(customer, tx)
  ↓
  E. Generate Payment Number (paymentRepo.generateNextPaymentNumber via document_sequences)
  ↓
  F. Save Payment Record (payments table)
  ↓
  G. Persist Idempotency Record (txIdempotencyRepo.saveCompleted)
  ↓
4. COMMIT Transaction
  ↓
5. Return 201 Created with PaymentDto
```

### Critical Financial Gaps Identified (`EXISTING FACT`)

1. **No General Ledger Impact**: Money changes hands, but no debit to Cash/Bank and no credit to Accounts Receivable occurs in any financial ledger.
2. **No Bank/Cash Drawer Linkage**: The `paymentMethod` is stored as an unlinked string (`CASH`, `BANK_TRANSFER`, `MOBILE_TRANSFER`). The money is not added to a specific cash drawer or bank ledger.
3. **No Multi-Invoice Allocation**: If `saleId` is omitted, the payment reduces `customer.currentCreditBalance` globally, but none of the customer's unpaid `sales` records are updated. If `saleId` is provided, the payment can only apply to that single sale.

---

## 5. Existing Customer Credit Model

### Schema & Entity Structure (`EXISTING FACT`)

In `apps/api/src/infrastructure/database/schema/customers.schema.ts`:

```typescript
creditLimit: numeric("credit_limit", { precision: 12, scale: 2 }).default("0.00").notNull(),
currentCreditBalance: numeric("current_credit_balance", { precision: 12, scale: 2 }).default("0.00").notNull(),
```

In `apps/api/src/modules/sales/domain/customer.entity.ts`:

```typescript
public canExtendCredit(additionalAmount: number): boolean {
  if (additionalAmount <= 0) return true;
  const limit = parseFloat(this.props.creditLimit);
  const balance = parseFloat(this.props.currentCreditBalance);
  return balance + additionalAmount <= limit;
}

public increaseCredit(amount: number): void {
  const limit = parseFloat(this.props.creditLimit);
  const balance = parseFloat(this.props.currentCreditBalance);
  const newBalance = balance + amount;
  if (newBalance > limit) {
    throw new Error(`Credit limit exceeded...`);
  }
  this.props.currentCreditBalance = newBalance.toFixed(2);
}

public decreaseCredit(amount: number): void {
  const balance = parseFloat(this.props.currentCreditBalance);
  const newBalance = Math.max(0, balance - amount);
  this.props.currentCreditBalance = newBalance.toFixed(2);
}
```

### Analysis: Source of Truth Status (`EXISTING FACT` & `ARCHITECTURAL RECOMMENDATION`)

| Question                            | Current Status                           | Finding                                                                                           |
| ----------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------- |
| **What is `currentCreditBalance`?** | **Mutable Convenience Field (Option C)** | It is an editable column on `customers`. It is NOT derived from ledger records.                   |
| **Are overpayments supported?**     | **No**                                   | `Math.max(0, balance - amount)` clamps the balance to 0. Overpayments are silently lost.          |
| **Is there an AR Subledger?**       | **No**                                   | No append-only ledger logs customer debits, credits, and running balances.                        |
| **Can balances be audited?**        | **Difficult**                            | Reconstructing historical balances requires scanning every `sales` and `payments` row in history. |

### Recommended M6 Evolution (`ARCHITECTURAL RECOMMENDATION`)

In Milestone 6:

1. Introduce an immutable **Accounts Receivable Subledger** (`journal_lines` with `customer_id` and Account `1100`).
2. Treat `customers.currentCreditBalance` as a **materialized cache**, strictly synchronized with and verifiable against the AR ledger.
3. Support customer advance deposits (negative debt / credit balances) in the AR subledger.

---

## 6. Existing Inventory Financial Implications

### Inventory Movement Matrix (`EXISTING FACT`)

The `inventory_movements` table logs all stock transactions in Base Units:

| Movement Type         | Source         | Destination | Quantity Delta    | Accounting Consequence Needed in M6?                                |
| --------------------- | -------------- | ----------- | ----------------- | ------------------------------------------------------------------- |
| `OPENING_BALANCE`     | External       | Warehouse   | +N                | **Yes**: Initial Inventory Asset vs Owner Equity                    |
| `PURCHASE_RECEIPT`    | Supplier       | Warehouse   | +N                | **Deferred**: Requires purchase cost (Future Procurement milestone) |
| `LOAD_VEHICLE`        | Warehouse      | Vehicle     | -N (wh), +N (veh) | **No**: Pure physical relocation within same branch asset           |
| `UNLOAD_VEHICLE`      | Vehicle        | Warehouse   | -N (veh), +N (wh) | **No**: Pure physical relocation within same branch asset           |
| `SALE_COUNTER`        | Warehouse      | Customer    | -N                | **Yes (Revenue only)**: COGS deferred until purchase cost modeled   |
| `SALE_VEHICLE`        | Vehicle        | Customer    | -N                | **Yes (Revenue only)**: COGS deferred until purchase cost modeled   |
| `RETURN_STOCK`        | Vehicle        | Warehouse   | +N (wh)           | **No**: Physical return of unsold mobile stock to depot             |
| `RETURN_DAMAGE`       | Vehicle        | Write-off   | -N (veh)          | **Deferred**: Spoilage/breakage expense requires cost basis         |
| `ADJUSTMENT_ADD`      | Physical Count | Warehouse   | +N                | **Deferred**: Inventory variance gain requires cost basis           |
| `ADJUSTMENT_SUBTRACT` | Physical Count | Warehouse   | -N                | **Deferred**: Shrinkage/loss expense requires cost basis            |
| `TRANSFER_IN`         | Branch A       | Branch B    | +N                | **No (M6)**: Pure stock transfer across depots                      |
| `TRANSFER_OUT`        | Branch A       | Branch B    | -N                | **No (M6)**: Pure stock transfer across depots                      |

### Inventory Costing Limitation (`EXISTING FACT`)

> [!IMPORTANT]
> **CRITICAL ARCHITECTURAL FINDING: INVENTORY COST BASIS UNAVAILABLE**
>
> Deep inspection of `apps/api/src/infrastructure/database/schema/products.schema.ts` confirms that `product_variants` only contains `unitPrice: numeric("unit_price", { precision: 12, scale: 2 })`.
>
> This `unitPrice` is the **retail/wholesale customer selling price**, not the company's acquisition cost. Furthermore, `ReceiveStockUseCase` only accepts `units`, `crates`, and `looseUnits`; it accepts **zero cost or billing information**.
>
> **The current system does not contain sufficient cost-basis information.**
>
> Attempting to post Cost of Goods Sold (COGS) by multiplying sales quantities by selling price would massively distort gross profit and corrupt financial statements.
>
> **Architectural Recommendation**: Milestone 6 will account for **Sales Revenue, Accounts Receivable, Cash, and Banking**. Cost of Goods Sold (COGS) and Inventory Asset Valuation must be deferred to a dedicated **Milestone 7 (Procurement, Supplier Billing & Inventory Costing)** where purchase orders, supplier bills, and moving average / FIFO costing are formally introduced.

---

## 7. Existing Branch Model

### Branch Structure (`EXISTING FACT`)

- `branchesTable`: Central organization entity storing `id`, `code`, `name`, `region`, `zone`, `address`, `phone`, `isActive`.
- Existing branches: `BALE_ROBE` (Bale Robe Depot) and `GINIR` (Ginir Depot).
- Non-superadmin users have a mandatory `branchId` foreign key in `usersTable`.

### Multi-Depot Financial Modeling Analysis (`ARCHITECTURAL RECOMMENDATION`)

We analyzed four candidate models for financial multi-tenancy:

- **Model A: Globally Shared Accounts**: Single organization-wide ledger. _Rejected_: Cannot produce branch-level P&L, cannot track depot cash drawers separately.
- **Model B: Strictly Disconnected Branch Ledgers**: Completely separate ledgers per branch. _Rejected_: Cannot produce consolidated company statements, cannot handle inter-branch bank transfers.
- **Model C: Organization-Level with Branch Dimensions (Hybrid Dimensioned Model)**: **RECOMMENDED**.

```
┌────────────────────────────────────────────────────────────────────────┐
│                   ORGANIZATION GENERAL LEDGER                          │
│               (Unified Company Chart of Accounts)                      │
├───────────────────────────────────┬────────────────────────────────────┤
│   Branch Bale Robe Dimension      │       Branch Ginir Dimension       │
│   • Cash Drawer (Bale Robe)       │   • Cash Drawer (Ginir)            │
│   • Bank Account (CBE Robe)       │   • Bank Account (CBE Ginir)       │
│   • Accounts Receivable (Bale)    │   • Accounts Receivable (Ginir)    │
│   • Revenue (Counter/Route Bale)  │   • Revenue (Counter/Route Ginir)  │
│   • Depot Expenses (Bale)         │   • Depot Expenses (Ginir)         │
├───────────────────────────────────┴────────────────────────────────────┤
│   Headquarters / Central Dimension (branchId = NULL)                   │
│   • Central Corporate Bank Account (Awash Main)                        │
│   • Company Equity & Retained Earnings                                 │
└────────────────────────────────────────────────────────────────────────┘
```

**Architectural Decision**:

1. **Unified Chart of Accounts**: Account codes (e.g., `1010 - Cash on Hand`, `1020 - Bank Accounts`, `1100 - Accounts Receivable`, `4010 - Beverage Sales Revenue`) are standardized organization-wide.
2. **Branch-Dimensioned Entries**: Every `journal_entry` and `journal_line` carries an explicit `branch_id` (or `null` for central headquarters entries).
3. **Branch-Scoped Financial Accounts**: Cash drawers are strictly bound to one branch (`branch_id NOT NULL`). Bank accounts can be branch-specific or marked `is_central = TRUE`.

---

## 8. Finance Bounded Context

The proposed `Finance` module encapsulates accounting, cash, banking, AR, and financial reporting, communicating with other bounded contexts via explicit ports:

```
┌──────────────────────────────────────────────────────────────────────────────────────┐
│                              FINANCE BOUNDED CONTEXT                                 │
│                                                                                      │
│  ┌────────────────────────┐  ┌────────────────────────┐  ┌────────────────────────┐  │
│  │     General Ledger     │  │  Cash & Bank Accounts  │  │  Accounts Receivable   │  │
│  │   • Chart of Accounts  │  │   • Cash Drawers       │  │   • Customer AR Ledger │  │
│  │   • Journal Entries    │  │   • Bank Accounts      │  │   • Payment Allocation │  │
│  │   • Balanced Lines     │  │   • Internal Transfers │  │   • Invoice Linkage    │  │
│  │   • Accounting Periods │  │   • Statement Recon    │  │   • Aging Analysis     │  │
│  └───────────┬────────────┘  └───────────┬────────────┘  └───────────┬────────────┘  │
│              │                           │                           │               │
│              └───────────────────────────┼───────────────────────────┘               │
│                                          ▼                                           │
│                           ┌─────────────────────────────┐                            │
│                           │      Operating Expenses     │                            │
│                           │   • Depot & Vehicle Expense │                            │
│                           │   • Multi-level Approvals   │                            │
│                           └─────────────────────────────┘                            │
└──────────────────────────────────────────▲───────────────────────────────────────────┘
                                           │
                  ┌────────────────────────┴────────────────────────┐
                  │ Ports & Adapters Boundary                       │
                  ├────────────────────────┬────────────────────────┤
                  │ SalesAccountingPort    │ PaymentAccountingPort  │
                  └──────────▲─────────────┴───────────▲────────────┘
                             │                         │
                  ┌──────────┴──────────┐   ┌──────────┴──────────┐
                  │    Sales Module     │   │   Payments Module   │
                  └─────────────────────┘   └─────────────────────┘
```

---

## 9. Proposed Accounting Model

### Double-Entry Foundation

1. **Mathematical Balance**: For every posted journal entry:
   $$\sum \text{Debit Amounts} = \sum \text{Credit Amounts}$$
2. **Immutability of History**: Once a journal entry is marked `POSTED`, it can **never be updated or deleted**.
3. **Compensating Reversals**: Errors are corrected exclusively by posting a compensating reversal journal entry referencing the original journal.
4. **Permanent Line Traceability**: Every journal line links to its parent entry, an account from the Chart of Accounts, and its originating business document.

---

## 10. Chart of Accounts Design

The Chart of Accounts follows standard four-digit account numbering tailored for beverage distribution in Ethiopia:

```
1000 - 1999: ASSETS
  1000: Current Assets
    1010: Cash on Hand - Depot Safe (Branch Cash Drawer)
    1015: Petty Cash (Minor Branch Expenses)
    1020: Bank Accounts - Operating (Commercial Bank of Ethiopia)
    1021: Bank Accounts - Operating (Awash Bank)
    1025: Mobile Money Accounts (Telebirr Corporate)
    1026: Mobile Money Accounts (CBE Birr Corporate)
    1030: Cash in Transit (Driver Collections Pending Handover)
    1100: Accounts Receivable - Trade Customers
    1190: Allowance for Doubtful Accounts (Contra Asset)
    1200: Inventory Asset - Bottled Beverages (Deferred to M7)
    1210: Inventory Asset - Returnable Glass Crates & Bottles (Deferred to M7)

2000 - 2999: LIABILITIES
  2000: Current Liabilities
    2010: Accounts Payable - Suppliers (Deferred to M7)
    2020: Customer Advances & Unallocated Overpayments
    2050: VAT Payable / Withholding Tax Payable (Pending Tax Policy)
    2060: Accrued Operating Expenses

3000 - 3999: EQUITY
  3010: Owner Capital
  3020: Retained Earnings
  3030: Opening Balance Equity (Migration & Reconciliation Offset)

4000 - 4999: REVENUE
  4010: Beverage Sales Revenue - Wholesale
  4020: Beverage Sales Revenue - Retail Counter
  4030: Beverage Sales Revenue - Route DSD
  4090: Sales Discounts Allowed (Contra Revenue)

5000 - 5999: COST OF GOODS SOLD (Deferred to M7)
  5010: Cost of Goods Sold - Beverages
  5020: Damaged & Broken Stock Write-off

6000 - 6999: OPERATING EXPENSES
  6010: Vehicle Fuel & Lubricants
  6020: Vehicle Maintenance & Repairs
  6030: Depot Warehouse Utilities & Rent
  6040: Driver & Staff Per-Diem / Allowances
  6050: Bank Service Charges & Transfer Fees
  6060: Office Supplies & Communications
  6090: Miscellaneous Operating Expenses
```

---

## 11. General Ledger Design

The General Ledger serves as the master repository of all posted financial debits and credits across the organization:

- **Entry Lifecycle**: Entries begin as `DRAFT` (for manual entries awaiting review) or are created directly as `POSTED` (for automated operational postings from Sales and Payments).
- **Posting Mechanism**: Posting locks the entry, asserts that total debits equal total credits, and verifies that the posting date belongs to an active, `OPEN` accounting period.
- **Source Linkage**: Every GL entry stores `source_module` (`SALES`, `PAYMENTS`, `EXPENSES`, `BANKING`, `MANUAL`) and `source_reference` (e.g., `SAL-BALE-0001`, `PAY-BALE-0005`, `EXP-GINIR-0002`).
- **Auditability**: Posted entries are queryable by date range, branch dimension, account code, and source reference.

---

## 12. Journal / Journal Line Model

### Schema Design (`ARCHITECTURAL RECOMMENDATION`)

#### Table: `chart_of_accounts`

| Column           | Type         | Constraints            | Description                                          |
| ---------------- | ------------ | ---------------------- | ---------------------------------------------------- |
| `id`             | UUID         | PK, default random     | Unique account ID                                    |
| `code`           | VARCHAR(10)  | NOT NULL, UNIQUE       | E.g., '1010', '1100', '4010'                         |
| `name`           | VARCHAR(150) | NOT NULL               | E.g., 'Cash on Hand - Depot Safe'                    |
| `category`       | VARCHAR(20)  | NOT NULL               | `ASSET`, `LIABILITY`, `EQUITY`, `REVENUE`, `EXPENSE` |
| `normal_balance` | VARCHAR(10)  | NOT NULL               | `DEBIT` or `CREDIT`                                  |
| `is_active`      | BOOLEAN      | NOT NULL, default TRUE | Active flag                                          |
| `description`    | TEXT         | NULL                   | Operational guidelines                               |

#### Table: `journal_entries`

| Column                 | Type         | Constraints                      | Description                                          |
| ---------------------- | ------------ | -------------------------------- | ---------------------------------------------------- |
| `id`                   | UUID         | PK, default random               | Unique journal entry ID                              |
| `entry_number`         | VARCHAR(50)  | NOT NULL, UNIQUE                 | Sequence `JRN-{BRANCH}-{SEQ}`                        |
| `branch_id`            | UUID         | FK -> `branches.id`, NULLABLE    | Associated operational branch                        |
| `entry_date`           | DATE         | NOT NULL                         | Posting accounting date                              |
| `period_id`            | UUID         | FK -> `accounting_periods.id`    | Locked accounting period                             |
| `status`               | VARCHAR(20)  | NOT NULL, default 'POSTED'       | `DRAFT`, `POSTED`, `REVERSED`                        |
| `source_module`        | VARCHAR(30)  | NOT NULL                         | `SALES`, `PAYMENTS`, `EXPENSES`, `BANKING`, `MANUAL` |
| `source_reference`     | VARCHAR(100) | NOT NULL                         | E.g., Sale Number `SAL-BALE-0001`                    |
| `narration`            | TEXT         | NOT NULL                         | Business explanation                                 |
| `created_by_user_id`   | UUID         | FK -> `users.id`, NOT NULL       | Creator                                              |
| `reversed_by_entry_id` | UUID         | FK -> `journal_entries.id`, NULL | Link to compensating reversal                        |
| `created_at`           | TIMESTAMPTZ  | NOT NULL, default now()          | Timestamp                                            |

#### Table: `journal_lines`

| Column             | Type           | Constraints                         | Description                  |
| ------------------ | -------------- | ----------------------------------- | ---------------------------- |
| `id`               | UUID           | PK, default random                  | Unique line ID               |
| `journal_entry_id` | UUID           | FK -> `journal_entries.id`, CASCADE | Parent entry                 |
| `account_id`       | UUID           | FK -> `chart_of_accounts.id`        | GL Account                   |
| `line_number`      | INTEGER        | NOT NULL                            | 1, 2, 3...                   |
| `debit_amount`     | NUMERIC(12, 2) | NOT NULL, default 0.00              | Debit value                  |
| `credit_amount`    | NUMERIC(12, 2) | NOT NULL, default 0.00              | Credit value                 |
| `branch_id`        | UUID           | FK -> `branches.id`, NULLABLE       | Analytical branch dimension  |
| `customer_id`      | UUID           | FK -> `customers.id`, NULLABLE      | Subledger customer dimension |
| `memo`             | VARCHAR(255)   | NULL                                | Line-level memo              |

**Check Constraints on `journal_lines`**:

- `debit_amount >= 0 AND credit_amount >= 0`
- `(debit_amount > 0 AND credit_amount = 0) OR (credit_amount > 0 AND debit_amount = 0)`

---

## 13. Money & Currency Model

### Precision & Type Standards (`ARCHITECTURAL RECOMMENDATION`)

1. **Default Currency**: Ethiopian Birr (`ETB`), conforming to `@occd/config` (`DEFAULT_CURRENCY: "ETB"`).
2. **Database Storage**: PostgreSQL `numeric(12, 2)`.
   - Supports up to 9,999,999,999.99 ETB (10 billion ETB).
   - Guarantees exact decimal representation with zero binary floating-point drift.
3. **Domain Representation**: A TypeScript `Money` value object:
   ```typescript
   export class Money {
     private readonly minorUnits: bigint; // Stored in cents/santim (1 ETB = 100 santim)

     constructor(amount: number | string | bigint) {
       // Exact parsing into integer minor units
     }

     public add(other: Money): Money;
     public subtract(other: Money): Money;
     public multiply(factor: number): Money;
     public toFixed(): string; // Returns exact "123.45"
     public toMinorUnits(): bigint;
   }
   ```
4. **Rounding Policy**: Banker's rounding (`Half to Even`) applied when dividing or calculating percentage values.

---

## 14. Accounts Receivable Architecture

### The AR Subledger Design

1. **Source of Truth**: The Accounts Receivable subledger consists of all `journal_lines` posted to Account `1100 - Accounts Receivable - Trade Customers` tagged with a non-null `customer_id`.
2. **Customer Balance Calculation**:
   $$\text{Customer Net AR} = \sum \text{Debits (Sales on Credit)} - \sum \text{Credits (Payments & Credit Notes)}$$
3. **Materialized Cache Synchronization**: `customers.currentCreditBalance` is maintained as a read-optimized materialized cache. Whenever an AR journal line is posted, the customer row is updated inside the same transaction.
4. **Negative Balance Handling**: If a customer overpays or provides an advance deposit, the credit balance is preserved in the ledger and can be reflected as an advance liability (Account 2020) or a credit customer balance, eliminating the lossy clamping behavior of Milestone 5.
5. **Aging Buckets**: Aging is computed dynamically from unpaid sales invoice dates:
   - **Current**: 0 to 30 days
   - **31–60 Days**: Overdue 1 month
   - **61–90 Days**: Overdue 2 months
   - **90+ Days**: Critical debt / potential doubtful account

---

## 15. Payment Allocation Architecture

### Multi-Invoice Settlement Engine (`ARCHITECTURAL RECOMMENDATION`)

Currently, payments with `saleId: null` fail to clear individual invoices. In Milestone 6, we introduce `payment_allocations`:

#### Table: `payment_allocations`

| Column             | Type           | Constraints                   | Description                 |
| ------------------ | -------------- | ----------------------------- | --------------------------- |
| `id`               | UUID           | PK, default random            | Unique allocation ID        |
| `payment_id`       | UUID           | FK -> `payments.id`, NOT NULL | Originating payment receipt |
| `sale_id`          | UUID           | FK -> `sales.id`, NOT NULL    | Settled sales invoice       |
| `allocated_amount` | NUMERIC(12, 2) | NOT NULL                      | Allocated ETB portion       |
| `allocated_at`     | TIMESTAMPTZ    | NOT NULL, default now()       | Timestamp                   |

### Allocation Rules

1. **Explicit Allocation**: The client specifies an exact `saleId` and payment amount. The system validates `allocated_amount <= sale.outstandingAmount`.
2. **Automatic FIFO Allocation**: If a customer makes a lump-sum repayment without specifying invoices, the engine queries unpaid sales ordered by `created_at ASC` (oldest first) and allocates funds sequentially until exhausted.
3. **Customer Advance Credit**: If payment exceeds all outstanding invoices, the unallocated portion is credited to account `2020 - Customer Advances & Unallocated Overpayments`.

---

## 16. Cash Management Architecture

### Depot Cash Drawers & Driver Collections (`ARCHITECTURAL RECOMMENDATION`)

Soft drinks distribution operations handle substantial physical cash:

```
Driver Route Sales (Cash collected on road)
  ↓
Driver Route Return (Cash Count & Handover to Depot Cashier)
  ↓
Branch Cashier verifies & accepts (Cash Receipt / Handover Document)
  ↓
Debit: 1010 Cash on Hand - Depot Safe
Credit: 1030 Cash in Transit (Driver Collection)
  ↓
Weekly / Daily Bank Deposit:
Debit: 1020 Bank Account
Credit: 1010 Cash on Hand - Depot Safe
```

#### Table: `cash_accounts`

| Column            | Type           | Constraints                   | Description                       |
| ----------------- | -------------- | ----------------------------- | --------------------------------- |
| `id`              | UUID           | PK, default random            | Unique cash account ID            |
| `branch_id`       | UUID           | FK -> `branches.id`, NOT NULL | Owning branch depot               |
| `name`            | VARCHAR(100)   | NOT NULL                      | E.g., 'Bale Robe Main Depot Safe' |
| `gl_account_id`   | UUID           | FK -> `chart_of_accounts.id`  | Links to Account 1010             |
| `current_balance` | NUMERIC(12, 2) | NOT NULL, default 0.00        | Materialized cash balance         |
| `is_active`       | BOOLEAN        | NOT NULL, default TRUE        | Active flag                       |

#### Table: `cash_transactions`

| Column                 | Type           | Constraints                | Description                                         |
| ---------------------- | -------------- | -------------------------- | --------------------------------------------------- |
| `id`                   | UUID           | PK, default random         | Unique transaction ID                               |
| `cash_account_id`      | UUID           | FK -> `cash_accounts.id`   | Target drawer                                       |
| `transaction_type`     | VARCHAR(30)    | NOT NULL                   | `RECEIPT`, `PAYMENT`, `DEPOSIT_TO_BANK`, `TRANSFER` |
| `amount`               | NUMERIC(12, 2) | NOT NULL                   | Transaction amount                                  |
| `reference_type`       | VARCHAR(50)    | NOT NULL                   | `PAYMENT`, `EXPENSE`, `BANK_DEPOSIT`, `HANDOVER`    |
| `reference_id`         | UUID           | NOT NULL                   | Source document UUID                                |
| `performed_by_user_id` | UUID           | FK -> `users.id`, NOT NULL | Operator                                            |
| `created_at`           | TIMESTAMPTZ    | NOT NULL, default now()    | Timestamp                                           |

---

## 17. Banking Architecture

### Bank Accounts & Electronic Transfer Tracking (`ARCHITECTURAL RECOMMENDATION`)

Elevates `BANK_TRANSFER` and `MOBILE_TRANSFER` (Telebirr, CBE Birr) into audited financial accounts:

#### Table: `bank_accounts`

| Column            | Type           | Constraints                   | Description                                     |
| ----------------- | -------------- | ----------------------------- | ----------------------------------------------- |
| `id`              | UUID           | PK, default random            | Unique bank account ID                          |
| `branch_id`       | UUID           | FK -> `branches.id`, NULLABLE | NULL = Central Corporate Account                |
| `bank_name`       | VARCHAR(100)   | NOT NULL                      | E.g., 'Commercial Bank of Ethiopia', 'Telebirr' |
| `account_number`  | VARCHAR(50)    | NOT NULL, UNIQUE              | Bank account or shortcode                       |
| `account_type`    | VARCHAR(30)    | NOT NULL                      | `CHECKING`, `SAVINGS`, `MOBILE_WALLET`          |
| `gl_account_id`   | UUID           | FK -> `chart_of_accounts.id`  | Links to Account 1020/1025                      |
| `current_balance` | NUMERIC(12, 2) | NOT NULL, default 0.00        | Materialized bank balance                       |
| `is_central`      | BOOLEAN        | NOT NULL, default FALSE       | Central HQ account flag                         |
| `is_active`       | BOOLEAN        | NOT NULL, default TRUE        | Active flag                                     |

#### Table: `bank_transactions`

| Column              | Type           | Constraints              | Description                                            |
| ------------------- | -------------- | ------------------------ | ------------------------------------------------------ |
| `id`                | UUID           | PK, default random       | Unique bank entry ID                                   |
| `bank_account_id`   | UUID           | FK -> `bank_accounts.id` | Target bank account                                    |
| `transaction_type`  | VARCHAR(30)    | NOT NULL                 | `DEPOSIT`, `WITHDRAWAL`, `TRANSFER_IN`, `TRANSFER_OUT` |
| `amount`            | NUMERIC(12, 2) | NOT NULL                 | Transaction amount                                     |
| `transaction_date`  | DATE           | NOT NULL                 | Bank value date                                        |
| `reference_number`  | VARCHAR(100)   | NOT NULL                 | Telebirr/Bank transaction reference                    |
| `reconciled`        | BOOLEAN        | NOT NULL, default FALSE  | Reconciliation status                                  |
| `reconciliation_id` | UUID           | NULL                     | Statement batch reference                              |
| `created_at`        | TIMESTAMPTZ    | NOT NULL, default now()  | Timestamp                                              |

---

## 18. Expense Architecture

### Expense Tracking & Approval Workflow (`ARCHITECTURAL RECOMMENDATION`)

#### Table: `expenses`

| Column                | Type           | Constraints                    | Description                               |
| --------------------- | -------------- | ------------------------------ | ----------------------------------------- |
| `id`                  | UUID           | PK, default random             | Unique expense ID                         |
| `expense_number`      | VARCHAR(50)    | NOT NULL, UNIQUE               | Sequence `EXP-{BRANCH}-{SEQ}`             |
| `branch_id`           | UUID           | FK -> `branches.id`, NOT NULL  | Incurring branch depot                    |
| `category_account_id` | UUID           | FK -> `chart_of_accounts.id`   | E.g., 6010 Fuel, 6020 Maintenance         |
| `amount`              | NUMERIC(12, 2) | NOT NULL                       | Expense amount                            |
| `payment_source_type` | VARCHAR(20)    | NOT NULL                       | `CASH_DRAWER` or `BANK_ACCOUNT`           |
| `cash_account_id`     | UUID           | FK -> `cash_accounts.id`, NULL | Used if paid from cash                    |
| `bank_account_id`     | UUID           | FK -> `bank_accounts.id`, NULL | Used if paid from bank                    |
| `payee`               | VARCHAR(150)   | NOT NULL                       | Vendor, fuel station, mechanic            |
| `description`         | TEXT           | NOT NULL                       | Purpose of expense                        |
| `receipt_reference`   | VARCHAR(100)   | NULL                           | Physical paper receipt number             |
| `status`              | VARCHAR(20)    | NOT NULL, default 'PENDING'    | `PENDING`, `APPROVED`, `REJECTED`, `PAID` |
| `created_by_user_id`  | UUID           | FK -> `users.id`, NOT NULL     | Requester                                 |
| `approved_by_user_id` | UUID           | FK -> `users.id`, NULL         | Approver (`BRANCH_ADMIN` / `SUPER_ADMIN`) |
| `created_at`          | TIMESTAMPTZ    | NOT NULL, default now()        | Timestamp                                 |

---

## 19. Transfer Architecture

### Safe Deposit & Transfer Mechanics (`ARCHITECTURAL RECOMMENDATION`)

Transfers move funds between cash drawers, between cash and banks, or between banks. Both sides of the transfer must execute atomically within a single transaction:

```
Deposit Cash into Bank Account:
Debit:  1020 Bank Account - CBE Robe        50,000.00 ETB
Credit: 1010 Cash on Hand - Depot Safe      50,000.00 ETB
```

#### Table: `financial_transfers`

| Column                 | Type           | Constraints                   | Description                        |
| ---------------------- | -------------- | ----------------------------- | ---------------------------------- |
| `id`                   | UUID           | PK, default random            | Unique transfer ID                 |
| `transfer_number`      | VARCHAR(50)    | NOT NULL, UNIQUE              | Sequence `TRF-{BRANCH}-{SEQ}`      |
| `from_account_type`    | VARCHAR(20)    | NOT NULL                      | `CASH` or `BANK`                   |
| `from_account_id`      | UUID           | NOT NULL                      | Source cash/bank account UUID      |
| `to_account_type`      | VARCHAR(20)    | NOT NULL                      | `CASH` or `BANK`                   |
| `to_account_id`        | UUID           | NOT NULL                      | Destination cash/bank account UUID |
| `amount`               | NUMERIC(12, 2) | NOT NULL                      | Transfer amount                    |
| `transfer_date`        | DATE           | NOT NULL                      | Value date                         |
| `reference_number`     | VARCHAR(100)   | NULL                          | Bank slip / deposit reference      |
| `journal_entry_id`     | UUID           | FK -> `journal_entries.id`    | Associated balanced GL entry       |
| `status`               | VARCHAR(20)    | NOT NULL, default 'COMPLETED' | `COMPLETED`, `REVERSED`            |
| `performed_by_user_id` | UUID           | FK -> `users.id`, NOT NULL    | Operator                           |

---

## 20. Accounting Period Architecture

### Period Management (`ARCHITECTURAL RECOMMENDATION`)

#### Table: `accounting_periods`

| Column              | Type        | Constraints              | Description                              |
| ------------------- | ----------- | ------------------------ | ---------------------------------------- |
| `id`                | UUID        | PK, default random       | Unique period ID                         |
| `fiscal_year`       | INTEGER     | NOT NULL                 | E.g., 2026                               |
| `period_number`     | INTEGER     | NOT NULL                 | 1 through 12                             |
| `name`              | VARCHAR(50) | NOT NULL                 | E.g., 'September 2026' / 'Meskerem 2019' |
| `start_date`        | DATE        | NOT NULL                 | Period start                             |
| `end_date`          | DATE        | NOT NULL                 | Period end                               |
| `status`            | VARCHAR(20) | NOT NULL, default 'OPEN' | `OPEN`, `CLOSED`, `LOCKED`               |
| `closed_at`         | TIMESTAMPTZ | NULL                     | Timestamp closed                         |
| `closed_by_user_id` | UUID        | FK -> `users.id`, NULL   | Closed by (`SUPER_ADMIN`)                |

**Period Guard Rule**:
Any use case attempting to post a journal entry where `entry_date` falls into a `CLOSED` or `LOCKED` period is rejected immediately with a 422 `BusinessRuleError("Accounting period is closed. Cannot post financial transactions.")`.

---

## 21. Sales → Finance Integration

When a sale is recorded in `ProcessCounterSaleUseCase` or `ProcessRouteSaleUseCase`, it invokes `SalesAccountingPort.recordSaleJournal(sale, paymentMethod, tx)` inside the **same database transaction**:

### Journal Posting Logic:

1. **Gross Revenue Recognition**: Credit Account `4010` (Wholesale), `4020` (Counter), or `4030` (Route) for `sale.totalAmount`.
2. **Sales Discount Recognition**: If `sale.discountAmount > 0`, Debit Account `4090 - Sales Discounts Allowed`.
3. **Upfront Payment Collection**:
   - If `paidAmount > 0` and `paymentMethod === "CASH"`:
     - Counter Sale: Debit Account `1010 - Cash on Hand - Depot Safe`
     - Route Sale: Debit Account `1030 - Cash in Transit (Driver Collection)`
   - If `paidAmount > 0` and digital payment (`BANK_TRANSFER` / `MOBILE_TRANSFER`):
     - Debit Account `1020 - Bank Accounts` or `1025 - Mobile Money Accounts`
4. **Credit Extension**: If `sale.outstandingAmount > 0`:
   - Debit Account `1100 - Accounts Receivable - Trade Customers` (tagged with `customer_id`).
5. **Invariable Balance**:
   $$\text{Debits (Cash/Bank + Cash in Transit + AR + Discount)} = \text{Credits (Gross Revenue)}$$

---

## 22. Payment → Finance Integration

When a customer repayment is recorded in `RecordPaymentUseCase`, it invokes `PaymentAccountingPort.recordPaymentJournal(payment, tx)` inside the **same database transaction**:

### Journal Posting Logic:

1. **Asset Debit**:
   - If `paymentMethod === "CASH"`: Debit Account `1010 - Cash on Hand - Depot Safe`.
   - If `paymentMethod === "BANK_TRANSFER"`: Debit Account `1020 - Bank Operating (CBE/Awash)`.
   - If `paymentMethod === "MOBILE_TRANSFER"`: Debit Account `1025 - Mobile Money (Telebirr)`.
2. **Receivable Credit**:
   - Credit Account `1100 - Accounts Receivable - Trade Customers` (tagged with `customer_id`).
3. **Invoice Allocation**:
   - Create entries in `payment_allocations` clearing target sales invoices sequentially or explicitly.
4. **Subledger & Cache Sync**:
   - Synchronously reduce `customer.currentCreditBalance` by the credited amount.

---

## 23. Inventory → Finance Integration

### Operational Movement vs Financial Accounting Boundary

| Operational Inventory Event      | Physical Stock Change | Milestone 6 Accounting Treatment | Rationale / Future Milestone                                         |
| -------------------------------- | --------------------- | -------------------------------- | -------------------------------------------------------------------- |
| **Warehouse Receiving**          | Stock +N              | **Deferred to M7**               | Requires supplier invoice & purchase cost (Milestone 7 Procurement). |
| **Mobile Vehicle Loading**       | Wh -N, Veh +N         | **None**                         | Internal physical asset relocation within same branch depot.         |
| **Mobile Vehicle Unload/Return** | Veh -N, Wh +N         | **None**                         | Internal physical asset relocation within same branch depot.         |
| **Counter / Route Sale**         | Stock -N              | **Revenue Journal Only**         | COGS journal deferred until purchase cost modeled in Milestone 7.    |
| **Damaged Stock Return**         | Stock -N              | **Deferred to M7**               | Loss write-off requires inventory cost basis.                        |
| **Stock Adjustments (+/-)**      | Stock +/-N            | **Deferred to M7**               | Shrinkage/variance gain requires inventory cost basis.               |
| **Inter-Branch Stock Transfer**  | Branch A -N, B +N     | **None (M6)**                    | Inter-depot stock transit; commercial valuation deferred.            |

---

## 24. Reversal & Correction Architecture

### Invariant Rules (`ARCHITECTURAL RECOMMENDATION`)

1. **No Destructive Modifying**: Direct SQL `DELETE` or `UPDATE` statements on posted journals, payments, or completed transfers are strictly prohibited.
2. **Reversal Journal Generation**: Reversing an operation generates a mirror entry with debits and credits inverted:
   ```
   Original Journal:
     Debit:  Cash                  1,000 ETB
     Credit: Sales Revenue         1,000 ETB

   Compensating Reversal Journal:
     Debit:  Sales Revenue         1,000 ETB
     Credit: Cash                  1,000 ETB
   ```
3. **Audit Cross-Linking**: The original journal's `reversed_by_entry_id` points to the reversal journal, and the reversal journal's narration cites the original entry number and approval reason.
4. **AR Synchronization**: If a payment receipt is voided/reversed, the customer's `currentCreditBalance` and AR subledger must be re-debited atomically in the same transaction.

---

## 25. Audit Trail Requirements

### Financial Auditing Dimensions (`ARCHITECTURAL RECOMMENDATION`)

Every financial mutation must capture:

- **Who**: `user_id`, authenticated role, correlation ID.
- **What**: Operation type (`JOURNAL_POST`, `EXPENSE_APPROVE`, `PAYMENT_ALLOCATE`, `REVERSAL`).
- **When**: Monotonic database timestamps (`TIMESTAMPTZ defaultNow()`).
- **Where**: Associated `branch_id`.
- **Why**: Business description / narration and mandatory reason code on reversals.
- **Source Reference**: Unique originating document identifier (`saleNumber`, `paymentNumber`, `transferNumber`).

---

## 26. Idempotency Strategy

### Financial Idempotency Guarantees (`ARCHITECTURAL RECOMMENDATION`)

Following the Milestone 5 pattern, all financial write operations accept an optional or mandatory `Idempotency-Key` header:

1. Operations: `JOURNAL_POST`, `PAYMENT_RECORD`, `EXPENSE_CREATE`, `TRANSFER_CREATE`, `RECONCILIATION_SUBMIT`.
2. Hash Computation: `computeRequestHash(payload)` produces a deterministic SHA-256 string.
3. Conflict Detection:
   - Same Key + Same Hash: Immediate return of cached 201 response.
   - Same Key + Different Hash: Rejection with HTTP 409 `ConflictError("Idempotency key reused with different request payload.")`.
   - Same Key + Different User: Rejection with HTTP 403 `AuthorizationError`.

---

## 27. Concurrency Strategy

### Concurrency Matrix & Locking Order (`ARCHITECTURAL RECOMMENDATION`)

| Operation           | Resources Mutated                                      | Strict Lock Acquisition Order                                         | Lock Mechanism                           |
| ------------------- | ------------------------------------------------------ | --------------------------------------------------------------------- | ---------------------------------------- |
| **Counter Sale**    | Customer, Stock, Sale, Journal, Idempotency            | 1. Customer -> 2. Warehouse Balances (lexicographical)                | `.for("update")` inside `db.transaction` |
| **Route Sale**      | Driver, Vehicle, Customer, Stock, Sale, Journal        | 1. Customer -> 2. Vehicle Balances (lexicographical)                  | `.for("update")` inside `db.transaction` |
| **Payment Receipt** | Sale, Customer, Cash/Bank, Journal                     | 1. Sale (if specified) -> 2. Customer -> 3. Cash/Bank Account         | `.for("update")` inside `db.transaction` |
| **Expense**         | Cash/Bank Account, Expense, Journal                    | 1. Cash or Bank Account                                               | `.for("update")` inside `db.transaction` |
| **Transfer**        | Source Account, Destination Account, Transfer, Journal | 1. Lower Account UUID -> 2. Higher Account UUID (Deadlock prevention) | `.for("update")` inside `db.transaction` |

---

## 28. Transaction Boundaries

### Boundary Architecture

Financial integrity requires strict atomicity. Distributed eventual consistency is **rejected** for core accounting operations.

1. **Sale Transaction Boundary**:
   - Scope: Customer Credit + Inventory Balances + Movement Log + Sale Header/Items + Payment Header + GL Journal Header/Lines + Idempotency.
   - Mechanism: Single atomic PostgreSQL transaction (`db.transaction`). If journal posting fails, the entire sale rolls back.
2. **Payment Transaction Boundary**:
   - Scope: Sale Status (if allocated) + Customer Balance + Cash/Bank Account + Payment Allocations + Payment Record + GL Journal Header/Lines + Idempotency.
   - Mechanism: Single atomic PostgreSQL transaction.
3. **Expense Transaction Boundary**:
   - Scope: Cash/Bank Account deduction + Expense Record + GL Journal Header/Lines.
   - Mechanism: Single atomic PostgreSQL transaction.
4. **Transfer Transaction Boundary**:
   - Scope: Source Account deduction + Destination Account credit + Transfer Record + GL Journal Header/Lines.
   - Mechanism: Single atomic PostgreSQL transaction with two-phase row locking ordered by UUID.

---

## 29. RBAC / Permission Matrix

### Financial Permissions Matrix (`ARCHITECTURAL RECOMMENDATION`)

| Action / Capability                    | `SUPER_ADMIN` |    `BRANCH_ADMIN`     |     `FINANCE`      |      `DRIVER`      |
| -------------------------------------- | :-----------: | :-------------------: | :----------------: | :----------------: |
| View Chart of Accounts                 | All Branches  |      Own Branch       |    All Branches    |         No         |
| Create / Edit COA Accounts             |      Yes      |          No           |         No         |         No         |
| View General Ledger & Journals         | All Branches  |      Own Branch       |    All Branches    |         No         |
| Create Manual Journal Entry            |      Yes      |          No           | Yes (Draft/Review) |         No         |
| Reverse Posted Journal Entry           |      Yes      |          No           | Approval Required  |         No         |
| View Cash Drawers & Balances           | All Branches  |      Own Branch       |    All Branches    |         No         |
| Accept Cash Handover from Driver       |      Yes      |          Yes          |        Yes         |         No         |
| View Bank Accounts & Balances          | All Branches  |      Own Branch       |    All Branches    |         No         |
| Record Operating Expense               |      Yes      |   Yes (Own Branch)    |     Yes (All)      |         No         |
| Approve Operating Expense              |      Yes      | Yes (up to threshold) |   Yes (HQ level)   |         No         |
| Execute Bank Deposit / Transfer        |      Yes      |   Yes (Own Branch)    |        Yes         |         No         |
| View Customer Debt & Aging             | All Branches  |      Own Branch       |    All Branches    |   Own Customers    |
| Record Customer Debt Payment           |      Yes      |          Yes          |        Yes         | Yes (Cash on Road) |
| Perform Bank Reconciliation            |      Yes      |          No           |        Yes         |         No         |
| Open / Close Accounting Periods        |      Yes      |          No           |         No         |         No         |
| Financial Reports (Trial Balance, P&L) | All Branches  |      Own Branch       |    All Branches    |         No         |

---

## 30. Branch Isolation Strategy

### Multi-Tenancy Enforcement Rules

1. **Authoritative Context**: A user's branch context is determined strictly from `req.user.resolved.branchId`, never from client headers or query parameters.
2. **Row-Level Branch Filtering**:
   - Non-`SUPER_ADMIN` users querying journals, cash accounts, expenses, or AR aging automatically have `WHERE branch_id = user.branchId` appended to queries.
3. **Cross-Branch Mutation Prohibition**:
   - A `BRANCH_ADMIN` in Bale Robe attempting to approve an expense or initiate a transfer for Ginir is rejected with HTTP 403 `AuthorizationError("Cannot operate on foreign branch financial assets.")`.
4. **Central Accounts**: Bank accounts marked `is_central = TRUE` and equity accounts (`3000s`) can only be operated on by `SUPER_ADMIN` or authorized HQ `FINANCE` roles.

---

## 31. Database Schema Proposal

The complete proposed DDL for Milestone 6 spans 10 cohesive tables:

```mermaid
erDiagram
    branches ||--o{ chart_of_accounts : dimension
    branches ||--o{ cash_accounts : owns
    branches ||--o{ bank_accounts : owns
    branches ||--o{ journal_entries : scopes
    branches ||--o{ expenses : incurs

    chart_of_accounts ||--o{ journal_lines : categorizes
    chart_of_accounts ||--o{ cash_accounts : gl_account
    chart_of_accounts ||--o{ bank_accounts : gl_account

    journal_entries ||--|{ journal_lines : contains
    accounting_periods ||--o{ journal_entries : bounds

    payments ||--o{ payment_allocations : allocates
    sales ||--o{ payment_allocations : settles

    cash_accounts ||--o{ cash_transactions : logs
    bank_accounts ||--o{ bank_transactions : logs
```

### Table Summary

1. `chart_of_accounts`: Standard COA directory.
2. `accounting_periods`: Fiscal year & monthly closing bounds.
3. `journal_entries`: Immutable double-entry transaction headers.
4. `journal_lines`: Balanced debits and credits with branch and customer dimensions.
5. `cash_accounts`: Branch depot cash safes and petty cash registers.
6. `cash_transactions`: Detailed cash ledger.
7. `bank_accounts`: Bank accounts and mobile money wallets.
8. `bank_transactions`: Bank ledger entries.
9. `payment_allocations`: Multi-invoice payment settlement linkage.
10. `expenses`: Operating expense vouchers and approval states.
11. `financial_transfers`: Inter-account safe-to-bank and safe-to-safe movements.

---

## 32. Source of Truth Matrix

| Domain Data                   | Current Source of Truth (`EXISTING FACT`)           | Proposed M6 Source of Truth (`RECOMMENDATION`)                  |
| ----------------------------- | --------------------------------------------------- | --------------------------------------------------------------- |
| **Sale Commercial Record**    | `sales` & `sale_items` tables                       | `sales` & `sale_items` tables (Preserved)                       |
| **Payment Receipt Record**    | `payments` table                                    | `payments` table (Preserved)                                    |
| **Sales Revenue**             | **Not formally tracked** (derived via sales sum)    | `journal_lines` (Account 4010/4020/4030)                        |
| **Accounts Receivable (AR)**  | `customers.currentCreditBalance` (mutable column)   | `journal_lines` (Account 1100) & `payment_allocations`          |
| **Customer Credit Limit**     | `customers.creditLimit`                             | `customers.creditLimit` (Preserved)                             |
| **Cash on Hand**              | **Not tracked** (physical drawer unmodeled)         | `cash_accounts.current_balance` & `cash_transactions`           |
| **Bank Balance**              | **Not tracked** (digital payments unlinked)         | `bank_accounts.current_balance` & `bank_transactions`           |
| **Operating Expenses**        | **Not tracked**                                     | `expenses` & `journal_lines` (Accounts 6000-6090)               |
| **Physical Stock Quantity**   | `inventory_warehouse_balances` & `vehicle_balances` | `inventory_warehouse_balances` & `vehicle_balances` (Preserved) |
| **Inventory Cost Basis**      | **UNKNOWN / NOT CURRENTLY MODELED**                 | **Deferred to Milestone 7**                                     |
| **Financial Account Balance** | **Not modeled**                                     | `journal_lines` (Aggregated GL balance per account)             |

---

## 33. Cross-Module Integration Matrix

| Event / Operation           | Source Module | Finance Bounded Context Effect                                       | Port / Interface                               |
| --------------------------- | ------------- | -------------------------------------------------------------------- | ---------------------------------------------- |
| **Counter Sale (Cash)**     | `Sales`       | Debit Cash Drawer (1010), Credit Sales Revenue (4020)                | `SalesAccountingPort.recordSaleJournal()`      |
| **Counter Sale (Credit)**   | `Sales`       | Debit AR Trade (1100), Credit Sales Revenue (4020)                   | `SalesAccountingPort.recordSaleJournal()`      |
| **Route Sale (Mixed)**      | `Sales`       | Debit Cash in Transit (1030), Debit AR (1100), Credit Revenue (4030) | `SalesAccountingPort.recordSaleJournal()`      |
| **Payment (Cash Repay)**    | `Payments`    | Debit Cash Drawer (1010), Credit AR (1100), Allocate Invoices        | `PaymentAccountingPort.recordPaymentJournal()` |
| **Payment (Bank Transfer)** | `Payments`    | Debit Bank Account (1020), Credit AR (1100), Allocate Invoices       | `PaymentAccountingPort.recordPaymentJournal()` |
| **Operating Expense**       | `Finance`     | Debit Expense Category (6010-6090), Credit Cash/Bank (1010/1020)     | Internal Finance Domain Service                |
| **Depot Bank Deposit**      | `Finance`     | Debit Bank Account (1020), Credit Cash Drawer (1010)                 | Internal Finance Domain Service                |
| **Stock Damage/Write-off**  | `Inventory`   | Deferred to M7 (Requires Inventory Cost Basis)                       | Deferred                                       |

---

## 34. Proposed Ports & Adapters

### Key Interfaces (`ARCHITECTURAL RECOMMENDATION`)

```typescript
export interface AccountingJournalInput {
  branchId?: string | null;
  entryDate: Date;
  sourceModule: "SALES" | "PAYMENTS" | "EXPENSES" | "BANKING" | "MANUAL";
  sourceReference: string;
  narration: string;
  createdByUserId: string;
  lines: Array<{
    accountCode: string;
    debitAmount: string;
    creditAmount: string;
    branchId?: string | null;
    customerId?: string | null;
    memo?: string | null;
  }>;
}

export interface SalesAccountingPort {
  recordSaleJournal(
    sale: Sale,
    paymentMethod?: string,
    client?: unknown,
  ): Promise<string>;
}

export interface PaymentAccountingPort {
  recordPaymentJournal(payment: Payment, client?: unknown): Promise<string>;
}

export interface FinancialAccountReadPort {
  getCashAccountByBranch(branchId: string): Promise<CashAccountDto | null>;
  getBankAccountById(accountId: string): Promise<BankAccountDto | null>;
}
```

---

## 35. API Architecture

All endpoints follow existing conventions (`/api/v1/...`, Zod validation, JWT authentication, standard `ApiResponse<T>` wrapper):

### Chart of Accounts & General Ledger

- `GET /api/v1/finance/accounts`: List Chart of Accounts. (Roles: `SUPER_ADMIN`, `BRANCH_ADMIN`, `FINANCE`)
- `POST /api/v1/finance/accounts`: Create COA account. (Roles: `SUPER_ADMIN`)
- `GET /api/v1/finance/journals`: Query paginated journal entries with line filters. (Roles: `SUPER_ADMIN`, `BRANCH_ADMIN`, `FINANCE`)
- `POST /api/v1/finance/journals`: Post manual journal entry. (Roles: `SUPER_ADMIN`, `FINANCE`)
- `POST /api/v1/finance/journals/:id/reverse`: Reverse posted journal. (Roles: `SUPER_ADMIN`, `FINANCE`)

### Cash & Banking

- `GET /api/v1/finance/cash-accounts`: List cash drawers and current balances. (Roles: `SUPER_ADMIN`, `BRANCH_ADMIN`, `FINANCE`)
- `GET /api/v1/finance/bank-accounts`: List bank accounts and mobile money accounts. (Roles: `SUPER_ADMIN`, `BRANCH_ADMIN`, `FINANCE`)
- `POST /api/v1/finance/transfers`: Execute deposit or transfer. (Roles: `SUPER_ADMIN`, `BRANCH_ADMIN`, `FINANCE`)

### Expenses

- `GET /api/v1/finance/expenses`: List expenses with branch/status filters. (Roles: `SUPER_ADMIN`, `BRANCH_ADMIN`, `FINANCE`)
- `POST /api/v1/finance/expenses`: Create expense voucher. (Roles: `SUPER_ADMIN`, `BRANCH_ADMIN`, `FINANCE`)
- `PATCH /api/v1/finance/expenses/:id/approve`: Approve expense voucher. (Roles: `SUPER_ADMIN`, `BRANCH_ADMIN`)

### Accounts Receivable & Aging

- `GET /api/v1/finance/ar/aging`: Customer debt aging report (Current, 30, 60, 90+ days). (Roles: `SUPER_ADMIN`, `BRANCH_ADMIN`, `FINANCE`)
- `GET /api/v1/finance/ar/customer/:id`: Detailed customer statement with invoice allocations. (Roles: `SUPER_ADMIN`, `BRANCH_ADMIN`, `FINANCE`)

### Financial Reporting

- `GET /api/v1/finance/reports/trial-balance`: Real-time Trial Balance. (Roles: `SUPER_ADMIN`, `FINANCE`)
- `GET /api/v1/finance/reports/income-statement`: Profit & Loss statement. (Roles: `SUPER_ADMIN`, `BRANCH_ADMIN`, `FINANCE`)
- `GET /api/v1/finance/reports/cash-flow`: Summary of cash and bank movements. (Roles: `SUPER_ADMIN`, `FINANCE`)

---

## 36. UI Architecture

The existing `apps/web/src/app/finance/page.tsx` placeholder will be transformed into an integrated financial dashboard with tabbed sub-modules:

1. **Financial Overview Dashboard (`/finance`)**:
   - KPIs: Cash in Hand (Depot Drawers), Bank Balances, Total Outstanding AR, Today's Sales Revenue.
   - Quick Actions: Record Expense, Deposit Cash to Bank, View Customer Debt.
2. **Chart of Accounts & GL (`/finance/accounts` & `/finance/journals`)**:
   - Account tree visualization by Category (`ASSET`, `LIABILITY`, `EQUITY`, `REVENUE`, `EXPENSE`).
   - Journal query browser with expandable balanced lines and reversal button.
3. **Cash & Banks Hub (`/finance/cash-banks`)**:
   - Depot cash drawer balances, driver handover reconciliation, bank account register.
   - Inter-account transfer dialog (Cash -> Bank Deposit).
4. **Accounts Receivable & Aging (`/finance/receivables`)**:
   - Customer credit exposure table with credit limit progress bars.
   - Aging bucket breakdown: Current (0-30 days), 31-60 days, 61-90 days, 90+ days.
   - Invoice allocation modal for settling specific sales receipts.
5. **Operating Expenses (`/finance/expenses`)**:
   - Expense requisition table with receipt attachments and approval status badges.
6. **Financial Reports (`/finance/reports`)**:
   - Date-ranged Trial Balance with export.
   - Monthly Income Statement with branch breakdown.

---

## 37. Reporting Architecture

Financial reporting is derived directly from the General Ledger and AR subledger:

### 1. Milestone 6 Required Reports (Operational Foundation)

- **Trial Balance**: Aggregate debit and credit balances per account across the entire COA for any specified date range, asserting $\sum \text{Debits} = \sum \text{Credits}$.
- **General Ledger Detail**: Complete audit ledger of all journal lines for an account, with opening balance, chronologically sorted transactions, and running balance.
- **Customer AR Aging**: Customer debt partitioned into Current (0-30 days), 31-60 days, 61-90 days, and 90+ days past invoice date.
- **Income Statement (P&L)**: Revenue (Accounts 4000-4090) minus Operating Expenses (Accounts 6000-6090), broken down by branch and central operations.
- **Cash & Bank Position**: Real-time snapshot of physical depot safes and bank account balances.

### 2. Future Reporting (Deferred to Milestone 7+)

- **Full Balance Sheet**: Requires Inventory Asset (Account 1200) and Accounts Payable (Account 2010), which depend on Milestone 7 Procurement & Costing.
- **Direct Cash Flow Statement**: Operating, investing, and financing cash flow categorization.

---

## 38. Financial Invariants

The Milestone 6 implementation must enforce these 10 inviolable invariants:

1. **Strict Debit-Credit Equilibrium**: Every journal entry must satisfy $\sum \text{Debits} = \sum \text{Credits}$ to the exact cent; unbalance throws 422 `BusinessRuleError`.
2. **Posted Journal Immutability**: No SQL `UPDATE` or `DELETE` on posted journal entries or lines.
3. **Compensating Reversals**: Adjustments to posted financial states must be achieved via linked reversal entries.
4. **Non-Negative Line Amounts**: Debit and credit amounts on individual journal lines must be $\ge 0.00$.
5. **No Direct Balance Tampering**: Financial account balances (`cash_accounts`, `bank_accounts`) must reconcile exactly to the net sum of their transaction ledger.
6. **Customer AR Ledger Agreement**: The sum of unallocated payments and unpaid sales must equal the customer's net AR position.
7. **Accounting Period Integrity**: Transactions cannot post to `CLOSED` or `LOCKED` accounting periods.
8. **Branch Multi-Tenant Isolation**: Non-superadmin users cannot query, mutate, or transfer assets belonging to foreign branches.
9. **Atomic Cross-Module Consistency**: Commercial operations (Sales/Payments) and their financial journal entries must commit within the same atomic PostgreSQL transaction.
10. **Operation Idempotency**: Duplicate requests bearing the same idempotency key and request hash must never produce duplicate financial postings.

---

## 39. Testing Strategy

Financial software requires comprehensive, multi-layered verification before deployment:

### 1. Domain Unit Tests

- `Money` value object: exact cent math, banker's rounding, addition, subtraction, multiplication.
- `JournalEntry` entity: balanced check invariant, status lifecycle (`DRAFT` -> `POSTED` -> `REVERSED`).
- `PaymentAllocation` entity: allocation amount validations against invoice outstanding balance.

### 2. Integration Tests (PostgreSQL 16)

- **Sale -> Accounting Integration**: Counter and route sales generate balanced journal entries and correctly adjust cash/AR.
- **Payment -> Accounting Integration**: Payments debit cash/bank, credit AR, and allocate against specific sale invoices.
- **Expense Workflow**: Requisition -> Approval -> Cash/Bank deduction -> Expense GL posting.
- **Inter-Account Transfers**: Atomic transfer between cash and bank balances.

### 3. Concurrency & Race Condition Tests

- **Simultaneous Payments**: Concurrent payments against the same invoice serialize with `FOR UPDATE` and prevent overpayment.
- **Concurrent Transfers**: Parallel transfers between accounts do not induce deadlocks or balance drift.
- **High-Concurrency Sequence Generation**: 20 parallel threads generating journal and expense numbers without collisions.

### 4. Security & Isolation Tests

- **Branch Isolation**: Branch A Admin cannot record an expense or view cash balances for Branch B.
- **Role Permissions**: Drivers cannot access GL or financial reports.

---

## 40. Migration Strategy

### Database Migrations

- Generate migration `0004_milestone_6_finance.sql` containing the 11 new finance tables, composite indexes, and check constraints.
- All new tables use UUID primary keys, foreign key constraints (`ON DELETE RESTRICT`), and timestamps with timezones.
- Migration execution is purely additive: no existing columns or tables are dropped or renamed.

### Compatibility Period & Rollback Safety

- **Dual Compatibility**: `customers.currentCreditBalance` continues to be populated alongside the new AR subledger so that legacy queries remain functional during the transition.
- **Rollback Strategy**: If migration 0004 needs to be rolled back during staging tests, the drop scripts only affect the newly introduced finance tables, leaving Milestones 1–5 completely operational.

---

## 41. Historical Data Strategy

### Cut-Over Date Architecture (`ARCHITECTURAL RECOMMENDATION`)

1. **Existing Sales & Payments**: The database already contains past sales and payments from Milestone 5 tests and operational seeding.
2. **Historical Journal Backfill Options**:
   - _Option A (Retrospective Reconstruction)_: Run a migration script that synthesizes journal entries for all past sales and payments. _Rejected_: Past transactions lack bank account linkages, operator drawer contexts, and historical period boundaries.
   - _Option B (Cut-Over Launch Date - RECOMMENDED)_:
     - Establish an official `FINANCE_LAUNCH_DATE`.
     - Prior sales and payments remain preserved as operational commercial records.
     - Post a single, balanced **Opening Balance Journal Entry** referencing Account `3030 - Opening Balance Equity` to initialize:
       - Depot Cash Safes (`1010`)
       - Bank & Mobile Money Accounts (`1020`, `1025`)
       - Accounts Receivable (`1100`), with customer dimensions matching each customer's existing `currentCreditBalance`.
3. **Zero Data Loss Guarantee**: No existing records in `sales`, `payments`, or `customers` are modified or deleted.

---

## 42. Business Decisions Required

The following business and operational decisions cannot be determined safely from the code alone and require executive alignment:

| Business Decision                   | Why It Matters                                                              | Current Code Evidence                           | Recommended Default                                                                        | Risk if Decided Differently                                                                      |
| ----------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| **1. Fiscal Year Calendar**         | Determines accounting period definitions.                                   | None (not modeled).                             | Gregorian Calendar (Jan 1 - Dec 31).                                                       | Ethiopian fiscal year (Hamle 1 - Sene 30) would require Ethiopian calendar conversion logic.     |
| **2. VAT & Tax Treatment**          | Determines whether sales prices include VAT or need tax liability accounts. | `numeric(12, 2)` with no tax fields.            | Treat existing product prices as **tax-inclusive** for M6, with tax accounting deferred.   | If prices are tax-exclusive, customer billing amounts change, breaking existing sales contracts. |
| **3. Inventory Cost Basis**         | Determines whether COGS can be calculated.                                  | Only `unitPrice` (selling price) exists.        | **Explicitly defer COGS & Inventory Asset to Milestone 7**.                                | Fabricating estimated costs leads to incorrect tax filings and distorted profitability reports.  |
| **4. Cash Drawer Count per Branch** | Determines how many cash accounts exist per depot.                          | Branches exist, drawers unmodeled.              | **One primary Depot Cash Safe** per branch, plus driver collection transit.                | Multiple petty cash registers per depot increase operational complexity for branch staff.        |
| **5. Approved Banking Partners**    | Dictates default bank and mobile money accounts.                            | Enum has `BANK_TRANSFER` and `MOBILE_TRANSFER`. | Seed **Commercial Bank of Ethiopia (CBE)** and **Telebirr Corporate** as initial accounts. | Adding unlisted private banks requires manual setup in COA.                                      |

---

## 43. M6 Scope: MUST / SHOULD / FUTURE

To deliver a rock-solid, production-grade financial foundation without succumbing to scope creep:

### MUST HAVE (Milestone 6 Core Scope)

- Unified Chart of Accounts (COA) and Double-Entry General Ledger.
- Synchronous Journal Entry generation for Counter Sales, Route Sales, and Customer Payments.
- Cash Management: Branch depot cash drawers, driver collection reconciliation, cash receipts.
- Banking: First-class bank and mobile money accounts, deposit transactions, transfer transactions.
- Accounts Receivable: Subledger, multi-invoice payment allocation engine, aging analysis.
- Operating Expenses: Expense vouchers, multi-level approvals, payment from cash or bank.
- Inter-Account Transfers: Cash-to-bank deposit workflows with balanced ledger entries.
- Period Locking: Guard preventing back-dated postings to closed periods.
- Financial Reporting: Trial Balance, General Ledger view, Customer Aging, Income Statement.
- Web UI: Finance Operations Dashboard, Accounts Register, Cash/Bank Manager, AR Manager.

### SHOULD HAVE (Milestone 6 Polish Phase)

- CSV / Excel statement upload for bank reconciliation.
- PDF generation for official Payment Receipts and Journal Vouchers.
- Advanced date-range comparison in financial reports.

### FUTURE (Deferred to Milestone 7 or Later)

- Inventory Costing & Cost of Goods Sold (COGS) (Requires Procurement & Supplier Invoicing).
- Tax & VAT filing automation.
- Direct Bank API Webhooks (Telebirr/CBE API automated bank feed).
- Fixed Asset Depreciation & Payroll.

---

## 44. Proposed M6 Slice Plan

The implementation is broken down into 12 structured, sequential slices:

### Slice 1: Finance Shared Contracts & Money Value Object

- **Objective**: Define Zod schemas, TypeScript DTOs, and the immutable `Money` value object in `packages/contracts`.
- **Dependencies**: None.

### Slice 2: Database Schema & Migration (0004_milestone_6_finance.sql)

- **Objective**: Implement Drizzle ORM schemas and generate migration for the 11 finance tables.
- **Dependencies**: Slice 1.

### Slice 3: Chart of Accounts & General Ledger Domain / Infrastructure

- **Objective**: Implement COA repository, JournalEntry entity, posting logic, and double-entry validation.
- **Dependencies**: Slice 2.

### Slice 4: Cash Accounts & Banking Infrastructure

- **Objective**: Implement depot cash drawer accounts, bank accounts, and transaction log adapters.
- **Dependencies**: Slice 3.

### Slice 5: Accounts Receivable Subledger & Payment Allocation Engine

- **Objective**: Implement `payment_allocations` repository, FIFO / explicit allocation engine, and aging calculator.
- **Dependencies**: Slice 3.

### Slice 6: Sales & Payments Financial Accounting Integration

- **Objective**: Implement `SalesAccountingPort` and `PaymentAccountingPort` adapters, integrating synchronous GL journal posting into `ProcessCounterSaleUseCase`, `ProcessRouteSaleUseCase`, and `RecordPaymentUseCase`.
- **Dependencies**: Slices 3, 4, 5.

### Slice 7: Operating Expenses & Inter-Account Transfers

- **Objective**: Implement expense requisition/approval use cases and safe-to-bank deposit workflows.
- **Dependencies**: Slices 3, 4.

### Slice 8: Accounting Periods & Financial Reversals

- **Objective**: Implement monthly period closing guards and compensating journal reversal workflows.
- **Dependencies**: Slices 3, 6, 7.

### Slice 9: Bank Reconciliation & Statement Matching

- **Objective**: Implement statement matching logic to clear pending deposits and identify discrepancies.
- **Dependencies**: Slice 4.

### Slice 10: Finance REST API & Presentation Layer

- **Objective**: Implement Express routes, controllers, and authorization middleware for all finance endpoints.
- **Dependencies**: Slices 3 through 9.

### Slice 11: Web Frontend: Finance Dashboard & Management UI

- **Objective**: Build Next.js 15 operational interface in `apps/web/src/app/finance/`.
- **Dependencies**: Slice 10.

### Slice 12: Concurrency Hardening, Test Suite & Independent Audit

- **Objective**: End-to-end integration tests, race condition validation, stress testing, and audit verification.
- **Dependencies**: Slices 1 through 11.

---

## 45. Slice Dependencies

```mermaid
graph TD
    S1[Slice 1: Contracts & Money VO] --> S2[Slice 2: Database Schema & Migration]
    S2 --> S3[Slice 3: Chart of Accounts & GL]
    S3 --> S4[Slice 4: Cash & Banking]
    S3 --> S5[Slice 5: AR Subledger & Allocation]
    S3 --> S7[Slice 7: Expenses & Transfers]
    S4 --> S6[Slice 6: Sales & Payment Integration]
    S5 --> S6
    S4 --> S7
    S4 --> S9[Slice 9: Bank Reconciliation]
    S6 --> S8[Slice 8: Periods & Reversals]
    S7 --> S8
    S8 --> S10[Slice 10: REST API]
    S9 --> S10
    S10 --> S11[Slice 11: Web Frontend UI]
    S11 --> S12[Slice 12: Test Suite & Hardening]
```

---

## 46. Risk Register

| Risk                                   |  Severity  | Root Cause                                               | Mitigation Strategy                                                         | Milestone |
| -------------------------------------- | :--------: | -------------------------------------------------------- | --------------------------------------------------------------------------- | :-------: |
| **Fabricating Inventory Cost**         |  **HIGH**  | Product variants lack cost data.                         | Strictly defer COGS/Inventory valuation to Milestone 7.                     |  M6 / M7  |
| **Customer Credit Balance Divergence** |  **HIGH**  | Legacy column updated without ledger.                    | Introduce AR subledger; treat column as materialized cache.                 |    M6     |
| **Deadlocks on Concurrent Transfers**  | **MEDIUM** | Parallel transfers locking accounts in opposite order.   | Enforce strict UUID order when acquiring locks on accounts.                 |    M6     |
| **Silent Journal Failure on Sales**    |  **HIGH**  | Sale commits but accounting entry fails.                 | Run sales mutation and journal creation inside same PostgreSQL transaction. |    M6     |
| **Cross-Branch Asset Leakage**         |  **HIGH**  | User in Branch A transfers from Branch B cash drawer.    | Enforce authoritative server-side branch validation on all accounts.        |    M6     |
| **Overpayment Data Loss**              | **MEDIUM** | Clamping debt to 0 discards excess cash.                 | Route excess funds to Account 2020 (Customer Advances).                     |    M6     |
| **Closed Period Tampering**            |  **HIGH**  | Back-dated sales or payments corrupting audited periods. | Hard rejection at domain level if entry date is in closed period.           |    M6     |

---

## 47. Proposed Architecture Decision Records (ADRs)

Prior to implementation, the following formal ADRs will be established:

1. **ADR 004**: _Adoption of Double-Entry General Ledger with Immutable Journals and Compensating Reversals_.
2. **ADR 005**: _Hybrid Dimensioned Multi-Tenant Accounting Model (Organization COA with Branch Dimensions)_.
3. **ADR 006**: _Deferral of Cost of Goods Sold (COGS) and Inventory Asset Accounting to Milestone 7_.
4. **ADR 007**: _Accounts Receivable Subledger with Automatic and Explicit Invoice Allocation_.
5. **ADR 008**: _Representation of Monetary Values via Exact PostgreSQL Numeric and Money Value Object_.

---

## 48. Implementation Order

The recommended phase execution timeline is divided into 4 delivery gates:

```
Phase 1: Foundation (Slices 1 - 3)
  - Contracts, DB Migration, COA & General Ledger Core

Phase 2: Cash, Banking & Accounts Receivable (Slices 4 - 5)
  - Depot Drawers, Bank Accounts, Payment Allocations, AR Engine

Phase 3: Operational Integration & Workflows (Slices 6 - 9)
  - Sales/Payment GL Posting, Expenses, Transfers, Periods, Reconciliation

Phase 4: Presentation, Frontend & Hardening (Slices 10 - 12)
  - REST API, Next.js UI, Concurrency & Invariant Verification Suite
```

---

## 49. Definition of Done (DoD) for Milestone 6

Milestone 6 implementation will be considered complete when:

1. All 11 proposed finance database tables are migrated and verified in PostgreSQL 16.
2. Every counter sale, route sale, customer payment, expense, and transfer automatically posts balanced GL journal entries ($\sum \text{Debits} = \sum \text{Credits}$).
3. Cash drawers accurately track physical depot money; bank accounts accurately reflect digital transfers.
4. Customer debt is verifiable against the AR subledger; payments can be allocated across multiple sales invoices.
5. Operating expenses follow authorization and payment from cash/bank accounts.
6. All quality gates pass cleanly: `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`.
7. Concurrency tests confirm zero race conditions, deadlocks, or balance corruption under parallel load.
8. An independent code audit confirms production readiness.

---

## 50. Final Architecture Recommendation

Milestone 5 remediation established a clean, hardened baseline. Milestone 6 should proceed following the **12-slice implementation plan** detailed above.

By recognizing the existing limitation regarding inventory costs and deferring COGS to Milestone 7, the project avoids dangerous financial fabrication while delivering a robust, audit-proof double-entry accounting engine for Sales, Payments, Cash, Banking, Expenses, and Accounts Receivable.

**DISCOVERY & ARCHITECTURE PHASE COMPLETE — AWAITING AUTHORIZATION TO PROCEED TO IMPLEMENTATION.**
