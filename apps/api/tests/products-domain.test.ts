import { describe, it, expect } from "vitest";
import { CategoryEntity } from "../src/modules/products/domain/category.entity.js";
import { BrandEntity } from "../src/modules/products/domain/brand.entity.js";
import { ProductEntity } from "../src/modules/products/domain/product.entity.js";
import { ProductVariantEntity } from "../src/modules/products/domain/product-variant.entity.js";
import { PACKAGING_TYPES } from "../src/modules/products/domain/product.types.js";
import { ValidationError } from "../src/shared/errors/app-error.js";

describe("Milestone 2B: Product Catalog Domain Invariants", () => {
  const validCategoryId = "a0000000-0000-4000-8000-000000000001";
  const validBrandId = "b0000000-0000-4000-8000-000000000001";
  const validProductId = "c0000000-0000-4000-8000-000000000001";

  describe("CategoryEntity", () => {
    it("should successfully create a valid category", () => {
      const category = CategoryEntity.create({
        code: "RGB",
        name: "Returnable Glass Bottles",
        description: "Standard returnable glass bottle soft drinks",
      });

      expect(category.id).toBeDefined();
      expect(category.code).toBe("RGB");
      expect(category.name).toBe("Returnable Glass Bottles");
      expect(category.description).toBe(
        "Standard returnable glass bottle soft drinks",
      );
      expect(category.isActive).toBe(true);
      expect(category.createdAt).toBeInstanceOf(Date);
      expect(category.updatedAt).toBeInstanceOf(Date);
    });

    it("should reject empty or missing category code", () => {
      expect(() =>
        CategoryEntity.create({
          code: "",
          name: "Returnable Glass Bottles",
        }),
      ).toThrow(ValidationError);

      expect(() =>
        CategoryEntity.create({
          code: "   ",
          name: "Returnable Glass Bottles",
        }),
      ).toThrow(ValidationError);
    });

    it("should reject invalid category code (lowercase, special characters, spaces)", () => {
      expect(() =>
        CategoryEntity.create({
          code: "rgb-invalid",
          name: "Invalid Lowercase",
        }),
      ).toThrow(ValidationError);

      expect(() =>
        CategoryEntity.create({
          code: "RGB 123",
          name: "Invalid Space",
        }),
      ).toThrow(ValidationError);

      expect(() =>
        CategoryEntity.create({
          code: "RGB@#$",
          name: "Invalid Symbols",
        }),
      ).toThrow(ValidationError);
    });

    it("should reject empty or whitespace category name", () => {
      expect(() =>
        CategoryEntity.create({
          code: "PET",
          name: "",
        }),
      ).toThrow(ValidationError);

      expect(() =>
        CategoryEntity.create({
          code: "PET",
          name: "   ",
        }),
      ).toThrow(ValidationError);
    });
  });

  describe("BrandEntity", () => {
    it("should successfully create a valid brand", () => {
      const brand = BrandEntity.create({
        code: "COCA_COLA",
        name: "Coca-Cola",
        description: "The Coca-Cola Company beverage portfolio",
      });

      expect(brand.id).toBeDefined();
      expect(brand.code).toBe("COCA_COLA");
      expect(brand.name).toBe("Coca-Cola");
      expect(brand.isActive).toBe(true);
    });

    it("should reject invalid brand code format", () => {
      expect(() =>
        BrandEntity.create({
          code: "coca-cola",
          name: "Coca Cola",
        }),
      ).toThrow(ValidationError);

      expect(() =>
        BrandEntity.create({
          code: "COCA COLA",
          name: "Coca Cola",
        }),
      ).toThrow(ValidationError);
    });

    it("should reject empty brand name", () => {
      expect(() =>
        BrandEntity.create({
          code: "FANTA",
          name: "",
        }),
      ).toThrow(ValidationError);
    });
  });

  describe("ProductEntity", () => {
    it("should successfully create a valid product", () => {
      const product = ProductEntity.create({
        categoryId: validCategoryId,
        brandId: validBrandId,
        code: "CC_REG",
        name: "Coca-Cola Regular",
        description: "Original Taste Sparkling Soft Drink",
      });

      expect(product.id).toBeDefined();
      expect(product.categoryId).toBe(validCategoryId);
      expect(product.brandId).toBe(validBrandId);
      expect(product.code).toBe("CC_REG");
      expect(product.name).toBe("Coca-Cola Regular");
      expect(product.isActive).toBe(true);
    });

    it("should reject invalid product code format", () => {
      expect(() =>
        ProductEntity.create({
          categoryId: validCategoryId,
          brandId: validBrandId,
          code: "cc reg",
          name: "Coca-Cola Regular",
        }),
      ).toThrow(ValidationError);
    });

    it("should reject empty product name", () => {
      expect(() =>
        ProductEntity.create({
          categoryId: validCategoryId,
          brandId: validBrandId,
          code: "CC_REG",
          name: "   ",
        }),
      ).toThrow(ValidationError);
    });

    it("should reject missing or invalid categoryId", () => {
      expect(() =>
        ProductEntity.create({
          categoryId: "",
          brandId: validBrandId,
          code: "CC_REG",
          name: "Coca-Cola Regular",
        }),
      ).toThrow(ValidationError);

      expect(() =>
        ProductEntity.create({
          categoryId: "invalid-uuid",
          brandId: validBrandId,
          code: "CC_REG",
          name: "Coca-Cola Regular",
        }),
      ).toThrow(ValidationError);
    });

    it("should reject missing or invalid brandId", () => {
      expect(() =>
        ProductEntity.create({
          categoryId: validCategoryId,
          brandId: "",
          code: "CC_REG",
          name: "Coca-Cola Regular",
        }),
      ).toThrow(ValidationError);

      expect(() =>
        ProductEntity.create({
          categoryId: validCategoryId,
          brandId: "not-a-uuid",
          code: "CC_REG",
          name: "Coca-Cola Regular",
        }),
      ).toThrow(ValidationError);
    });
  });

  describe("ProductVariantEntity", () => {
    it("should successfully create a valid variant with default unitsPerCrate = 1", () => {
      const variant = ProductVariantEntity.create({
        productId: validProductId,
        sku: "CC-RGB-350",
        name: "Coca-Cola 350ml RGB",
        sizeVolume: "350ml",
        packagingType: PACKAGING_TYPES.RGB,
        unitPrice: "25.00",
      });

      expect(variant.id).toBeDefined();
      expect(variant.productId).toBe(validProductId);
      expect(variant.sku).toBe("CC-RGB-350");
      expect(variant.packagingType).toBe("RGB");
      expect(variant.unitsPerCrate).toBe(1);
      expect(variant.unitPrice).toBe("25.00");
      expect(variant.unitPriceAsNumber).toBe(25.0);
      expect(variant.isActive).toBe(true);
    });

    it("should accept unitsPerCrate >= 1", () => {
      const variant = ProductVariantEntity.create({
        productId: validProductId,
        sku: "CC-RGB-350-CRATE",
        name: "Coca-Cola 350ml RGB Crate",
        sizeVolume: "350ml",
        packagingType: PACKAGING_TYPES.RGB,
        unitsPerCrate: 24,
        unitPrice: 600,
      });

      expect(variant.unitsPerCrate).toBe(24);
      expect(variant.unitPrice).toBe("600.00");
    });

    it("should reject unitsPerCrate = 0", () => {
      expect(() =>
        ProductVariantEntity.create({
          productId: validProductId,
          sku: "CC-RGB-350",
          name: "Coca-Cola 350ml",
          sizeVolume: "350ml",
          packagingType: PACKAGING_TYPES.RGB,
          unitsPerCrate: 0,
          unitPrice: "25.00",
        }),
      ).toThrow(ValidationError);
    });

    it("should reject negative unitsPerCrate", () => {
      expect(() =>
        ProductVariantEntity.create({
          productId: validProductId,
          sku: "CC-RGB-350",
          name: "Coca-Cola 350ml",
          sizeVolume: "350ml",
          packagingType: PACKAGING_TYPES.RGB,
          unitsPerCrate: -5,
          unitPrice: "25.00",
        }),
      ).toThrow(ValidationError);
    });

    it("should accept zero price", () => {
      const variant = ProductVariantEntity.create({
        productId: validProductId,
        sku: "CC-PROMO-SAMPLE",
        name: "Coca-Cola Promo Sample",
        sizeVolume: "350ml",
        packagingType: PACKAGING_TYPES.RGB,
        unitPrice: 0,
      });

      expect(variant.unitPrice).toBe("0.00");
    });

    it("should accept positive price as string or number and format to 2 decimals", () => {
      const v1 = ProductVariantEntity.create({
        productId: validProductId,
        sku: "CC-PET-500",
        name: "Coca-Cola 500ml PET",
        sizeVolume: "500ml",
        packagingType: PACKAGING_TYPES.PET,
        unitPrice: 35.5,
      });
      expect(v1.unitPrice).toBe("35.50");

      const v2 = ProductVariantEntity.create({
        productId: validProductId,
        sku: "CC-PET-1000",
        name: "Coca-Cola 1L PET",
        sizeVolume: "1L",
        packagingType: PACKAGING_TYPES.PET,
        unitPrice: "65.75",
      });
      expect(v2.unitPrice).toBe("65.75");
    });

    it("should reject negative unit price", () => {
      expect(() =>
        ProductVariantEntity.create({
          productId: validProductId,
          sku: "CC-RGB-350",
          name: "Coca-Cola 350ml",
          sizeVolume: "350ml",
          packagingType: PACKAGING_TYPES.RGB,
          unitPrice: -10.0,
        }),
      ).toThrow(ValidationError);

      expect(() =>
        ProductVariantEntity.create({
          productId: validProductId,
          sku: "CC-RGB-350",
          name: "Coca-Cola 350ml",
          sizeVolume: "350ml",
          packagingType: PACKAGING_TYPES.RGB,
          unitPrice: "-25.50",
        }),
      ).toThrow(ValidationError);
    });

    it("should reject invalid packaging type", () => {
      expect(() =>
        ProductVariantEntity.create({
          productId: validProductId,
          sku: "CC-PLASTIC-BAG",
          name: "Coca-Cola Bag",
          sizeVolume: "350ml",
          packagingType: "PLASTIC_BAG",
          unitPrice: "25.00",
        }),
      ).toThrow(ValidationError);
    });

    it("should reject empty or whitespace SKU", () => {
      expect(() =>
        ProductVariantEntity.create({
          productId: validProductId,
          sku: "",
          name: "Coca-Cola 350ml",
          sizeVolume: "350ml",
          packagingType: PACKAGING_TYPES.RGB,
          unitPrice: "25.00",
        }),
      ).toThrow(ValidationError);
    });

    it("should reject invalid SKU format (lowercase or special characters)", () => {
      expect(() =>
        ProductVariantEntity.create({
          productId: validProductId,
          sku: "cc-rgb-350",
          name: "Coca-Cola 350ml",
          sizeVolume: "350ml",
          packagingType: PACKAGING_TYPES.RGB,
          unitPrice: "25.00",
        }),
      ).toThrow(ValidationError);

      expect(() =>
        ProductVariantEntity.create({
          productId: validProductId,
          sku: "CC RGB 350",
          name: "Coca-Cola 350ml",
          sizeVolume: "350ml",
          packagingType: PACKAGING_TYPES.RGB,
          unitPrice: "25.00",
        }),
      ).toThrow(ValidationError);
    });
  });

  describe("Soft Deactivation & State Transitions", () => {
    it("should allow deactivating and reactivating a category without deletion", () => {
      const category = CategoryEntity.create({
        code: "WATER",
        name: "Mineral Water",
      });

      expect(category.isActive).toBe(true);

      category.deactivate();
      expect(category.isActive).toBe(false);

      category.activate();
      expect(category.isActive).toBe(true);
    });

    it("should allow deactivating and reactivating a brand without deletion", () => {
      const brand = BrandEntity.create({
        code: "AMBO",
        name: "Ambo Mineral Water",
      });

      expect(brand.isActive).toBe(true);

      brand.deactivate();
      expect(brand.isActive).toBe(false);

      brand.activate();
      expect(brand.isActive).toBe(true);
    });

    it("should allow deactivating and reactivating a product without deletion", () => {
      const product = ProductEntity.create({
        categoryId: validCategoryId,
        brandId: validBrandId,
        code: "SPRITE_LEMON",
        name: "Sprite Lemon-Lime",
      });

      expect(product.isActive).toBe(true);

      product.deactivate();
      expect(product.isActive).toBe(false);

      product.activate();
      expect(product.isActive).toBe(true);
    });

    it("should allow deactivating and reactivating a variant without deletion", () => {
      const variant = ProductVariantEntity.create({
        productId: validProductId,
        sku: "SPRITE-RGB-350",
        name: "Sprite 350ml RGB",
        sizeVolume: "350ml",
        packagingType: PACKAGING_TYPES.RGB,
        unitPrice: "25.00",
      });

      expect(variant.isActive).toBe(true);

      variant.deactivate();
      expect(variant.isActive).toBe(false);

      variant.activate();
      expect(variant.isActive).toBe(true);
    });

    it("should correctly update details on entities", () => {
      const category = CategoryEntity.create({
        code: "JUICE",
        name: "Fruit Juices",
      });

      category.updateDetails({
        name: "Premium Fruit Juices",
        description: "Fresh and packaged fruit beverages",
      });

      expect(category.name).toBe("Premium Fruit Juices");
      expect(category.description).toBe("Fresh and packaged fruit beverages");

      const variant = ProductVariantEntity.create({
        productId: validProductId,
        sku: "JUICE-PET-500",
        name: "Mango Juice 500ml",
        sizeVolume: "500ml",
        packagingType: PACKAGING_TYPES.PET,
        unitPrice: "40.00",
      });

      variant.updateDetails({
        unitPrice: "45.00",
        unitsPerCrate: 12,
      });

      expect(variant.unitPrice).toBe("45.00");
      expect(variant.unitsPerCrate).toBe(12);
    });

    it("should support EABSC supplier codes and deposit pricing on variants", () => {
      const variant = ProductVariantEntity.create({
        productId: validProductId,
        sku: "COKE-RGB-300-EABSC",
        name: "Coca-Cola 300ml RGB 24-Crate",
        sizeVolume: "300ml",
        packagingType: PACKAGING_TYPES.RGB,
        unitsPerCrate: 24,
        unitPrice: "45.00",
        supplierProductCode: "1030",
        containerVolumeMl: 300,
        isReturnable: true,
        crateDepositPrice: "300.00",
        bottleDepositPrice: 10,
      });

      expect(variant.supplierProductCode).toBe("1030");
      expect(variant.containerVolumeMl).toBe(300);
      expect(variant.isReturnable).toBe(true);
      expect(variant.crateDepositPrice).toBe("300.00");
      expect(variant.bottleDepositPrice).toBe("10.00");

      variant.updateDetails({
        supplierProductCode: "1030-REV",
        crateDepositPrice: "350.00",
        bottleDepositPrice: "12.50",
      });

      expect(variant.supplierProductCode).toBe("1030-REV");
      expect(variant.crateDepositPrice).toBe("350.00");
      expect(variant.bottleDepositPrice).toBe("12.50");
    });

    it("should reject non-positive containerVolumeMl", () => {
      expect(() =>
        ProductVariantEntity.create({
          productId: validProductId,
          sku: "COKE-RGB-ERR",
          name: "Invalid Volume",
          sizeVolume: "300ml",
          packagingType: PACKAGING_TYPES.RGB,
          unitPrice: "45.00",
          containerVolumeMl: 0,
        }),
      ).toThrow(ValidationError);

      expect(() =>
        ProductVariantEntity.create({
          productId: validProductId,
          sku: "COKE-RGB-ERR2",
          name: "Negative Volume",
          sizeVolume: "300ml",
          packagingType: PACKAGING_TYPES.RGB,
          unitPrice: "45.00",
          containerVolumeMl: -100,
        }),
      ).toThrow(ValidationError);
    });
  });
});
