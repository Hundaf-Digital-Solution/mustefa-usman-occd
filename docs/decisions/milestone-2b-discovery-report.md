# Milestone 2B Discovery & Architecture Planning Report

## Product Catalog & Master Data Foundation

**Project:** Mustefa Usman OCCD Soft Drinks Distribution System  
**Milestone:** Milestone 2B — Product Catalog & Master Data  
**Status:** Discovery & Architecture Planning (STOP CONDITION OBSERVED — NO CODE MODIFIED)  
**Date:** September 8, 2026  
**Authoritative Baseline:**

- `docs/decisions/001-modular-monolith.md`
- `docs/decisions/002-drizzle-orm.md`
- `docs/decisions/003-authentication-and-rbac.md`
- `docs/decisions/adr-003-review-report.md`
- `docs/decisions/milestone-2a-report.md`
- Milestone 1 Database Foundation (`0000_flimsy_proudstar.sql`)
- Milestone 2A Authentication Core (Verified: 36/36 tests passing)

---

## 1. Repository Inspection & Current State

A thorough multi-dimensional audit of the repository was conducted before formulating any proposals:

1. **Monorepo Architecture & Tooling:**
   - Managed via **pnpm 9.15.4** workspaces and **Turborepo 2.10.12**.
   - Workspace applications:
     - `apps/api`: Node.js / Express 4.21, TypeScript 5.7, Drizzle ORM 0.38, PostgreSQL 16 on port 5435 (`occd-postgres` Docker container), Pino logger, Vitest 3.0.
     - `apps/web`: Next.js 15.1 (App Router), React 19, Tailwind CSS 3.4, Lucide React, AuthContext (in-memory access tokens, HttpOnly refresh cookies, `ProtectedRoute`).
     - `apps/website`: Next.js static marketing site detailing company profile and authorized distribution branches.
   - Shared workspace packages:
     - `@occd/config`: Single source of truth for constants and enums (`SYSTEM_ROLES`, `SALES_CHANNELS`, `PAYMENT_METHODS`, `STOCK_MOVEMENT_TYPES`, `VEHICLE_OPERATION_STATUS`, `INITIAL_BRANCHES`, `SYSTEM_INFO`).
     - `@occd/contracts`: Shared TypeScript interfaces and Zod validation schemas (`ApiResponse`, `HealthDto`, `AuthUserDto`, `LoginRequestDto`, `LoginResponse`, `CurrentUserResponse`, `RefreshTokenResponse`, and entity interfaces).

2. **Database Foundation (Milestone 1 State):**
   - In Milestone 1, the foundational schema for products was already designed in `apps/api/src/infrastructure/database/schema/products.schema.ts` and executed via migration `0000_flimsy_proudstar.sql`.
   - The following 4 tables exist directly in PostgreSQL 16:
     - `product_categories`
     - `brands`
     - `products`
     - `product_variants`
   - Relational definitions are active in `apps/api/src/infrastructure/database/schema/relations.ts`.
   - Foreign key integrity (`ON DELETE RESTRICT`) is strictly established between categories, brands, products, variants, warehouse balances, vehicle balances, and sale items.

3. **Authentication & RBAC Baseline (Milestone 2A State):**
   - Authentication Core is complete, verified, and locked.
   - Authoritative user, role, and branch resolution is performed server-side via `AuthUserRepositoryPort` (`requireAuth`, `requireRole`, `requireBranchAccess`).
   - Canonical system roles: `SUPER_ADMIN`, `BRANCH_ADMIN`, `DRIVER`, `FINANCE`.
   - Access tokens are short-lived, minimal (`sub` + `sid`), and held strictly in memory in `apps/web`.

4. **Product Module Directory State:**
   - `apps/api/src/modules/products/` contains placeholder directories (`domain/`, `application/`, `infrastructure/`, `presentation/`) with only `.gitkeep` files and a preliminary `README.md`.
   - No domain entities, use-cases, repositories, controllers, or routes have been implemented yet.

---

## 2. Existing Architecture Patterns

The Product Catalog implementation must conform to the established Clean / Hexagonal Modular Monolith architecture:

1. **Principle of Module Autonomy & Strict Isolation:**
   - The `products` module owns the master catalog, categories, brands, variants, packaging metadata, and baseline catalog prices.
   - **Cross-module rule:** Other modules (`inventory`, `sales`, `reconciliation`) MUST NOT directly query the `products_*` database tables or instantiate Drizzle repositories from the products module.
   - The `products` module will expose an application read port (`ProductReadPort`) to allow other modules to query product data safely without coupling to database persistence details.
   - The `products` module will **never** query or import warehouse stock balances or sales transactions.

