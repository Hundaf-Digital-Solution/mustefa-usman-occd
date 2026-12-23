import { z } from "zod";
import {
  VEHICLE_LOADING_STATUS,
  type VehicleLoadingStatus,
  VEHICLE_RETURN_TYPE,
  type VehicleReturnType,
} from "@occd/config";
import { PaginationQuerySchema } from "../common/api-response.dto.js";

export {
  VEHICLE_LOADING_STATUS,
  type VehicleLoadingStatus,
  VEHICLE_RETURN_TYPE,
  type VehicleReturnType,
};

export const VehicleLoadingStatusEnum = z.nativeEnum(VEHICLE_LOADING_STATUS);
export const VehicleReturnTypeEnum = z.nativeEnum(VEHICLE_RETURN_TYPE);

/**
 * ============================================================
 * Vehicle Loading Contracts (Warehouse -> Vehicle Mobile Staging)
 * ============================================================
 */

export const VehicleLoadingLineItemInputSchema = z
  .object({
    variantId: z.string().uuid("Invalid variant UUID"),
    units: z
      .number()
      .int("Units must be an integer")
      .positive("Units must be a positive integer")
      .optional(),
    crates: z
      .number()
      .int("Crates must be an integer")
      .nonnegative("Crates cannot be negative")
      .optional(),
    looseUnits: z
      .number()
      .int("Loose units must be an integer")
      .nonnegative("Loose units cannot be negative")
      .optional(),
    batchNumber: z
      .string()
      .trim()
      .max(100, "Batch number must not exceed 100 characters")
      .optional()
      .nullable(),
  })
  .refine(
    (data) => {
      const hasUnits = data.units !== undefined && data.units > 0;
      const hasCratesOrLoose =
        (data.crates !== undefined && data.crates > 0) ||
        (data.looseUnits !== undefined && data.looseUnits > 0);
      return hasUnits || hasCratesOrLoose;
    },
    {
      message:
        "Must provide either positive units or positive crates/loose units",
      path: ["units"],
    },
  );

export type VehicleLoadingLineItemInput = z.infer<
  typeof VehicleLoadingLineItemInputSchema
>;

export const RecordVehicleLoadingInputSchema = z.object({
  branchId: z.string().uuid("Invalid source branch UUID"),
  vehicleId: z.string().uuid("Invalid target vehicle UUID"),
  driverId: z.string().uuid("Invalid driver UUID"),
  notes: z
    .string()
    .trim()
    .max(500, "Notes must not exceed 500 characters")
    .optional()
    .nullable(),
  items: z
    .array(VehicleLoadingLineItemInputSchema)
    .min(1, "Loading manifest must contain at least one item"),
});

export type RecordVehicleLoadingInput = z.infer<
  typeof RecordVehicleLoadingInputSchema
>;

export const VehicleLoadingLineDtoSchema = z.object({
  id: z.string().uuid("Invalid line UUID"),
  loadingDocumentId: z.string().uuid("Invalid loading document UUID"),
  variantId: z.string().uuid("Invalid variant UUID"),
  crates: z.number().int().nonnegative(),
  looseUnits: z.number().int().nonnegative(),
  totalUnits: z.number().int().positive(),
  batchNumber: z.string().nullable().optional(),
  // Catalog Enrichment
  variantSku: z.string().optional(),
  variantName: z.string().optional(),
  productName: z.string().optional(),
  packagingType: z.string().optional(),
  unitsPerCrate: z.number().int().positive().optional(),
  createdAt: z.union([z.date(), z.string()]),
});

export type VehicleLoadingLineDto = z.infer<typeof VehicleLoadingLineDtoSchema>;

export const VehicleLoadingDocumentDtoSchema = z.object({
  id: z.string().uuid("Invalid document UUID"),
  documentNumber: z.string(),
  branchId: z.string().uuid("Invalid branch UUID"),
  vehicleId: z.string().uuid("Invalid vehicle UUID"),
  driverId: z.string().uuid("Invalid driver UUID"),
  status: VehicleLoadingStatusEnum,
  totalCrates: z.number().int().nonnegative(),
  totalBaseUnits: z.number().int().nonnegative(),
  loadedByUserId: z.string().uuid("Invalid loader user UUID"),
  confirmedByUserId: z.string().uuid().nullable().optional(),
  confirmedAt: z.union([z.date(), z.string()]).nullable().optional(),
  notes: z.string().nullable().optional(),
  // Enrichment
  branchName: z.string().optional(),
  vehiclePlateNumber: z.string().optional(),
  vehicleCode: z.string().optional(),
  driverName: z.string().optional(),
  loadedByUserName: z.string().optional(),
  items: z.array(VehicleLoadingLineDtoSchema).optional(),
  createdAt: z.union([z.date(), z.string()]),
  updatedAt: z.union([z.date(), z.string()]),
});

export type VehicleLoadingDocumentDto = z.infer<
  typeof VehicleLoadingDocumentDtoSchema
>;

