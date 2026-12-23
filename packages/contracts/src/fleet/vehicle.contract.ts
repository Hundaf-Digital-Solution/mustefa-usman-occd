import { z } from "zod";
import { VEHICLE_STATUS, type VehicleStatus } from "@occd/config";
import { PaginationQuerySchema } from "../common/api-response.dto.js";

export { VEHICLE_STATUS, type VehicleStatus };

/**
 * ============================================================
 * Vehicle Master Data Contracts
 * ============================================================
 */

export const VehicleStatusEnum = z.nativeEnum(VEHICLE_STATUS);

export const VehicleDtoSchema = z.object({
  id: z.string().uuid("Invalid vehicle UUID"),
  branchId: z.string().uuid("Invalid branch UUID"),
  code: z.string().min(2).max(50),
  plateNumber: z.string().min(3).max(50),
  model: z.string().max(100).nullable().optional(),
  capacityCrates: z
    .number()
    .int()
    .positive("Capacity must be positive integer"),
  status: VehicleStatusEnum,
  isActive: z.boolean(),
  // Driver assignment enrichment
  assignedDriverId: z.string().uuid().nullable().optional(),
  assignedDriverName: z.string().optional(),
  // Branch enrichment
  branchName: z.string().optional(),
  branchCode: z.string().optional(),
  createdAt: z.union([z.date(), z.string()]),
  updatedAt: z.union([z.date(), z.string()]),
});

export type VehicleDto = z.infer<typeof VehicleDtoSchema>;

export const CreateVehicleInputSchema = z.object({
  branchId: z.string().uuid("Invalid branch UUID"),
  code: z
    .string()
    .trim()
    .min(2, "Vehicle fleet code must be at least 2 characters")
    .max(50, "Vehicle fleet code must not exceed 50 characters"),
  plateNumber: z
    .string()
    .trim()
    .min(3, "Plate number must be at least 3 characters")
    .max(50, "Plate number must not exceed 50 characters"),
  model: z
    .string()
    .trim()
    .max(100, "Model must not exceed 100 characters")
    .optional()
    .nullable(),
  capacityCrates: z
    .number()
    .int("Crate capacity must be an integer")
    .positive("Crate capacity must be greater than zero")
    .max(2000, "Crate capacity cannot exceed 2000 crates"),
  status: VehicleStatusEnum.optional().default("ACTIVE"),
  isActive: z.boolean().optional().default(true),
});

export type CreateVehicleInput = z.input<typeof CreateVehicleInputSchema>;

export const UpdateVehicleInputSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Vehicle fleet code must be at least 2 characters")
    .max(50, "Vehicle fleet code must not exceed 50 characters")
    .optional(),
  plateNumber: z
    .string()
    .trim()
    .min(3, "Plate number must be at least 3 characters")
    .max(50, "Plate number must not exceed 50 characters")
    .optional(),
  model: z
    .string()
    .trim()
    .max(100, "Model must not exceed 100 characters")
    .optional()
    .nullable(),
  capacityCrates: z
    .number()
    .int("Crate capacity must be an integer")
    .positive("Crate capacity must be greater than zero")
    .max(2000, "Crate capacity cannot exceed 2000 crates")
    .optional(),
  status: VehicleStatusEnum.optional(),
  isActive: z.boolean().optional(),
});

export type UpdateVehicleInput = z.input<typeof UpdateVehicleInputSchema>;

export const VehiclesQuerySchema = PaginationQuerySchema.extend({
  branchId: z.string().uuid("Invalid branch UUID").optional(),
  status: VehicleStatusEnum.optional(),
  search: z.string().trim().optional(),
  isActive: z.coerce.boolean().optional(),
});

export type VehiclesQuery = z.input<typeof VehiclesQuerySchema>;

/**
 * ============================================================
 * Driver Master & Assignment Contracts
 * ============================================================
 */

export const DriverDtoSchema = z.object({
  id: z.string().uuid("Invalid driver UUID"),
  userId: z.string().uuid("Invalid user UUID"),
  fullName: z.string(),
  username: z.string(),
  phone: z.string().nullable().optional(),
  branchId: z.string().uuid("Invalid branch UUID"),
  branchName: z.string().optional(),
  branchCode: z.string().optional(),
  assignedVehicleId: z.string().uuid().nullable().optional(),
  assignedVehiclePlate: z.string().optional(),
  assignedVehicleCode: z.string().optional(),
  licenseNumber: z.string(),
  licenseExpiry: z.union([z.date(), z.string()]).nullable().optional(),
  isActive: z.boolean(),
  createdAt: z.union([z.date(), z.string()]),
  updatedAt: z.union([z.date(), z.string()]),
});

export type DriverDto = z.infer<typeof DriverDtoSchema>;

export const AssignDriverInputSchema = z.object({
  driverId: z.string().uuid("Invalid driver UUID"),
  vehicleId: z.string().uuid("Invalid vehicle UUID"),
});

export type AssignDriverInput = z.infer<typeof AssignDriverInputSchema>;

export const UnassignDriverInputSchema = z.object({
  vehicleId: z.string().uuid("Invalid vehicle UUID"),
});

export type UnassignDriverInput = z.infer<typeof UnassignDriverInputSchema>;

export const DriversQuerySchema = PaginationQuerySchema.extend({
  branchId: z.string().uuid("Invalid branch UUID").optional(),
  search: z.string().trim().optional(),
  hasVehicle: z.coerce.boolean().optional(),
  isActive: z.coerce.boolean().optional(),
});

export type DriversQuery = z.input<typeof DriversQuerySchema>;
