# Payments Module Boundary

## Ownership

Payment transactions, receipts, supported payment methods (CASH, CREDIT, BANK_TRANSFER, MOBILE_TRANSFER), transaction references.

## Hexagonal Architecture Layers

- `domain/`: Payment entity, PaymentMethod enum, Money value object, TransactionReference value object.
- `application/`: ProcessPaymentUseCase, VerifyTransferUseCase, PaymentRepositoryPort, PaymentReadPort.
- `infrastructure/`: DrizzlePaymentRepository, DrizzlePaymentReadAdapter.
- `presentation/`: PaymentsController, PaymentsRoutes, PaymentsSchemas.

## Architectural Boundaries & Invariants

Owns payment records. Interacts with Credit module when payment method is CREDIT. Exposes PaymentReadPort to Reconciliation and Reports.
