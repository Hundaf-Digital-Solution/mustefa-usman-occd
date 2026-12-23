import { z } from "zod";
import { PaginationQuerySchema } from "../common/api-response.dto.js";

/**
 * Packaging Types for Beverage Distribution
 */
export const PACKAGING_TYPES = {
  RGB: "RGB", // Returnable Glass Bottle
  PET: "PET", // Plastic Bottle (Pitty)
  CAN: "CAN", // Aluminum Can
  TETRA_PAK: "TETRA_PAK", // Aseptic Carton
  ASSET_SHELL: "ASSET_SHELL", // Returnable Plastic Shell / Crate
  ASSET_BOTTLE: "ASSET_BOTTLE", // Returnable Empty Glass Bottle
  OTHER: "OTHER",
} as const;

export type PackagingType =
  (typeof PACKAGING_TYPES)[keyof typeof PACKAGING_TYPES] | string;

/**
 * ============================================================
 * Product Category Contracts
 * ============================================================
 */

export const CategoryDtoSchema = z.object({
  id: z.string().uuid(),
  code: z.string().min(1).max(50),
  name: z.string().min(1).max(100),
  description: z.string().nullable(),
  isActive: z.boolean(),
  createdAt: z.union([z.date(), z.string()]),
  updatedAt: z.union([z.date(), z.string()]),
});

export type CategoryDto = z.infer<typeof CategoryDtoSchema>;

export const CreateCategorySchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Category code is required")
    .max(50, "Category code must not exceed 50 characters")
    .regex(
      /^[A-Z0-9_-]+$/,
      "Category code must be uppercase alphanumeric with dashes or underscores",
    ),
  name: z
    .string()
    .trim()
    .min(1, "Category name is required")
    .max(100, "Category name must not exceed 100 characters"),
  description: z
    .string()
    .trim()
    .max(500, "Description must not exceed 500 characters")
    .optional()
    .nullable(),
});

export type CreateCategoryDto = z.infer<typeof CreateCategorySchema>;

export const UpdateCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Category name is required")
    .max(100, "Category name must not exceed 100 characters")
    .optional(),
  description: z
    .string()
    .trim()
    .max(500, "Description must not exceed 500 characters")
    .optional()
    .nullable(),
  isActive: z.boolean().optional(),
});

export type UpdateCategoryDto = z.infer<typeof UpdateCategorySchema>;

/**
 * ============================================================
 * Brand Contracts
 * ============================================================
 */

export const BrandDtoSchema = z.object({
  id: z.string().uuid(),
  code: z.string().min(1).max(50),
  name: z.string().min(1).max(100),
  description: z.string().nullable(),
  isActive: z.boolean(),
  createdAt: z.union([z.date(), z.string()]),
  updatedAt: z.union([z.date(), z.string()]),
});

export type BrandDto = z.infer<typeof BrandDtoSchema>;

export const CreateBrandSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Brand code is required")
    .max(50, "Brand code must not exceed 50 characters")
    .regex(
      /^[A-Z0-9_-]+$/,
      "Brand code must be uppercase alphanumeric with dashes or underscores",
    ),
  name: z
    .string()
    .trim()
    .min(1, "Brand name is required")
    .max(100, "Brand name must not exceed 100 characters"),
  description: z
    .string()
    .trim()
    .max(500, "Description must not exceed 500 characters")
    .optional()
    .nullable(),
});

export type CreateBrandDto = z.infer<typeof CreateBrandSchema>;

export const UpdateBrandSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Brand name is required")
    .max(100, "Brand name must not exceed 100 characters")
    .optional(),
  description: z
    .string()
    .trim()
    .max(500, "Description must not exceed 500 characters")
    .optional()
    .nullable(),
  isActive: z.boolean().optional(),
});

export type UpdateBrandDto = z.infer<typeof UpdateBrandSchema>;

/**
 * ============================================================
 * Product Variant Contracts
 * ============================================================
 */

export const VariantDtoSchema = z.object({
  id: z.string().uuid(),
  productId: z.string().uuid(),
  sku: z.string().min(1).max(64),
  name: z.string().min(1).max(150),
  sizeVolume: z.string().min(1).max(50),
  packagingType: z.string().min(1).max(50),
  unitsPerCrate: z.number().int().positive(),
  unitPrice: z.string(), // Numeric currency formatted string, e.g. "25.00"
  supplierProductCode: z.string().nullable().optional(),
  containerVolumeMl: z.number().int().positive().nullable().optional(),
  isReturnable: z.boolean().default(true),
  crateDepositPrice: z.string().default("0.00"),
  bottleDepositPrice: z.string().default("0.00"),
  isActive: z.boolean(),
  createdAt: z.union([z.date(), z.string()]),
  updatedAt: z.union([z.date(), z.string()]),
});

