import { z } from "zod";
import { PaginationQuerySchema } from "../common/api-response.dto.js";

/**
 * ============================================================
 * Vehicle Mobile Inventory Balance Contracts
 * ============================================================
 * Mobile stock is stored strictly in integer base units (bottles/pieces).
 * Physical crate breakdowns (crates + loose units) are projected dynamically
 * using the product variant's unitsPerCrate value.
 */

export const VehicleBalanceDtoSchema = z.object({
  id: z.string().uuid("Invalid balance UUID"),
  vehicleId: z.string().uuid("Invalid vehicle UUID"),
  variantId: z.string().uuid("Invalid variant UUID"),
  quantityOnHand: z
    .number()
    .int()
    .nonnegative("Quantity on hand must be non-negative integer"),
  // Physical Crate Breakdown Projections
  crates: z.number().int().nonnegative().optional(),
  looseUnits: z.number().int().nonnegative().optional(),
  displayQuantity: z.string().optional(),
  // Catalog Enrichment (from ProductReadPort / joins)
  productName: z.string().optional(),
  productCode: z.string().optional(),
  variantName: z.string().optional(),
  variantSku: z.string().optional(),
  packagingType: z.string().optional(),
  sizeVolume: z.string().optional(),
  unitsPerCrate: z.number().int().positive().optional(),
  unitPrice: z.string().optional(), // Catalog baseline price
  // Vehicle Enrichment
  vehiclePlateNumber: z.string().optional(),
  vehicleCode: z.string().optional(),
  updatedAt: z.union([z.date(), z.string()]),
});

export type VehicleBalanceDto = z.infer<typeof VehicleBalanceDtoSchema>;

export const VehicleBalancesQuerySchema = PaginationQuerySchema.extend({
  vehicleId: z.string().uuid("Invalid vehicle UUID").optional(),
  search: z.string().trim().optional(),
  packagingType: z.string().trim().optional(),
});

export type VehicleBalancesQuery = z.input<typeof VehicleBalancesQuerySchema>;
