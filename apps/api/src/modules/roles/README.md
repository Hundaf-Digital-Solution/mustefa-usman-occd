# Roles & Permissions Module Boundary

## Ownership

Role definitions (SUPER_ADMIN, BRANCH_ADMIN, DRIVER, FINANCE), permission matrices, and role assignment authorization policies.

## Hexagonal Architecture Layers

- `domain/`: Role entity, Permission value object, permission evaluation rules.
- `application/`: CheckPermissionUseCase, AssignRoleUseCase, RoleRepositoryPort.
- `infrastructure/`: DrizzleRoleRepository.
- `presentation/`: RolesController, RolesRoutes, RolesSchemas, PermissionGuard middleware.

## Architectural Boundaries & Invariants

Owns role definitions and role-permission mappings. Evaluates authorization claims without mutating user records.
