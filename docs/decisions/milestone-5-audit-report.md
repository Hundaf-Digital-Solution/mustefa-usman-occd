# Milestone 5 Independent Audit Report

## Sales Workflows & Customer Credit Management

---

## 1. Executive Verdict

### **PASS WITH REQUIRED FIXES**

The Milestone 5 implementation establishes robust domain models, strict two-phase locking (2PL) for warehouse/vehicle inventory balances and customer credit records, clean clean-architecture separation, and full monorepo build/lint/typecheck health.

However, **it cannot be considered genuinely production-ready or a safe baseline for Milestone 6 without remediating three critical architectural vulnerabilities**:

1. **Document Number Daily Reset Collision**: Document sequence calculation resets each midnight against a document prefix that lacks date stamping (`SAL-{branch}-0001`), guaranteeing database uniqueness crashes on Day 2 of operation.
2. **Route Sales Driver & Vehicle Assignment IDOR**: The route sales API allows arbitrary client-provided `vehicleId` and `driverId` parameters without validating that the authenticated driver is actually assigned to that vehicle or authorized for that branch.
3. **Total Absence of Idempotency Keys**: Neither sales nor payments possess idempotency keys or unique request constraints, making mobile network retries and double-clicks immediately cause duplicate sales, duplicate inventory deductions, and duplicate credit charges.

---

## 2. Repository Verified

The audit performed strict, read-only inspection of the active codebase across the following paths:

- **Database Schemas & Migrations**:
  - `apps/api/src/infrastructure/database/schema/sales.schema.ts`
  - `apps/api/src/infrastructure/database/schema/customers.schema.ts`
  - `apps/api/src/infrastructure/database/schema/payments.schema.ts`
  - `apps/api/src/infrastructure/database/schema/relations.ts`
  - `apps/api/src/infrastructure/database/migrations/` (`0000_flimsy_proudstar.sql`, `0001_sharp_shriek.sql`, `0002_ambitious_doctor_faustus.sql`)
- **Contracts & Shared Definitions**:
  - `packages/contracts/src/sales/sale.contract.ts`
  - `packages/contracts/src/sales/customer.contract.ts`
  - `packages/contracts/src/sales/payment.contract.ts`
  - `packages/config/src/constants.ts`
- **Domain Entities**:
  - `apps/api/src/modules/sales/domain/sale.entity.ts`
  - `apps/api/src/modules/sales/domain/sale-item.entity.ts`
  - `apps/api/src/modules/sales/domain/customer.entity.ts`
  - `apps/api/src/modules/sales/domain/payment.entity.ts`
- **Application Use Cases & Ports**:
  - `apps/api/src/modules/sales/application/use-cases/process-counter-sale.use-case.ts`
  - `apps/api/src/modules/sales/application/use-cases/process-route-sale.use-case.ts`
  - `apps/api/src/modules/sales/application/use-cases/record-payment.use-case.ts`
  - `apps/api/src/modules/sales/application/use-cases/create-customer.use-case.ts`
  - `apps/api/src/modules/sales/application/use-cases/update-customer.use-case.ts`
  - `apps/api/src/modules/sales/application/use-cases/get-sale.use-case.ts`
- **Repositories & Infrastructure**:
  - `apps/api/src/modules/sales/infrastructure/drizzle-sale.repository.ts`
  - `apps/api/src/modules/sales/infrastructure/drizzle-customer.repository.ts`
  - `apps/api/src/modules/sales/infrastructure/drizzle-payment.repository.ts`
  - `apps/api/src/modules/inventory/infrastructure/drizzle-warehouse-balance.repository.ts`
  - `apps/api/src/modules/fleet/infrastructure/drizzle-vehicle-balance.repository.ts`
- **Presentation & Routes**:
  - `apps/api/src/modules/sales/presentation/sales.controller.ts`
  - `apps/api/src/modules/sales/presentation/sales.routes.ts`
- **Web User Interface**:
  - `apps/web/src/components/sales/CounterSaleModal.tsx`
  - `apps/web/src/components/sales/DriverSaleModal.tsx`
  - `apps/web/src/components/sales/CustomerModal.tsx`
  - `apps/web/src/components/sales/PaymentModal.tsx`
  - `apps/web/src/components/sales/ReceiptModal.tsx`
  - `apps/web/src/app/branch/sales/page.tsx`
  - `apps/web/src/app/driver/page.tsx`
- **Tests**:
  - `apps/api/tests/sales-contracts.test.ts`
  - `apps/api/tests/sales-domain.test.ts`
  - `apps/api/tests/sales-infrastructure.test.ts`
  - `apps/api/tests/sales-use-cases.test.ts`
  - `apps/api/tests/sales-presentation.test.ts`

---

## 3. Completion Report Verification

