import { Response, NextFunction } from "express";
import { AppRequest } from "../../../shared/types/index.js";
import { ListProductsUseCase } from "../application/use-cases/list-products.use-case.js";
import { GetProductByIdUseCase } from "../application/use-cases/get-product-by-id.use-case.js";
import { CreateProductUseCase } from "../application/use-cases/create-product.use-case.js";
import { UpdateProductUseCase } from "../application/use-cases/update-product.use-case.js";
import { CreateVariantUseCase } from "../application/use-cases/create-variant.use-case.js";
import { UpdateVariantUseCase } from "../application/use-cases/update-variant.use-case.js";
import { ListCategoriesUseCase } from "../application/use-cases/list-categories.use-case.js";
import { CreateCategoryUseCase } from "../application/use-cases/create-category.use-case.js";
import { ListBrandsUseCase } from "../application/use-cases/list-brands.use-case.js";
import { CreateBrandUseCase } from "../application/use-cases/create-brand.use-case.js";
import {
  CreateCategorySchema,
  CategoryDto,
  CreateBrandSchema,
  BrandDto,
  CreateProductSchema,
  UpdateProductSchema,
  ProductDetailDto,
  CreateVariantSchema,
  UpdateVariantSchema,
  VariantDto,
  ProductFilterQuerySchema,
  PaginatedProductsDto,
  ApiResponse,
} from "@occd/contracts";
import { CategoryEntity } from "../domain/category.entity.js";
import { BrandEntity } from "../domain/brand.entity.js";
import { ProductVariantEntity } from "../domain/product-variant.entity.js";
import { ProductAggregate } from "../application/ports/product-repository.port.js";
import { PaginatedResult } from "../domain/product.types.js";

export function toCategoryDto(cat: CategoryEntity): CategoryDto {
  return {
    id: cat.id,
    code: cat.code,
    name: cat.name,
    description: cat.description ?? null,
    isActive: cat.isActive,
    createdAt: cat.createdAt.toISOString(),
    updatedAt: cat.updatedAt.toISOString(),
  };
}

export function toBrandDto(brand: BrandEntity): BrandDto {
  return {
    id: brand.id,
    code: brand.code,
    name: brand.name,
    description: brand.description ?? null,
    isActive: brand.isActive,
    createdAt: brand.createdAt.toISOString(),
    updatedAt: brand.updatedAt.toISOString(),
  };
}

export function toVariantDto(variant: ProductVariantEntity): VariantDto {
  return {
    id: variant.id,
    productId: variant.productId,
    sku: variant.sku,
    name: variant.name,
    sizeVolume: variant.sizeVolume,
    packagingType: variant.packagingType,
    unitsPerCrate: variant.unitsPerCrate,
    unitPrice: variant.unitPrice,
    supplierProductCode: variant.supplierProductCode,
    containerVolumeMl: variant.containerVolumeMl,
    isReturnable: variant.isReturnable,
    crateDepositPrice: variant.crateDepositPrice,
    bottleDepositPrice: variant.bottleDepositPrice,
    isActive: variant.isActive,
    createdAt: variant.createdAt.toISOString(),
    updatedAt: variant.updatedAt.toISOString(),
  };
}

export function toProductDetailDto(agg: ProductAggregate): ProductDetailDto {
  return {
    id: agg.product.id,
    categoryId: agg.product.categoryId,
    brandId: agg.product.brandId,
    code: agg.product.code,
    name: agg.product.name,
    description: agg.product.description ?? null,
    isActive: agg.product.isActive,
    createdAt: agg.product.createdAt.toISOString(),
    updatedAt: agg.product.updatedAt.toISOString(),
    category: agg.category ? toCategoryDto(agg.category) : undefined,
    brand: agg.brand ? toBrandDto(agg.brand) : undefined,
    variants: (agg.variants || []).map(toVariantDto),
  };
}

export function toPaginatedProductsDto(
  result: PaginatedResult<ProductAggregate>,
): PaginatedProductsDto {
  return {
    items: result.items.map(toProductDetailDto),
    pagination: {
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
    },
  };
}

export class ProductsController {
  constructor(
    private readonly listProductsUseCase: ListProductsUseCase,
    private readonly getProductByIdUseCase: GetProductByIdUseCase,
    private readonly createProductUseCase: CreateProductUseCase,
    private readonly updateProductUseCase: UpdateProductUseCase,
    private readonly createVariantUseCase: CreateVariantUseCase,
    private readonly updateVariantUseCase: UpdateVariantUseCase,
    private readonly listCategoriesUseCase: ListCategoriesUseCase,
    private readonly createCategoryUseCase: CreateCategoryUseCase,
    private readonly listBrandsUseCase: ListBrandsUseCase,
    private readonly createBrandUseCase: CreateBrandUseCase,
  ) {}

