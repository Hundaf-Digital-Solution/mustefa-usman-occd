# Milestone 5 — Sales Workflows & Customer Credit Management
## Slice 5: Application Use Cases (`apps/api`) Report

**Project:** Mustefa Usman OCCD Soft Drinks Distribution System  
**Milestone:** Milestone 5 — Sales Workflows & Customer Credit Management  
**Slice:** Slice 5 — Application Use Cases  
**Date:** 2026-09-09  
**Status:** COMPLETED & VERIFIED  
**Author:** Antigravity AI Engineering Pair  

---

### 1. Deliverables Summary

1. **Customer Management Use Cases (`apps/api/src/modules/sales/application/use-cases/`):**
   - `CreateCustomerUseCase`: Branch validation, phone uniqueness within branch, initial credit limit setting.
   - `UpdateCustomerUseCase`: Demographic and credit limit updates with conflict detection.
   - `GetCustomerUseCase`: Single customer lookup by ID.
   - `ListCustomersUseCase`: Paginated listing with branch enrichment.

2. **Core Operational Sales Use Cases:**
   - `ProcessCounterSaleUseCase`:
     - Deducts stock directly from depot warehouse inventory (`inventory_warehouse_balances.applyDelta(-qty)`).
     - Records ledger movement with `SALE_COUNTER`.
     - Validates credit limit extension for unpaid portions (`outstandingAmount > 0`), incrementing `currentCreditBalance`.
     - Generates instant payment receipt if `paidAmount > 0`.
   - `ProcessRouteSaleUseCase`:
     - Dispatches sales directly from mobile truck inventory (`inventory_vehicle_balances.applyDelta(-qty)`).
     - Records ledger movement with `SALE_VEHICLE`.
     - Invariant enforcement: driver active check, vehicle assigned check, vehicle active check, mobile stock availability check.
     - Validates customer credit limit, incrementing `currentCreditBalance`.
     - Generates instant payment receipt if `paidAmount > 0`.

3. **Settlement & Ledger Use Cases:**
   - `RecordPaymentUseCase`:
     - Records customer debt repayment receipt (`PAY-{branchCode}-{seq}`).
     - Decrements customer's `currentCreditBalance`.
     - Updates linked `sale` outstanding balance and payment status (`PAID`, `PARTIAL`) if `saleId` provided.
   - `GetSaleUseCase`: Full transaction detail retrieval with line items and dynamic crate formatting.
   - `ListSalesUseCase`: Multidimensional sales query.
   - `ListPaymentsUseCase`: Payment receipt query.

---

### 2. Automated Test Verification

- Test suite: `apps/api/tests/sales-use-cases.test.ts`
- Target: Live PostgreSQL 16
- Result: **14 / 14 tests passed (100%)**