2. **Hexagonal Layer Separation:**
   - `domain/`: Pure TypeScript domain entities and value objects. Contains zero framework dependencies (no Express, Drizzle, PostgreSQL, HTTP, JWT). Enforces business invariants (e.g. valid SKU format, positive pricing, crate conversion factor >= 1).
   - `application/ports/`: Repository interfaces (`ProductRepositoryPort`, `CategoryRepositoryPort`, `BrandRepositoryPort`) and inter-module ports (`ProductReadPort`).
   - `application/use-cases/`: Single-responsibility use case classes orchestrating operations and returning functional `Result<T, E>`.
   - `infrastructure/`: Concrete Drizzle ORM repository implementations adhering to ports.
   - `presentation/`: Express controller, routes, and Zod validation middleware.

3. **Centralized Error Handling:**
   - Leverages `apps/api/src/shared/errors/app-error.ts`:
     - `ValidationError` (HTTP 400) for schema or format invalidity.
     - `AuthenticationError` (HTTP 401) for unauthenticated access.
     - `AuthorizationError` (HTTP 403) for non-permitted roles.
     - `NotFoundError` (HTTP 404) for non-existent entities.
     - `ConflictError` (HTTP 409) for duplicate codes, SKUs, or names.
     - `BusinessRuleError` (HTTP 422) for invariant violations (e.g. attempting to deactivate a variant with pending operations).

4. **Standardized Response Envelope:**
   - All endpoints return `ApiResponse<T>` with `{ success: true, data: T, timestamp: string }` or `{ success: false, error: { code, message, details }, timestamp: string }`.

---

## 3. Milestone 2B Domain Model

In beverage distribution across Ethiopia, soft drinks operations (e.g. Coca-Cola, Fanta, Sprite, Pepsi, Ambo Mineral Water) feature specific structural realities:

### Core Concepts & Entity Designations

| Concept                      | Designation                                     | Justification                                                                                                                                                                                                                                                                                        |
| ---------------------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Product Category**         | **Master Entity** (`product_categories`)        | Categorizes high-level beverage lines: Returnable Glass Bottles (`RGB`), PET Plastic / Pitty (`PET`), Bottled Mineral Water (`WATER`), Energy/Juices (`JUICE_ENERGY`).                                                                                                                               |
| **Product Brand**            | **Master Entity** (`brands`)                    | Beverage brand families: `Coca-Cola`, `Fanta`, `Sprite`, `Ambo Wuha`, `Pepsi`, `Mirinda`. Products and variants belong to a brand.                                                                                                                                                                   |
| **Product**                  | **Master Entity** (`products`)                  | Core beverage flavor/formula (e.g. `Coca-Cola Regular`, `Fanta Orange`, `Ambo Carbonated Water`). Belongs to a Category and a Brand.                                                                                                                                                                 |
| **Product Variant**          | **Aggregate Child Entity** (`product_variants`) | The physical, tradeable SKU that is stocked, loaded onto vehicles, and sold. Contains packaging type, volume, crate conversion factor, and baseline price.                                                                                                                                           |
| **Product Subcategory**      | **Virtual / Derived**                           | Evaluated and determined to be an **unnecessary abstraction**. In soft drinks distribution, "Subcategory" is completely satisfied by the intersection of Category + Brand + Packaging Type. Adding a separate subcategory table would create redundant hierarchies and unnecessary relational joins. |
| **Packaging Type**           | **Domain Field / Enum**                         | String enum on `product_variants`: `"RGB"` (Returnable Glass Bottle), `"PET"` (Plastic bottle / Pitty), `"CAN"`, `"TETRA_PAK"`.                                                                                                                                                                      |
| **Product Size / Volume**    | **Domain Field**                                | String on `product_variants`: `"300ml"`, `"350ml"`, `"500ml"`, `"700ml"`, `"1L"`, `"2L"`.                                                                                                                                                                                                            |
| **Units per Crate (UOM)**    | **Domain Field**                                | Integer on `product_variants`: Represents how many individual units/bottles constitute a standard wholesale crate or shrink-wrapped pack (e.g. 24 for RGB glass bottles, 12 or 24 for PET).                                                                                                          |
| **SKU / Code**               | **Domain Field / Unique Index**                 | Unique identifier on `product_variants` (e.g. `CC-RGB-350`, `CC-PET-500`, `FA-RGB-350`).                                                                                                                                                                                                             |
| **Status (Active/Inactive)** | **Domain Field**                                | Boolean `isActive` across all catalog entities (`categories`, `brands`, `products`, `variants`). Enforces **soft deactivation** rather than hard deletion to safeguard referential integrity with historical inventory and sales records.                                                            |

---

## 4. Multi-Branch Architecture

### Architectural Options Evaluated:

- **Option A:** Globally shared catalog records only.
- **Option B:** Branch-specific product records.
- **Option C:** Globally shared catalog records with branch-specific inventory and pricing later.

### Architecture Recommendation & Decision: **Option C**

**Reasoning:**

