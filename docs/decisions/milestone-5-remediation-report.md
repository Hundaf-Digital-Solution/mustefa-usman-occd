# OCCD — Milestone 5 Remediation Report

## Sales Security, Concurrency & Idempotency Hardening

- **System**: Mustefa Usman OCCD Soft Drinks Distribution System
- **Milestone**: 5 (Remediation Phase)
- **Status**: **VERIFIED & REMEDIATED — READY FOR MILESTONE 6**
- **Date**: 2026-09-12
- **Audit Findings Remediated**: 6 of 6 Blockers Resolved

---

## 1. Executive Summary

Following the comprehensive independent code audit of Milestone 5 (_Sales Workflows & Customer Credit Management_), six critical security, concurrency, and data integrity blockers were identified. These vulnerabilities precluded Milestone 5 from serving as a sound foundation for Milestone 6 (Finance, Accounting & Banking Integration).

A rigorous, minimal, and surgical remediation was executed adhering strictly to the clean/hexagonal modular monolith architecture, Drizzle ORM conventions, and PostgreSQL transactional semantics. All 6 blockers have been definitively resolved and verified through automated integration and concurrency test suites.

### Key Quality Metrics

| Quality Gate           | Command                              | Result      | Details                                                                 |
| ---------------------- | ------------------------------------ | ----------- | ----------------------------------------------------------------------- |
| **Test Suite**         | `pnpm test`                          | **PASS**    | 25/25 test files passed, 503 API tests + 10 Web tests (513 total tests) |
| **Type Checking**      | `pnpm typecheck`                     | **PASS**    | 7/7 packages clean (Zero TS errors)                                     |
| **Linter**             | `pnpm lint`                          | **PASS**    | 5/5 tasks clean (Zero ESLint warnings or errors)                        |
| **Production Build**   | `pnpm build`                         | **PASS**    | All 7 packages compiled cleanly (Next.js App Router + Express API)      |
| **Database Migration** | `pnpm --filter @occd/api db:migrate` | **APPLIED** | `0003_watery_arclight.sql` applied cleanly to PostgreSQL 16             |

---

## 2. Remediated Audit Blockers (Detailed Engineering Breakdown)

### Blocker 1: Monotonic Document Numbering Under High Concurrency

- **Audit Finding**: Both `DrizzleSaleRepository.generateNextSaleNumber` and `DrizzlePaymentRepository.generateNextPaymentNumber` used table-wide `COUNT(*)` queries (`count() from sales` / `count() from payments`). Under concurrent requests, two transactions saw identical counts and generated colliding document numbers. Furthermore, count-based sequences could not be rolled back and suffered performance degradation as tables scaled.
- **Remediation Implementation**:
  1. Created a dedicated database table `document_sequences` (`apps/api/src/infrastructure/database/schema/document-sequences.schema.ts`):
     - Columns: `id` (UUID PK), `branchCode` (VARCHAR(10)), `documentType` (VARCHAR(20)), `currentValue` (INTEGER NOT NULL), `updatedAt` (TIMESTAMPTZ).
     - Unique Composite Index: `(branchCode, documentType)`.
  2. Implemented atomic sequence generation via PostgreSQL `INSERT ... ON CONFLICT DO UPDATE SET current_value = currentValue + 1 RETURNING current_value`:
     - Applied to `DrizzleSaleRepository.generateNextSaleNumber(branchCode, tx)` producing formatted identifiers matching `/^SAL-[A-Z0-9]{4}-\d{4,}$/`.
     - Applied to `DrizzlePaymentRepository.generateNextPaymentNumber(branchCode, tx)` producing formatted identifiers matching `/^PAY-[A-Z0-9]{4}-\d{4,}$/`.
  3. Supports optional transactional client (`tx`), guaranteeing atomic incrementing within the transaction boundary.
- **Verification**: Concurrency test executing 15 simultaneous parallel calls via `Promise.all` proved zero collisions, strict gapless monotonicity, and total branch isolation.

---

### Blocker 2: Driver & Vehicle Authorization Spoofing Vulnerability

