import { z } from "zod";
import {
  STOCK_SESSION_STATUS,
  type StockSessionStatus,
  STOCK_ALLOCATION_STATUS,
  type StockAllocationStatus,
  STOCK_ALLOCATION_TYPE,
  type StockAllocationType,
  VEHICLE_RETURN_TYPE,
} from "@occd/config";
import { PaginationQuerySchema } from "../common/api-response.dto.js";

export {
  STOCK_SESSION_STATUS,
  type StockSessionStatus,
  STOCK_ALLOCATION_STATUS,
  type StockAllocationStatus,
  STOCK_ALLOCATION_TYPE,
  type StockAllocationType,
};

export const StockSessionStatusEnum = z.nativeEnum(STOCK_SESSION_STATUS);
export const StockAllocationStatusEnum = z.nativeEnum(STOCK_ALLOCATION_STATUS);
export const StockAllocationTypeEnum = z.nativeEnum(STOCK_ALLOCATION_TYPE);

/**
 * ============================================================
 * Daily Stock Session Line Items & Snapshot DTOs
 * ============================================================
 */

export const DailyStockSessionItemDtoSchema = z.object({
  id: z.string().uuid("Invalid item UUID"),
  sessionId: z.string().uuid("Invalid session UUID"),
  variantId: z.string().uuid("Invalid variant UUID"),
  morningLoadedUnits: z.number().int().nonnegative(),
  topUpUnits: z.number().int().nonnegative(),
  soldUnits: z.number().int().nonnegative(),
  returnedSaleableUnits: z.number().int().nonnegative(),
  returnedDamagedUnits: z.number().int().nonnegative(),
  stockDiscrepancyUnits: z.number().int(),
  notes: z.string().nullable().optional(),
  // Enrichment
  variantSku: z.string().optional(),
  variantName: z.string().optional(),
  productName: z.string().optional(),
  packagingType: z.string().optional(),
  unitsPerCrate: z.number().int().positive().optional(),
});

export type DailyStockSessionItemDto = z.infer<
  typeof DailyStockSessionItemDtoSchema
>;

export const DailyStockSessionDtoSchema = z.object({
  id: z.string().uuid("Invalid session UUID"),
  sessionNumber: z.string(),
  sessionDate: z.string(),
  branchId: z.string().uuid("Invalid branch UUID"),
  vehicleId: z.string().uuid("Invalid vehicle UUID"),
  driverId: z.string().uuid("Invalid driver UUID"),
  status: StockSessionStatusEnum,
  openingLoadingDocumentId: z.string().uuid().nullable().optional(),
  totalMorningLoadedCrates: z.number().int().nonnegative(),
  totalMorningLoadedUnits: z.number().int().nonnegative(),
  totalTopUpCrates: z.number().int().nonnegative(),
  totalTopUpUnits: z.number().int().nonnegative(),
  totalSoldCrates: z.number().int().nonnegative(),
  totalSoldUnits: z.number().int().nonnegative(),
  totalSalesAmount: z.number().int().nonnegative(),
  totalReturnedSaleableCrates: z.number().int().nonnegative(),
  totalReturnedSaleableUnits: z.number().int().nonnegative(),
  totalReturnedDamagedCrates: z.number().int().nonnegative(),
  totalReturnedDamagedUnits: z.number().int().nonnegative(),
  expectedEmptiesBottles: z.number().int().nonnegative(),
  returnedEmptiesBottles: z.number().int().nonnegative(),
  emptiesDiscrepancyBottles: z.number().int(),
  stockDiscrepancyUnits: z.number().int(),
  cashCollected: z.number().int().nonnegative(),
  bankCollected: z.number().int().nonnegative(),
  telebirrCollected: z.number().int().nonnegative(),
  notes: z.string().nullable().optional(),
  openedByUserId: z.string().uuid("Invalid opener user UUID"),
  closedByUserId: z.string().uuid().nullable().optional(),
  openedAt: z.union([z.date(), z.string()]),
  closedAt: z.union([z.date(), z.string()]).nullable().optional(),
  createdAt: z.union([z.date(), z.string()]),
  updatedAt: z.union([z.date(), z.string()]),
  // Enrichment
  branchName: z.string().optional(),
  vehiclePlateNumber: z.string().optional(),
  vehicleCode: z.string().optional(),
  driverName: z.string().optional(),
  openedByUserName: z.string().optional(),
  closedByUserName: z.string().optional(),
  items: z.array(DailyStockSessionItemDtoSchema).optional(),
});

