import { z } from "zod";
import { PaginationQuerySchema } from "../common/api-response.dto.js";

/**
 * ============================================================
 * Customer Master Data Contracts
 * ============================================================
 */

export const CustomerDtoSchema = z.object({
  id: z.string().uuid("Invalid customer UUID"),
  branchId: z.string().uuid("Invalid branch UUID"),
  name: z.string().min(2).max(150),
  businessName: z.string().max(150).nullable().optional(),
  phone: z.string().min(6).max(50),
  alternatePhone: z.string().max(50).nullable().optional(),
  address: z.string().nullable().optional(),
  creditLimit: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, "Invalid credit limit currency format"),
  currentCreditBalance: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, "Invalid credit balance currency format"),
  advanceBalance: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, "Invalid advance balance currency format")
    .optional()
    .default("0.00"),
  isActive: z.boolean(),
  // Branch enrichment
  branchName: z.string().optional(),
  branchCode: z.string().optional(),
  createdAt: z.union([z.date(), z.string()]),
  updatedAt: z.union([z.date(), z.string()]),
});

export type CustomerDto = z.infer<typeof CustomerDtoSchema>;

export const CreateCustomerInputSchema = z.object({
  branchId: z.string().uuid("Invalid branch UUID"),
  name: z
    .string()
    .trim()
    .min(2, "Customer name must be at least 2 characters")
    .max(150),
  businessName: z.string().trim().max(150).optional().nullable(),
  phone: z
    .string()
    .trim()
    .min(6, "Phone must be at least 6 characters")
    .max(50),
  alternatePhone: z.string().trim().max(50).optional().nullable(),
  address: z.string().trim().max(500).optional().nullable(),
  creditLimit: z
    .string()
    .trim()
    .regex(
      /^\d+(\.\d{1,2})?$/,
      "Credit limit must be a valid non-negative amount",
    )
    .optional()
    .default("0.00"),
  isActive: z.boolean().optional().default(true),
});

export type CreateCustomerInput = z.input<typeof CreateCustomerInputSchema>;

export const UpdateCustomerInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Customer name must be at least 2 characters")
    .max(150)
    .optional(),
  businessName: z.string().trim().max(150).optional().nullable(),
  phone: z
    .string()
    .trim()
    .min(6, "Phone must be at least 6 characters")
    .max(50)
    .optional(),
  alternatePhone: z.string().trim().max(50).optional().nullable(),
  address: z.string().trim().max(500).optional().nullable(),
  creditLimit: z
    .string()
    .trim()
    .regex(
      /^\d+(\.\d{1,2})?$/,
      "Credit limit must be a valid non-negative amount",
    )
    .optional(),
  isActive: z.boolean().optional(),
});

export type UpdateCustomerInput = z.input<typeof UpdateCustomerInputSchema>;

export const ListCustomersQuerySchema = PaginationQuerySchema.extend({
  branchId: z.string().uuid().optional(),
  search: z.string().trim().optional(),
  isActive: z
    .preprocess((val) => {
      if (val === "true" || val === true) return true;
      if (val === "false" || val === false) return false;
      return undefined;
    }, z.boolean().optional())
    .optional(),
  hasCreditBalance: z
    .preprocess((val) => {
      if (val === "true" || val === true) return true;
      if (val === "false" || val === false) return false;
      return undefined;
    }, z.boolean().optional())
    .optional(),
});

export type ListCustomersQuery = z.infer<typeof ListCustomersQuerySchema>;
export type ListCustomersQueryInput = z.input<typeof ListCustomersQuerySchema>;
