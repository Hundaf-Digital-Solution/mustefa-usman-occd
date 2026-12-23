import { z } from "zod";
import { SYSTEM_ROLES } from "@occd/config";
import { PaginationQuerySchema } from "../common/api-response.dto.js";

export const SystemRoleEnum = z.enum([
  SYSTEM_ROLES.SUPER_ADMIN,
  SYSTEM_ROLES.BRANCH_ADMIN,
  SYSTEM_ROLES.SALES,
  SYSTEM_ROLES.DRIVER,
  SYSTEM_ROLES.CASHIER,
  SYSTEM_ROLES.FINANCE,
]);

/**
 * Public User Data Transfer Object
 */
export const UserDtoSchema = z.object({
  id: z.string().uuid(),
  fullName: z.string().min(1),
  username: z.string().min(1),
  email: z.string().email().nullable(),
  phone: z.string().nullable(),
  role: SystemRoleEnum,
  branchId: z.string().uuid().nullable(),
  branchName: z.string().optional().nullable(),
  branchCode: z.string().optional().nullable(),
  isActive: z.boolean(),
  createdAt: z.union([z.date(), z.string()]),
  updatedAt: z.union([z.date(), z.string()]),
});

export type UserDto = z.infer<typeof UserDtoSchema>;

/**
 * Create User Request Schema
 */
export const CreateUserSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(150),
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters")
    .max(64)
    .regex(
      /^[a-zA-Z0-9_.-]+$/,
      "Username can only contain alphanumeric characters, underscores, dots, and hyphens",
    ),
  email: z.string().trim().email("Invalid email address").optional().nullable(),
  phone: z.string().trim().max(50).optional().nullable(),
  role: SystemRoleEnum,
  branchId: z.string().uuid("Invalid branch UUID").optional().nullable(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long")
    .max(128),
  isActive: z.boolean().default(true).optional(),
});

export type CreateUserInput = z.infer<typeof CreateUserSchema>;

/**
 * Update User Request Schema
 */
export const UpdateUserSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(150)
    .optional(),
  email: z.string().trim().email("Invalid email address").optional().nullable(),
  phone: z.string().trim().max(50).optional().nullable(),
  role: SystemRoleEnum.optional(),
  branchId: z.string().uuid("Invalid branch UUID").optional().nullable(),
  isActive: z.boolean().optional(),
});

export type UpdateUserInput = z.infer<typeof UpdateUserSchema>;

/**
 * Administrative Password Reset Request Schema
 */
export const ResetPasswordSchema = z.object({
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters long")
    .max(128),
});

export type ResetPasswordInput = z.infer<typeof ResetPasswordSchema>;

/**
 * List Users Query Schema
 */
export const ListUsersQuerySchema = PaginationQuerySchema.extend({
  branchId: z.string().uuid("Invalid branch UUID").optional(),
  role: z.string().optional(),
  isActive: z.coerce.boolean().optional(),
  search: z.string().trim().optional(),
});

export type ListUsersQuery = z.infer<typeof ListUsersQuerySchema>;