export type DailyStockSessionDto = z.infer<typeof DailyStockSessionDtoSchema>;

/**
 * ============================================================
 * Session Open & Query Inputs
 * ============================================================
 */

export const OpenDailyStockSessionOpeningItemSchema = z
  .object({
    variantId: z.string().uuid("Invalid variant UUID"),
    units: z.number().int().positive().optional(),
    crates: z.number().int().nonnegative().optional(),
    looseUnits: z.number().int().nonnegative().optional(),
    batchNumber: z.string().trim().max(100).optional().nullable(),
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

export type OpenDailyStockSessionOpeningItem = z.infer<
  typeof OpenDailyStockSessionOpeningItemSchema
>;

export const OpenDailyStockSessionSchema = z.object({
  branchId: z.string().uuid("Invalid branch UUID"),
  vehicleId: z.string().uuid("Invalid vehicle UUID"),
  driverId: z.string().uuid("Invalid driver UUID"),
  sessionDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "sessionDate must be formatted as YYYY-MM-DD")
    .optional(),
  notes: z.string().trim().max(500).optional().nullable(),
  openingLoadingDocumentId: z
    .string()
    .uuid("Invalid loading document UUID")
    .optional(),
  items: z.array(OpenDailyStockSessionOpeningItemSchema).optional(),
});

export type OpenDailyStockSessionInput = z.infer<
  typeof OpenDailyStockSessionSchema
>;

export const DailyStockSessionsQuerySchema = PaginationQuerySchema.extend({
  branchId: z.string().uuid("Invalid branch UUID").optional(),
  vehicleId: z.string().uuid("Invalid vehicle UUID").optional(),
  driverId: z.string().uuid("Invalid driver UUID").optional(),
  status: StockSessionStatusEnum.optional(),
  sessionDate: z.string().trim().optional(),
  startDate: z.string().trim().optional(),
  endDate: z.string().trim().optional(),
});

export type DailyStockSessionsQuery = z.input<
  typeof DailyStockSessionsQuerySchema
>;

/**
 * ============================================================
 * Stock Allocation & Mid-Day Top-Up Contracts
 * ============================================================
 */

export const StockAllocationLineInputSchema = z
  .object({
    variantId: z.string().uuid("Invalid variant UUID"),
    units: z.number().int().positive().optional(),
    crates: z.number().int().nonnegative().optional(),
    looseUnits: z.number().int().nonnegative().optional(),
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

export type StockAllocationLineInput = z.infer<
  typeof StockAllocationLineInputSchema
>;

export const RequestStockAllocationSchema = z.object({
  sessionId: z.string().uuid("Invalid session UUID"),
  notes: z.string().trim().max(500).optional().nullable(),
  items: z
    .array(StockAllocationLineInputSchema)
    .min(1, "Top-up allocation request must contain at least one item"),
});

export type RequestStockAllocationInput = z.infer<
  typeof RequestStockAllocationSchema
>;

export const ApproveStockAllocationSchema = z.object({
  notes: z.string().trim().max(500).optional().nullable(),
});

export type ApproveStockAllocationInput = z.infer<
  typeof ApproveStockAllocationSchema
>;

export const RejectStockAllocationSchema = z.object({
  rejectionReason: z
    .string()
    .trim()
    .min(2, "Rejection reason must contain at least 2 characters")
    .max(500),
});

export type RejectStockAllocationInput = z.infer<
  typeof RejectStockAllocationSchema
>;

export const StockAllocationLineDtoSchema = z.object({
  id: z.string().uuid("Invalid line UUID"),
  requestId: z.string().uuid("Invalid request UUID"),
  variantId: z.string().uuid("Invalid variant UUID"),
  requestedCrates: z.number().int().nonnegative(),
  requestedLooseUnits: z.number().int().nonnegative(),
  requestedTotalUnits: z.number().int().positive(),
  approvedTotalUnits: z.number().int().positive().nullable().optional(),
  // Catalog enrichment
  variantSku: z.string().optional(),
  variantName: z.string().optional(),
  productName: z.string().optional(),
  unitsPerCrate: z.number().int().positive().optional(),
});

export type StockAllocationLineDto = z.infer<
  typeof StockAllocationLineDtoSchema
>;

export const StockAllocationRequestDtoSchema = z.object({
  id: z.string().uuid("Invalid request UUID"),
  requestNumber: z.string(),
  sessionId: z.string().uuid("Invalid session UUID"),
  branchId: z.string().uuid("Invalid branch UUID"),
  vehicleId: z.string().uuid("Invalid vehicle UUID"),
  driverId: z.string().uuid("Invalid driver UUID"),
  status: StockAllocationStatusEnum,
  loadingDocumentId: z.string().uuid().nullable().optional(),
  totalCrates: z.number().int().nonnegative(),
  totalUnits: z.number().int().positive(),
  requestedByUserId: z.string().uuid("Invalid requester user UUID"),
  reviewedByUserId: z.string().uuid().nullable().optional(),
  reviewedAt: z.union([z.date(), z.string()]).nullable().optional(),
  rejectionReason: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  createdAt: z.union([z.date(), z.string()]),
  updatedAt: z.union([z.date(), z.string()]),
  // Enrichment
  branchName: z.string().optional(),
  vehiclePlateNumber: z.string().optional(),
  vehicleCode: z.string().optional(),
  driverName: z.string().optional(),
  requestedByUserName: z.string().optional(),
  reviewedByUserName: z.string().optional(),
  items: z.array(StockAllocationLineDtoSchema).optional(),
});

export type StockAllocationRequestDto = z.infer<
  typeof StockAllocationRequestDtoSchema
>;

export const StockAllocationsQuerySchema = PaginationQuerySchema.extend({
  sessionId: z.string().uuid("Invalid session UUID").optional(),
  branchId: z.string().uuid("Invalid branch UUID").optional(),
  vehicleId: z.string().uuid("Invalid vehicle UUID").optional(),
  driverId: z.string().uuid("Invalid driver UUID").optional(),
  status: StockAllocationStatusEnum.optional(),
});

export type StockAllocationsQuery = z.input<typeof StockAllocationsQuerySchema>;

/**
 * ============================================================
 * End-of-Day Session Closing & Reconciliation Contracts
 * ============================================================
 */

export const SessionClosingReturnItemSchema = z
  .object({
    variantId: z.string().uuid("Invalid variant UUID"),
    returnType: z.enum([
      VEHICLE_RETURN_TYPE.SALEABLE,
      VEHICLE_RETURN_TYPE.DAMAGED,
    ]),
    units: z.number().int().positive().optional(),
    crates: z.number().int().nonnegative().optional(),
    looseUnits: z.number().int().nonnegative().optional(),
    batchNumber: z.string().trim().max(100).optional().nullable(),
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

export type SessionClosingReturnItem = z.infer<
  typeof SessionClosingReturnItemSchema
>;

export const CloseDailyStockSessionSchema = z.object({
  returnedItems: z.array(SessionClosingReturnItemSchema).default([]),
  returnedEmptiesCrates: z
    .number()
    .int("Empties crates must be an integer")
    .nonnegative("Empties crates cannot be negative")
    .default(0),
  returnedEmptiesLooseBottles: z
    .number()
    .int("Loose bottles must be an integer")
    .nonnegative("Loose bottles cannot be negative")
    .default(0),
  cashHandedIn: z
    .number()
    .int("Cash handed in must be in integer cents")
    .nonnegative()
    .optional(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export type CloseDailyStockSessionInput = z.infer<
  typeof CloseDailyStockSessionSchema
>;

export const DispatchStockAllocationSchema = z.object({
  notes: z.string().trim().max(500).optional().nullable(),
});
export type DispatchStockAllocationInput = z.infer<
  typeof DispatchStockAllocationSchema
>;
export const DispatchStockAllocationInputSchema = DispatchStockAllocationSchema;

export const StartDailyStockSessionSchema = OpenDailyStockSessionSchema;
export type StartDailyStockSessionInput = OpenDailyStockSessionInput;
export const StartDailyStockSessionInputSchema = OpenDailyStockSessionSchema;

export const CloseDailyStockSessionInputSchema = CloseDailyStockSessionSchema;

export const ListDailyStockSessionsQuerySchema = DailyStockSessionsQuerySchema;
export type ListDailyStockSessionsQuery = DailyStockSessionsQuery;

export const RequestStockAllocationInputSchema = RequestStockAllocationSchema;
export const ApproveStockAllocationInputSchema = ApproveStockAllocationSchema;
export const RejectStockAllocationInputSchema = RejectStockAllocationSchema;

export const ListStockAllocationsQuerySchema = StockAllocationsQuerySchema;
export type ListStockAllocationsQuery = StockAllocationsQuery;