| Claim in Completion Report                                                | Actual Status          | Evidence & Forensic Analysis                                                                                                                                                                                            |
| ------------------------------------------------------------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Test Suite: 486 passing tests**                                         | **CONTRADICTED**       | Actual test run yields **476 passed tests** across 24 test files (`pnpm test` completed in 31.88s). The report overstated the test count by 10 tests.                                                                   |
| **New Migration `0003_careful_the_liberteens.sql` generated and applied** | **CONTRADICTED**       | Directory `apps/api/src/infrastructure/database/migrations/` contains only `0000`, `0001`, and `0002`. Tables `customers`, `sales`, `sale_items`, and `payments` were already generated in `0000_flimsy_proudstar.sql`. |
| **Inventory & Credit Row-Level Locking (2PL)**                            | **VERIFIED**           | `findByIdForUpdate` uses `.for("update")` on `customersTable`, and `findManyByBranchAndVariantsForUpdate` / `findManyByVehicleAndVariantsForUpdate` use `.for("update")` on balance tables with sorted variant IDs.     |
| **Document Number Generator (`SAL-{branchCode}-{seq}`)**                  | **PARTIALLY VERIFIED** | Generates the string, but counts only `createdAt >= today` without date in prefix, causing Day 2 collisions and multi-tenant sequence skews.                                                                            |
| **Cross-branch Customer Isolation**                                       | **NOT VERIFIED**       | While customer creation checks `user.branchId`, sales processing use cases (`ProcessCounterSaleUseCase`, `ProcessRouteSaleUseCase`) accept `customerId` without verifying that `customer.branchId === branch.id`.       |
| **Driver Assignment & Vehicle Stock Integrity**                           | **PARTIALLY VERIFIED** | If `vehicleId` is omitted, it defaults to assigned vehicle; however, if client passes `vehicleId`, it executes against that vehicle without verifying driver vehicle assignment or branch scope.                        |
| **Historical Price & Snapshot Integrity**                                 | **PARTIALLY VERIFIED** | Line `unit_price`, `quantity`, and `subtotal` are stored on `sale_items`, but `sku`, `productName`, `unitsPerCrate`, and packaging are not snapshotted, causing presentation drift if catalog changes later.            |
| **Idempotency & Double Submission Protection**                            | **NOT VERIFIED**       | No `idempotencyKey` field in contracts, database schemas, or use cases. Retrying requests duplicates records and balances.                                                                                              |

---

## 4. Critical Findings

### [CRITICAL] Document Number Daily Reset Collision & Concurrency Race

- **File**: `apps/api/src/modules/sales/infrastructure/drizzle-sale.repository.ts:195-208` & `apps/api/src/modules/sales/infrastructure/drizzle-payment.repository.ts:129-142`
- **Evidence**:
  ```typescript
  async generateNextSaleNumber(branchCode: string, client?: unknown): Promise<string> {
    const db = this.getClient(client);
    const cleanBranch = branchCode.replace(/[^A-Za-z0-9]/g, "").slice(0, 4).toUpperCase();
    const prefix = `SAL-${cleanBranch}-`;

    const now = new Date();
    const [result] = await db
      .select({ total: count() })
      .from(salesTable)
      .where(gte(salesTable.createdAt, new Date(now.setHours(0, 0, 0, 0))));

    const nextSeq = ((result?.total || 0) + 1).toString().padStart(4, "0");
    return `${prefix}${nextSeq}`;
  }
  ```
- **Risk**:
  1. **Day 2 System Outage**: The prefix is `SAL-HOLE-` (no date stamp). On Day 1, sales get `SAL-HOLE-0001`, `SAL-HOLE-0002`, etc. At midnight, `createdAt >= today` resets `total` to 0. On Day 2, the first sale attempts to generate `SAL-HOLE-0001`. Because `salesTable.saleNumber` has a unique constraint, PostgreSQL crashes with `duplicate key value violates unique constraint "sales_sale_number_unique"`. All sales on Day 2 and subsequent days will fail!
  2. **Concurrency Collisions**: Two simultaneous sales at the same millisecond receive identical `total` values and generate identical sale numbers; one crashes with 500 error.
  3. **Global Count Polluting Branch Sequence**: The query counts all sales across all branches, so Branch B's first sale of the day could receive `SAL-BRNB-0042` if Branch A made 41 sales.
- **Failure Scenario**: System runs for 24 hours. At 00:01 AM on Day 2, a customer visits the counter; the transaction aborts with a database unique violation.
- **Recommendation**: Either embed the date stamp (`SAL-${cleanBranch}-${YYYYMMDD}-${seq}`) with branch-scoped counting and locking, or maintain a dedicated PostgreSQL sequence / atomic sequence table per branch (`branch_document_sequences`).
- **Must Fix Before M6**: **YES** (Immediate blocker).

---

### [CRITICAL] Route Sales Driver & Vehicle Assignment IDOR / Stock Spoofing

