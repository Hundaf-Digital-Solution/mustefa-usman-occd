# Customers Module Boundary

## Ownership

Customer directory (retail shops, restaurants, hotels, cafes, individual walk-ins), location, contact details, customer classification.

## Hexagonal Architecture Layers

- `domain/`: Customer entity, CustomerType enum, ContactDetails value object.
- `application/`: RegisterCustomerUseCase, UpdateCustomerUseCase, CustomerRepositoryPort, CustomerReadPort.
- `infrastructure/`: DrizzleCustomerRepository, DrizzleCustomerReadAdapter.
- `presentation/`: CustomersController, CustomersRoutes, CustomersSchemas.

## Architectural Boundaries & Invariants

Owns customer registry. Financial credit accounts are owned by the Credit module. Exposes CustomerReadPort to Sales and Credit.