1. **Commercial Reality:** Beverage products (e.g. Coca-Cola 350ml RGB, Fanta 350ml RGB, Sprite 500ml PET) are standard manufactured commercial items with identical SKUs, packaging specifications, and bottle return rules across all distribution branches (Bale Robe, Ginir, and future branches).
2. **Catalog Integrity:** If products were branch-specific (Option B), every new branch opening would duplicate the entire product catalog, resulting in SKU drift, inconsistent naming, duplicate entry errors, and impossible organization-wide consolidated reporting.
3. **Existing Milestone 1 Schema Alignment:** The existing database schema already enforces this exact boundary:
   - `products`, `brands`, `product_categories`, and `product_variants` contain **no `branch_id` foreign key**.
   - Branch scoping is strictly encapsulated in `inventory_warehouse_balances.branch_id`, `vehicles.branch_id`, and `sales.branch_id`.
4. **Clean Decoupling:** Stock availability is inherently localized to warehouses and delivery vehicles, but product definitions are universal across the enterprise.

---

## 5. Pricing Boundary

### Evaluation & Boundary Decision:

- `product_variants.unit_price` exists in the database schema (`numeric(12, 2)`).
- **Domain Boundary:** In Milestone 2B, `unit_price` represents the **master catalog baseline list price (MSRP)** per individual unit/bottle.
- **Deferred Complexity:** Future requirements such as:
  - Branch-specific transport surcharges (e.g. Ginir price vs Bale Robe price),
  - Customer wholesale vs retail tier discounts,
  - Driver route pricing vs branch counter cash pricing,
  - Time-limited promotional pricing,
    **MUST BE DEFERRED** to the Sales & Pricing Engine module.
- **Auditing & Historical Integrity:** The sales schema (`sale_itemsTable`) already features an independent `unit_price` snapshot column. When a sale transaction is posted, the unit price is locked into the sale line item, ensuring that future master catalog price updates never alter historical financial figures.

---

## 6. Clean / Hexagonal Architecture Structure

The module will be implemented strictly within `apps/api/src/modules/products/` using the established repository conventions:

```text
apps/api/src/modules/products/
├── domain/
│   ├── product.entity.ts              # Product entity logic and invariants
│   ├── product-variant.entity.ts      # Variant entity logic (SKU validation, packaging)
│   ├── category.entity.ts             # Category entity logic
│   ├── brand.entity.ts                # Brand entity logic
│   └── product.types.ts               # Domain types, packaging types, query filters
├── application/
│   ├── ports/
│   │   ├── product-repository.port.ts # Interface for Product & Variant persistence
│   │   ├── category-repository.port.ts# Interface for Category persistence
│   │   ├── brand-repository.port.ts   # Interface for Brand persistence
│   │   └── product-read.port.ts       # Public inter-module read port for Inventory & Sales
│   └── use-cases/
│       ├── list-products.use-case.ts  # Paginated/filtered catalog retrieval
│       ├── get-product-by-id.use-case.ts # Retrieve product with nested variants
│       ├── create-product.use-case.ts # Product creation with uniqueness validation
│       ├── update-product.use-case.ts # Product metadata update & deactivation
│       ├── create-variant.use-case.ts # Add variant to existing product
│       ├── update-variant.use-case.ts # Update variant attributes/price/status
│       ├── list-categories.use-case.ts# Category listing
│       ├── create-category.use-case.ts# Category creation
│       ├── list-brands.use-case.ts    # Brand listing
│       └── create-brand.use-case.ts   # Brand creation
├── infrastructure/
│   ├── drizzle-product.repository.ts  # Drizzle ORM implementation of ProductRepositoryPort
│   ├── drizzle-category.repository.ts # Drizzle ORM implementation of CategoryRepositoryPort
│   ├── drizzle-brand.repository.ts    # Drizzle ORM implementation of BrandRepositoryPort
│   └── drizzle-product-read.adapter.ts# Drizzle adapter fulfilling ProductReadPort
└── presentation/
    ├── products.controller.ts         # Express controller handling HTTP req/res
    ├── products.routes.ts             # Route definitions with auth guards
    └── products.schemas.ts            # Zod validation schemas for presentation layer
```

---

## 7. Authorization Matrix

Product Catalog operations will be strictly guarded using the existing server-authoritative middleware (`authMiddleware.requireAuth` and `authMiddleware.requireRole`):