- **File**: `apps/api/src/modules/sales/application/use-cases/process-route-sale.use-case.ts:47-64` & `apps/api/src/modules/sales/presentation/sales.controller.ts:148-163`
- **Evidence**:
  ```typescript
  // 2. Resolve Vehicle
  let vehicleId = input.vehicleId;
  if (!vehicleId) {
    if (!driver.assignedVehicleId) {
      throw new BusinessRuleError(
        `Driver '${driverId}' has no vehicle assigned.`,
      );
    }
    vehicleId = driver.assignedVehicleId;
  }

  const vehicle = await vehicleRepo.findById(vehicleId);
  if (!vehicle || !vehicle.isActive) {
    throw new NotFoundError(`Active vehicle with ID '${vehicleId}' not found.`);
  }

  const branch = await this.branchReadPort.getBranchById(vehicle.branchId);
  ```
  Neither the controller nor the use case checks whether `driver.assignedVehicleId === input.vehicleId` or whether `vehicle.branchId === driver.branchId`!
  Similarly, if `input.driverId` is passed, line 30 accepts it without validating that `driver.userId === soldByUserId`.
- **Risk**: Driver A driving Vehicle A in Branch A can submit a POST request specifying `vehicleId: Vehicle B` (belonging to another driver or even another branch). The system will deduct stock from Vehicle B, log movement on Vehicle B, and credit Driver A's sale!
- **Failure Scenario**: Driver A exhausts truck inventory, alters `vehicleId` in HTTP request payload to Vehicle B's UUID, and completes sales that deduct stock from Vehicle B.
- **Recommendation**: For drivers (`user.role === DRIVER`), ignore any client-supplied `driverId` and `vehicleId`. Authoritatively resolve `driver` via `driverRepo.findByUserId(soldByUserId)` and `vehicleId` via `driver.assignedVehicleId`. If an admin executes a route sale on behalf of a driver, explicitly validate `vehicle.id === driver.assignedVehicleId`.
- **Must Fix Before M6**: **YES**.

---

### [CRITICAL] Total Absence of Idempotency & Replay Protection on Sales and Payments

- **File**: `packages/contracts/src/sales/sale.contract.ts:73`, `apps/api/src/infrastructure/database/schema/sales.schema.ts:14-52`, `apps/api/src/infrastructure/database/schema/payments.schema.ts:9-43`
- **Evidence**:
  Neither `CreateRouteSaleInputSchema`, `CreateCounterSaleInputSchema`, nor `CreatePaymentInputSchema` define an `idempotencyKey` or `clientRequestId`. Furthermore, neither `salesTable` nor `paymentsTable` contain an `idempotency_key` unique column.
- **Risk**: Field drivers operate in areas with intermittent mobile cellular connectivity. If a driver clicks "Submit Sale" or "Record Payment", the server completes the database transaction, but the HTTP response drops due to connection timeout. The mobile client / driver naturally retries the request. The server executes a second transaction, deducting warehouse/vehicle stock a second time, recording a second sale, and charging the customer credit balance twice.
- **Failure Scenario**: Driver sells 20 crates to a kiosk on credit (10,000 ETB). Connection times out. Driver taps "Retry". Customer is billed 20,000 ETB, and truck inventory is depleted by 40 crates.
- **Recommendation**: Add `idempotencyKey: z.string().uuid()` to sale and payment inputs and an `idempotency_key` unique column to `sales` and `payments` tables with atomic upsert or deduplication middleware.
- **Must Fix Before M6**: **YES**.

---

## 5. High Findings

### [HIGH] Sale Payment Race Condition & Missing FOR UPDATE on Sales Table

- **File**: `apps/api/src/modules/sales/application/use-cases/record-payment.use-case.ts:50-60` & `apps/api/src/modules/sales/infrastructure/drizzle-sale.repository.ts:21-37`
- **Evidence**:
  ```typescript
  if (input.saleId) {
    const sale = await saleRepo.findById(input.saleId, tx);
    ...
    sale.recordPayment(paymentAmount);
    await saleRepo.save(sale, tx);
  }
  ```
  `saleRepo.findById` performs a standard `SELECT` without `.for("update")`.
- **Risk**: If two branch cashiers simultaneously record a payment against the same outstanding credit sale (e.g., Sale outstanding is 1,000 ETB; two concurrent payments of 600 ETB are processed), both transactions read `outstandingAmount = 1000`. Both pass validation (`600 <= 1000`). Both execute `sale.recordPayment(600)`. One overwrites the other. The sale records `paidAmount = 600` instead of 1,200 (or rejection), causing financial ledger divergence between the payment table and the sale header.
- **Recommendation**: Implement and use `saleRepo.findByIdForUpdate(id, tx)` using `.for("update")` in `record-payment.use-case.ts`.
- **Must Fix Before M6**: **YES**.

---

### [HIGH] Missing Cross-Branch Customer Scoping in Counter & Route Sales