export const VehicleLoadingsQuerySchema = PaginationQuerySchema.extend({
  branchId: z.string().uuid("Invalid branch UUID").optional(),
  vehicleId: z.string().uuid("Invalid vehicle UUID").optional(),
  driverId: z.string().uuid("Invalid driver UUID").optional(),
  status: VehicleLoadingStatusEnum.optional(),
  startDate: z.string().trim().optional(),
  endDate: z.string().trim().optional(),
});

export type VehicleLoadingsQuery = z.input<typeof VehicleLoadingsQuerySchema>;

/**
 * ============================================================
 * Vehicle Return & Reconciliation Contracts (Vehicle -> Warehouse)
 * ============================================================
 */

export const VehicleReturnLineItemInputSchema = z
  .object({
    variantId: z.string().uuid("Invalid variant UUID"),
    returnType: VehicleReturnTypeEnum,
    units: z
      .number()
      .int("Units must be an integer")
      .positive("Units must be a positive integer")
      .optional(),
    crates: z
      .number()
      .int("Crates must be an integer")
      .nonnegative("Crates cannot be negative")
      .optional(),
    looseUnits: z
      .number()
      .int("Loose units must be an integer")
      .nonnegative("Loose units cannot be negative")
      .optional(),
    batchNumber: z
      .string()
      .trim()
      .max(100, "Batch number must not exceed 100 characters")
      .optional()
      .nullable(),
  })
  .refine(
    (data) => {
      const hasUnits = data.units !== undefined && data.units > 0;
      const hasCratesOrLoose =
        (data.crates !== undefined && data.crates > 0) ||
        (data.looseUnits !== undefined && data.looseUnits > 0);
      return hasUnits || hasCratesOrLoose;
    },
    {
      message:
        "Must provide either positive units or positive crates/loose units",
      path: ["units"],
    },
  );

export type VehicleReturnLineItemInput = z.infer<
  typeof VehicleReturnLineItemInputSchema
>;

export const RecordVehicleReturnInputSchema = z.object({
  branchId: z.string().uuid("Invalid branch UUID"),
  vehicleId: z.string().uuid("Invalid vehicle UUID"),
  driverId: z.string().uuid("Invalid driver UUID"),
  notes: z
    .string()
    .trim()
    .max(500, "Notes must not exceed 500 characters")
    .optional()
    .nullable(),
  items: z
    .array(VehicleReturnLineItemInputSchema)
    .min(1, "Return manifest must contain at least one item"),
});

export type RecordVehicleReturnInput = z.infer<
  typeof RecordVehicleReturnInputSchema
>;

export const VehicleReturnLineDtoSchema = z.object({
  id: z.string().uuid("Invalid return line UUID"),
  returnDocumentId: z.string().uuid("Invalid return document UUID"),
  variantId: z.string().uuid("Invalid variant UUID"),
  returnType: VehicleReturnTypeEnum,
  crates: z.number().int().nonnegative(),
  looseUnits: z.number().int().nonnegative(),
  totalUnits: z.number().int().positive(),
  batchNumber: z.string().nullable().optional(),
  // Catalog Enrichment
  variantSku: z.string().optional(),
  variantName: z.string().optional(),
  productName: z.string().optional(),
  packagingType: z.string().optional(),
  unitsPerCrate: z.number().int().positive().optional(),
  createdAt: z.union([z.date(), z.string()]),
});

export type VehicleReturnLineDto = z.infer<typeof VehicleReturnLineDtoSchema>;

export const VehicleReturnDocumentDtoSchema = z.object({
  id: z.string().uuid("Invalid document UUID"),
  documentNumber: z.string(),
  branchId: z.string().uuid("Invalid branch UUID"),
  vehicleId: z.string().uuid("Invalid vehicle UUID"),
  driverId: z.string().uuid("Invalid driver UUID"),
  status: z.string(),
  totalSaleableUnits: z.number().int().nonnegative(),
  totalDamagedUnits: z.number().int().nonnegative(),
  receivedByUserId: z.string().uuid("Invalid receiver user UUID"),
  notes: z.string().nullable().optional(),
  // Enrichment
  branchName: z.string().optional(),
  vehiclePlateNumber: z.string().optional(),
  vehicleCode: z.string().optional(),
  driverName: z.string().optional(),
  receivedByUserName: z.string().optional(),
  items: z.array(VehicleReturnLineDtoSchema).optional(),
  createdAt: z.union([z.date(), z.string()]),
});

export type VehicleReturnDocumentDto = z.infer<
  typeof VehicleReturnDocumentDtoSchema
>;

export const VehicleReturnsQuerySchema = PaginationQuerySchema.extend({
  branchId: z.string().uuid("Invalid branch UUID").optional(),
  vehicleId: z.string().uuid("Invalid vehicle UUID").optional(),
  driverId: z.string().uuid("Invalid driver UUID").optional(),
});

export type VehicleReturnsQuery = z.input<typeof VehicleReturnsQuerySchema>;
