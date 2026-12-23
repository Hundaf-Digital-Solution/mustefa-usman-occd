# Strict Dependency Rules & Hexagonal Architecture

## 1. Architectural Layers

Each business module adheres to the **Hexagonal / Clean Architecture** pattern:

```text
       Presentation Layer (Controllers, Routes, Schemas)
                           ↓
        Application Layer (Use Cases, DTOs, Ports)
                           ↓
             Domain Layer (Entities, Rules)
                           ↑ (implements interfaces)
    Infrastructure Layer (Drizzle Repositories, Database)
```

---

## 2. Layer Definitions and Rules

### A. Domain Layer (`domain/`)

- **Entities & Value Objects:** Represent core business objects with domain validation and invariants (e.g. `Quantity`, `Money`, `Batch`).
- **Domain Rules & Policies:** Pure business calculations (e.g. discrepancy calculation formula, stock subtraction validations).
- **Domain Repository Interfaces:** Repository contracts defining domain persistence needs (e.g. `ProductRepository`).
- **DEPENDENCY RULE:**
  - **Zero external dependencies.**
  - **Zero imports of `express`, `drizzle-orm`, `postgres`, `pg`, or third-party web frameworks.**
  - Domain code is 100% plain TypeScript.

### B. Application Layer (`application/`)

- **Use Cases:** Coordinate domain entities and repository ports to fulfill specific application requirements (e.g. `RecordVehicleSaleUseCase`, `CloseVehicleOperationUseCase`).
- **Data Transfer Objects (DTOs):** Simple plain data structures passed into and out of use cases.
- **Application Ports:** Interfaces for external services or cross-module queries (e.g. `NotificationPort`, `StockCheckPort`).
- **DEPENDENCY RULE:**
  - Can depend on `Domain`.
  - Must NOT depend on `Presentation` or `Infrastructure`.
  - Must NOT import Drizzle or database drivers.

### C. Infrastructure Layer (`infrastructure/`)

- **Repository Implementations:** Concrete implementations of Domain Repository interfaces using Drizzle ORM (e.g. `DrizzleProductRepository`).
- **Database Schema & Mappers:** Drizzle table definitions and bidirectional mappers converting between Drizzle database rows and Domain Entities.
- **External Services:** SMS, email, or third-party gateways.
- **DEPENDENCY RULE:**
  - Implements interfaces defined in Domain and Application layers.
  - Interacts directly with database client and third-party libraries.

### D. Presentation Layer (`presentation/`)

- **Controllers:** Receive HTTP requests, validate inputs with Zod, invoke Application Use Cases, and transform results to HTTP responses.
- **Routes:** Express route definitions wiring endpoints to controllers.
- **HTTP Schemas:** Zod schemas validating request body, query parameters, and route parameters.
- **DEPENDENCY RULE:**
  - Depends only on `Application` use cases and shared DTOs/contracts.
  - **Controllers MUST NOT execute database queries or call Drizzle directly.**
  - **Controllers MUST NOT contain business rules or pricing calculations.**

---

## 3. Enforcement Guidelines

1. **Circular Dependencies:** No circular imports between modules or layers.
2. **Persistence Boundary:** If a domain file imports `@occd/db` or `drizzle-orm`, the code fails architectural review.
3. **Frontend Boundary:** Next.js applications in `apps/web` and `apps/driver` only consume `@occd/contracts` and communicate over HTTP. They never import `apps/api` internal files.