export type VariantDto = z.infer<typeof VariantDtoSchema>;

/**
 * Schema for variants created inline when creating a product
 */
export const CreateVariantInputSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(1, "SKU is required")
    .max(64, "SKU must not exceed 64 characters")
    .regex(
      /^[A-Z0-9_-]+$/,
      "SKU must be uppercase alphanumeric with dashes or underscores",
    ),
  name: z
    .string()
    .trim()
    .min(1, "Variant name is required")
    .max(150, "Variant name must not exceed 150 characters"),
  sizeVolume: z
    .string()
    .trim()
    .min(1, "Size volume is required")
    .max(50, "Size volume must not exceed 50 characters"),
  packagingType: z
    .string()
    .trim()
    .min(1, "Packaging type is required")
    .max(50, "Packaging type must not exceed 50 characters"),
  unitsPerCrate: z
    .number({ invalid_type_error: "Units per crate must be a number" })
    .int("Units per crate must be an integer")
    .min(1, "Units per crate must be at least 1")
    .default(1),
  unitPrice: z
    .union([z.string(), z.number()])
    .refine(
      (val) => {
        const num = typeof val === "string" ? parseFloat(val) : val;
        return !isNaN(num) && num >= 0;
      },
      { message: "Unit price must be a non-negative number" },
    )
    .transform((val) => {
      const num = typeof val === "string" ? parseFloat(val) : val;
      return num.toFixed(2);
    }),
  supplierProductCode: z
    .string()
    .trim()
    .max(50, "Supplier product code must not exceed 50 characters")
    .optional()
    .nullable(),
  containerVolumeMl: z
    .number()
    .int("Container volume must be an integer in ml")
    .positive("Container volume must be positive")
    .optional()
    .nullable(),
  isReturnable: z.boolean().default(true),
  crateDepositPrice: z
    .union([z.string(), z.number()])
    .optional()
    .nullable()
    .transform((val) => {
      if (val === undefined || val === null || val === "") return "0.00";
      const num = typeof val === "string" ? parseFloat(val) : val;
      return isNaN(num) ? "0.00" : num.toFixed(2);
    }),
  bottleDepositPrice: z
    .union([z.string(), z.number()])
    .optional()
    .nullable()
    .transform((val) => {
      if (val === undefined || val === null || val === "") return "0.00";
      const num = typeof val === "string" ? parseFloat(val) : val;
      return isNaN(num) ? "0.00" : num.toFixed(2);
    }),
  isActive: z.boolean().default(true),
});

export type CreateVariantInputDto = z.infer<typeof CreateVariantInputSchema>;

/**
 * Schema for creating a variant under an existing product (/products/:id/variants)
 */
export const CreateVariantSchema = CreateVariantInputSchema;

export type CreateVariantDto = z.infer<typeof CreateVariantSchema>;

export const UpdateVariantSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Variant name is required")
    .max(150, "Variant name must not exceed 150 characters")
    .optional(),
  sizeVolume: z
    .string()
    .trim()
    .min(1, "Size volume is required")
    .max(50, "Size volume must not exceed 50 characters")
    .optional(),
  packagingType: z
    .string()
    .trim()
    .min(1, "Packaging type is required")
    .max(50, "Packaging type must not exceed 50 characters")
    .optional(),
  unitsPerCrate: z
    .number()
    .int("Units per crate must be an integer")
    .min(1, "Units per crate must be at least 1")
    .optional(),
  unitPrice: z
    .union([z.string(), z.number()])
    .refine(
      (val) => {
        const num = typeof val === "string" ? parseFloat(val) : val;
        return !isNaN(num) && num >= 0;
      },
      { message: "Unit price must be a non-negative number" },
    )
    .transform((val) => {
      const num = typeof val === "string" ? parseFloat(val) : val;
      return num.toFixed(2);
    })
    .optional(),
  supplierProductCode: z
    .string()
    .trim()
    .max(50, "Supplier product code must not exceed 50 characters")
    .optional()
    .nullable(),
  containerVolumeMl: z
    .number()
    .int("Container volume must be an integer in ml")
    .positive("Container volume must be positive")
    .optional()
    .nullable(),
  isReturnable: z.boolean().optional(),
  crateDepositPrice: z
    .union([z.string(), z.number()])
    .optional()
    .nullable()
    .transform((val) => {
      if (val === undefined || val === null || val === "") return undefined;
      const num = typeof val === "string" ? parseFloat(val) : val;
      return isNaN(num) ? undefined : num.toFixed(2);
    }),
  bottleDepositPrice: z
    .union([z.string(), z.number()])
    .optional()
    .nullable()
    .transform((val) => {
      if (val === undefined || val === null || val === "") return undefined;
      const num = typeof val === "string" ? parseFloat(val) : val;
      return isNaN(num) ? undefined : num.toFixed(2);
    }),
  isActive: z.boolean().optional(),
});