  // ============================================================
  // Categories
  // ============================================================

  listCategories = async (
    req: AppRequest,
    res: Response<ApiResponse<CategoryDto[]>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const isActiveParam = req.query.isActive;
      let isActive: boolean | undefined = undefined;
      if (isActiveParam === "true") isActive = true;
      if (isActiveParam === "false") isActive = false;

      const search =
        typeof req.query.search === "string" ? req.query.search : undefined;

      const categories = await this.listCategoriesUseCase.execute({
        isActive,
        search,
      });
      const dtos = categories.map(toCategoryDto);

      res.status(200).json({
        success: true,
        data: dtos,
        message: "Categories retrieved successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  createCategory = async (
    req: AppRequest,
    res: Response<ApiResponse<CategoryDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const validated = CreateCategorySchema.parse(req.body);
      const category = await this.createCategoryUseCase.execute(validated);

      res.status(201).json({
        success: true,
        data: toCategoryDto(category),
        message: "Category created successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================================
  // Brands
  // ============================================================

  listBrands = async (
    req: AppRequest,
    res: Response<ApiResponse<BrandDto[]>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const isActiveParam = req.query.isActive;
      let isActive: boolean | undefined = undefined;
      if (isActiveParam === "true") isActive = true;
      if (isActiveParam === "false") isActive = false;

      const search =
        typeof req.query.search === "string" ? req.query.search : undefined;

      const brands = await this.listBrandsUseCase.execute({ isActive, search });
      const dtos = brands.map(toBrandDto);

      res.status(200).json({
        success: true,
        data: dtos,
        message: "Brands retrieved successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  createBrand = async (
    req: AppRequest,
    res: Response<ApiResponse<BrandDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const validated = CreateBrandSchema.parse(req.body);
      const brand = await this.createBrandUseCase.execute(validated);

      res.status(201).json({
        success: true,
        data: toBrandDto(brand),
        message: "Brand created successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================================
  // Products
  // ============================================================

  listProducts = async (
    req: AppRequest,
    res: Response<ApiResponse<PaginatedProductsDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const filter = ProductFilterQuerySchema.parse(req.query);
      const sortBy =
        filter.sortBy === "name" ||
        filter.sortBy === "code" ||
        filter.sortBy === "createdAt"
          ? filter.sortBy
          : undefined;

      const result = await this.listProductsUseCase.execute({
        ...filter,
        sortBy,
      });

      res.status(200).json({
        success: true,
        data: toPaginatedProductsDto(result),
        message: "Products retrieved successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  getProductById = async (
    req: AppRequest,
    res: Response<ApiResponse<ProductDetailDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const id = String(req.params.id || "");
      const productAggregate = await this.getProductByIdUseCase.execute(id);

      res.status(200).json({
        success: true,
        data: toProductDetailDto(productAggregate),
        message: "Product retrieved successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  createProduct = async (
    req: AppRequest,
    res: Response<ApiResponse<ProductDetailDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const validated = CreateProductSchema.parse(req.body);
      const productAggregate =
        await this.createProductUseCase.execute(validated);

      res.status(201).json({
        success: true,
        data: toProductDetailDto(productAggregate),
        message: "Product created successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  updateProduct = async (
    req: AppRequest,
    res: Response<ApiResponse<ProductDetailDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const id = String(req.params.id || "");
      const validated = UpdateProductSchema.parse(req.body);
      const productAggregate = await this.updateProductUseCase.execute({
        id,
        ...validated,
      });

      res.status(200).json({
        success: true,
        data: toProductDetailDto(productAggregate),
        message: "Product updated successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================================
  // Product Variants
  // ============================================================

  createVariant = async (
    req: AppRequest,
    res: Response<ApiResponse<VariantDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const productId = String(req.params.id || "");
      const validated = CreateVariantSchema.parse(req.body);
      const variant = await this.createVariantUseCase.execute({
        productId,
        ...validated,
      });

      res.status(201).json({
        success: true,
        data: toVariantDto(variant),
        message: "Variant created successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  updateVariant = async (
    req: AppRequest,
    res: Response<ApiResponse<VariantDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const variantId = String(req.params.variantId || "");
      const validated = UpdateVariantSchema.parse(req.body);
      const variant = await this.updateVariantUseCase.execute({
        variantId,
        ...validated,
      });

      res.status(200).json({
        success: true,
        data: toVariantDto(variant),
        message: "Variant updated successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };
}
