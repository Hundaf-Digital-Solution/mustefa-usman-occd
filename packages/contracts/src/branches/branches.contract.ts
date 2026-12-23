import { z } from "zod";

/**
 * Branch Data Transfer Object
 */
export const BranchDtoSchema = z.object({
  id: z.string().uuid(),
  code: z.string().min(1),
  name: z.string().min(1),
  region: z.string().min(1),
  zone: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  isActive: z.boolean(),
  createdAt: z.union([z.date(), z.string()]),
  updatedAt: z.union([z.date(), z.string()]),
  staffCount: z.number().int().nonnegative().optional(),
  vehicleCount: z.number().int().nonnegative().optional(),
});

export type BranchDto = z.infer<typeof BranchDtoSchema>;

/**
 * Create Branch Request Schema
 */
export const CreateBranchSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Branch code must be at least 2 characters")
    .max(50)
    .regex(
      /^[A-Z0-9_-]+$/,
      "Branch code must be uppercase alphanumeric (e.g. BALE_ROBE, GINIR)",
    ),
  name: z
    .string()
    .trim()
    .min(2, "Branch name must be at least 2 characters")
    .max(150),
  region: z.string().trim().min(2, "Region is required").max(100),
  zone: z.string().trim().max(100).optional().nullable(),
  address: z.string().trim().max(500).optional().nullable(),
  phone: z.string().trim().max(50).optional().nullable(),
  isActive: z.boolean().default(true).optional(),
});

export type CreateBranchInput = z.infer<typeof CreateBranchSchema>;

/**
 * Update Branch Request Schema
 */
export const UpdateBranchSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Branch name must be at least 2 characters")
    .max(150)
    .optional(),
  region: z.string().trim().min(2, "Region is required").max(100).optional(),
  zone: z.string().trim().max(100).optional().nullable(),
  address: z.string().trim().max(500).optional().nullable(),
  phone: z.string().trim().max(50).optional().nullable(),
  isActive: z.boolean().optional(),
});

export type UpdateBranchInput = z.infer<typeof UpdateBranchSchema>;

/**
 * List Branches Query Schema
 */
export const ListBranchesQuerySchema = z.object({
  isActive: z.coerce.boolean().optional(),
  search: z.string().trim().optional(),
});

export type ListBranchesQuery = z.infer<typeof ListBranchesQuerySchema>;
