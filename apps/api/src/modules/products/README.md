# Products Module Boundary

## Ownership

Product catalog, categories (RGB, Soft Drinks, Bottled Water, etc.), brands (Coca-Cola, Fanta, Ambo, etc.), variants/sizes (350ml, 500ml, 1L, etc.), and base pricing.

## Hexagonal Architecture Layers

- `domain/`: Product entity, Category entity, Brand entity, ProductVariant entity, Pricing value object.
- `application/`: CreateProductUseCase, UpdatePricingUseCase, ListCatalogUseCase, ProductRepositoryPort, ProductReadPort.
- `infrastructure/`: DrizzleProductRepository, DrizzleProductReadAdapter.
- `presentation/`: ProductsController, ProductsRoutes, ProductsSchemas.

## Architectural Boundaries & Invariants

Owns product master catalog and prices. Completely configurable (no hardcoded beverage brands). Exposes ProductReadPort to Inventory and Sales. Never directly reads stock balances.