- **File**: `apps/api/src/modules/sales/application/use-cases/process-counter-sale.use-case.ts:69-73` & `apps/api/src/modules/sales/application/use-cases/process-route-sale.use-case.ts:96-100`
- **Evidence**:
  ```typescript
  // Step A: Lock Customer Record
  const customer = await customerRepo.findByIdForUpdate(input.customerId, tx);
  if (!customer || !customer.isActive) {
    throw new NotFoundError(
      `Active customer with ID '${input.customerId}' not found.`,
    );
  }
  ```
  The code never checks `if (customer.branchId !== branch.id)`.
- **Risk**: A cashier in Branch A can initiate a counter credit sale against a customer belonging to Branch B. The customer's credit debt is accumulated in Branch B, but the inventory was deducted from Branch A's warehouse and the sale was logged in Branch A. This creates inter-branch financial reconciliation mismatches.
- **Recommendation**: Add assertion in both use cases:
  ```typescript
  if (customer.branchId !== branch.id) {
    throw new BusinessRuleError(
      "Customer does not belong to the operating branch.",
    );
  }
  ```
- **Must Fix Before M6**: **YES**.

---

### [HIGH] Incomplete Historical Product Snapshot in `sale_items` Table

- **File**: `apps/api/src/infrastructure/database/schema/sales.schema.ts:58-76` & `apps/api/src/modules/sales/application/use-cases/get-sale.use-case.ts:63-90`
- **Evidence**:
  `sale_items` table schema only stores:
  `id`, `sale_id`, `variant_id`, `quantity`, `unit_price`, `subtotal`, `created_at`.
  It does **NOT** snapshot: `product_name`, `variant_name`, `sku`, `units_per_crate`, `packaging_type`, or `size_volume`.
  When a historical sale is viewed via `GetSaleUseCase`, it joins live data via `this.productReadPort.getVariantsByIds(variantIds)`:
  ```typescript
  const unitsPerCrate = v?.unitsPerCrate || 1;
  const crates = Math.floor(item.quantity / unitsPerCrate);
  const loose = item.quantity % unitsPerCrate;
  ```
- **Risk**: If a product variant's packaging is redesigned from 24 units/crate to 12 units/crate, or if a product is renamed, looking up a 2-year-old receipt will calculate and display `2 crt` instead of `1 crt`, and display the new product name. If a variant is deactivated or purged, product metadata on the receipt will return `undefined`.
- **Recommendation**: Snapshot `sku`, `productName`, `variantName`, and `unitsPerCrate` directly as columns in `sale_items` at time of sale.
- **Must Fix Before M6**: **NO** (Can be addressed during reporting/auditing slice, but strongly recommended before invoicing).

---

### [HIGH] Inability to Prevent Arbitrary Unit Price Overrides by Non-Privileged Callers

- **File**: `apps/api/src/modules/sales/application/use-cases/process-counter-sale.use-case.ts:52` & `packages/contracts/src/sales/sale.contract.ts:38-43`
- **Evidence**:
  ```typescript
  const unitPrice = item.unitPrice ?? v.unitPrice;
  ```
  `SaleItemInputSchema` allows an optional `unitPrice`. If provided, the use case blindly accepts `item.unitPrice` without verifying whether the user has permission to override catalog prices, nor does it enforce minimum floor margins or discount ceilings.
- **Risk**: Any cashier or driver crafting an API payload can pass `unitPrice: "0.01"` or `discountAmount: "99999.00"` for expensive beverages. The sale will commit, inventory will deplete, and accounting will record a near-zero sale value.
- **Recommendation**: Require catalog unit price by default. If price overrides or discounts are permitted, gate them behind a strict permission check (`SUPER_ADMIN` or authorized supervisor role) or explicit discount policy limits.
- **Must Fix Before M6**: **YES**.

---

## 6. Medium Findings

### [MEDIUM] Missing Database Unique Constraint on Customer Phone per Branch

- **File**: `apps/api/src/infrastructure/database/schema/customers.schema.ts:25-29`
- **Evidence**:
  `phone` has an `index`, but neither a `unique()` constraint nor a composite `unique(["branch_id", "phone"])` constraint.
- **Risk**: While `CreateCustomerUseCase` checks `findByPhone` in TypeScript before inserting, concurrent customer registrations with the same phone number can race and create duplicate customer records with split credit accounts.
- **Recommendation**: Add `uniqueIndex("customers_branch_phone_idx").on(table.branchId, table.phone)`.
- **Must Fix Before M6**: NO.

---

### [MEDIUM] Customer Credit Overpayment Leaks Funds

- **File**: `apps/api/src/modules/sales/domain/customer.entity.ts:97` & `apps/api/src/modules/sales/application/use-cases/record-payment.use-case.ts:62-65`
- **Evidence**:
  ```typescript
  public decreaseCredit(amount: number): void {
    ...
    const balance = parseFloat(this.props.currentCreditBalance);
    const newBalance = Math.max(0, balance - amount);
    this.props.currentCreditBalance = newBalance.toFixed(2);
  ```
  If a customer owes 100 ETB and submits a general payment (without a specific `saleId`) of 500 ETB, `newBalance` is clamped to `0.00`. The remaining 400 ETB is neither tracked as negative credit balance (prepayment) nor rejected by `record-payment.use-case.ts`.
