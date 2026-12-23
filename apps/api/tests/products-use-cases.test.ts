import { describe, it, expect, beforeEach } from "vitest";
import {
  CategoryRepositoryPort,
  CategoryFilterOptions,
} from "../src/modules/products/application/ports/category-repository.port.js";
import {
  BrandRepositoryPort,
  BrandFilterOptions,
} from "../src/modules/products/application/ports/brand-repository.port.js";
import {
  ProductRepositoryPort,
  ProductAggregate,
} from "../src/modules/products/application/ports/product-repository.port.js";
import { CategoryEntity } from "../src/modules/products/domain/category.entity.js";
import { BrandEntity } from "../src/modules/products/domain/brand.entity.js";
import { ProductEntity } from "../src/modules/products/domain/product.entity.js";
import { ProductVariantEntity } from "../src/modules/products/domain/product-variant.entity.js";
import {
  ProductFilterOptions,
  PaginatedResult,
  PACKAGING_TYPES,
} from "../src/modules/products/domain/product.types.js";
import { CreateCategoryUseCase } from "../src/modules/products/application/use-cases/create-category.use-case.js";
import { ListCategoriesUseCase } from "../src/modules/products/application/use-cases/list-categories.use-case.js";
import { CreateBrandUseCase } from "../src/modules/products/application/use-cases/create-brand.use-case.js";
import { ListBrandsUseCase } from "../src/modules/products/application/use-cases/list-brands.use-case.js";
import { CreateProductUseCase } from "../src/modules/products/application/use-cases/create-product.use-case.js";
import { GetProductByIdUseCase } from "../src/modules/products/application/use-cases/get-product-by-id.use-case.js";
import { ListProductsUseCase } from "../src/modules/products/application/use-cases/list-products.use-case.js";
import { UpdateProductUseCase } from "../src/modules/products/application/use-cases/update-product.use-case.js";
import { CreateVariantUseCase } from "../src/modules/products/application/use-cases/create-variant.use-case.js";
import { UpdateVariantUseCase } from "../src/modules/products/application/use-cases/update-variant.use-case.js";
import {
  NotFoundError,
  ConflictError,
  ValidationError,
} from "../src/shared/errors/app-error.js";

/**
 * In-memory fake implementations for fast, deterministic unit testing of use-case orchestration
 */
class InMemoryCategoryRepository implements CategoryRepositoryPort {
  private categories: Map<string, CategoryEntity> = new Map();

  async findById(id: string): Promise<CategoryEntity | null> {
    return this.categories.get(id) || null;
  }

  async findByCode(code: string): Promise<CategoryEntity | null> {
    for (const cat of this.categories.values()) {
      if (cat.code === code) return cat;
    }
    return null;
  }

  async list(filter?: CategoryFilterOptions): Promise<CategoryEntity[]> {
    let list = Array.from(this.categories.values());
    if (filter?.isActive !== undefined) {
      list = list.filter((c) => c.isActive === filter.isActive);
    }
    if (filter?.search) {
      const term = filter.search.toLowerCase();
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(term) ||
          c.code.toLowerCase().includes(term),
      );
    }
    return list;
  }

  async create(category: CategoryEntity): Promise<CategoryEntity> {
    this.categories.set(category.id, category);
    return category;
  }

  async update(category: CategoryEntity): Promise<CategoryEntity> {
    this.categories.set(category.id, category);
    return category;
  }
}

class InMemoryBrandRepository implements BrandRepositoryPort {
  private brands: Map<string, BrandEntity> = new Map();

  async findById(id: string): Promise<BrandEntity | null> {
    return this.brands.get(id) || null;
  }

  async findByCode(code: string): Promise<BrandEntity | null> {
    for (const brd of this.brands.values()) {
      if (brd.code === code) return brd;
    }
    return null;
  }

  async list(filter?: BrandFilterOptions): Promise<BrandEntity[]> {
    let list = Array.from(this.brands.values());
    if (filter?.isActive !== undefined) {
      list = list.filter((b) => b.isActive === filter.isActive);
    }
    if (filter?.search) {
      const term = filter.search.toLowerCase();
      list = list.filter(
        (b) =>
          b.name.toLowerCase().includes(term) ||
          b.code.toLowerCase().includes(term),
      );
    }
    return list;
  }

  async create(brand: BrandEntity): Promise<BrandEntity> {
    this.brands.set(brand.id, brand);
    return brand;
  }

  async update(brand: BrandEntity): Promise<BrandEntity> {
    this.brands.set(brand.id, brand);
    return brand;
  }
}

