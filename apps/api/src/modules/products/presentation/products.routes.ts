import { Router } from "express";
import { db } from "../../../infrastructure/database/client.js";
import { DrizzleCategoryRepository } from "../infrastructure/drizzle-category.repository.js";
import { DrizzleBrandRepository } from "../infrastructure/drizzle-brand.repository.js";
import { DrizzleProductRepository } from "../infrastructure/drizzle-product.repository.js";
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
import { ProductsController } from "./products.controller.js";
import { authMiddleware } from "../../auth/presentation/auth.routes.js";
import { SYSTEM_ROLES } from "@occd/config";

// ============================================================
// Composition Root for Products Module
// ============================================================
export const categoryRepository = new DrizzleCategoryRepository(db);
export const brandRepository = new DrizzleBrandRepository(db);
export const productRepository = new DrizzleProductRepository(db);

export const listProductsUseCase = new ListProductsUseCase(productRepository);
export const getProductByIdUseCase = new GetProductByIdUseCase(
  productRepository,
);
export const createProductUseCase = new CreateProductUseCase(
  productRepository,
  categoryRepository,
  brandRepository,
);
export const updateProductUseCase = new UpdateProductUseCase(
  productRepository,
  categoryRepository,
  brandRepository,
);
export const createVariantUseCase = new CreateVariantUseCase(productRepository);
export const updateVariantUseCase = new UpdateVariantUseCase(productRepository);
export const listCategoriesUseCase = new ListCategoriesUseCase(
  categoryRepository,
);
export const createCategoryUseCase = new CreateCategoryUseCase(
  categoryRepository,
);
export const listBrandsUseCase = new ListBrandsUseCase(brandRepository);
export const createBrandUseCase = new CreateBrandUseCase(brandRepository);

export const productsController = new ProductsController(
  listProductsUseCase,
  getProductByIdUseCase,
  createProductUseCase,
  updateProductUseCase,
  createVariantUseCase,
  updateVariantUseCase,
  listCategoriesUseCase,
  createCategoryUseCase,
  listBrandsUseCase,
  createBrandUseCase,
);

// ============================================================
// Express Category Router Definition
// ============================================================
const categoryRouter: Router = Router();

categoryRouter.get(
  "/",
  authMiddleware.requireAuth,
  productsController.listCategories,
);
categoryRouter.post(
  "/",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN),
  productsController.createCategory,
);

export const categoryRoutes = categoryRouter;

// ============================================================
// Express Brand Router Definition
// ============================================================
const brandRouter: Router = Router();

brandRouter.get("/", authMiddleware.requireAuth, productsController.listBrands);
brandRouter.post(
  "/",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN),
  productsController.createBrand,
);

export const brandRoutes = brandRouter;

// ============================================================
// Express Products & Variants Router Definition
// ============================================================
const productRouter: Router = Router();

productRouter.get(
  "/",
  authMiddleware.requireAuth,
  productsController.listProducts,
);
productRouter.get(
  "/:id",
  authMiddleware.requireAuth,
  productsController.getProductById,
);
productRouter.post(
  "/",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN),
  productsController.createProduct,
);
productRouter.put(
  "/:id",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN),
  productsController.updateProduct,
);

// Nested Variant Endpoints
productRouter.post(
  "/:id/variants",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN),
  productsController.createVariant,
);
productRouter.put(
  "/:id/variants/:variantId",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN),
  productsController.updateVariant,
);

export const productsRoutes = productRouter;
