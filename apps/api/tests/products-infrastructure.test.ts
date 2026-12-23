import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { eq } from "drizzle-orm";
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
import { DrizzleCategoryRepository } from "../src/modules/products/infrastructure/drizzle-category.repository.js";
import { DrizzleBrandRepository } from "../src/modules/products/infrastructure/drizzle-brand.repository.js";
import { DrizzleProductRepository } from "../src/modules/products/infrastructure/drizzle-product.repository.js";
import { DrizzleProductReadAdapter } from "../src/modules/products/infrastructure/drizzle-product-read.adapter.js";
import { CategoryEntity } from "../src/modules/products/domain/category.entity.js";
import { BrandEntity } from "../src/modules/products/domain/brand.entity.js";
import { ProductEntity } from "../src/modules/products/domain/product.entity.js";
import { ProductVariantEntity } from "../src/modules/products/domain/product-variant.entity.js";
import { PACKAGING_TYPES } from "../src/modules/products/domain/product.types.js";

describe("Milestone 2B: Product Catalog Infrastructure Repositories", () => {
  let isDbOnline = false;

  const categoryRepo = new DrizzleCategoryRepository(db);
  const brandRepo = new DrizzleBrandRepository(db);
  const productRepo = new DrizzleProductRepository(db);
  const productReadAdapter = new DrizzleProductReadAdapter(db);

  const cleanup = {
    variantIds: [] as string[],
    productIds: [] as string[],
    brandIds: [] as string[],
    categoryIds: [] as string[],
  };

  beforeAll(async () => {
    isDbOnline = await checkDatabaseConnection();
    expect(isDbOnline).toBe(true);
  });

  afterAll(async () => {
    if (!isDbOnline) return;

    for (const id of cleanup.variantIds) {
      await db
        .delete(productVariantsTable)
        .where(eq(productVariantsTable.id, id));
    }
    for (const id of cleanup.productIds) {
      await db.delete(productsTable).where(eq(productsTable.id, id));
    }
    for (const id of cleanup.brandIds) {
      await db.delete(brandsTable).where(eq(brandsTable.id, id));
    }
    for (const id of cleanup.categoryIds) {
      await db
        .delete(productCategoriesTable)
        .where(eq(productCategoriesTable.id, id));
    }
  });

  describe("DrizzleCategoryRepository", () => {
    const testCode = `TEST_CAT_${Date.now()}`;

    it("should persist and retrieve a category", async () => {
      const category = CategoryEntity.create({
        code: testCode,
        name: "Test RGB Category",
        description: "Integration test category description",
      });

      cleanup.categoryIds.push(category.id);

      const created = await categoryRepo.create(category);
      expect(created.id).toBe(category.id);
      expect(created.code).toBe(testCode);
      expect(created.name).toBe("Test RGB Category");
      expect(created.isActive).toBe(true);

      const byId = await categoryRepo.findById(category.id);
      expect(byId).not.toBeNull();
      expect(byId?.code).toBe(testCode);

      const byCode = await categoryRepo.findByCode(testCode);
      expect(byCode).not.toBeNull();
      expect(byCode?.id).toBe(category.id);
    });

    it("should list categories with search and status filtering", async () => {
      const list = await categoryRepo.list({ search: testCode });
      expect(list.length).toBeGreaterThanOrEqual(1);
      expect(list.some((c) => c.code === testCode)).toBe(true);
    });

    it("should update category details and active status", async () => {
      const category = await categoryRepo.findByCode(testCode);
      expect(category).not.toBeNull();

      category!.updateDetails({ name: "Updated Test Category" });
      category!.deactivate();

      const updated = await categoryRepo.update(category!);
      expect(updated.name).toBe("Updated Test Category");
      expect(updated.isActive).toBe(false);

      const retrieved = await categoryRepo.findById(category!.id);
      expect(retrieved?.isActive).toBe(false);
      expect(retrieved?.name).toBe("Updated Test Category");
    });
  });

  describe("DrizzleBrandRepository", () => {
    const testCode = `TEST_BRD_${Date.now()}`;

    it("should persist and retrieve a brand", async () => {
      const brand = BrandEntity.create({
        code: testCode,
        name: "Test Brand Beverage",
        description: "Integration test brand description",
      });

      cleanup.brandIds.push(brand.id);

      const created = await brandRepo.create(brand);
      expect(created.id).toBe(brand.id);
      expect(created.code).toBe(testCode);
      expect(created.name).toBe("Test Brand Beverage");

      const byId = await brandRepo.findById(brand.id);
      expect(byId).not.toBeNull();
      expect(byId?.code).toBe(testCode);

      const byCode = await brandRepo.findByCode(testCode);
      expect(byCode).not.toBeNull();
      expect(byCode?.id).toBe(brand.id);
    });

    it("should list and update brands", async () => {
      const list = await brandRepo.list({ search: testCode });
      expect(list.length).toBeGreaterThanOrEqual(1);

      const brand = list[0]!;
      brand.updateDetails({ name: "Updated Brand Name" });
      const updated = await brandRepo.update(brand);
      expect(updated.name).toBe("Updated Brand Name");
    });
  });

  describe("DrizzleProductRepository & DrizzleProductReadAdapter", () => {
    let categoryId: string;
    let brandId: string;
    let productId: string;
    let variantId: string;
    const prodCode = `TEST_PRD_${Date.now()}`;
    const skuCode = `TEST_SKU_${Date.now()}`;

    beforeAll(async () => {
      // Create supporting category and brand
      const cat = CategoryEntity.create({
        code: `CAT_FOR_PRD_${Date.now()}`,
        name: "Category For Product Test",
      });
      cleanup.categoryIds.push(cat.id);
      const createdCat = await categoryRepo.create(cat);
      categoryId = createdCat.id;

      const brd = BrandEntity.create({
        code: `BRD_FOR_PRD_${Date.now()}`,
        name: "Brand For Product Test",
      });
      cleanup.brandIds.push(brd.id);
      const createdBrd = await brandRepo.create(brd);
      brandId = createdBrd.id;
    });

    it("should create and retrieve a product entity", async () => {
      const product = ProductEntity.create({
        categoryId,
        brandId,
        code: prodCode,
        name: "Test Soda 350ml",
        description: "Test drink formula",
      });
      cleanup.productIds.push(product.id);
      productId = product.id;

      const created = await productRepo.create(product);
      expect(created.id).toBe(productId);
      expect(created.code).toBe(prodCode);
      expect(created.name).toBe("Test Soda 350ml");

      const byId = await productRepo.findById(productId);
      expect(byId).not.toBeNull();
      expect(byId?.code).toBe(prodCode);

      const byCode = await productRepo.findByCode(prodCode);
      expect(byCode).not.toBeNull();
      expect(byCode?.id).toBe(productId);
    });

    it("should create and retrieve product variants", async () => {
      const variant = ProductVariantEntity.create({
        productId,
        sku: skuCode,
        name: "Test Soda 350ml RGB",
        sizeVolume: "350ml",
        packagingType: PACKAGING_TYPES.RGB,
        unitsPerCrate: 24,
        unitPrice: 25.5,
      });
      cleanup.variantIds.push(variant.id);
      variantId = variant.id;

      const createdVariant = await productRepo.createVariant(variant);
      expect(createdVariant.id).toBe(variantId);
      expect(createdVariant.sku).toBe(skuCode);
      expect(createdVariant.unitPrice).toBe("25.50");
      expect(createdVariant.unitsPerCrate).toBe(24);

      const byId = await productRepo.findVariantById(variantId);
      expect(byId).not.toBeNull();
      expect(byId?.sku).toBe(skuCode);

      const bySku = await productRepo.findVariantBySku(skuCode);
      expect(bySku).not.toBeNull();
      expect(bySku?.id).toBe(variantId);

      const variants = await productRepo.listVariantsByProductId(productId);
      expect(variants.length).toBe(1);
      expect(variants[0]?.sku).toBe(skuCode);
    });

    it("should retrieve ProductAggregate with details", async () => {
      const aggregate = await productRepo.findByIdWithDetails(productId);
      expect(aggregate).not.toBeNull();
      expect(aggregate?.product.id).toBe(productId);
      expect(aggregate?.category).not.toBeNull();
      expect(aggregate?.category?.id).toBe(categoryId);
      expect(aggregate?.brand).not.toBeNull();
      expect(aggregate?.brand?.id).toBe(brandId);
      expect(aggregate?.variants.length).toBe(1);
      expect(aggregate?.variants[0]?.id).toBe(variantId);
    });

    it("should paginate and filter products via list()", async () => {
      const result = await productRepo.list({
        search: prodCode,
        categoryId,
        brandId,
        packagingType: PACKAGING_TYPES.RGB,
        page: 1,
        limit: 10,
      });

      expect(result.total).toBeGreaterThanOrEqual(1);
      expect(result.page).toBe(1);
      expect(result.items.length).toBeGreaterThanOrEqual(1);
      expect(result.items.some((item) => item.product.id === productId)).toBe(
        true,
      );
    });

    it("should update product and variant details", async () => {
      const product = await productRepo.findById(productId);
      product!.updateDetails({ name: "Renamed Test Soda" });
      const updatedProd = await productRepo.update(product!);
      expect(updatedProd.name).toBe("Renamed Test Soda");

      const variant = await productRepo.findVariantById(variantId);
      variant!.updateDetails({ unitPrice: "30.00", unitsPerCrate: 12 });
      const updatedVariant = await productRepo.updateVariant(variant!);
      expect(updatedVariant.unitPrice).toBe("30.00");
      expect(updatedVariant.unitsPerCrate).toBe(12);
    });

    it("should verify ProductReadPort inter-module methods", async () => {
      const readModel = await productReadAdapter.getVariantById(variantId);
      expect(readModel).not.toBeNull();
      expect(readModel?.variantId).toBe(variantId);
      expect(readModel?.sku).toBe(skuCode);
      expect(readModel?.productId).toBe(productId);
      expect(readModel?.productName).toBe("Renamed Test Soda");
      expect(readModel?.categoryId).toBe(categoryId);
      expect(readModel?.brandId).toBe(brandId);
      expect(readModel?.packagingType).toBe(PACKAGING_TYPES.RGB);
      expect(readModel?.unitPrice).toBe("30.00");

      const bySkuRead = await productReadAdapter.getVariantBySku(skuCode);
      expect(bySkuRead).not.toBeNull();
      expect(bySkuRead?.variantId).toBe(variantId);

      const batchRead = await productReadAdapter.getVariantsByIds([variantId]);
      expect(batchRead.length).toBe(1);
      expect(batchRead[0]?.sku).toBe(skuCode);

      const activeCatalog = await productReadAdapter.getActiveCatalogVariants();
      expect(activeCatalog.length).toBeGreaterThanOrEqual(1);
      expect(activeCatalog.some((v) => v.variantId === variantId)).toBe(true);
    });
  });
});
