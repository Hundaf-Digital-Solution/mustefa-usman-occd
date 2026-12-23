import { z } from "zod";
import {
  SALES_CHANNELS,
  PAYMENT_METHODS,
  type SalesChannel,
  type PaymentMethod,
} from "@occd/config";
import { PaginationQuerySchema } from "../common/api-response.dto.js";

import { PaymentMethodEnum } from "./payment.contract.js";

export {
  SALES_CHANNELS,
  PAYMENT_METHODS,
  type SalesChannel,
  type PaymentMethod,
};
export { PaymentMethodEnum };

export const SalesChannelEnum = z.nativeEnum(SALES_CHANNELS);

export const PAYMENT_STATUS = {
  PAID: "PAID",
  PARTIAL: "PARTIAL",
  PENDING: "PENDING",
} as const;

export type PaymentStatus =
  (typeof PAYMENT_STATUS)[keyof typeof PAYMENT_STATUS];
export const PaymentStatusEnum = z.nativeEnum(PAYMENT_STATUS);

/**
 * ============================================================
 * Sale Line Item Contracts
 * ============================================================
 */

export const SaleItemInputSchema = z.object({
  variantId: z.string().uuid("Invalid variant UUID"),
  quantity: z
    .number()
    .int("Quantity must be an integer (Base Units)")
    .positive("Quantity must be greater than zero"),
  unitPrice: z
    .string()
    .trim()
    .regex(
      /^\d+(\.\d{1,2})?$/,
      "Unit price must be a valid non-negative amount",
    )
    .optional(), // If omitted, server resolves variant catalog unit price
});

export type SaleItemInput = z.infer<typeof SaleItemInputSchema>;

export const SaleItemDtoSchema = z.object({
  id: z.string().uuid(),
  saleId: z.string().uuid(),
  variantId: z.string().uuid(),
  quantity: z.number().int(),
  unitPrice: z.string(),
  subtotal: z.string(),
  // Variant enrichment
  sku: z.string().optional(),
  variantName: z.string().optional(),
  productName: z.string().optional(),
  sizeVolume: z.string().optional(),
  packagingType: z.string().optional(),
  unitsPerCrate: z.number().int().optional(),
  crateQuantityFormatted: z.string().optional(),
  createdAt: z.union([z.date(), z.string()]),
});

export type SaleItemDto = z.infer<typeof SaleItemDtoSchema>;

/**
 * ============================================================
 * Sale Creation Contracts
 * ============================================================
 */

export const CreateRouteSaleInputSchema = z.object({
  customerId: z.string().uuid("Invalid customer UUID"),
  vehicleId: z.string().uuid("Invalid vehicle UUID").optional(), // Inferred from active driver if omitted
  driverId: z.string().uuid("Invalid driver UUID").optional(), // Inferred from active session if omitted
  items: z
    .array(SaleItemInputSchema)
    .min(1, "Sale must include at least one item"),
  discountAmount: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, "Discount must be a valid amount")
    .optional()
    .default("0.00"),
  paidAmount: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, "Paid amount must be a valid amount")
    .optional()
    .default("0.00"),
  paymentMethod: PaymentMethodEnum.optional().default("CASH"),
  transactionReference: z.string().trim().max(150).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
  idempotencyKey: z.string().trim().max(128).optional(),
  applyAdvance: z.boolean().optional().default(true),
});

export type CreateRouteSaleInput = z.input<typeof CreateRouteSaleInputSchema>;

export const CreateCounterSaleInputSchema = z.object({
  branchId: z.string().uuid("Invalid branch UUID").optional(), // Inferred from active branch if omitted
  customerId: z.string().uuid("Invalid customer UUID"),
  items: z
    .array(SaleItemInputSchema)
    .min(1, "Sale must include at least one item"),
  discountAmount: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, "Discount must be a valid amount")
    .optional()
    .default("0.00"),
  paidAmount: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, "Paid amount must be a valid amount")
    .optional()
    .default("0.00"),
  paymentMethod: PaymentMethodEnum.optional().default("CASH"),
  transactionReference: z.string().trim().max(150).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
  idempotencyKey: z.string().trim().max(128).optional(),
  applyAdvance: z.boolean().optional().default(true),
});

export type CreateCounterSaleInput = z.input<
  typeof CreateCounterSaleInputSchema
>;

/**
 * ============================================================
 * Sale Header Data Contracts
 * ============================================================
 */

export const SaleDtoSchema = z.object({
  id: z.string().uuid(),
  saleNumber: z.string(),
  branchId: z.string().uuid(),
  channel: SalesChannelEnum,
  vehicleId: z.string().uuid().nullable().optional(),
  driverId: z.string().uuid().nullable().optional(),
  soldByUserId: z.string().uuid(),
  customerId: z.string().uuid(),
  totalAmount: z.string(),
  discountAmount: z.string(),
  netAmount: z.string(),
  paidAmount: z.string(),
  outstandingAmount: z.string(),
  advanceAppliedAmount: z.string().optional(),
  paymentStatus: PaymentStatusEnum,
  notes: z.string().nullable().optional(),
  // Enrichments
  customerName: z.string().optional(),
  customerPhone: z.string().optional(),
  customerBusinessName: z.string().nullable().optional(),
  soldByUserName: z.string().optional(),
  branchName: z.string().optional(),
  branchCode: z.string().optional(),
  vehiclePlateNumber: z.string().nullable().optional(),
  vehicleCode: z.string().nullable().optional(),
  driverName: z.string().nullable().optional(),
  items: z.array(SaleItemDtoSchema).optional(),
  createdAt: z.union([z.date(), z.string()]),
  updatedAt: z.union([z.date(), z.string()]),
});

export type SaleDto = z.infer<typeof SaleDtoSchema>;

/**
 * ============================================================
 * Query Contracts
 * ============================================================
 */

export const ListSalesQuerySchema = PaginationQuerySchema.extend({
  branchId: z.string().uuid().optional(),
  channel: SalesChannelEnum.optional(),
  customerId: z.string().uuid().optional(),
  driverId: z.string().uuid().optional(),
  vehicleId: z.string().uuid().optional(),
  paymentStatus: PaymentStatusEnum.optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export type ListSalesQuery = z.infer<typeof ListSalesQuerySchema>;
export type ListSalesQueryInput = z.input<typeof ListSalesQuerySchema>;