| Operation              | HTTP & Route                                   | `SUPER_ADMIN` |   `BRANCH_ADMIN`    |      `DRIVER`       |      `FINANCE`      | Rationale                                                                     |
| ---------------------- | ---------------------------------------------- | :-----------: | :-----------------: | :-----------------: | :-----------------: | ----------------------------------------------------------------------------- |
| **List Products**      | `GET /api/v1/products`                         |  **ALLOWED**  |     **ALLOWED**     |     **ALLOWED**     |     **ALLOWED**     | All operational roles must inspect catalog to manage stock, sales, or audits. |
| **Get Product Detail** | `GET /api/v1/products/:id`                     |  **ALLOWED**  |     **ALLOWED**     |     **ALLOWED**     |     **ALLOWED**     | Required to view variant specifications and packaging factors.                |
| **Create Product**     | `POST /api/v1/products`                        |  **ALLOWED**  | **FORBIDDEN (403)** | **FORBIDDEN (403)** | **FORBIDDEN (403)** | Master catalog creation is centralized organization-wide privilege.           |
| **Update Product**     | `PUT /api/v1/products/:id`                     |  **ALLOWED**  | **FORBIDDEN (403)** | **FORBIDDEN (403)** | **FORBIDDEN (403)** | Prevents branch-level tampering with standard product specifications.         |
| **Create Variant**     | `POST /api/v1/products/:id/variants`           |  **ALLOWED**  | **FORBIDDEN (403)** | **FORBIDDEN (403)** | **FORBIDDEN (403)** | SKU generation is centrally controlled.                                       |
| **Update Variant**     | `PUT /api/v1/products/:id/variants/:variantId` |  **ALLOWED**  | **FORBIDDEN (403)** | **FORBIDDEN (403)** | **FORBIDDEN (403)** | Base price and packaging alterations require central authority.               |
| **List Categories**    | `GET /api/v1/categories`                       |  **ALLOWED**  |     **ALLOWED**     |     **ALLOWED**     |     **ALLOWED**     | Read access required for filtering.                                           |
| **Create Category**    | `POST /api/v1/categories`                      |  **ALLOWED**  | **FORBIDDEN (403)** | **FORBIDDEN (403)** | **FORBIDDEN (403)** | Centralized master taxonomy.                                                  |
| **List Brands**        | `GET /api/v1/brands`                           |  **ALLOWED**  |     **ALLOWED**     |     **ALLOWED**     |     **ALLOWED**     | Read access required for filtering.                                           |
| **Create Brand**       | `POST /api/v1/brands`                          |  **ALLOWED**  | **FORBIDDEN (403)** | **FORBIDDEN (403)** | **FORBIDDEN (403)** | Centralized brand management.                                                 |

---

## 8. API Design

### Endpoints Specification

#### 1. `GET /api/v1/categories`

- **Purpose:** Retrieve all product categories.
- **Roles:** `SUPER_ADMIN`, `BRANCH_ADMIN`, `DRIVER`, `FINANCE`
- **Query Params:** `isActive?: boolean`
- **Response DTO:** `ApiResponse<CategoryDto[]>`
- **Errors:** 401 Unauthorized

#### 2. `POST /api/v1/categories`

- **Purpose:** Register a new product category.
- **Roles:** `SUPER_ADMIN`
- **Request Body DTO:** `CreateCategoryDto` (`code: string`, `name: string`, `description?: string`)
- **Response DTO:** `ApiResponse<CategoryDto>`
- **Errors:** 400 Validation Error, 401 Unauthorized, 403 Forbidden, 409 Conflict (duplicate code)

#### 3. `GET /api/v1/brands`

- **Purpose:** Retrieve all beverage brands.
- **Roles:** `SUPER_ADMIN`, `BRANCH_ADMIN`, `DRIVER`, `FINANCE`
- **Query Params:** `isActive?: boolean`
- **Response DTO:** `ApiResponse<BrandDto[]>`
- **Errors:** 401 Unauthorized

#### 4. `POST /api/v1/brands`

- **Purpose:** Register a new beverage brand.
- **Roles:** `SUPER_ADMIN`
- **Request Body DTO:** `CreateBrandDto` (`code: string`, `name: string`, `description?: string`)
- **Response DTO:** `ApiResponse<BrandDto>`
- **Errors:** 400 Validation Error, 401 Unauthorized, 403 Forbidden, 409 Conflict (duplicate code)

#### 5. `GET /api/v1/products`

- **Purpose:** Paginated product catalog search and filtering.
- **Roles:** `SUPER_ADMIN`, `BRANCH_ADMIN`, `DRIVER`, `FINANCE`
- **Query Params:** `page?: number`, `limit?: number`, `categoryId?: string`, `brandId?: string`, `packagingType?: string`, `isActive?: boolean`, `search?: string`
- **Response DTO:** `ApiResponse<PaginatedProductsDto>`
- **Errors:** 400 Bad Request, 401 Unauthorized

#### 6. `GET /api/v1/products/:id`

- **Purpose:** Retrieve product detail with all variants, category, and brand relations.
- **Roles:** `SUPER_ADMIN`, `BRANCH_ADMIN`, `DRIVER`, `FINANCE`
- **Response DTO:** `ApiResponse<ProductDetailDto>`
- **Errors:** 401 Unauthorized, 404 Not Found

#### 7. `POST /api/v1/products`

