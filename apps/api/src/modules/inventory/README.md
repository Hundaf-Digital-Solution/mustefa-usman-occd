# Inventory Module Boundary

## Ownership

Branch warehouse inventory balances, vehicle loaded stock balances, and the immutable append-only stock movement log.

## Hexagonal Architecture Layers

- `domain/`: WarehouseStock entity, VehicleStock entity, StockMovement entity, StockMovementType, StockCalculationRules.
- `application/`: LoadVehicleStockUseCase, RecordStockMovementUseCase, AdjustStockUseCase, InventoryRepositoryPort, InventoryReadPort.
- `infrastructure/`: DrizzleInventoryRepository, DrizzleMovementRepository, DrizzleInventoryReadAdapter.
- `presentation/`: InventoryController, InventoryRoutes, InventorySchemas.

## Architectural Boundaries & Invariants

Owns all stock balances and movement records. Crucial rule: Stock quantities must be auditable via movement logs. Exposes InventoryReadPort and StockMutationPort to Sales and Reconciliation.