class InMemoryProductRepository implements ProductRepositoryPort {
  private products: Map<string, ProductEntity> = new Map();
  private variants: Map<string, ProductVariantEntity> = new Map();
  public categoryRepo?: InMemoryCategoryRepository;
  public brandRepo?: InMemoryBrandRepository;

  async findById(id: string): Promise<ProductEntity | null> {
    return this.products.get(id) || null;
  }

  async findByIdWithDetails(id: string): Promise<ProductAggregate | null> {
    const product = this.products.get(id);
    if (!product) return null;

    const category = this.categoryRepo
      ? await this.categoryRepo.findById(product.categoryId)
      : null;
    const brand = this.brandRepo
      ? await this.brandRepo.findById(product.brandId)
      : null;
    const variants = await this.listVariantsByProductId(id);

    return {
      product,
      category,
      brand,
      variants,
    };
  }

  async findByCode(code: string): Promise<ProductEntity | null> {
    for (const prod of this.products.values()) {
      if (prod.code === code) return prod;
    }
    return null;
  }

  async list(
    filter: ProductFilterOptions,
  ): Promise<PaginatedResult<ProductAggregate>> {
    let list = Array.from(this.products.values());
    if (filter.categoryId) {
      list = list.filter((p) => p.categoryId === filter.categoryId);
    }
    if (filter.brandId) {
      list = list.filter((p) => p.brandId === filter.brandId);
    }
    if (filter.isActive !== undefined) {
      list = list.filter((p) => p.isActive === filter.isActive);
    }

    const aggregates: ProductAggregate[] = [];
    for (const product of list) {
      const category = this.categoryRepo
        ? await this.categoryRepo.findById(product.categoryId)
        : null;
      const brand = this.brandRepo
        ? await this.brandRepo.findById(product.brandId)
        : null;
      const variants = await this.listVariantsByProductId(product.id);
      aggregates.push({ product, category, brand, variants });
    }

    return {
      items: aggregates,
      total: aggregates.length,
      page: filter.page || 1,
      limit: filter.limit || 20,
      totalPages: 1,
    };
  }

  async create(product: ProductEntity): Promise<ProductEntity> {
    this.products.set(product.id, product);
    return product;
  }

  async update(product: ProductEntity): Promise<ProductEntity> {
    this.products.set(product.id, product);
    return product;
  }

  async findVariantById(id: string): Promise<ProductVariantEntity | null> {
    return this.variants.get(id) || null;
  }

  async findVariantBySku(sku: string): Promise<ProductVariantEntity | null> {
    for (const v of this.variants.values()) {
      if (v.sku === sku) return v;
    }
    return null;
  }

  async listVariantsByProductId(
    productId: string,
    filter?: { isActive?: boolean },
  ): Promise<ProductVariantEntity[]> {
    let list = Array.from(this.variants.values()).filter(
      (v) => v.productId === productId,
    );
    if (filter?.isActive !== undefined) {
      list = list.filter((v) => v.isActive === filter.isActive);
    }
    return list;
  }

  async createVariant(
    variant: ProductVariantEntity,
  ): Promise<ProductVariantEntity> {
    this.variants.set(variant.id, variant);
    return variant;
  }

  async updateVariant(
    variant: ProductVariantEntity,
  ): Promise<ProductVariantEntity> {
    this.variants.set(variant.id, variant);
    return variant;
  }
}

