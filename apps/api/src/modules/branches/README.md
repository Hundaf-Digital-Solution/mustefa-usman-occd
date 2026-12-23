# Branches Module Boundary

## Ownership

Branch entities (e.g. Bale Robe, Ginir, future branches), warehouse metadata, branch operational configurations.

## Hexagonal Architecture Layers

- `domain/`: Branch entity, Warehouse entity, branch validation rules.
- `application/`: CreateBranchUseCase, UpdateBranchUseCase, ListBranchesUseCase, BranchRepositoryPort, BranchReadPort.
- `infrastructure/`: DrizzleBranchRepository, DrizzleBranchReadAdapter.
- `presentation/`: BranchesController, BranchesRoutes, BranchesSchemas.

## Architectural Boundaries & Invariants

Owns branch records and branch-level configuration. Exposes BranchReadPort. Does not track physical stock balances (owned by Inventory).