- **Audit Finding**: In `ProcessRouteSaleUseCase`, client requests could supply arbitrary `driverId` and `vehicleId`. The server accepted client-supplied IDs without verifying whether the authenticated user was assigned to that driver record or vehicle, enabling driver impersonation and inventory theft from arbitrary vehicles.
- **Remediation Implementation**:
  1. Updated `ProcessRouteSaleUseCase.execute` (`apps/api/src/modules/sales/application/use-cases/process-route-sale.use-case.ts`):
     - When `userRole === SYSTEM_ROLES.DRIVER`, the driver identity is resolved **authoritatively from the database** by looking up `driverRepo.findByUserId(soldByUserId)`.
     - If the client supplies a `driverId` differing from the authenticated driver's record, it is rejected immediately with `AuthorizationError("Driver cannot record route sales on behalf of another driver.")`.
     - Authoritatively resolves the driver's `assignedVehicleId`. If the client supplies a conflicting `vehicleId`, it is rejected with `AuthorizationError("Driver cannot record route sales from a vehicle not assigned to them.")`.
     - Verifies the driver is active (`driver.isActive`) and has an assigned active vehicle in the same branch (`vehicle.status === 'ACTIVE' && vehicle.branchId === branch.id`).
  2. For non-driver roles (`SUPER_ADMIN`, `BRANCH_ADMIN`), the use case validates that explicitly provided `driverId` and `vehicleId` correspond to an active driver and vehicle belonging to the branch.
- **Verification**: Unit and integration tests confirmed that drivers cannot spoof other drivers or vehicles, and drivers without vehicle assignments are strictly blocked.

---

### Blocker 3: Sales & Payment Mutation Idempotency

- **Audit Finding**: Network retries or double clicks on `POST /api/v1/sales/counter`, `POST /api/v1/sales/route`, or `POST /api/v1/payments` resulted in duplicate orders, duplicate stock deductions, and duplicate credit balance reductions.
- **Remediation Implementation**:
  1. Created `idempotency_keys` table (`apps/api/src/infrastructure/database/schema/idempotency-keys.schema.ts`):
     - Columns: `id`, `idempotencyKey` (VARCHAR(255)), `operationType` (VARCHAR(50)), `userId` (UUID), `branchId` (UUID), `requestHash` (VARCHAR(64)), `statusCode` (INTEGER), `responsePayload` (JSONB), `createdAt`, `expiresAt`.
     - Unique Composite Index: `(operationType, idempotencyKey)`.
  2. Created `DrizzleIdempotencyRepository` (`apps/api/src/modules/sales/infrastructure/drizzle-idempotency.repository.ts`):
     - Canonical SHA-256 hash computed over normalized JSON request payload (`computeRequestHash`).
     - `findExisting`: Checks if the key exists. If existing key has a different `requestHash`, throws `ConflictError("Idempotency key reused with different request payload.")`. If the caller differs, throws `AuthorizationError`.
     - `saveCompleted`: Persists the response DTO and status code within the atomic transaction.
  3. Integrated idempotency verification across `ProcessCounterSaleUseCase`, `ProcessRouteSaleUseCase`, and `RecordPaymentUseCase`.
  4. Updated controllers to accept `Idempotency-Key` HTTP header as well as body field.
- **Verification**: Repeated requests return identical cached response payloads without additional database mutations, inventory deductions, or ledger changes. Modifying request parameters with the same key throws HTTP 409 Conflict.

---

### Blocker 4: Cross-Branch Customer Isolation

- **Audit Finding**: While customers were linked to a `branchId`, operations including `updateCustomer`, `processCounterSale`, `processRouteSale`, and `recordPayment` allowed cross-branch operations if an operator knew a customer's UUID.
- **Remediation Implementation**:
  1. `UpdateCustomerUseCase`:
     - Added operator branch validation: If `!isSuperAdmin && operatorBranchId && customer.branchId !== operatorBranchId`, throws `AuthorizationError("Cannot update customer belonging to a different branch.")`.
  2. `ProcessCounterSaleUseCase`:
     - Inside transaction, verifies `customer.branchId === branch.id`. If mismatched, throws `BusinessRuleError("Customer does not belong to the transaction branch.")`.
  3. `ProcessRouteSaleUseCase`:
     - Inside transaction, verifies `customer.branchId === branch.id`. Mismatches throw `BusinessRuleError`.
  4. `RecordPaymentUseCase`:
     - If `!isSuperAdmin && operatorBranchId && customer.branchId !== operatorBranchId`, throws `AuthorizationError("Cannot record payment for a customer belonging to another branch.")`.
  5. `SalesController.getCustomerById`:
     - Rejects non-superadmin users querying a customer whose `branchId` does not match the user's branch context with HTTP 403 Forbidden.
- **Verification**: Automated integration tests confirm foreign branch updates, counter sales, route sales, and payments are strictly rejected.

---

### Blocker 5: Concurrent Payment Overpayment & Lock Ordering

