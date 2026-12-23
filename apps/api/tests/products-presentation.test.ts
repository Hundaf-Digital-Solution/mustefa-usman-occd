import { describe, it, expect, vi } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { createApp } from "../src/app/app.js";
import {
  ProductsController,
  toCategoryDto,
  toBrandDto,
  toVariantDto,
  toProductDetailDto,
  toPaginatedProductsDto,
} from "../src/modules/products/presentation/products.controller.js";
import { CategoryEntity } from "../src/modules/products/domain/category.entity.js";
import { BrandEntity } from "../src/modules/products/domain/brand.entity.js";
import { ProductEntity } from "../src/modules/products/domain/product.entity.js";
import { ProductVariantEntity } from "../src/modules/products/domain/product-variant.entity.js";
import { ProductAggregate } from "../src/modules/products/application/ports/product-repository.port.js";
import { AppRequest } from "../src/shared/types/index.js";
import { Response } from "express";

describe("Milestone 2B — Slice 5: Products Presentation Layer", () => {
  const app = createApp();

  describe("1. Route Protection & Mounting", () => {
    it("GET /api/v1/categories should return 401 when unauthenticated", async () => {
      const res = await request(app).get("/api/v1/categories");
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe("AUTHENTICATION_ERROR");
    });

    it("POST /api/v1/categories should return 401 when unauthenticated", async () => {
      const res = await request(app).post("/api/v1/categories").send({
        code: "CAT_TEST",
        name: "Test Category",
      });
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("GET /api/v1/brands should return 401 when unauthenticated", async () => {
      const res = await request(app).get("/api/v1/brands");
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/brands should return 401 when unauthenticated", async () => {
      const res = await request(app).post("/api/v1/brands").send({
        code: "BRAND_TEST",
        name: "Test Brand",
      });
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("GET /api/v1/products should return 401 when unauthenticated", async () => {
      const res = await request(app).get("/api/v1/products");
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("GET /api/v1/products/:id should return 401 when unauthenticated", async () => {
      const res = await request(app).get(`/api/v1/products/${randomUUID()}`);
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/products should return 401 when unauthenticated", async () => {
      const res = await request(app).post("/api/v1/products").send({
        code: "PROD_TEST",
        name: "Test Product",
      });
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("PUT /api/v1/products/:id should return 401 when unauthenticated", async () => {
      const res = await request(app)
        .put(`/api/v1/products/${randomUUID()}`)
        .send({ name: "Updated" });
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/products/:id/variants should return 401 when unauthenticated", async () => {
      const res = await request(app)
        .post(`/api/v1/products/${randomUUID()}/variants`)
        .send({ sku: "VAR-1" });
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("PUT /api/v1/products/:id/variants/:variantId should return 401 when unauthenticated", async () => {
      const res = await request(app)
        .put(`/api/v1/products/${randomUUID()}/variants/${randomUUID()}`)
        .send({ name: "Updated Variant" });
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  describe("2. DTO Serialization & Formatting", () => {
    it("toCategoryDto should serialize dates and preserve fields", () => {
      const cat = CategoryEntity.create({
        code: "CARBONATED",
        name: "Carbonated Drinks",
        description: "Fizzy sodas",
      });

      const dto = toCategoryDto(cat);
      expect(dto.id).toBe(cat.id);
      expect(dto.code).toBe("CARBONATED");
      expect(dto.name).toBe("Carbonated Drinks");
      expect(dto.description).toBe("Fizzy sodas");
      expect(dto.isActive).toBe(true);
      expect(typeof dto.createdAt).toBe("string");
      expect(typeof dto.updatedAt).toBe("string");
    });

    it("toBrandDto should serialize dates and preserve fields", () => {
      const brand = BrandEntity.create({
        code: "COCA_COLA",
        name: "Coca-Cola",
      });

      const dto = toBrandDto(brand);
      expect(dto.id).toBe(brand.id);
      expect(dto.code).toBe("COCA_COLA");
      expect(dto.name).toBe("Coca-Cola");
      expect(dto.description).toBeNull();
      expect(dto.isActive).toBe(true);
    });

    it("toVariantDto should format price and crate factors", () => {
      const variant = ProductVariantEntity.create({
        productId: randomUUID(),
        sku: "CC-RGB-350",
        name: "350ml Glass Bottle",
        sizeVolume: "350ml",
        packagingType: "RGB",
        unitsPerCrate: 24,
        unitPrice: "25.00",
      });

      const dto = toVariantDto(variant);
      expect(dto.sku).toBe("CC-RGB-350");
      expect(dto.unitsPerCrate).toBe(24);
      expect(dto.unitPrice).toBe("25.00");
    });

    it("toProductDetailDto should assemble product aggregate with nested relations", () => {
      const product = ProductEntity.create({
        categoryId: randomUUID(),
        brandId: randomUUID(),
        code: "COCA_COLA_REG",
        name: "Coca-Cola Regular",
      });
      const category = CategoryEntity.create({
        code: "CARBONATED",
        name: "Carbonated",
      });
      const brand = BrandEntity.create({
        code: "COCA_COLA",
        name: "Coca-Cola",
      });
      const variant = ProductVariantEntity.create({
        productId: product.id,
        sku: "CC-RGB-350",
        name: "350ml RGB",
        sizeVolume: "350ml",
        packagingType: "RGB",
        unitsPerCrate: 24,
        unitPrice: "25.00",
      });

      const agg: ProductAggregate = {
        product,
        category,
        brand,
        variants: [variant],
      };

      const dto = toProductDetailDto(agg);
      expect(dto.id).toBe(product.id);
      expect(dto.code).toBe("COCA_COLA_REG");
      expect(dto.category?.code).toBe("CARBONATED");
      expect(dto.brand?.code).toBe("COCA_COLA");
      expect(dto.variants).toHaveLength(1);
      expect(dto.variants?.[0]?.sku).toBe("CC-RGB-350");
    });

    it("toPaginatedProductsDto should encapsulate items and metadata", () => {
      const product = ProductEntity.create({
        categoryId: randomUUID(),
        brandId: randomUUID(),
        code: "SPRITE_REG",
        name: "Sprite Regular",
      });

      const paginated = toPaginatedProductsDto({
        items: [{ product, variants: [] }],
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
      });

      expect(paginated.items).toHaveLength(1);
      expect(paginated.pagination.total).toBe(1);
      expect(paginated.pagination.page).toBe(1);
      expect(paginated.pagination.totalPages).toBe(1);
    });
  });

  describe("3. Controller Direct Orchestration & Error Handling", () => {
    const mockListProductsUseCase = { execute: vi.fn() };
    const mockGetProductByIdUseCase = { execute: vi.fn() };
    const mockCreateProductUseCase = { execute: vi.fn() };
    const mockUpdateProductUseCase = { execute: vi.fn() };
    const mockCreateVariantUseCase = { execute: vi.fn() };
    const mockUpdateVariantUseCase = { execute: vi.fn() };
    const mockListCategoriesUseCase = { execute: vi.fn() };
    const mockCreateCategoryUseCase = { execute: vi.fn() };
    const mockListBrandsUseCase = { execute: vi.fn() };
    const mockCreateBrandUseCase = { execute: vi.fn() };

    const controller = new ProductsController(
      mockListProductsUseCase as any,
      mockGetProductByIdUseCase as any,
      mockCreateProductUseCase as any,
      mockUpdateProductUseCase as any,
      mockCreateVariantUseCase as any,
      mockUpdateVariantUseCase as any,
      mockListCategoriesUseCase as any,
      mockCreateCategoryUseCase as any,
      mockListBrandsUseCase as any,
      mockCreateBrandUseCase as any,
    );

    it("createCategory should validate schema and return 201", async () => {
      const category = CategoryEntity.create({
        code: "ENERGY",
        name: "Energy Drinks",
      });
      mockCreateCategoryUseCase.execute.mockResolvedValue(category);

      const req = {
        body: { code: "ENERGY", name: "Energy Drinks" },
        correlationId: "corr-123",
      } as unknown as AppRequest;

      let responseStatus = 0;
      let responseBody: any = null;
      const res = {
        status: (code: number) => {
          responseStatus = code;
          return {
            json: (body: any) => {
              responseBody = body;
            },
          };
        },
      } as unknown as Response;
      const next = vi.fn();

      await controller.createCategory(req, res, next);

      expect(next).not.toHaveBeenCalled();
      expect(responseStatus).toBe(201);
      expect(responseBody.success).toBe(true);
      expect(responseBody.data.code).toBe("ENERGY");
      expect(responseBody.meta.correlationId).toBe("corr-123");
    });

    it("createCategory should invoke next with ZodError when code is missing", async () => {
      const req = {
        body: { name: "Energy Drinks" }, // missing code
      } as unknown as AppRequest;

      const res = {} as unknown as Response;
      const next = vi.fn();

      await controller.createCategory(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      const error = next.mock.calls[0]?.[0] as Error;
      expect(error.name).toBe("ZodError");
    });

    it("createBrand should validate schema and return 201", async () => {
      const brand = BrandEntity.create({
        code: "FANTA",
        name: "Fanta",
      });
      mockCreateBrandUseCase.execute.mockResolvedValue(brand);

      const req = {
        body: { code: "FANTA", name: "Fanta" },
        correlationId: "corr-456",
      } as unknown as AppRequest;

      let responseStatus = 0;
      let responseBody: any = null;
      const res = {
        status: (code: number) => {
          responseStatus = code;
          return {
            json: (body: any) => {
              responseBody = body;
            },
          };
        },
      } as unknown as Response;
      const next = vi.fn();

      await controller.createBrand(req, res, next);

      expect(next).not.toHaveBeenCalled();
      expect(responseStatus).toBe(201);
      expect(responseBody.data.code).toBe("FANTA");
    });

    it("createProduct should validate schema and return 201", async () => {
      const testCategoryId = randomUUID();
      const testBrandId = randomUUID();
      const product = ProductEntity.create({
        categoryId: testCategoryId,
        brandId: testBrandId,
        code: "FANTA_ORANGE",
        name: "Fanta Orange",
      });
      const agg: ProductAggregate = {
        product,
        variants: [],
      };
      mockCreateProductUseCase.execute.mockResolvedValue(agg);

      const req = {
        body: {
          categoryId: testCategoryId,
          brandId: testBrandId,
          code: "FANTA_ORANGE",
          name: "Fanta Orange",
        },
        correlationId: "corr-789",
      } as unknown as AppRequest;

      let responseStatus = 0;
      let responseBody: any = null;
      const res = {
        status: (code: number) => {
          responseStatus = code;
          return {
            json: (body: any) => {
              responseBody = body;
            },
          };
        },
      } as unknown as Response;
      const next = vi.fn();

      await controller.createProduct(req, res, next);

      expect(next).not.toHaveBeenCalled();
      expect(responseStatus).toBe(201);
      expect(responseBody.data.code).toBe("FANTA_ORANGE");
    });

    it("createVariant should validate schema and return 201", async () => {
      const testProductId = randomUUID();
      const variant = ProductVariantEntity.create({
        productId: testProductId,
        sku: "FO-PET-500",
        name: "500ml Plastic",
        sizeVolume: "500ml",
        packagingType: "PET",
        unitsPerCrate: 12,
        unitPrice: "30.00",
      });
      mockCreateVariantUseCase.execute.mockResolvedValue(variant);

      const req = {
        params: { id: testProductId },
        body: {
          sku: "FO-PET-500",
          name: "500ml Plastic",
          sizeVolume: "500ml",
          packagingType: "PET",
          unitsPerCrate: 12,
          unitPrice: "30.00",
        },
      } as unknown as AppRequest;

      let responseStatus = 0;
      let responseBody: any = null;
      const res = {
        status: (code: number) => {
          responseStatus = code;
          return {
            json: (body: any) => {
              responseBody = body;
            },
          };
        },
      } as unknown as Response;
      const next = vi.fn();

      await controller.createVariant(req, res, next);

      expect(next).not.toHaveBeenCalled();
      expect(responseStatus).toBe(201);
      expect(responseBody.data.sku).toBe("FO-PET-500");
    });
  });
});