- **Risk**: Customer overpayments cause unaccounted cash float where the payment receipt records 500 ETB, but the customer account reflects zero advance deposit.
- **Recommendation**: Reject payments that exceed customer debt unless customer prepayment/deposit accounts are explicitly modeled in domain and ledger.
- **Must Fix Before M6**: NO.

---

### [MEDIUM] Completion Report Migration 0003 Discrepancy

- **File**: `apps/api/src/infrastructure/database/migrations/`
- **Evidence**:
  The Milestone 5 completion report claimed migration `0003_careful_the_liberteens.sql` was generated and executed. In reality, the migrations directory contains only `0000`, `0001`, and `0002`. Drizzle schema definitions for customers, sales, and payments were present in the initial database baseline `0000_flimsy_proudstar.sql`.
- **Risk**: Team confusion during deployment pipelines expecting migration `0003`.
- **Recommendation**: Align release documentation with actual migration ledger.
- **Must Fix Before M6**: NO.

---

## 7. Low Findings

### [LOW] Test Count Discrepancy (486 Claimed vs 476 Actual)

- **Evidence**: Running `pnpm test` executes exactly 476 passing tests across 24 test suites. The report claimed 486 tests.
- **Recommendation**: Update QA metrics to reflect exact test output.
- **Must Fix Before M6**: NO.

### [LOW] Deprecation Warning on Web Linting

- **Evidence**: `pnpm lint` triggers Next.js warning: `next lint is deprecated and will be removed in Next.js 16. Migrate to the ESLint CLI`.
- **Recommendation**: Update `@occd/web` package script to call `eslint` directly.
- **Must Fix Before M6**: NO.

### [LOW] Customer Alternate Phone & Address Lack Stricter Format Validation

- **Evidence**: `alternatePhone` is validated only as optional string without phone regex format constraints.
- **Recommendation**: Apply uniform phone regex schema in Zod contract.
- **Must Fix Before M6**: NO.

---

## 8. Transaction Integrity Assessment

### Counter Sale Execution Flow