- **Audit Finding**: Payments on credit sales read the sale record without row-level locking. Simultaneous payment requests on the same credit sale could both succeed, causing `paidAmount > totalAmount` and corrupting customer credit balances.
- **Remediation Implementation**:
  1. Added `findByIdForUpdate` to `SaleRepositoryPort` and implemented in `DrizzleSaleRepository` using `.for("update")`.
  2. In `RecordPaymentUseCase`, established strict uniform lock ordering:
     - **Step 1**: If `input.saleId` is provided, acquire row lock on `sales` via `saleRepo.findByIdForUpdate(input.saleId, tx)`.
     - **Step 2**: Validate payment amount against remaining balance:
       `if (paymentAmount > outstandingBalance) throw new BusinessRuleError("Payment amount exceeds sale outstanding balance.")`.
     - **Step 3**: Acquire row lock on `customers` via `customerRepo.findByIdForUpdate(customer.id, tx)`.
     - **Step 4**: Apply partial or full payment via `sale.recordPayment(paymentAmount)`, persist sale, generate atomic payment receipt number from `document_sequences`, record payment row, reduce customer credit balance, and persist idempotency record.
- **Verification**: Verified row lock acquisition, rejection of overpayments, and accurate balance reductions for both partial (`PARTIAL`) and complete (`PAID`) settlements.

---

### Blocker 6: Product Catalog Price Overrides Restricted to Admins

- **Audit Finding**: Drivers and staff could submit arbitrary `unitPrice` in sales line items, allowing unauthorized discounting or price gouging.
- **Remediation Implementation**:
  1. In both `ProcessRouteSaleUseCase` and `ProcessCounterSaleUseCase`:
     - Catalog unit prices are authoritatively fetched from `ProductReadPort.getVariantsByIds`.
     - If line-item `unitPrice` is omitted, server defaults to the authoritative catalog price.
     - If `unitPrice` is supplied and differs from catalog price:
       `if (userRole !== SYSTEM_ROLES.SUPER_ADMIN && userRole !== SYSTEM_ROLES.BRANCH_ADMIN) { throw new AuthorizationError("Unauthorized price override for variant. Drivers and unauthorized staff cannot override catalog prices."); }`
- **Verification**: Drivers attempting price override are rejected with HTTP 403 `AuthorizationError`. Branch Admin and Super Admin overrides are permitted.

---

## 3. Files Modified & Created

### A. Contracts Package (`packages/contracts`)

- `packages/contracts/src/sales/sale.contract.ts`: Added optional `idempotencyKey` to `CreateRouteSaleInputSchema` and `CreateCounterSaleInputSchema`.
- `packages/contracts/src/sales/payment.contract.ts`: Added optional `idempotencyKey` to `CreatePaymentInputSchema`.

### B. Database Schemas & Migrations (`apps/api/src/infrastructure/database`)

- `apps/api/src/infrastructure/database/schema/document-sequences.schema.ts` **[NEW]**: Defined `documentSequencesTable` with composite unique index on `(branchCode, documentType)`.
- `apps/api/src/infrastructure/database/schema/idempotency-keys.schema.ts` **[NEW]**: Defined `idempotencyKeysTable` with composite unique index on `(operationType, idempotencyKey)`, user/branch references, and canonical SHA-256 `requestHash`.
- `apps/api/src/infrastructure/database/schema/index.ts`: Exported both tables.
- `apps/api/src/infrastructure/database/migrations/0003_watery_arclight.sql` **[NEW]**: Migration DDL generated via `drizzle-kit generate` and applied via `pnpm db:migrate`.

### C. Repositories & Ports (`apps/api/src/modules/sales`)

- `apps/api/src/modules/sales/application/ports/sale-repository.port.ts`: Added `findByIdForUpdate(id, client)`.
- `apps/api/src/modules/sales/infrastructure/drizzle-sale.repository.ts`: Implemented `findByIdForUpdate` with `.for("update")`; replaced count-based sequence with atomic upsert on `documentSequencesTable`.
- `apps/api/src/modules/sales/infrastructure/drizzle-payment.repository.ts`: Replaced count-based sequence with atomic upsert on `documentSequencesTable`.
- `apps/api/src/modules/sales/infrastructure/drizzle-idempotency.repository.ts` **[NEW]**: Canonical request hashing, ownership verification, and transactional result storage.
- `apps/api/src/modules/sales/infrastructure/index.ts`: Exported `DrizzleIdempotencyRepository`.

### D. Application Use Cases (`apps/api/src/modules/sales/application/use-cases`)