- **Purpose:** Create a new product with optional initial variants.
- **Roles:** `SUPER_ADMIN`
- **Request Body DTO:** `CreateProductDto` (`categoryId: string`, `brandId: string`, `code: string`, `name: string`, `description?: string`, `variants?: CreateVariantInputDto[]`)
- **Response DTO:** `ApiResponse<ProductDetailDto>`
- **Errors:** 400 Validation Error, 401 Unauthorized, 403 Forbidden, 404 Not Found (category/brand ID), 409 Conflict (duplicate code or SKU)

#### 8. `PUT /api/v1/products/:id`

- **Purpose:** Update product metadata and status.
- **Roles:** `SUPER_ADMIN`
- **Request Body DTO:** `UpdateProductDto` (`name?: string`, `description?: string`, `categoryId?: string`, `brandId?: string`, `isActive?: boolean`)
- **Response DTO:** `ApiResponse<ProductDetailDto>`
- **Errors:** 400 Validation Error, 401 Unauthorized, 403 Forbidden, 404 Not Found, 409 Conflict

#### 9. `POST /api/v1/products/:id/variants`

- **Purpose:** Add a new variant / packaging SKU to an existing product.
- **Roles:** `SUPER_ADMIN`
- **Request Body DTO:** `CreateVariantDto` (`sku: string`, `name: string`, `sizeVolume: string`, `packagingType: string`, `unitsPerCrate: number`, `unitPrice: string`)
- **Response DTO:** `ApiResponse<VariantDto>`
- **Errors:** 400 Validation Error, 401 Unauthorized, 403 Forbidden, 404 Not Found (product), 409 Conflict (duplicate SKU)

#### 10. `PUT /api/v1/products/:id/variants/:variantId`

- **Purpose:** Update variant attributes, pricing, crate conversion factor, or active status.
- **Roles:** `SUPER_ADMIN`
- **Request Body DTO:** `UpdateVariantDto` (`name?: string`, `sizeVolume?: string`, `packagingType?: string`, `unitsPerCrate?: number`, `unitPrice?: string`, `isActive?: boolean`)
- **Response DTO:** `ApiResponse<VariantDto>`
- **Errors:** 400 Validation Error, 401 Unauthorized, 403 Forbidden, 404 Not Found, 409 Conflict

---

## 9. Database Design & Existing Schema Verification

All tables required for Milestone 2B already exist in PostgreSQL 16 and Drizzle ORM (`apps/api/src/infrastructure/database/schema/products.schema.ts`):

```text
product_categories
├── id: uuid (PK, defaultRandom)
├── code: varchar(50) (NOT NULL, UNIQUE)
├── name: varchar(100) (NOT NULL)
├── description: text (NULLABLE)
├── is_active: boolean (NOT NULL, DEFAULT true)
├── created_at: timestamptz (NOT NULL, DEFAULT now())
└── updated_at: timestamptz (NOT NULL, DEFAULT now())
Index: product_categories_code_idx (btree on code)

brands
├── id: uuid (PK, defaultRandom)
├── code: varchar(50) (NOT NULL, UNIQUE)
├── name: varchar(100) (NOT NULL)
├── description: text (NULLABLE)
├── is_active: boolean (NOT NULL, DEFAULT true)
├── created_at: timestamptz (NOT NULL, DEFAULT now())
└── updated_at: timestamptz (NOT NULL, DEFAULT now())
Index: brands_code_idx (btree on code)

products
├── id: uuid (PK, defaultRandom)
├── category_id: uuid (NOT NULL, FK -> product_categories.id, ON DELETE RESTRICT)
├── brand_id: uuid (NOT NULL, FK -> brands.id, ON DELETE RESTRICT)
├── code: varchar(50) (NOT NULL, UNIQUE)
├── name: varchar(150) (NOT NULL)
├── description: text (NULLABLE)
├── is_active: boolean (NOT NULL, DEFAULT true)
├── created_at: timestamptz (NOT NULL, DEFAULT now())
└── updated_at: timestamptz (NOT NULL, DEFAULT now())
Indexes:
├── products_category_idx (btree on category_id)
├── products_brand_idx (btree on brand_id)
└── products_code_idx (btree on code)

product_variants
├── id: uuid (PK, defaultRandom)
├── product_id: uuid (NOT NULL, FK -> products.id, ON DELETE RESTRICT)
├── sku: varchar(64) (NOT NULL, UNIQUE)
├── name: varchar(150) (NOT NULL)
├── size_volume: varchar(50) (NOT NULL)
├── packaging_type: varchar(50) (NOT NULL)
├── units_per_crate: integer (NOT NULL, DEFAULT 1)
├── unit_price: numeric(12, 2) (NOT NULL)
├── is_active: boolean (NOT NULL, DEFAULT true)
├── created_at: timestamptz (NOT NULL, DEFAULT now())
└── updated_at: timestamptz (NOT NULL, DEFAULT now())
Indexes:
├── product_variants_product_idx (btree on product_id)
├── product_variants_sku_idx (btree on sku)
└── product_variants_packaging_idx (btree on packaging_type)
```

