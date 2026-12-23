import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { inArray } from "drizzle-orm";
import { createApp } from "../src/app/app.js";
import {
  db,
  checkDatabaseConnection,
} from "../src/infrastructure/database/client.js";
import {
  productCategoriesTable,
  brandsTable,
  productsTable,
  productVariantsTable,
} from "../src/infrastructure/database/schema/products.schema.js";
import { usersTable } from "../src/infrastructure/database/schema/users.schema.js";
import { tokenService } from "../src/modules/auth/presentation/auth.routes.js";
import { SYSTEM_ROLES } from "@occd/config";
import {
  CategoryDto,
  BrandDto,
  ProductDetailDto,
  VariantDto,
  PaginatedProductsDto,
} from "@occd/contracts";

describe("Milestone 2B: Slice 6 — End-to-End Product Catalog & Master Data Test Suite", () => {
  const app = createApp();

  let isDbOnline = false;

  // Track created entity IDs for clean teardown
  const cleanup = {
    userIds: [] as string[],
    categoryIds: [] as string[],
    brandIds: [] as string[],
    productIds: [] as string[],
    variantIds: [] as string[],
  };

  // Auth tokens for role-based matrix testing
  let superAdminToken: string;
  let branchAdminToken: string;
  let driverToken: string;
  let financeToken: string;

  beforeAll(async () => {
    isDbOnline = await checkDatabaseConnection();
    expect(isDbOnline).toBe(true);

    const timestamp = Date.now();

    // 1. Create test user for SUPER_ADMIN
    const [superUser] = await db
      .insert(usersTable)
      .values({
        fullName: "Test Super Admin",
        username: `test_super_${timestamp}`,
        email: `test_super_${timestamp}@occd.et`,
        role: SYSTEM_ROLES.SUPER_ADMIN,
        passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$dummyhash",
        isActive: true,
      })
      .returning();
    expect(superUser).toBeDefined();
    cleanup.userIds.push(superUser!.id);
    superAdminToken = tokenService.signAccessToken({
      sub: superUser!.id,
      sid: randomUUID(),
    });

    // 2. Create test user for BRANCH_ADMIN
    const [branchUser] = await db
      .insert(usersTable)
      .values({
        fullName: "Test Branch Admin",
        username: `test_branch_${timestamp}`,
        email: `test_branch_${timestamp}@occd.et`,
        role: SYSTEM_ROLES.BRANCH_ADMIN,
        passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$dummyhash",
        isActive: true,
      })
      .returning();
    expect(branchUser).toBeDefined();
    cleanup.userIds.push(branchUser!.id);
    branchAdminToken = tokenService.signAccessToken({
      sub: branchUser!.id,
      sid: randomUUID(),
    });

    // 3. Create test user for DRIVER
    const [driverUser] = await db
      .insert(usersTable)
      .values({
        fullName: "Test Driver",
        username: `test_driver_${timestamp}`,
        email: `test_driver_${timestamp}@occd.et`,
        role: SYSTEM_ROLES.DRIVER,
        passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$dummyhash",
        isActive: true,
      })
      .returning();
    expect(driverUser).toBeDefined();
    cleanup.userIds.push(driverUser!.id);
    driverToken = tokenService.signAccessToken({
      sub: driverUser!.id,
      sid: randomUUID(),
    });

    // 4. Create test user for FINANCE
    const [financeUser] = await db
      .insert(usersTable)
      .values({
        fullName: "Test Finance",
        username: `test_finance_${timestamp}`,
        email: `test_finance_${timestamp}@occd.et`,
        role: SYSTEM_ROLES.FINANCE,
        passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$dummyhash",
        isActive: true,
      })
      .returning();
    expect(financeUser).toBeDefined();
    cleanup.userIds.push(financeUser!.id);
    financeToken = tokenService.signAccessToken({
      sub: financeUser!.id,
      sid: randomUUID(),
    });
  });

  afterAll(async () => {
    if (!isDbOnline) return;

    // Delete in reverse foreign-key dependency order
    if (cleanup.variantIds.length > 0) {
      await db
        .delete(productVariantsTable)
        .where(inArray(productVariantsTable.id, cleanup.variantIds));
    }
    if (cleanup.productIds.length > 0) {
      await db
        .delete(productsTable)
        .where(inArray(productsTable.id, cleanup.productIds));
    }
    if (cleanup.brandIds.length > 0) {
      await db
        .delete(brandsTable)
        .where(inArray(brandsTable.id, cleanup.brandIds));
    }
    if (cleanup.categoryIds.length > 0) {
      await db
        .delete(productCategoriesTable)
        .where(inArray(productCategoriesTable.id, cleanup.categoryIds));
    }
    if (cleanup.userIds.length > 0) {
      await db
        .delete(usersTable)
        .where(inArray(usersTable.id, cleanup.userIds));
    }
  });

  // ============================================================
  // 1. Role-Based Access Control (RBAC) Matrix Tests
  // ============================================================
  describe("1. RBAC Authorization Enforcement", () => {
    it("should reject unauthenticated requests on all endpoints with 401", async () => {
      const endpoints = [
        request(app).get("/api/v1/categories"),
        request(app)
          .post("/api/v1/categories")
          .send({ code: "NO_AUTH", name: "No Auth" }),
        request(app).get("/api/v1/brands"),
        request(app)
          .post("/api/v1/brands")
          .send({ code: "NO_AUTH", name: "No Auth" }),
        request(app).get("/api/v1/products"),
        request(app).get(`/api/v1/products/${randomUUID()}`),
        request(app)
          .post("/api/v1/products")
          .send({ code: "NO_AUTH", name: "No Auth" }),
        request(app)
          .put(`/api/v1/products/${randomUUID()}`)
          .send({ name: "No Auth" }),
        request(app)
          .post(`/api/v1/products/${randomUUID()}/variants`)
          .send({ sku: "NO_AUTH" }),
        request(app)
          .put(`/api/v1/products/${randomUUID()}/variants/${randomUUID()}`)
          .send({ name: "No Auth" }),
      ];

      const responses = await Promise.all(endpoints);
      for (const res of responses) {
        expect(res.status).toBe(401);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe("AUTHENTICATION_ERROR");
      }
    });

    it("should allow all operational roles (SUPER_ADMIN, BRANCH_ADMIN, DRIVER, FINANCE) to read catalog", async () => {
      const tokens = [
        superAdminToken,
        branchAdminToken,
        driverToken,
        financeToken,
      ];

      for (const token of tokens) {
        const catRes = await request(app)
          .get("/api/v1/categories")
          .set("Authorization", `Bearer ${token}`);
        expect(catRes.status).toBe(200);
        expect(catRes.body.success).toBe(true);

        const brandRes = await request(app)
          .get("/api/v1/brands")
          .set("Authorization", `Bearer ${token}`);
        expect(brandRes.status).toBe(200);
        expect(brandRes.body.success).toBe(true);

        const prodRes = await request(app)
          .get("/api/v1/products")
          .set("Authorization", `Bearer ${token}`);
        expect(prodRes.status).toBe(200);
        expect(prodRes.body.success).toBe(true);
      }
    });

    it("should forbid BRANCH_ADMIN, DRIVER, and FINANCE from write operations (403)", async () => {
      const nonAdminTokens = [branchAdminToken, driverToken, financeToken];

      for (const token of nonAdminTokens) {
        // Attempt Create Category
        const catRes = await request(app)
          .post("/api/v1/categories")
          .set("Authorization", `Bearer ${token}`)
          .send({ code: `FORBIDDEN_CAT_${Date.now()}`, name: "Forbidden" });
        expect(catRes.status).toBe(403);
        expect(catRes.body.error.code).toBe("AUTHORIZATION_ERROR");

        // Attempt Create Brand
        const brandRes = await request(app)
          .post("/api/v1/brands")
          .set("Authorization", `Bearer ${token}`)
          .send({ code: `FORBIDDEN_BRAND_${Date.now()}`, name: "Forbidden" });
        expect(brandRes.status).toBe(403);
        expect(brandRes.body.error.code).toBe("AUTHORIZATION_ERROR");

        // Attempt Create Product
        const prodRes = await request(app)
          .post("/api/v1/products")
          .set("Authorization", `Bearer ${token}`)
          .send({
            categoryId: randomUUID(),
            brandId: randomUUID(),
            code: "FORBIDDEN_PROD",
            name: "Forbidden",
          });
        expect(prodRes.status).toBe(403);
        expect(prodRes.body.error.code).toBe("AUTHORIZATION_ERROR");

        // Attempt Update Product
        const updateRes = await request(app)
          .put(`/api/v1/products/${randomUUID()}`)
          .set("Authorization", `Bearer ${token}`)
          .send({ name: "Forbidden" });
        expect(updateRes.status).toBe(403);
        expect(updateRes.body.error.code).toBe("AUTHORIZATION_ERROR");

        // Attempt Create Variant
        const varRes = await request(app)
          .post(`/api/v1/products/${randomUUID()}/variants`)
          .set("Authorization", `Bearer ${token}`)
          .send({ sku: "FORBIDDEN-SKU" });
        expect(varRes.status).toBe(403);
        expect(varRes.body.error.code).toBe("AUTHORIZATION_ERROR");
      }
    });
  });

  // ============================================================
  // 2. Category & Brand Management Endpoints
  // ============================================================
  describe("2. Category & Brand Management", () => {
    const testCategoryCode = `CAT_E2E_${Date.now()}`;
    const testBrandCode = `BRAND_E2E_${Date.now()}`;

    let createdCategoryId: string;
    let createdBrandId: string;

    it("POST /api/v1/categories — should create category with valid data (201)", async () => {
      const res = await request(app)
        .post("/api/v1/categories")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          code: testCategoryCode,
          name: "E2E Test Category",
          description: "Created via automated E2E tests",
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      const data: CategoryDto = res.body.data;
      expect(data.code).toBe(testCategoryCode);
      expect(data.name).toBe("E2E Test Category");
      expect(data.isActive).toBe(true);
      expect(res.body.meta?.correlationId).toBeDefined();

      createdCategoryId = data.id;
      cleanup.categoryIds.push(createdCategoryId);
    });

    it("POST /api/v1/categories — should reject duplicate category code (409)", async () => {
      const res = await request(app)
        .post("/api/v1/categories")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          code: testCategoryCode,
          name: "Duplicate Category",
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe("CONFLICT");
      expect(res.body.error.message).toContain("already in use");
    });

    it("POST /api/v1/categories — should reject invalid slug format (400)", async () => {
      const res = await request(app)
        .post("/api/v1/categories")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          code: "invalid slug with spaces",
          name: "Invalid Slug Category",
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("GET /api/v1/categories — should list categories including the created category", async () => {
      const res = await request(app)
        .get("/api/v1/categories")
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const list: CategoryDto[] = res.body.data;
      expect(Array.isArray(list)).toBe(true);
      const found = list.find((c) => c.id === createdCategoryId);
      expect(found).toBeDefined();
      expect(found?.code).toBe(testCategoryCode);
    });

    it("POST /api/v1/brands — should create brand with valid data (201)", async () => {
      const res = await request(app)
        .post("/api/v1/brands")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          code: testBrandCode,
          name: "E2E Test Brand",
          description: "Brand created during E2E verification",
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      const data: BrandDto = res.body.data;
      expect(data.code).toBe(testBrandCode);
      expect(data.name).toBe("E2E Test Brand");
      expect(data.isActive).toBe(true);

      createdBrandId = data.id;
      cleanup.brandIds.push(createdBrandId);
    });

    it("POST /api/v1/brands — should reject duplicate brand code (409)", async () => {
      const res = await request(app)
        .post("/api/v1/brands")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          code: testBrandCode,
          name: "Duplicate Brand",
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe("CONFLICT");
    });

    it("GET /api/v1/brands — should list brands including the created brand", async () => {
      const res = await request(app)
        .get("/api/v1/brands")
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const list: BrandDto[] = res.body.data;
      const found = list.find((b) => b.id === createdBrandId);
      expect(found).toBeDefined();
      expect(found?.code).toBe(testBrandCode);
    });
  });

  // ============================================================
  // 3. Product & Initial Variants Creation Endpoints
  // ============================================================
  describe("3. Product Lifecycle & Validation", () => {
    let validCategoryId: string;
    let validBrandId: string;
    let createdProductId: string;
    const testProductCode = `PROD_E2E_${Date.now()}`;
    const testSku1 = `SKU-E2E-1-${Date.now()}`;
    const testSku2 = `SKU-E2E-2-${Date.now()}`;

    beforeAll(async () => {
      // Create supporting category and brand
      const [cat] = await db
        .insert(productCategoriesTable)
        .values({
          code: `CAT_PROD_${Date.now()}`,
          name: "Category for Products",
        })
        .returning();
      validCategoryId = cat!.id;
      cleanup.categoryIds.push(validCategoryId);

      const [brand] = await db
        .insert(brandsTable)
        .values({
          code: `BRAND_PROD_${Date.now()}`,
          name: "Brand for Products",
        })
        .returning();
      validBrandId = brand!.id;
      cleanup.brandIds.push(validBrandId);
    });

    it("POST /api/v1/products — should reject creation with non-existent categoryId (404)", async () => {
      const res = await request(app)
        .post("/api/v1/products")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          categoryId: randomUUID(), // non-existent
          brandId: validBrandId,
          code: `PROD_FAIL_${Date.now()}`,
          name: "Nonexistent Category Product",
        });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe("NOT_FOUND");
    });

    it("POST /api/v1/products — should reject creation with non-existent brandId (404)", async () => {
      const res = await request(app)
        .post("/api/v1/products")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          categoryId: validCategoryId,
          brandId: randomUUID(), // non-existent
          code: `PROD_FAIL_${Date.now()}`,
          name: "Nonexistent Brand Product",
        });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe("NOT_FOUND");
    });

    it("POST /api/v1/products — should reject duplicate SKUs within initial variants payload (409)", async () => {
      const res = await request(app)
        .post("/api/v1/products")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          categoryId: validCategoryId,
          brandId: validBrandId,
          code: `PROD_DUP_SKU_${Date.now()}`,
          name: "Duplicate SKU Product",
          variants: [
            {
              sku: "DUP-SKU-SAME",
              name: "Variant 1",
              sizeVolume: "350ml",
              packagingType: "RGB",
              unitsPerCrate: 24,
              unitPrice: "25.00",
            },
            {
              sku: "DUP-SKU-SAME", // Duplicate
              name: "Variant 2",
              sizeVolume: "500ml",
              packagingType: "PET",
              unitsPerCrate: 12,
              unitPrice: "30.00",
            },
          ],
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe("CONFLICT");
      expect(res.body.error.message).toContain("Duplicate SKU");
    });

    it("POST /api/v1/products — should create product with inline initial variants (201)", async () => {
      const res = await request(app)
        .post("/api/v1/products")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          categoryId: validCategoryId,
          brandId: validBrandId,
          code: testProductCode,
          name: "E2E Regular Soft Drink",
          description: "Full beverage specifications",
          variants: [
            {
              sku: testSku1,
              name: "350ml RGB Bottle",
              sizeVolume: "350ml",
              packagingType: "RGB",
              unitsPerCrate: 24,
              unitPrice: "25.00",
            },
            {
              sku: testSku2,
              name: "500ml PET Bottle",
              sizeVolume: "500ml",
              packagingType: "PET",
              unitsPerCrate: 12,
              unitPrice: 32.5, // Number coerced to formatted decimal string
            },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      const data: ProductDetailDto = res.body.data;
      expect(data.code).toBe(testProductCode);
      expect(data.name).toBe("E2E Regular Soft Drink");
      expect(data.category?.id).toBe(validCategoryId);
      expect(data.brand?.id).toBe(validBrandId);
      expect(data.variants).toHaveLength(2);

      const v1 = data.variants.find((v) => v.sku === testSku1);
      expect(v1).toBeDefined();
      expect(v1?.unitsPerCrate).toBe(24);
      expect(v1?.unitPrice).toBe("25.00");

      const v2 = data.variants.find((v) => v.sku === testSku2);
      expect(v2).toBeDefined();
      expect(v2?.unitPrice).toBe("32.50");

      createdProductId = data.id;
      cleanup.productIds.push(createdProductId);
      data.variants.forEach((v) => cleanup.variantIds.push(v.id));
    });

    it("POST /api/v1/products — should reject duplicate product code (409)", async () => {
      const res = await request(app)
        .post("/api/v1/products")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          categoryId: validCategoryId,
          brandId: validBrandId,
          code: testProductCode, // Already in use
          name: "Duplicate Code Product",
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe("CONFLICT");
      expect(res.body.error.message).toContain("already in use");
    });

    it("GET /api/v1/products/:id — should retrieve product detail with full relational associations", async () => {
      const res = await request(app)
        .get(`/api/v1/products/${createdProductId}`)
        .set("Authorization", `Bearer ${branchAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const data: ProductDetailDto = res.body.data;
      expect(data.id).toBe(createdProductId);
      expect(data.category?.id).toBe(validCategoryId);
      expect(data.brand?.id).toBe(validBrandId);
      expect(data.variants).toHaveLength(2);
    });

    it("GET /api/v1/products/:id — should return 404 for non-existent product", async () => {
      const res = await request(app)
        .get(`/api/v1/products/${randomUUID()}`)
        .set("Authorization", `Bearer ${driverToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe("NOT_FOUND");
    });

    it("PUT /api/v1/products/:id — should update product metadata (200)", async () => {
      const res = await request(app)
        .put(`/api/v1/products/${createdProductId}`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          name: "E2E Regular Soft Drink (Updated)",
          description: "Updated beverage description",
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe("E2E Regular Soft Drink (Updated)");
      expect(res.body.data.description).toBe("Updated beverage description");
    });

    it("PUT /api/v1/products/:id — should support soft deactivation without deleting records", async () => {
      const res = await request(app)
        .put(`/api/v1/products/${createdProductId}`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          isActive: false,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.isActive).toBe(false);

      // Verify product is still retrievable by ID
      const getRes = await request(app)
        .get(`/api/v1/products/${createdProductId}`)
        .set("Authorization", `Bearer ${superAdminToken}`);
      expect(getRes.status).toBe(200);
      expect(getRes.body.data.isActive).toBe(false);

      // Re-activate for further test queries
      await request(app)
        .put(`/api/v1/products/${createdProductId}`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({ isActive: true });
    });
  });

  // ============================================================
  // 4. Product Variant Management Endpoints
  // ============================================================
  describe("4. Variant Creation, Updates & Invariant Enforcement", () => {
    let parentProductId: string;
    let createdVariantId: string;
    const testSku = `SKU-VAR-${Date.now()}`;

    beforeAll(async () => {
      // Create a dedicated parent product
      const [cat] = await db
        .insert(productCategoriesTable)
        .values({ code: `CAT_VAR_${Date.now()}`, name: "Var Cat" })
        .returning();
      cleanup.categoryIds.push(cat!.id);

      const [brand] = await db
        .insert(brandsTable)
        .values({ code: `BRAND_VAR_${Date.now()}`, name: "Var Brand" })
        .returning();
      cleanup.brandIds.push(brand!.id);

      const [product] = await db
        .insert(productsTable)
        .values({
          categoryId: cat!.id,
          brandId: brand!.id,
          code: `PROD_FOR_VAR_${Date.now()}`,
          name: "Parent Product for Variants",
        })
        .returning();
      parentProductId = product!.id;
      cleanup.productIds.push(parentProductId);
    });

    it("POST /api/v1/products/:id/variants — should create variant under existing product (201)", async () => {
      const res = await request(app)
        .post(`/api/v1/products/${parentProductId}/variants`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          sku: testSku,
          name: "1L Family Pack PET",
          sizeVolume: "1000ml",
          packagingType: "PET",
          unitsPerCrate: 6,
          unitPrice: "48.00",
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      const data: VariantDto = res.body.data;
      expect(data.sku).toBe(testSku);
      expect(data.unitsPerCrate).toBe(6);
      expect(data.unitPrice).toBe("48.00");
      expect(data.isActive).toBe(true);

      createdVariantId = data.id;
      cleanup.variantIds.push(createdVariantId);
    });

    it("POST /api/v1/products/:id/variants — should reject creation under non-existent product (404)", async () => {
      const res = await request(app)
        .post(`/api/v1/products/${randomUUID()}/variants`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          sku: `SKU-GHOST-${Date.now()}`,
          name: "Ghost Variant",
          sizeVolume: "500ml",
          packagingType: "PET",
          unitsPerCrate: 12,
          unitPrice: "20.00",
        });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe("NOT_FOUND");
    });

    it("POST /api/v1/products/:id/variants — should reject duplicate SKU (409)", async () => {
      const res = await request(app)
        .post(`/api/v1/products/${parentProductId}/variants`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          sku: testSku, // Already created above
          name: "Duplicate SKU Attempt",
          sizeVolume: "1000ml",
          packagingType: "PET",
          unitsPerCrate: 6,
          unitPrice: "50.00",
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe("CONFLICT");
      expect(res.body.error.message).toContain("already in use");
    });

    it("POST /api/v1/products/:id/variants — should reject unitsPerCrate < 1 (400)", async () => {
      const res = await request(app)
        .post(`/api/v1/products/${parentProductId}/variants`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          sku: `SKU-ZERO-${Date.now()}`,
          name: "Invalid Crate Factor",
          sizeVolume: "350ml",
          packagingType: "RGB",
          unitsPerCrate: 0, // Must be >= 1
          unitPrice: "25.00",
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("POST /api/v1/products/:id/variants — should reject negative unitPrice (400)", async () => {
      const res = await request(app)
        .post(`/api/v1/products/${parentProductId}/variants`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          sku: `SKU-NEG-${Date.now()}`,
          name: "Negative Price",
          sizeVolume: "350ml",
          packagingType: "RGB",
          unitsPerCrate: 24,
          unitPrice: -10, // Negative
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("PUT /api/v1/products/:id/variants/:variantId — should update variant details (200)", async () => {
      const res = await request(app)
        .put(`/api/v1/products/${parentProductId}/variants/${createdVariantId}`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          name: "1L Family Pack PET (Price Adjusted)",
          unitPrice: "52.00",
          unitsPerCrate: 6,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe("1L Family Pack PET (Price Adjusted)");
      expect(res.body.data.unitPrice).toBe("52.00");
    });

    it("PUT /api/v1/products/:id/variants/:variantId — should soft deactivate variant without deleting (200)", async () => {
      const res = await request(app)
        .put(`/api/v1/products/${parentProductId}/variants/${createdVariantId}`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          isActive: false,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.isActive).toBe(false);

      // Verify variant remains linked in parent product detail
      const productRes = await request(app)
        .get(`/api/v1/products/${parentProductId}`)
        .set("Authorization", `Bearer ${superAdminToken}`);
      expect(productRes.status).toBe(200);
      const variant = productRes.body.data.variants.find(
        (v: VariantDto) => v.id === createdVariantId,
      );
      expect(variant).toBeDefined();
      expect(variant.isActive).toBe(false);
    });
  });

  // ============================================================
  // 5. Catalog Search, Filtering & Pagination Endpoints
  // ============================================================
  describe("5. Catalog Querying & Pagination", () => {
    it("GET /api/v1/products — should return paginated envelope with metadata", async () => {
      const res = await request(app)
        .get("/api/v1/products?page=1&limit=5")
        .set("Authorization", `Bearer ${financeToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const data: PaginatedProductsDto = res.body.data;
      expect(Array.isArray(data.items)).toBe(true);
      expect(data.pagination).toBeDefined();
      expect(data.pagination.page).toBe(1);
      expect(data.pagination.limit).toBe(5);
      expect(typeof data.pagination.total).toBe("number");
      expect(typeof data.pagination.totalPages).toBe("number");
    });

    it("GET /api/v1/products — should filter by search term matching name or code", async () => {
      const res = await request(app)
        .get("/api/v1/products?search=Soft")
        .set("Authorization", `Bearer ${driverToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.items)).toBe(true);
    });

    it("GET /api/v1/products — should filter by active status", async () => {
      const activeRes = await request(app)
        .get("/api/v1/products?isActive=true")
        .set("Authorization", `Bearer ${branchAdminToken}`);

      expect(activeRes.status).toBe(200);
      for (const item of activeRes.body.data.items) {
        expect(item.isActive).toBe(true);
      }
    });
  });
});