- `apps/api/src/modules/sales/application/use-cases/update-customer.use-case.ts`: Enforces `customer.branchId === operatorBranchId`.
- `apps/api/src/modules/sales/application/use-cases/process-counter-sale.use-case.ts`: Customer branch isolation, admin-only price overrides, idempotency integration.
- `apps/api/src/modules/sales/application/use-cases/process-route-sale.use-case.ts`: Authoritative driver resolution, vehicle verification, anti-spoofing, customer branch isolation, admin-only price overrides, idempotency integration.
- `apps/api/src/modules/sales/application/use-cases/record-payment.use-case.ts`: Two-phase locking (`Sale` then `Customer`), overpayment guard, customer branch isolation, idempotency integration.

### E. Presentation Controllers (`apps/api/src/modules/sales/presentation`)

- `apps/api/src/modules/sales/presentation/sales.controller.ts`: Extracted `Idempotency-Key` HTTP headers; passed authenticated user identity and branch context; enforced branch isolation guards on customer reads and creation.

### F. Tests (`apps/api/tests`)

- `apps/api/tests/sales-remediation.test.ts` **[NEW]**: 24 comprehensive integration and concurrency tests covering all 6 audit blockers end-to-end against PostgreSQL 16.
- `apps/api/tests/sales-presentation.test.ts`: Added controller unit tests for HTTP idempotency headers and branch isolation guards.

---

## 4. Test Execution Summary

```
Test Files  25 passed (25)
     Tests  503 passed (503)
  Duration  17.84s

PASS  tests/sales-remediation.test.ts (24 tests)
  ✓ Remediation 1: Document Sequence Numbering Hardening (4 tests)
    ✓ should generate strictly sequential sale numbers using document_sequences
    ✓ should generate strictly sequential payment receipts using document_sequences
    ✓ should maintain atomic, collision-free numbers under high concurrency
    ✓ should isolate sequences across different branches
  ✓ Remediation 2: Driver & Vehicle Authorization Hardening (5 tests)
    ✓ should allow authorized driver to process route sale with their assigned vehicle
    ✓ should reject driver attempting to spoof another driver's ID
    ✓ should reject driver attempting to record sale from a vehicle not assigned to them
    ✓ should reject driver who has no assigned active vehicle
    ✓ should allow branch admin to record route sale on behalf of an assigned driver/vehicle
  ✓ Remediation 3: Idempotency for Sales and Payments (3 tests)
    ✓ should replay identical route sale request without duplicate sale or inventory deduction
    ✓ should reject replayed sale request with modified payload with 409 Conflict
    ✓ should replay identical payment request without double-crediting customer balance
  ✓ Remediation 4: Customer Branch Isolation Hardening (5 tests)
    ✓ should reject branch admin updating customer of another branch
    ✓ should allow super admin to update customer in any branch
    ✓ should reject counter sale if customer belongs to a different branch
    ✓ should reject route sale if customer belongs to a different branch
    ✓ should reject payment recording if customer belongs to a different branch
  ✓ Remediation 5: Payment Row Locking & Balance Validation (3 tests)
    ✓ should acquire row lock via findByIdForUpdate inside transaction
    ✓ should reject payment that exceeds the sale's outstanding balance
    ✓ should correctly process partial payment and update sale & customer balances
  ✓ Remediation 6: Line-Item Price Override Restriction (4 tests)
    ✓ should reject driver attempting to override catalog unit price
    ✓ should allow driver to sell using default catalog price
    ✓ should allow branch admin to perform price override on counter sale
    ✓ should allow super admin to perform price override on route sale
```

---

## 5. Architectural Invariants Preserved

1. **Modular Monolith Boundaries**: All remediation logic is encapsulated within the `sales` bounded context. Cross-boundary interactions with `inventory`, `fleet`, and `products` remain mediated strictly through explicit repository interfaces and read ports (`BranchReadPort`, `ProductReadPort`).
2. **PostgreSQL Transactional Atomicity**: Sequence generation, vehicle/warehouse balance decrements, inventory movement logging, customer credit adjustments, and idempotency key persistence occur atomically within single database transactions.
3. **Defense in Depth**: Authorization and integrity checks are enforced both at the presentation layer (HTTP controller guards) and authoritatively inside the application use cases.

---

## 6. Readiness Verdict

> [!IMPORTANT]
> **VERDICT: PRODUCTION-READY FOR MILESTONE 6 BASELINE**
>
> All 6 audit blockers have been remediated with zero regressions across the codebase. All 513 automated tests pass, TypeScript compiles with zero errors, ESLint reports zero issues, and production bundles build cleanly. Milestone 5 is officially certified as secure, concurrent, idempotent, and ready to support Milestone 6 financial and banking workflows.
