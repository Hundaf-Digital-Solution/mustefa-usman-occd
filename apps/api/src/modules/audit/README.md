# Audit Trail Module Boundary

## Ownership

Tamper-resistant immutable audit logs tracking sensitive actions (vehicle loading, price updates, stock adjustments, manual reconciliation overrides).

## Hexagonal Architecture Layers

- `domain/`: AuditLogEntry entity, ActionType enum, AuditContext value object.
- `application/`: RecordAuditEventUseCase, QueryAuditLogUseCase, AuditRepositoryPort.
- `infrastructure/`: DrizzleAuditRepository.
- `presentation/`: AuditController, AuditRoutes, AuditSchemas.

## Architectural Boundaries & Invariants

Append-only immutable record. Never allows update or delete operations on audit records. Accessible by Super Admin.