export type UpdateVariantDto = z.infer<typeof UpdateVariantSchema>;

/**
 * ============================================================
 * Product Contracts
 * ============================================================
 */

export const ProductDtoSchema = z.object({
  id: z.string().uuid(),
  categoryId: z.string().uuid(),
  brandId: z.string().uuid(),
  code: z.string().min(1).max(50),
  name: z.string().min(1).max(150),
  description: z.string().nullable(),
  isActive: z.boolean(),
  createdAt: z.union([z.date(), z.string()]),
  updatedAt: z.union([z.date(), z.string()]),
});

export type ProductDto = z.infer<typeof ProductDtoSchema>;

export const ProductDetailDtoSchema = ProductDtoSchema.extend({
  category: CategoryDtoSchema.optional(),
  brand: BrandDtoSchema.optional(),
  variants: z.array(VariantDtoSchema),
});

export type ProductDetailDto = z.infer<typeof ProductDetailDtoSchema>;

export const CreateProductSchema = z.object({
  categoryId: z.string().uuid("Category ID must be a valid UUID"),
  brandId: z.string().uuid("Brand ID must be a valid UUID"),
  code: z
    .string()
    .trim()
    .min(1, "Product code is required")
    .max(50, "Product code must not exceed 50 characters")
    .regex(
      /^[A-Z0-9_-]+$/,
      "Product code must be uppercase alphanumeric with dashes or underscores",
    ),
  name: z
    .string()
    .trim()
    .min(1, "Product name is required")
    .max(150, "Product name must not exceed 150 characters"),
  description: z
    .string()
    .trim()
    .max(1000, "Description must not exceed 1000 characters")
    .optional()
    .nullable(),
  variants: z.array(CreateVariantInputSchema).optional(),
});

export type CreateProductDto = z.infer<typeof CreateProductSchema>;

export const UpdateProductSchema = z.object({
  categoryId: z.string().uuid("Category ID must be a valid UUID").optional(),
  brandId: z.string().uuid("Brand ID must be a valid UUID").optional(),
  name: z
    .string()
    .trim()
    .min(1, "Product name is required")
    .max(150, "Product name must not exceed 150 characters")
    .optional(),
  description: z
    .string()
    .trim()
    .max(1000, "Description must not exceed 1000 characters")
    .optional()
    .nullable(),
  isActive: z.boolean().optional(),
});

export type UpdateProductDto = z.infer<typeof UpdateProductSchema>;

/**
 * ============================================================
 * Query & Pagination Contracts
 * ============================================================
 */

export const ProductFilterQuerySchema = PaginationQuerySchema.extend({
  categoryId: z.string().uuid().optional(),
  brandId: z.string().uuid().optional(),
  packagingType: z.string().trim().optional(),
  isActive: z
    .union([z.boolean(), z.string()])
    .transform((val) => {
      if (typeof val === "boolean") return val;
      if (val === "true") return true;
      if (val === "false") return false;
      return undefined;
    })
    .optional(),
  search: z.string().trim().optional(),
});

export type ProductFilterQuery = z.infer<typeof ProductFilterQuerySchema>;

export const PaginatedProductsDtoSchema = z.object({
  items: z.array(ProductDetailDtoSchema),
  pagination: z.object({
    total: z.number().int().nonnegative(),
    page: z.number().int().positive(),
    limit: z.number().int().positive(),
    totalPages: z.number().int().nonnegative(),
  }),
});

export type PaginatedProductsDto = z.infer<typeof PaginatedProductsDtoSchema>;
