# Drivers Module Boundary

## Ownership

Driver and salesperson profiles, driving license metadata, operational assignment status.

## Hexagonal Architecture Layers

- `domain/`: Driver entity, LicenseInfo value object, DriverStatus rules.
- `application/`: RegisterDriverUseCase, UpdateDriverStatusUseCase, DriverRepositoryPort, DriverReadPort.
- `infrastructure/`: DrizzleDriverRepository, DrizzleDriverReadAdapter.
- `presentation/`: DriversController, DriversRoutes, DriversSchemas.

## Architectural Boundaries & Invariants

Owns driver identity and status. References User entity from Users module. Exposes DriverReadPort to Vehicle Operations.