**Referential Integrity Safeguards:**

- All foreign keys enforce `ON DELETE RESTRICT`. It is impossible to delete a category or brand while products exist under it, or delete a product while variants exist under it.
- Downstream tables (`inventory_warehouse_balances`, `inventory_vehicle_balances`, `inventory_movements`, `sale_items`) reference `product_variants.id` with `ON DELETE RESTRICT`.

---

## 10. Migration Strategy

- **Migration Assessment:** Milestone 1 migration `0000_flimsy_proudstar.sql` already generated and executed all 4 tables with all constraints and indexes on the active PostgreSQL container.
- **Migration Status:** **NO NEW MIGRATION IS REQUIRED FOR MILESTONE 2B.**
- **Ordering / Future Numbering:** Should any supplementary indexes be added in the future, they will follow the existing sequence as `0002_<name>.sql`.

---

## 11. Shared Contracts Strategy

To guarantee end-to-end type safety between `apps/api` and `apps/web`:

1. **New Contract File:** Create `packages/contracts/src/products/products.contract.ts`
   - Define and export Zod schemas:
     - `CreateCategorySchema`, `CategoryDto`
     - `CreateBrandSchema`, `BrandDto`
     - `CreateProductSchema`, `UpdateProductSchema`, `ProductDto`, `ProductDetailDto`
     - `CreateVariantSchema`, `UpdateVariantSchema`, `VariantDto`
     - `ProductFilterQuerySchema`, `PaginatedProductsDto`
2. **Package Entry Export:** Re-export from `packages/contracts/src/index.ts`.
3. **Usage:**
   - `apps/api` uses Zod schemas in `products.schemas.ts` for incoming request validation.
   - `apps/web` consumes TypeScript DTO types in React components and API client fetch calls.

---

## 12. Frontend Scope (`apps/web`)

1. **Super Admin Management View (`/admin/products`):**
   - **Catalog Table:** Data grid with columns (SKU, Product Name, Category, Brand, Packaging, Crate Conversion, Baseline Price ETB, Status).
   - **Filter / Search Toolbar:** Real-time text search, category dropdown (RGB, PET, Water), brand dropdown, and active status toggle.
   - **Product Creation Drawer / Modal:** Form to register a product, select category and brand, input code/name, and define initial variants.
   - **Variant Management Drawer / Modal:** View product variants, add new packaging variants, adjust baseline unit price, and toggle active status.
   - **Taxonomy Management Tab:** Manage Categories and Brands (view list, register new).

2. **Branch Admin & Finance Read-Only View (`/branch/products`, `/finance/products`):**
   - Read-only data grid allowing branch managers and accountants to inspect valid products, SKUs, crate factors, and baseline prices.
   - Creation and edit actions are suppressed and completely hidden from the UI.

3. **Design System & Components:**
   - Dark mode styling using Tailwind CSS matching existing `apps/web` theme (`slate-900`, `slate-800`, `red-600` brand accents).
   - Lucide React icons (`Package`, `Layers`, `Tag`, `Filter`, `Plus`, `Edit3`, `CheckCircle2`, `XCircle`).

---

## 13. Test Strategy

Comprehensive automated tests will be prepared in `apps/api/tests/products.test.ts` across all architectural layers:

1. **Domain Validation Tests:**
   - Verify `unitsPerCrate` cannot be less than 1.
   - Verify `unitPrice` cannot be negative.
   - Verify SKU and Code format requirements (alphanumeric uppercase slugs).
2. **Duplicate Prevention Tests:**
   - Attempt creating category/brand with existing code -> Expect 409 Conflict.
   - Attempt creating product with existing code -> Expect 409 Conflict.
   - Attempt creating variant with existing SKU -> Expect 409 Conflict.
3. **Foreign Key Integrity Tests:**
   - Attempt creating product with invalid `categoryId` -> Expect 404 / 400.
   - Attempt creating product with invalid `brandId` -> Expect 404 / 400.
4. **Role-Based Authorization Tests:**
   - Unauthenticated requests -> 401 Unauthorized.
   - `BRANCH_ADMIN`, `DRIVER`, `FINANCE` attempting `POST /products` -> 403 Forbidden.
   - `SUPER_ADMIN` performing `POST /products` -> 201 Created.
   - All authenticated roles performing `GET /products` -> 200 OK.
5. **Soft Deactivation Tests:**
   - Updating `isActive: false` marks product inactive without deleting relational links.
   - Filter query `?isActive=true` strictly excludes inactive products.
6. **Response Envelope & DTO Safety:**
   - Ensure all responses conform to `ApiResponse<T>` with correlation IDs.

---

## 14. Future-Module Dependency Analysis