| Step | Operation                              | In DB Transaction? | Isolation / Locking                                   |
| ---- | -------------------------------------- | ------------------ | ----------------------------------------------------- |
| 1    | Validate authorization & branch scope  | Pre-tx             | Controller checks `user.branchId`                     |
| 2    | Resolve catalog variants & prices      | Pre-tx             | Authoritative product catalog lookup                  |
| 3    | Lock Customer record                   | **YES**            | `findByIdForUpdate` (`SELECT ... FOR UPDATE`)         |
| 4    | Sort Variant IDs lexicographically     | **YES**            | Deadlock prevention across multi-line sales           |
| 5    | Lock Warehouse stock balances          | **YES**            | `findManyByBranchAndVariantsForUpdate` (`FOR UPDATE`) |
| 6    | Validate warehouse stock sufficiency   | **YES**            | Checks `quantityOnHand >= required` under lock        |
| 7    | Generate Sale Number                   | **YES**            | In transaction (flawed count logic, see Critical #1)  |
| 8    | Validate & apply credit debt           | **YES**            | Enforces `creditLimit` under customer lock            |
| 9    | Deduct warehouse stock balance         | **YES**            | `balance.applyDelta(-qty)` with atomic upsert         |
| 10   | Insert inventory movement record       | **YES**            | `SALE_COUNTER`, delta `-qty`, linked to sale ID       |
| 11   | Insert sale header and lines           | **YES**            | `salesTable` & `saleItemsTable` inserted via `tx`     |
| 12   | Record payment receipt (if `paid > 0`) | **YES**            | `paymentsTable` inserted via `tx`                     |

**Integrity Verdict**: **ATOMIC**. If any error occurs at any point (including payment insertion, inventory movement failure, or stock check failure), PostgreSQL rolls back all mutations. No orphan records or partial balances are created.

---

### Driver / Vehicle Sale Execution Flow

| Step | Operation                              | In DB Transaction? | Isolation / Locking                                              |
| ---- | -------------------------------------- | ------------------ | ---------------------------------------------------------------- |
| 1    | Resolve & validate driver              | Pre-tx             | Missing check if driver matches authenticated user (Critical #2) |
| 2    | Resolve & validate vehicle             | Pre-tx             | Missing check if vehicle assigned to driver (Critical #2)        |
| 3    | Resolve catalog variants & prices      | Pre-tx             | Authoritative product catalog lookup                             |
| 4    | Lock Customer record                   | **YES**            | `findByIdForUpdate` (`SELECT ... FOR UPDATE`)                    |
| 5    | Sort Variant IDs lexicographically     | **YES**            | Deadlock prevention across multi-line sales                      |
| 6    | Lock Vehicle stock balances            | **YES**            | `findManyByVehicleAndVariantsForUpdate` (`FOR UPDATE`)           |
| 7    | Validate mobile stock sufficiency      | **YES**            | Checks `quantityOnHand >= required` under lock                   |
| 8    | Generate Sale Number                   | **YES**            | In transaction (flawed count logic, see Critical #1)             |
| 9    | Validate & apply credit debt           | **YES**            | Enforces `creditLimit` under customer lock                       |
| 10   | Deduct vehicle stock balance           | **YES**            | `balance.applyDelta(-qty)` with atomic upsert                    |
| 11   | Insert inventory movement record       | **YES**            | `SALE_VEHICLE`, delta `-qty`, linked to vehicle ID               |
| 12   | Insert sale header and lines           | **YES**            | `salesTable` & `saleItemsTable` inserted via `tx`                |
| 13   | Record payment receipt (if `paid > 0`) | **YES**            | `paymentsTable` inserted via `tx`                                |

**Integrity Verdict**: **ATOMIC**. Transactional rollback behavior is strictly enforced. However, business authorization checks are bypassed when optional parameters are sent from client.

---

## 9. Concurrency Assessment

1. **Inventory Race Safety**:
   - Both warehouse and vehicle balances are locked using `.for("update")` on the exact `(branchId, variantId)` / `(vehicleId, variantId)` tuples inside the transaction.
   - Variant IDs are lexicographically sorted (`[...variantIds].sort()`) before acquiring locks, preventing deadlocks when concurrent sales touch the same products in differing order.
   - **Result**: **RACE-SAFE**. Two simultaneous requests attempting to purchase the last 20 bottles cannot both succeed; one acquires the lock, decrements balance to 0, commits, and the second unblocks, detects 0 available, and is rejected.
2. **Customer Credit Race Safety**:
   - `findByIdForUpdate` locks the customer row before checking `canExtendCredit(outstanding)`.
   - **Result**: **RACE-SAFE**. If a customer has 1,000 ETB remaining credit limit and two concurrent credit sales of 700 ETB arrive, one acquires lock, increases balance by 700 ETB, and commits. The second unblocks, reads the new balance, detects `balance + 700 > limit`, and throws `BusinessRuleError`. Both cannot succeed.
3. **Payment Race Safety**:
   - Customer balance updates during payment are row-locked.
   - However, when payment references a specific `saleId`, the `sale` row is **NOT** locked with `FOR UPDATE` (High Finding #1).
   - **Result**: **VULNERABLE** to concurrent payment updates against the same sale header.
4. **Document Numbering Race Safety**:
   - `select count() from salesTable where createdAt >= today` does not lock any row or sequence.
   - **Result**: **VULNERABLE**. Concurrent transactions will compute identical sale numbers and trigger database unique constraint crashes.

---

## 10. Idempotency Assessment

- **Sale Retry Safety**: **NONE**. The system lacks `idempotencyKey` support. A client retrying a timed-out request produces a second sale, double inventory deductions, and duplicate credit charges.
- **Payment Retry Safety**: **NONE**. A double-click on payment confirmation creates two payment records and deducts customer credit balance twice.
- **Duplicate Submission Risk**: **HIGH**. Field operations on mobile networks will suffer duplicate transactions without an idempotency key abstraction.

---

## 11. RBAC & Branch Isolation Assessment

### Authorization Matrix

| Operation                 | SUPER_ADMIN          | BRANCH_ADMIN              | DRIVER         | FINANCE        | Security Notes                                                                            |
| ------------------------- | -------------------- | ------------------------- | -------------- | -------------- | ----------------------------------------------------------------------------------------- |
| **Create Customer**       | Allowed (Any branch) | Allowed (Own branch only) | Rejected (403) | Rejected (403) | Branch isolation enforced in controller.                                                  |
| **Update Customer**       | Allowed (Any branch) | Allowed (Any branch)*     | Rejected (403) | Rejected (403) | *Branch check missing on update; branch admin can edit other branch customer if ID known. |
| **List Customers**        | All branches         | Own branch                | Own branch     | Own branch     | Branch query filter enforced.                                                             |
| **Process Counter Sale**  | Allowed (Any branch) | Allowed (Own branch only) | Rejected (403) | Rejected (403) | Controller enforces `branchId === user.branchId`.                                         |
| **Process Route Sale**    | Allowed              | Allowed                   | Allowed        | Rejected (403) | **VULNERABLE**: Driver can supply another driver's ID or another vehicle's ID.            |
| **Record Payment**        | Allowed              | Allowed                   | Allowed        | Allowed        | Drivers can record payments for cash collections on route.                                |
| **List Sales / Receipts** | All branches         | Own branch                | Own branch     | Own branch     | Scoped by branch in controller.                                                           |

---

## 12. Database Integrity Assessment

### Schema Constraint Verification

| Table        | Constraint                    | Present? | Status / Notes                                                  |
| ------------ | ----------------------------- | -------- | --------------------------------------------------------------- |
| `customers`  | `id` PRIMARY KEY              | YES      | UUID defaultRandom()                                            |
| `customers`  | `branch_id` FOREIGN KEY       | YES      | `references(branches.id, onDelete: "restrict")`                 |
| `customers`  | `credit_limit` >= 0           | NO       | Enforced in domain entity, not as DB CHECK constraint           |
| `customers`  | `current_credit_balance` >= 0 | NO       | Enforced in domain entity, not as DB CHECK constraint           |
| `customers`  | `(branch_id, phone)` UNIQUE   | NO       | Missing; concurrent duplicate phones possible                   |
| `sales`      | `sale_number` UNIQUE          | YES      | Enforced by unique constraint `sales_sale_number_unique`        |
| `sales`      | `branch_id` FOREIGN KEY       | YES      | `references(branches.id, onDelete: "restrict")`                 |
| `sales`      | `vehicle_id` FOREIGN KEY      | YES      | `references(vehicles.id, onDelete: "restrict")`                 |
| `sales`      | `driver_id` FOREIGN KEY       | YES      | `references(drivers.id, onDelete: "restrict")`                  |
| `sales`      | `customer_id` FOREIGN KEY     | YES      | `references(customers.id, onDelete: "restrict")`                |
| `sale_items` | `sale_id` FOREIGN KEY         | YES      | `references(sales.id, onDelete: "restrict")`                    |
| `sale_items` | `variant_id` FOREIGN KEY      | YES      | `references(productVariants.id, onDelete: "restrict")`          |
| `payments`   | `payment_number` UNIQUE       | YES      | Enforced by unique constraint `payments_payment_number_unique`  |
| `payments`   | `sale_id` FOREIGN KEY         | YES      | `references(sales.id, onDelete: "restrict")`                    |
| `payments`   | `customer_id` FOREIGN KEY     | YES      | `references(customers.id, onDelete: "restrict")`                |
| `payments`   | `amount` > 0                  | NO       | Enforced in domain entity and use case, not DB CHECK constraint |

---

## 13. Test Coverage Assessment

### Test Suite Statistics

- **Total Test Files**: 24
- **Total Passing Tests**: 476
- **Sales Module Test Files**:
  - `apps/api/tests/sales-contracts.test.ts` (12 tests)
  - `apps/api/tests/sales-domain.test.ts` (13 tests)
  - `apps/api/tests/sales-infrastructure.test.ts` (12 tests)
  - `apps/api/tests/sales-presentation.test.ts` (13 tests)
  - `apps/api/tests/sales-use-cases.test.ts` (10 tests)
  - **Total Sales Tests**: 60

### Critical Gaps in Test Coverage

1. **No Database Concurrency / Race Tests**: Tests use mock transactions or serialized test databases; no test fires concurrent sales against low stock or concurrent credit limits.
2. **No Multi-Day Document Numbering Test**: Existing tests generate a document within the same mock context and do not test sequence behavior across midnight or across multiple branches.
3. **No Driver Vehicle Impersonation Test**: Existing route sales tests pass valid driver and vehicle mocks, never testing rejection when a driver submits an unassigned `vehicleId`.
4. **No Idempotency / Retry Test**: No tests exist for duplicate request handling.

---

## 14. Required Failure Scenarios Evaluation

| Scenario                                                                                     | Expected Behavior                                     | Actual Behavior in Implementation                                                                                                    | Result      |
| -------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ----------- |
| **Scenario A**: Warehouse has 10 bottles; sale requests 15.                                  | Transaction rejected; stock remains 10.               | Throws `BusinessRuleError("Insufficient warehouse stock")`; rolls back. Stock remains 10.                                            | **PASS**    |
| **Scenario B**: Warehouse has 10 bottles; two simultaneous sales request 8 each.             | Only one succeeds; other rejected; stock remains 2.   | First acquires `FOR UPDATE` lock, decrements to 2, commits. Second unblocks, sees 2 < 8, rolls back. Stock remains 2.                | **PASS**    |
| **Scenario C**: Vehicle has 20 bottles; sale requests 10; DB fails during movement insert.   | Vehicle remains at 20; sale not committed.            | `tx` aborts; balance decrement, sale, and movement roll back atomically. Vehicle remains 20.                                         | **PASS**    |
| **Scenario D**: Credit limit = 10,000; balance = 9,000; two simultaneous 2,000 credit sales. | Only one succeeds (or both rejected if neither fits). | Customer locked `FOR UPDATE`. First checks 9,000 + 2,000 = 11,000 > 10,000 -> Rejects. Second also rejects. Neither overdraws limit. | **PASS**    |
| **Scenario E**: Sale succeeds but HTTP response lost; client retries request.                | Exactly one sale created; no double deduction.        | **FAILS**: Server processes retry as a brand new sale, deducts stock again, and charges credit again.                                | **FAIL**    |
| **Scenario F**: Customer payment is submitted twice.                                         | Exactly one payment applied.                          | **FAILS**: Two payments recorded; customer credit decreased twice.                                                                   | **FAIL**    |
| **Scenario G**: Branch A user changes `branchId` in request to Branch B.                     | Request rejected.                                     | Rejected on counter sales (`AuthorizationError`). **Accepted on route sales** if foreign `vehicleId` provided.                       | **PARTIAL** |
| **Scenario H**: Driver changes `vehicleId` to another vehicle.                               | Request rejected.                                     | **FAILS**: Use case accepts `input.vehicleId` without checking driver vehicle assignment.                                            | **FAIL**    |
| **Scenario I**: Product `unitPrice` changes after historical sale.                           | Historical sale amount remains unchanged.             | `unit_price` and `subtotal` are stored on `sale_items`; historical financial amounts remain intact.                                  | **PASS**    |
| **Scenario J**: Product `unitsPerCrate` changes after historical sale.                       | Historical sale crate breakdown remains correct.      | `sale_items` stores base units. DTO recalculates crates using live catalog, causing crate display to diverge.                        | **PARTIAL** |

---

## 15. Build & Quality Verification

All quality gates were verified directly on the Linux environment:

| Verification Task            | Exact Command Executed | Result                | Output Details                                                             |
| ---------------------------- | ---------------------- | --------------------- | -------------------------------------------------------------------------- |
| **Unit & Integration Tests** | `pnpm test`            | **0 errors (Exit 0)** | 24 test files passed; 476 tests passed in 31.88s.                          |
| **TypeScript Compilation**   | `pnpm typecheck`       | **0 errors (Exit 0)** | All 7 packages typechecked cleanly with `tsc --noEmit` in 15.56s.          |
| **Code Linting**             | `pnpm lint`            | **0 errors (Exit 0)** | 0 warnings or errors across Next.js and API ESLint in 5.465s.              |
| **Production Build**         | `pnpm build`           | **0 errors (Exit 0)** | All 7 packages compiled in 42.853s (API, Contracts, Config, Web, Website). |

---

## 16. Required Fixes Before Milestone 6

Before authorizing Milestone 6 (Purchase Orders, Supplier Deliveries & Inter-Branch Transfers), the following remediations are required:

1. [ ] **Fix Document Numbering Generation**:
   - Embed date stamp in prefix (`SAL-${cleanBranch}-${YYYYMMDD}-${seq}`) or use atomic branch sequences in PostgreSQL to prevent Day 2 collisions.
   - Filter count queries by `branchId`.
2. [ ] **Enforce Driver & Vehicle Assignment Authorization**:
   - In `process-route-sale.use-case.ts`, authoritatively resolve the driver from `soldByUserId` when caller is `DRIVER`.
   - Disallow specifying an unassigned `vehicleId`; verify `vehicle.id === driver.assignedVehicleId` and `vehicle.branchId === driver.branchId`.
3. [ ] **Implement Idempotency Key Infrastructure**:
   - Add `idempotencyKey` to `CreateCounterSaleInputSchema`, `CreateRouteSaleInputSchema`, and `CreatePaymentInputSchema`.
   - Store `idempotency_key` with a unique index in `sales` and `payments` tables.
4. [ ] **Enforce Customer Branch Isolation in Sales**:
   - In `process-counter-sale.use-case.ts` and `process-route-sale.use-case.ts`, assert `customer.branchId === branch.id`.
5. [ ] **Lock Sale Header during Payment Application**:
   - Add `saleRepo.findByIdForUpdate(id, tx)` using `.for("update")` in `record-payment.use-case.ts`.
6. [ ] **Restrict Price Overrides in Sales**:
   - Disallow arbitrary `unitPrice` inputs unless caller possesses explicit supervisor or admin privileges.

---

## 17. Deferred Improvements

The following items are important for long-term health and reporting but do not block starting Milestone 6:

1. **Product Snapshot Columns on `sale_items`**:
   - Add snapshot columns for `sku`, `product_name`, `variant_name`, and `units_per_crate` so historical receipts never depend on catalog stability.
2. **Customer Prepayment Balance Ledger**:
   - Model negative balances as customer deposits/prepayments rather than clamping to zero.
3. **Database Composite Unique Index on `(branch_id, phone)`**:
   - Add unique index to prevent concurrent duplicate customer creation at the SQL level.
4. **Sale Reversal / Credit Note Compensating Transactions**:
   - Formalize return and refund workflows for counter and route sales.

---

## 18. Final Verdict

### **PASS WITH REQUIRED FIXES**

Milestone 5 has successfully implemented the core multi-channel sales architecture, inventory movements, customer credit limits, and two-phase database locking. However, due to the **critical document numbering collision flaw (Day 2 crash)**, **driver vehicle spoofing IDOR**, and **lack of idempotency against duplicate mobile submissions**, Milestone 6 must **NOT** be initiated until the 6 items in Section 16 are remediated and verified.

---

Milestone 5 Independent Audit completed. No code changes were made. Awaiting authorization for remediation or Milestone 6.
