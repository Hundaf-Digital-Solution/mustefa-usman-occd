# Sales Module Boundary

## Ownership

Sales transactions across both channels (VEHICLE and BRANCH_COUNTER), line items, price snapshots, sales statuses.

## Hexagonal Architecture Layers

- `domain/`: Sale entity, SaleItem entity, SalesChannel (VEHICLE | BRANCH_COUNTER), SalesCalculationRules.
- `application/`: RecordVehicleSaleUseCase, RecordCounterSaleUseCase, GetDailySalesReportUseCase, SalesRepositoryPort, SalesReadPort.
- `infrastructure/`: DrizzleSalesRepository, DrizzleSalesReadAdapter.
- `presentation/`: SalesController, SalesRoutes, SalesSchemas.

## Architectural Boundaries & Invariants

Owns sales headers and line items. Communicates with Inventory via StockMutationPort and Payment via PaymentPort. Does not directly query payment or inventory tables.