describe("Milestone 2B: Product Catalog Application Use Cases", () => {
  let categoryRepo: InMemoryCategoryRepository;
  let brandRepo: InMemoryBrandRepository;
  let productRepo: InMemoryProductRepository;

  let createCategoryUseCase: CreateCategoryUseCase;
  let listCategoriesUseCase: ListCategoriesUseCase;
  let createBrandUseCase: CreateBrandUseCase;
  let listBrandsUseCase: ListBrandsUseCase;
  let createProductUseCase: CreateProductUseCase;
  let getProductByIdUseCase: GetProductByIdUseCase;
  let listProductsUseCase: ListProductsUseCase;
  let updateProductUseCase: UpdateProductUseCase;
  let createVariantUseCase: CreateVariantUseCase;
  let updateVariantUseCase: UpdateVariantUseCase;

  beforeEach(() => {
    categoryRepo = new InMemoryCategoryRepository();
    brandRepo = new InMemoryBrandRepository();
    productRepo = new InMemoryProductRepository();
    productRepo.categoryRepo = categoryRepo;
    productRepo.brandRepo = brandRepo;

    createCategoryUseCase = new CreateCategoryUseCase(categoryRepo);
    listCategoriesUseCase = new ListCategoriesUseCase(categoryRepo);
    createBrandUseCase = new CreateBrandUseCase(brandRepo);
    listBrandsUseCase = new ListBrandsUseCase(brandRepo);
    createProductUseCase = new CreateProductUseCase(
      productRepo,
      categoryRepo,
      brandRepo,
    );
    getProductByIdUseCase = new GetProductByIdUseCase(productRepo);
    listProductsUseCase = new ListProductsUseCase(productRepo);
    updateProductUseCase = new UpdateProductUseCase(
      productRepo,
      categoryRepo,
      brandRepo,
    );
    createVariantUseCase = new CreateVariantUseCase(productRepo);
    updateVariantUseCase = new UpdateVariantUseCase(productRepo);
  });

  describe("Categories Orchestration", () => {
    it("should successfully create a new category", async () => {
      const category = await createCategoryUseCase.execute({
        code: "RGB",
        name: "Returnable Glass Bottles",
        description: "Glass bottles requiring crate deposit tracking",
      });

      expect(category.id).toBeDefined();
      expect(category.code).toBe("RGB");
      expect(category.name).toBe("Returnable Glass Bottles");
      expect(category.isActive).toBe(true);

      const found = await categoryRepo.findById(category.id);
      expect(found).not.toBeNull();
    });

    it("should reject duplicate category code with ConflictError", async () => {
      await createCategoryUseCase.execute({
        code: "PET",
        name: "PET Bottles",
      });

      await expect(
        createCategoryUseCase.execute({
          code: "PET",
          name: "Duplicate PET",
        }),
      ).rejects.toThrow(ConflictError);
    });

    it("should delegate category listing to repository", async () => {
      await createCategoryUseCase.execute({
        code: "WATER",
        name: "Mineral Water",
      });
      await createCategoryUseCase.execute({
        code: "ENERGY",
        name: "Energy Drinks",
      });

      const list = await listCategoriesUseCase.execute();
      expect(list.length).toBe(2);
      expect(list.map((c) => c.code)).toContain("WATER");
      expect(list.map((c) => c.code)).toContain("ENERGY");
    });
  });

  describe("Brands Orchestration", () => {
    it("should successfully create a new brand", async () => {
      const brand = await createBrandUseCase.execute({
        code: "COCA_COLA",
        name: "Coca-Cola",
        description: "The Coca-Cola Company",
      });

      expect(brand.id).toBeDefined();
      expect(brand.code).toBe("COCA_COLA");
      expect(brand.name).toBe("Coca-Cola");

      const found = await brandRepo.findById(brand.id);
      expect(found).not.toBeNull();
    });

    it("should reject duplicate brand code with ConflictError", async () => {
      await createBrandUseCase.execute({
        code: "FANTA",
        name: "Fanta",
      });

      await expect(
        createBrandUseCase.execute({
          code: "FANTA",
          name: "Fanta Duplicate",
        }),
      ).rejects.toThrow(ConflictError);
    });

    it("should list brands using ListBrandsUseCase", async () => {
      await createBrandUseCase.execute({ code: "AMBO", name: "Ambo Wuha" });
      const list = await listBrandsUseCase.execute();
      expect(list.length).toBe(1);
      expect(list[0]?.code).toBe("AMBO");
    });
  });

  describe("Products Orchestration", () => {
    let categoryId: string;
    let brandId: string;

    beforeEach(async () => {
      const cat = await createCategoryUseCase.execute({
        code: "RGB",
        name: "RGB Drinks",
      });
      categoryId = cat.id;
      const brd = await createBrandUseCase.execute({
        code: "COCA_COLA",
        name: "Coca-Cola",
      });
      brandId = brd.id;
    });

    it("should successfully create a product with initial variants", async () => {
      const aggregate = await createProductUseCase.execute({
        categoryId,
        brandId,
        code: "CC_REG",
        name: "Coca-Cola Regular",
        description: "Classic sparkling soft drink",
        variants: [
          {
            sku: "CC-RGB-350",
            name: "Coca-Cola 350ml RGB",
            sizeVolume: "350ml",
            packagingType: PACKAGING_TYPES.RGB,
            unitsPerCrate: 24,
            unitPrice: "25.00",
          },
        ],
      });

      expect(aggregate.product.id).toBeDefined();
      expect(aggregate.product.code).toBe("CC_REG");
      expect(aggregate.category?.id).toBe(categoryId);
      expect(aggregate.brand?.id).toBe(brandId);
      expect(aggregate.variants.length).toBe(1);
      expect(aggregate.variants[0]?.sku).toBe("CC-RGB-350");
      expect(aggregate.variants[0]?.unitPrice).toBe("25.00");
    });

    it("should reject product creation if category does not exist", async () => {
      await expect(
        createProductUseCase.execute({
          categoryId: "99999999-9999-4999-8999-999999999999",
          brandId,
          code: "CC_REG",
          name: "Coca-Cola Regular",
        }),
      ).rejects.toThrow(NotFoundError);
    });

    it("should reject product creation if brand does not exist", async () => {
      await expect(
        createProductUseCase.execute({
          categoryId,
          brandId: "99999999-9999-4999-8999-999999999999",
          code: "CC_REG",
          name: "Coca-Cola Regular",
        }),
      ).rejects.toThrow(NotFoundError);
    });

    it("should reject duplicate product code with ConflictError", async () => {
      await createProductUseCase.execute({
        categoryId,
        brandId,
        code: "CC_REG",
        name: "Coca-Cola Regular",
      });

      await expect(
        createProductUseCase.execute({
          categoryId,
          brandId,
          code: "CC_REG",
          name: "Duplicate Coca-Cola",
        }),
      ).rejects.toThrow(ConflictError);
    });

    it("should reject duplicate variant SKUs inside initial variants input", async () => {
      await expect(
        createProductUseCase.execute({
          categoryId,
          brandId,
          code: "SPRITE_LEMON",
          name: "Sprite Lemon",
          variants: [
            {
              sku: "SPRITE-350",
              name: "Sprite 350ml",
              sizeVolume: "350ml",
              packagingType: PACKAGING_TYPES.RGB,
              unitPrice: 25,
            },
            {
              sku: "SPRITE-350",
              name: "Sprite Duplicate",
              sizeVolume: "350ml",
              packagingType: PACKAGING_TYPES.RGB,
              unitPrice: 25,
            },
          ],
        }),
      ).rejects.toThrow(ConflictError);
    });

    it("should retrieve a product by ID with GetProductByIdUseCase", async () => {
      const created = await createProductUseCase.execute({
        categoryId,
        brandId,
        code: "FANTA_ORG",
        name: "Fanta Orange",
      });

      const retrieved = await getProductByIdUseCase.execute(created.product.id);
      expect(retrieved.product.id).toBe(created.product.id);
      expect(retrieved.product.code).toBe("FANTA_ORG");
    });

    it("should throw NotFoundError when getting non-existent product", async () => {
      await expect(
        getProductByIdUseCase.execute("00000000-0000-4000-8000-000000000000"),
      ).rejects.toThrow(NotFoundError);
    });

    it("should update product details and active status", async () => {
      const created = await createProductUseCase.execute({
        categoryId,
        brandId,
        code: "PEPSI_COLA",
        name: "Pepsi Cola",
      });

      const updated = await updateProductUseCase.execute({
        id: created.product.id,
        name: "Pepsi Cola Max",
        isActive: false,
      });

      expect(updated.product.name).toBe("Pepsi Cola Max");
      expect(updated.product.isActive).toBe(false);
    });

    it("should reject update when target category does not exist", async () => {
      const created = await createProductUseCase.execute({
        categoryId,
        brandId,
        code: "MIRINDA_APP",
        name: "Mirinda Apple",
      });

      await expect(
        updateProductUseCase.execute({
          id: created.product.id,
          categoryId: "99999999-9999-4999-8999-999999999999",
        }),
      ).rejects.toThrow(NotFoundError);
    });

    it("should list products via ListProductsUseCase", async () => {
      await createProductUseCase.execute({
        categoryId,
        brandId,
        code: "DRINK_A",
        name: "Drink A",
      });
      await createProductUseCase.execute({
        categoryId,
        brandId,
        code: "DRINK_B",
        name: "Drink B",
      });

      const result = await listProductsUseCase.execute({ categoryId });
      expect(result.total).toBe(2);
      expect(result.items.length).toBe(2);
    });
  });

  describe("Variants Orchestration", () => {
    let productId: string;

    beforeEach(async () => {
      const cat = await createCategoryUseCase.execute({
        code: "RGB",
        name: "RGB",
      });
      const brd = await createBrandUseCase.execute({
        code: "COCA_COLA",
        name: "Coke",
      });
      const prod = await createProductUseCase.execute({
        categoryId: cat.id,
        brandId: brd.id,
        code: "CC_REG",
        name: "Coca-Cola Regular",
      });
      productId = prod.product.id;
    });

    it("should create a variant under an existing product", async () => {
      const variant = await createVariantUseCase.execute({
        productId,
        sku: "CC-RGB-350-BOTTLE",
        name: "Coca-Cola 350ml Bottle",
        sizeVolume: "350ml",
        packagingType: PACKAGING_TYPES.RGB,
        unitsPerCrate: 24,
        unitPrice: 25,
      });

      expect(variant.id).toBeDefined();
      expect(variant.productId).toBe(productId);
      expect(variant.sku).toBe("CC-RGB-350-BOTTLE");
      expect(variant.unitPrice).toBe("25.00");
    });

    it("should reject variant creation if parent product does not exist", async () => {
      await expect(
        createVariantUseCase.execute({
          productId: "99999999-9999-4999-8999-999999999999",
          sku: "NON-EXISTENT-SKU",
          name: "Test Variant",
          sizeVolume: "350ml",
          packagingType: PACKAGING_TYPES.RGB,
          unitPrice: 20,
        }),
      ).rejects.toThrow(NotFoundError);
    });

    it("should reject variant creation with duplicate SKU", async () => {
      await createVariantUseCase.execute({
        productId,
        sku: "CC-DUPLICATE",
        name: "Variant 1",
        sizeVolume: "350ml",
        packagingType: PACKAGING_TYPES.RGB,
        unitPrice: 20,
      });

      await expect(
        createVariantUseCase.execute({
          productId,
          sku: "CC-DUPLICATE",
          name: "Variant 2",
          sizeVolume: "350ml",
          packagingType: PACKAGING_TYPES.RGB,
          unitPrice: 22,
        }),
      ).rejects.toThrow(ConflictError);
    });

    it("should update variant attributes, price, and deactivation status", async () => {
      const created = await createVariantUseCase.execute({
        productId,
        sku: "CC-UPDATE-TEST",
        name: "Initial Name",
        sizeVolume: "350ml",
        packagingType: PACKAGING_TYPES.RGB,
        unitPrice: 25,
      });

      const updated = await updateVariantUseCase.execute({
        variantId: created.id,
        name: "Updated Name",
        unitPrice: "28.50",
        unitsPerCrate: 12,
        isActive: false,
      });

      expect(updated.name).toBe("Updated Name");
      expect(updated.unitPrice).toBe("28.50");
      expect(updated.unitsPerCrate).toBe(12);
      expect(updated.isActive).toBe(false);
      expect(updated.sku).toBe("CC-UPDATE-TEST"); // SKU is immutable
    });

    it("should throw NotFoundError when updating non-existent variant", async () => {
      await expect(
        updateVariantUseCase.execute({
          variantId: "00000000-0000-4000-8000-000000000000",
          name: "Does Not Exist",
        }),
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe("Business Invariant Delegation", () => {
    it("should reject invalid domain data through the domain entity rather than silently persisting", async () => {
      const cat = await createCategoryUseCase.execute({
        code: "RGB",
        name: "RGB",
      });
      const brd = await createBrandUseCase.execute({
        code: "COKE",
        name: "Coke",
      });
      const prod = await createProductUseCase.execute({
        categoryId: cat.id,
        brandId: brd.id,
        code: "CC_TEST",
        name: "Coke Test",
      });

      // Units per crate must be >= 1 (domain entity invariant)
      await expect(
        createVariantUseCase.execute({
          productId: prod.product.id,
          sku: "CC-INVALID-UNITS",
          name: "Invalid Units",
          sizeVolume: "350ml",
          packagingType: PACKAGING_TYPES.RGB,
          unitsPerCrate: 0,
          unitPrice: 25,
        }),
      ).rejects.toThrow(ValidationError);

      // Negative unit price rejected (domain entity invariant)
      await expect(
        createVariantUseCase.execute({
          productId: prod.product.id,
          sku: "CC-NEGATIVE-PRICE",
          name: "Negative Price",
          sizeVolume: "350ml",
          packagingType: PACKAGING_TYPES.RGB,
          unitPrice: -50,
        }),
      ).rejects.toThrow(ValidationError);

      // Invalid packaging type rejected (domain entity invariant)
      await expect(
        createVariantUseCase.execute({
          productId: prod.product.id,
          sku: "CC-BAD-PKG",
          name: "Bad Packaging",
          sizeVolume: "350ml",
          packagingType: "INVALID_CARTON",
          unitPrice: 25,
        }),
      ).rejects.toThrow(ValidationError);
    });
  });
});
