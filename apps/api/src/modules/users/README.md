# Users Module Boundary

## Ownership

User identity, profile details (full name, phone, email, branch association, active/suspended status).

## Hexagonal Architecture Layers

- `domain/`: User entity, Email & Phone value objects, user status invariant rules.
- `application/`: CreateUserUseCase, UpdateUserProfileUseCase, AssignBranchUseCase, UserRepositoryPort, UserQueryPort.
- `infrastructure/`: DrizzleUserRepository, DrizzleUserQueryService.
- `presentation/`: UsersController, UsersRoutes, UsersSchemas.

## Architectural Boundaries & Invariants

Owns the users table. Exposes UserQueryPort to other modules needing user details. Does not mutate auth tokens or manage roles directly.
