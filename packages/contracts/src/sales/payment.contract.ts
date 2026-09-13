import { z } from "zod";
import { PAYMENT_METHODS, type PaymentMethod } from "@occd/config";
import { PaginationQuerySchema } from "../common/api-response.dto.js";

export { PAYMENT_METHODS, type PaymentMethod };
export const PaymentMethodEnum = z.nativeEnum(PAYMENT_METHODS);

/**
 * ============================================================
 * Payment Receipt Contracts
 * ============================================================
 */

export const PaymentDtoSchema = z.object({
  id: z.string().uuid(),
  paymentNumber: z.string(),
  saleId: z.string().uuid().nullable().optional(),
  customerId: z.string().uuid(),
  branchId: z.string().uuid(),
  receivedByUserId: z.string().uuid(),
  amount: z.string(),
  paymentMethod: PaymentMethodEnum,
  transactionReference: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  paymentDate: z.union([z.date(), z.string()]),
  // Enrichments
  customerName: z.string().optional(),
  customerBusinessName: z.string().nullable().optional(),
  saleNumber: z.string().nullable().optional(),
  receivedByUserName: z.string().optional(),
  branchName: z.string().optional(),
  branchCode: z.string().optional(),
  createdAt: z.union([z.date(), z.string()]),
});

export type PaymentDto = z.infer<typeof PaymentDtoSchema>;

export const CreatePaymentInputSchema = z.object({
  customerId: z.string().uuid("Invalid customer UUID"),
  saleId: z.string().uuid("Invalid sale UUID").optional().nullable(),
  amount: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, "Amount must be a valid positive amount")
    .refine((val) => parseFloat(val) > 0, "Amount must be greater than zero"),
  paymentMethod: PaymentMethodEnum,
  transactionReference: z.string().trim().max(150).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
  paymentDate: z.union([z.date(), z.string()]).optional(),
  idempotencyKey: z.string().trim().max(128).optional(),
});

export type CreatePaymentInput = z.input<typeof CreatePaymentInputSchema>;

export const ListPaymentsQuerySchema = PaginationQuerySchema.extend({
  branchId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  saleId: z.string().uuid().optional(),
  paymentMethod: PaymentMethodEnum.optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export type ListPaymentsQuery = z.infer<typeof ListPaymentsQuerySchema>;
export type ListPaymentsQueryInput = z.input<typeof ListPaymentsQuerySchema>;
