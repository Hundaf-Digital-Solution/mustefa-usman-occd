# Reconciliation & Settlement Module Boundary

## Ownership

Vehicle operation sessions, expected vs actual calculation, return verification, physical cash hand-over, discrepancy detection, close-out sign-off.

## Hexagonal Architecture Layers

- `domain/`: VehicleOperationSession entity, ReconciliationSheet entity, DiscrepancyRules (Stock variance, Cash variance).
- `application/`: CloseVehicleOperationUseCase, CalculateDiscrepancyUseCase, ApproveAdjustmentUseCase, ReconciliationRepositoryPort.
- `infrastructure/`: DrizzleReconciliationRepository, DrizzleReconciliationAdapter.
- `presentation/`: ReconciliationController, ReconciliationRoutes, ReconciliationSchemas.

## Architectural Boundaries & Invariants

Crucial independent module. Consumes SalesReadPort, InventoryReadPort, and PaymentReadPort. Does NOT directly read sales or payment tables. Owns the official close-out settlement records.
