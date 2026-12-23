/**
 * Domain types for Products, Categories, Brands, and Variants
 * Clean Architecture Domain Layer - Zero framework dependencies
 */

/**
 * Standard beverage packaging types supported by the OCCD distribution system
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
  (typeof PACKAGING_TYPES)[keyof typeof PACKAGING_TYPES];

export const VALID_PACKAGING_TYPES: readonly string[] =
  Object.values(PACKAGING_TYPES);

/**
 * Primitive properties for Category entity persistence & mapping
 */
export interface CategoryPrimitive {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Primitive properties for Brand entity persistence & mapping
 */
export interface BrandPrimitive {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Primitive properties for Product entity persistence & mapping
 */
export interface ProductPrimitive {
  id: string;
  categoryId: string;
  brandId: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Primitive properties for Product Variant entity persistence & mapping
 */
export interface ProductVariantPrimitive {
  id: string;
  productId: string;
  sku: string;
  name: string;
  sizeVolume: string;
  packagingType: string;
  unitsPerCrate: number;
  unitPrice: string; // Stored as formatted 2-decimal string (e.g. "25.00")
  supplierProductCode: string | null;
  containerVolumeMl: number | null;
  isReturnable: boolean;
  crateDepositPrice: string;
  bottleDepositPrice: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Query filter options for catalog search and pagination
 */
export interface ProductFilterOptions {
  categoryId?: string;
  brandId?: string;
  packagingType?: string;
  isActive?: boolean;
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: "name" | "code" | "createdAt";
  sortOrder?: "asc" | "desc";
}

/**
 * Generic paginated result wrapper for domain queries
 */
export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
