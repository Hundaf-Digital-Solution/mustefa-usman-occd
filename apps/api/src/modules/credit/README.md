# Credit Accounts Module Boundary

## Ownership

Customer credit limits, current outstanding balances, credit ledger entries, payment settlements against credit accounts.

## Hexagonal Architecture Layers

- `domain/`: CreditAccount entity, CreditLedgerEntry entity, CreditLimitRule, OverdueCalculationRule.
- `application/`: CreateCreditEntryUseCase, SettleCreditPaymentUseCase, GetCustomerCreditBalanceUseCase, CreditRepositoryPort, CreditReadPort.
- `infrastructure/`: DrizzleCreditRepository, DrizzleCreditReadAdapter.
- `presentation/`: CreditController, CreditRoutes, CreditSchemas.

## Architectural Boundaries & Invariants

Owns credit accounts and credit ledger. Receives credit entries from Sales. Updates outstanding balances upon customer payment settlement.
