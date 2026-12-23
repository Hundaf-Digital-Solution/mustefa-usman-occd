# Vehicles Module Boundary

## Ownership

Vehicle registry, plate numbers, vehicle capacities, operational status, vehicle-to-branch assignments.

## Hexagonal Architecture Layers

- `domain/`: Vehicle entity, Capacity value object, VehicleStatus enum, assignment invariants.
- `application/`: RegisterVehicleUseCase, AssignVehicleBranchUseCase, VehicleRepositoryPort, VehicleReadPort.
- `infrastructure/`: DrizzleVehicleRepository, DrizzleVehicleReadAdapter.
- `presentation/`: VehiclesController, VehiclesRoutes, VehiclesSchemas.

## Architectural Boundaries & Invariants

Owns vehicle asset records. Does not manage the stock inside the vehicle (owned by Inventory) nor daily operational settlements (owned by Reconciliation).