```text
┌───────────────────────────────────────────────────────────────┐
│              MILESTONE 2B: PRODUCT CATALOG                    │
│   (Categories, Brands, Products, Product Variants, Pricing)   │
└──────────────────────────────┬────────────────────────────────┘
                               │
                               │ Exposes ProductReadPort
                               │ References variant_id (UUID)
                               ▼
┌───────────────────────────────────────────────────────────────┐
│            MILESTONE 3: WAREHOUSE INVENTORY                   │
│   - inventory_warehouse_balances (branch_id + variant_id)     │
│   - inventory_movements (stock in/out by variant_id)          │
│   - Crate-to-bottle math via variant.units_per_crate          │
└──────────────────────────────┬────────────────────────────────┘
                               │
                               │ Exposes InventoryReadPort
                               │ Loads allocated stock
                               ▼
┌───────────────────────────────────────────────────────────────┐
│              MILESTONE 4: DRIVER LOADING                      │
│   - vehicle_operations & inventory_vehicle_balances           │
│   - Loading sheets itemized by SKU / variant_id               │
└──────────────────────────────┬────────────────────────────────┘
                               │
                               │ Dispatches vehicle stock
                               ▼
┌───────────────────────────────────────────────────────────────┐
│               MILESTONE 5: SALES WORKFLOWS                    │
│   - sale_items (sale_id + variant_id + unit_price snapshot)   │
│   - Vehicle route sales vs Branch counter cash sales          │
└──────────────────────────────┬────────────────────────────────┘
                               │
                               │ Reconciles cash & stock
                               ▼
┌───────────────────────────────────────────────────────────────┐
│          MILESTONE 6: RECONCILIATION & FINANCE                │
│   - Stock expected revenue = units_sold * variant.unit_price  │
│   - Discrepancy flagging and credit settlement                │
└───────────────────────────────────────────────────────────────┘
```

### Immutable Fields Critical for Downstream Modules:

1. `product_variants.id` (UUID): Primary key foreign anchor across inventory balances, movement logs, and sale line items.
2. `product_variants.units_per_crate` (Integer): Required for crate <-> individual bottle conversions during warehouse receiving and vehicle loading.
3. `product_variants.packaging_type` (Varchar): Dictates returnable glass bottle (RGB) deposit accounting vs one-way PET plastic.
4. `product_variants.sku` (Varchar): Warehouse barcodes and delivery sheet item identifiers.
5. `product_variants.unit_price` (Numeric): Default baseline price for calculating expected vehicle revenue.

---

## 15. Open Business Decisions

The following items should be resolved prior to or during downstream milestones:

1. **Empty Bottle & Crate Deposit Asset Accounting:**
   - For RGB products (e.g. Coca-Cola 350ml glass bottles), are empty bottles and plastic shells tracked as distinct inventory SKUs in the catalog (e.g. `CRATE-RGB-SHELL-24`, `BOTTLE-350-RGB`), or tracked purely as metadata balances attached to beverage sales?
   - _Recommendation:_ Model them as standard catalog items with packaging type `ASSET_SHELL` and `ASSET_BOTTLE` so warehouse inventory can track physical crate shortages.
2. **Branch Pricing Differentiation:**
   - Will regional branches (e.g. Ginir) have higher wholesale prices than Bale Robe due to transport distances, or is catalog pricing unified at launch?
   - _Recommendation:_ Keep catalog `unit_price` as universal base MSRP; introduce branch price override tables in Milestone 5 (Sales & Pricing).
3. **Transaction Unit of Measure Hierarchy:**
   - Are sales transactions and physical inventory counts recorded primarily in "Crates" or in "Pieces/Bottles"?
   - _Recommendation:_ Store all inventory and sales quantities internally in base pieces (individual bottles), while displaying crates dynamically in UI using `units_per_crate`.
4. **Authoritative Initial Product Catalog Dataset:**
   - What are the exact initial product SKUs for Mustefa Usman OCCD? (e.g. Coca-Cola 350ml RGB, Fanta 350ml RGB, Sprite 350ml RGB, Coca-Cola 500ml PET, Coca-Cola 1L PET, Ambo Wuha 500ml Glass/PET).

---

## 16. Risks & Mitigations

| Risk                                    | Impact   | Mitigation Strategy                                                                                                     |
| --------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------- |
| **Accidental Hard Deletion**            | Critical | Database schema enforces `ON DELETE RESTRICT`. Domain layer exclusively supports soft deactivation (`isActive: false`). |
| **SKU / Code Collisions**               | High     | PostgreSQL unique constraints on `code` and `sku`. Zod middleware validates slug patterns.                              |
| **Module Coupling with Inventory**      | High     | Strictly forbid product module from querying stock balances. Inventory queries products via `ProductReadPort`.          |
| **Numeric Floating Point Inaccuracies** | Medium   | Catalog prices use PostgreSQL `numeric(12, 2)` and string representation in contracts/DTOs.                             |

---

## 17. Implementation Sequence (When Authorized)

Implementation will proceed in strictly bounded, independently verifiable slices:

- **Slice 1: Shared Contracts (`packages/contracts`)**
  - Implement `packages/contracts/src/products/products.contract.ts` with Zod schemas and DTO types.
  - Re-export via `packages/contracts/src/index.ts`.
- **Slice 2: Domain Layer & Ports (`apps/api`)**
  - Implement domain entities, value objects, and repository ports under `apps/api/src/modules/products/domain/` and `application/ports/`.
- **Slice 3: Infrastructure Repositories (`apps/api`)**
  - Implement `DrizzleProductRepository`, `DrizzleCategoryRepository`, `DrizzleBrandRepository`, and `DrizzleProductReadAdapter`.
- **Slice 4: Application Use Cases (`apps/api`)**
  - Implement CRUD use cases with business invariant validation.
- **Slice 5: Presentation & Route Integration (`apps/api`)**
  - Implement `ProductsController`, `products.routes.ts`, and mount `/api/v1/products`, `/api/v1/categories`, `/api/v1/brands` in `v1Router`.
- **Slice 6: Automated Verification Tests (`apps/api`)**
  - Implement comprehensive integration and authorization tests in `apps/api/tests/products.test.ts`.
- **Slice 7: Frontend Catalog UI (`apps/web`)**
  - Implement catalog management page for `SUPER_ADMIN` and read-only views for other roles.

---

## 18. Files Expected to be Created in Future Slices

### In `packages/contracts/`:

- `packages/contracts/src/products/products.contract.ts`

### In `apps/api/src/modules/products/`:

- `apps/api/src/modules/products/domain/product.types.ts`
- `apps/api/src/modules/products/domain/product.entity.ts`
- `apps/api/src/modules/products/domain/product-variant.entity.ts`
- `apps/api/src/modules/products/domain/category.entity.ts`
- `apps/api/src/modules/products/domain/brand.entity.ts`
- `apps/api/src/modules/products/application/ports/product-repository.port.ts`
- `apps/api/src/modules/products/application/ports/category-repository.port.ts`
- `apps/api/src/modules/products/application/ports/brand-repository.port.ts`
- `apps/api/src/modules/products/application/ports/product-read.port.ts`
- `apps/api/src/modules/products/application/use-cases/list-products.use-case.ts`
- `apps/api/src/modules/products/application/use-cases/get-product-by-id.use-case.ts`
- `apps/api/src/modules/products/application/use-cases/create-product.use-case.ts`
- `apps/api/src/modules/products/application/use-cases/update-product.use-case.ts`
- `apps/api/src/modules/products/application/use-cases/create-variant.use-case.ts`
- `apps/api/src/modules/products/application/use-cases/update-variant.use-case.ts`
- `apps/api/src/modules/products/application/use-cases/list-categories.use-case.ts`
- `apps/api/src/modules/products/application/use-cases/create-category.use-case.ts`
- `apps/api/src/modules/products/application/use-cases/list-brands.use-case.ts`
- `apps/api/src/modules/products/application/use-cases/create-brand.use-case.ts`
- `apps/api/src/modules/products/infrastructure/drizzle-product.repository.ts`
- `apps/api/src/modules/products/infrastructure/drizzle-category.repository.ts`
- `apps/api/src/modules/products/infrastructure/drizzle-brand.repository.ts`
- `apps/api/src/modules/products/infrastructure/drizzle-product-read.adapter.ts`
- `apps/api/src/modules/products/presentation/products.controller.ts`
- `apps/api/src/modules/products/presentation/products.routes.ts`
- `apps/api/src/modules/products/presentation/products.schemas.ts`

### In `apps/api/tests/`:

- `apps/api/tests/products.test.ts`

### In `apps/web/`:

- `apps/web/src/app/admin/products/page.tsx`
- `apps/web/src/components/products/ProductListTable.tsx`
- `apps/web/src/components/products/ProductFormModal.tsx`
- `apps/web/src/components/products/VariantFormModal.tsx`

---

## 19. Files Expected to be Modified in Future Slices

- `packages/contracts/src/index.ts` (export products contract)
- `apps/api/src/app/routes.ts` (mount products, categories, brands routers)
- `apps/web/src/app/admin/page.tsx` (navigation link to products catalog)

---

## 20. Explicit Confirmation That No Code Was Modified

**STRICT COMPLIANCE CONFIRMATION:**

- **NO SOURCE CODE FILES WERE CREATED, MODIFIED, OR REMOVED.**
- **NO DATABASE SCHEMAS WERE ALTERED.**
- **NO DATABASE MIGRATIONS WERE CREATED OR RUN.**
- **NO PACKAGES WERE INSTALLED.**
- **NO AUTHENTICATION LOGIC OR ADR 003 DEFINITIONS WERE MODIFIED.**
- **NO PRODUCT CATALOG IMPLEMENTATION WAS EXECUTED.**
- Only this architecture and discovery report (`docs/decisions/milestone-2b-discovery-report.md`) was documented.
- The system is stopped and awaiting explicit user authorization for Slice 1.
