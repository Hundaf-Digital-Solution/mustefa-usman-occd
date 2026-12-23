# Milestone 4 — Vehicle Fleet & Mobile Inventory Loading

## Slice 5 Verification Report: Application Use Cases & Two-Phase Transaction Workflows

**Date:** 2026-09-09  
**Status:** APPROVED & VERIFIED  
**Component:** `apps/api/src/modules/fleet/application/use-cases/`

---

### 1. Overview & Objectives

Slice 5 delivers the application orchestration layer for Fleet and Mobile Inventory Loading. All business logic strictly enforces:

1. **Deadlock-Free Two-Phase Locking:** Variant IDs are sorted lexicographically (`[...variants].sort()`) before obtaining row-level pessimistic locks (`FOR UPDATE`).
   - Loading Transaction: Warehouse balances locked first, Vehicle balances locked second.
   - Return Transaction: Vehicle balances locked first, Warehouse balances locked second.
2. **Integer Base Units & Dynamic Crate Breakdown:** Quantities are debited/credited strictly as integer base units (bottles/cans). Crate and loose units are dynamic projections using catalog metadata from `ProductReadPort`.
3. **Multi-Tenant Branch Isolation:** Vehicle fleet codes and license plates are unique within their respective scopes; driver assignment is strictly confined within the same branch.
4. **Active Mobile Stock Protection:** A driver cannot be unassigned if their assigned vehicle holds non-zero mobile stock on hand.
5. **Reconciliation & Breakage Handling:** Vehicle evening returns segregate saleable stock (credited to warehouse inventory) from damaged breakage (written off via `RETURN_DAMAGE` movements without warehouse credit).

---

### 2. Delivered Application Use Cases

| Use Case                      | Description                             | Security & Business Rules                                                                     |
| ----------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------- |
| `RegisterVehicleUseCase`      | Registers new fleet vehicles            | Uniqueness checks for `code` and `plateNumber`, branch validation                             |
| `UpdateVehicleUseCase`        | Updates vehicle profile & active status | Uniqueness collision check, prevents deactivating vehicle with active stock                   |
| `GetVehicleUseCase`           | Fetches vehicle by ID                   | Enriched with assigned driver and branch metadata                                             |
| `ListVehiclesUseCase`         | Paginated listing with search & filters | Filter by branch, status, active state; enriched with driver details                          |
| `AssignDriverUseCase`         | 1-to-1 driver vehicle assignment        | Verifies active status, branch match, license expiry; unassigns previous vehicle              |
| `UnassignDriverUseCase`       | Dissolves driver-vehicle pairing        | Prohibits unassignment if vehicle has active mobile inventory on hand                         |
| `ListDriversUseCase`          | Paginated listing of branch drivers     | Filter by branch, assigned status, active state                                               |
| `RecordVehicleLoadingUseCase` | Daily truck loading dispatch manifest   | Capacity validation, two-phase row locking, atomic ledger audit movements                     |
| `RecordVehicleReturnUseCase`  | Evening return reconciliation           | Validates vehicle mobile stock, credits saleable units to warehouse, logs breakage write-offs |
| `ListVehicleBalancesUseCase`  | Mobile stock on-hand balances           | Projects integer base units into `{ crates, looseUnits, displayQuantity }`                    |
| `ListVehicleLoadingsUseCase`  | Queries loading manifests               | Filter by branch, vehicle, driver, date range with enriched metadata                          |
| `ListVehicleReturnsUseCase`   | Queries return manifests                | Filter by branch, vehicle, driver with enriched metadata                                      |

---

### 3. Automated Verification Results

- **Fleet Use Cases Test Suite (`tests/fleet-use-cases.test.ts`):** 18/18 tests passing (100% pass rate).
- **Workspace Test Suite:** 391/391 tests passing across 18 test suites (0 regressions).
- **Monorepo Typecheck:** 7/7 packages clean (`@occd/api`, `@occd/contracts`, `@occd/config`, `@occd/web`, `@occd/website`, `@occd/eslint-config`, `@occd/typescript-config`).
- **Linter:** 0 warnings, 0 errors.
- **Production Build:** Next.js and API TypeScript builds successful.
