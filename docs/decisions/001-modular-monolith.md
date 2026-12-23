# ADR 001: Adoption of Modular Monolith Architecture

## Status

Accepted (Refined)

## Context

Mustefa Usman OCCD operates multi-branch soft drink distribution covering warehouse management, vehicle loading, driver field sales, direct branch counter sales, credit accounts, and daily reconciliation.

We evaluated architectural approaches for the applications and system:

1. **Traditional Coupled Monolith (Layered CRUD):** Quick to start, but notoriously prone to "spaghetti code", cross-table joins leaking into controllers, untestable business logic, and broken accounting invariants as new branches are added.
2. **Microservices:** Extreme operational overhead (multiple deployments, network latency, distributed transactions / two-phase commits for stock-loading operations, complex observability), which is disproportionate and hazardous for an initial distribution MVP operating in Ethiopian regional branches.
3. **Modular Monolith with Hexagonal Architecture:** A single deployable backend organized with strict internal boundaries, explicit ports and use cases, domain entities, and decoupled infrastructure layers.

Regarding the frontend applications:

- Maintaining a completely detached Next.js application exclusively for the Driver role created redundant codebases, duplicated configurations, and dual deployment complexity.
- Drivers are a **system user role** whose presentation experience needs to be mobile/tablet touch-optimized, but whose state, authentication, and sessions live inside the main business web portal.
- Conversely, the public company website (`apps/website`) has completely different audiences (public, prospective retail clients, brand presentation), different caching requirements (static/edge generation, SEO), and must be completely decoupled from internal business operations.

## Decision

We decided to adopt:

1. **Modular Monolith with Clean / Hexagonal Architecture** for the backend API (`apps/api`).
2. **Integrated Multi-Role Operational Portal (`apps/web`)** incorporating Super Admin, Branch Admin, Finance, and Driver (`/driver`) interfaces.
3. **Dedicated Public Website (`apps/website`)** for public brand presence, marketing, product catalog preview, and branch locations.

## Consequences

### Positive

- Unified authentication, routing, and shared UI design system for all internal roles in `apps/web`.
- Driver touch interface retains optimal ergonomics without requiring an independent deployment pipeline.
- Public company website (`apps/website`) is 100% isolated, SEO-optimized, and free of internal operational logic.
- Backend modules retain strict port isolation and transactional guarantees.
