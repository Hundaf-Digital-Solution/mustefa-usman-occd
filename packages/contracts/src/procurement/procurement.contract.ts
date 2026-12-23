import { z } from "zod";
import { PaginationQuerySchema } from "../common/api-response.dto.js";
import {
  PURCHASE_ORDER_STATUS,
  GOODS_RECEIPT_STATUS,
  PURCHASE_INVOICE_STATUS,
  SUPPLIER_ADVANCE_STATUS,
  type PurchaseOrderStatus,
  type GoodsReceiptStatus,
  type PurchaseInvoiceStatus,
  type SupplierAdvanceStatus,
} from "@occd/config";

export {
  PURCHASE_ORDER_STATUS,
  GOODS_RECEIPT_STATUS,
  PURCHASE_INVOICE_STATUS,
  SUPPLIER_ADVANCE_STATUS,
  type PurchaseOrderStatus,
  type GoodsReceiptStatus,
  type PurchaseInvoiceStatus,
  type SupplierAdvanceStatus,
};

/**
 * ============================================================
 * 1. Supplier Master Data Contracts
 * ============================================================
 */

export const SupplierDtoSchema = z.object({
  id: z.string().uuid("Invalid supplier UUID"),
  code: z.string().min(2).max(50),
  name: z.string().min(2).max(150),
  tradeName: z.string().max(150).nullable().optional(),
  tin: z.string().max(50).nullable().optional(),
  contactPerson: z.string().max(100).nullable().optional(),
  phone: z.string().min(6).max(50),
  email: z.string().email().nullable().optional(),
  address: z.string().nullable().optional(),
  paymentTermsDays: z.number().int().nonnegative().default(0),
  creditLimit: z.string().regex(/^\d+(\.\d{1,2})?$/, "Invalid currency format"),
  currentPayableBalance: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, "Invalid currency format"),
  advanceBalance: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, "Invalid currency format"),
  isActive: z.boolean(),
  createdAt: z.union([z.date(), z.string()]),
  updatedAt: z.union([z.date(), z.string()]),
});

export type SupplierDto = z.infer<typeof SupplierDtoSchema>;

export const CreateSupplierInputSchema = z.object({
  code: z.string().trim().min(2, "Code must be at least 2 characters").max(50),
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(150),
  tradeName: z.string().trim().max(150).optional().nullable(),
  tin: z.string().trim().max(50).optional().nullable(),
  contactPerson: z.string().trim().max(100).optional().nullable(),
  phone: z
    .string()
    .trim()
    .min(6, "Phone must be at least 6 characters")
    .max(50),
  email: z.string().trim().email("Invalid email").optional().nullable(),
  address: z.string().trim().max(500).optional().nullable(),
  paymentTermsDays: z.number().int().nonnegative().optional().default(0),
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

export type CreateSupplierInput = z.input<typeof CreateSupplierInputSchema>;

export const UpdateSupplierInputSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  tradeName: z.string().trim().max(150).optional().nullable(),
  tin: z.string().trim().max(50).optional().nullable(),
  contactPerson: z.string().trim().max(100).optional().nullable(),
  phone: z.string().trim().min(6).max(50).optional(),
  email: z.string().trim().email().optional().nullable(),
  address: z.string().trim().max(500).optional().nullable(),
  paymentTermsDays: z.number().int().nonnegative().optional(),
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

export type UpdateSupplierInput = z.input<typeof UpdateSupplierInputSchema>;

export const ListSuppliersQuerySchema = PaginationQuerySchema.extend({
  search: z.string().trim().optional(),
  isActive: z
    .preprocess((val) => {
      if (val === "true" || val === true) return true;
      if (val === "false" || val === false) return false;
      return undefined;
    }, z.boolean().optional())
    .optional(),
});

export type ListSuppliersQuery = z.infer<typeof ListSuppliersQuerySchema>;
export type ListSuppliersQueryInput = z.input<typeof ListSuppliersQuerySchema>;

/**
 * ============================================================
 * 2. Purchase Order (PO) Contracts
 * ============================================================
 */

export const PurchaseOrderItemDtoSchema = z.object({
  id: z.string().uuid(),
  purchaseOrderId: z.string().uuid(),
  variantId: z.string().uuid(),
  variantSku: z.string().optional(),
  variantName: z.string().optional(),
  packagingType: z.string().optional(),
  unitsPerCrate: z.number().int().positive().optional(),
  quantityOrdered: z.number().int().positive(),
  quantityReceived: z.number().int().nonnegative(),
  crates: z.number().int().nonnegative().optional(),
  looseUnits: z.number().int().nonnegative().optional(),
  unitCost: z.string().regex(/^\d+(\.\d{1,2})?$/),
  subtotal: z.string().regex(/^\d+(\.\d{1,2})?$/),
});

export type PurchaseOrderItemDto = z.infer<typeof PurchaseOrderItemDtoSchema>;

export const PurchaseOrderDtoSchema = z.object({
  id: z.string().uuid(),
  poNumber: z.string(),
  supplierId: z.string().uuid(),
  supplierName: z.string().optional(),
  branchId: z.string().uuid(),
  branchName: z.string().optional(),
  branchCode: z.string().optional(),
  status: z.nativeEnum(PURCHASE_ORDER_STATUS),
  orderDate: z.string(),
  expectedDeliveryDate: z.string().nullable().optional(),
  totalQuantity: z.number().int().nonnegative(),
  totalAmount: z.string().regex(/^\d+(\.\d{1,2})?$/),
  notes: z.string().nullable().optional(),
  createdByUserId: z.string().uuid().nullable().optional(),
  createdByName: z.string().optional(),
  approvedByUserId: z.string().uuid().nullable().optional(),
  approvedByName: z.string().optional(),
  approvedAt: z.string().nullable().optional(),
  items: z.array(PurchaseOrderItemDtoSchema),
  createdAt: z.union([z.date(), z.string()]),
  updatedAt: z.union([z.date(), z.string()]),
});

export type PurchaseOrderDto = z.infer<typeof PurchaseOrderDtoSchema>;

export const CreatePurchaseOrderItemInputSchema = z.object({
  variantId: z.string().uuid("Invalid variant UUID"),
  quantityOrdered: z
    .number()
    .int()
    .positive("Quantity ordered must be at least 1 unit"),
  unitCost: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, "Unit cost must be valid currency amount"),
  crates: z.number().int().nonnegative().optional(),
  looseUnits: z.number().int().nonnegative().optional(),
});

export type CreatePurchaseOrderItemInput = z.input<
  typeof CreatePurchaseOrderItemInputSchema
>;

export const CreatePurchaseOrderInputSchema = z.object({
  supplierId: z.string().uuid("Invalid supplier UUID"),
  branchId: z.string().uuid("Invalid branch UUID"),
  orderDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Order date must be YYYY-MM-DD"),
  expectedDeliveryDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected delivery date must be YYYY-MM-DD")
    .optional()
    .nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  items: z
    .array(CreatePurchaseOrderItemInputSchema)
    .min(1, "Purchase order must contain at least one line item"),
});

export type CreatePurchaseOrderInput = z.input<
  typeof CreatePurchaseOrderInputSchema
>;

export const ApprovePurchaseOrderInputSchema = z.object({
  notes: z.string().trim().max(500).optional().nullable(),
});

export type ApprovePurchaseOrderInput = z.infer<
  typeof ApprovePurchaseOrderInputSchema
>;

/**
 * ============================================================
 * 3. Goods Receipt Note (GRN) Contracts
 * ============================================================
 */

export const GoodsReceiptItemDtoSchema = z.object({
  id: z.string().uuid(),
  goodsReceiptId: z.string().uuid(),
  variantId: z.string().uuid(),
  variantSku: z.string().optional(),
  variantName: z.string().optional(),
  quantityAccepted: z.number().int().nonnegative(),
  quantityRejected: z.number().int().nonnegative().default(0),
  unitCost: z.string().regex(/^\d+(\.\d{1,2})?$/),
  batchNumber: z.string().nullable().optional(),
});

export type GoodsReceiptItemDto = z.infer<typeof GoodsReceiptItemDtoSchema>;

export const GoodsReceiptDtoSchema = z.object({
  id: z.string().uuid(),
  grnNumber: z.string(),
  purchaseOrderId: z.string().uuid(),
  poNumber: z.string().optional(),
  supplierId: z.string().uuid(),
  supplierName: z.string().optional(),
  branchId: z.string().uuid(),
  branchName: z.string().optional(),
  branchCode: z.string().optional(),
  supplierDeliveryNote: z.string().nullable().optional(),
  receivedDate: z.string(),
  receivedByUserId: z.string().uuid().nullable().optional(),
  receivedByName: z.string().optional(),
  status: z.nativeEnum(GOODS_RECEIPT_STATUS),
  items: z.array(GoodsReceiptItemDtoSchema),
  createdAt: z.union([z.date(), z.string()]),
});

export type GoodsReceiptDto = z.infer<typeof GoodsReceiptDtoSchema>;

export const CreateGoodsReceiptItemInputSchema = z.object({
  variantId: z.string().uuid("Invalid variant UUID"),
  quantityAccepted: z
    .number()
    .int()
    .nonnegative("Accepted units must be non-negative"),
  quantityRejected: z.number().int().nonnegative().default(0),
  unitCost: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, "Unit cost must be valid currency amount"),
  batchNumber: z.string().trim().max(100).optional().nullable(),
});

export type CreateGoodsReceiptItemInput = z.input<
  typeof CreateGoodsReceiptItemInputSchema
>;

export const CreateGoodsReceiptInputSchema = z.object({
  purchaseOrderId: z.string().uuid("Invalid purchase order UUID"),
  supplierDeliveryNote: z.string().trim().max(100).optional().nullable(),
  receivedDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Received date must be YYYY-MM-DD"),
  items: z
    .array(CreateGoodsReceiptItemInputSchema)
    .min(1, "Goods receipt must contain at least one line item"),
});

export type CreateGoodsReceiptInput = z.input<
  typeof CreateGoodsReceiptInputSchema
>;

/**
 * ============================================================
 * 4. Purchase Invoice (PINV) & Landed Cost Contracts
 * ============================================================
 */

export const PurchaseInvoiceItemDtoSchema = z.object({
  id: z.string().uuid(),
  purchaseInvoiceId: z.string().uuid(),
  variantId: z.string().uuid(),
  variantSku: z.string().optional(),
  variantName: z.string().optional(),
  quantity: z.number().int().positive(),
  unitCost: z.string().regex(/^\d+(\.\d{1,2})?$/),
  allocatedFreight: z.string().regex(/^\d+(\.\d{1,2})?$/),
  landedUnitCost: z.string(),
  lineTotal: z.string().regex(/^\d+(\.\d{1,2})?$/),
});

export type PurchaseInvoiceItemDto = z.infer<
  typeof PurchaseInvoiceItemDtoSchema
>;

export const PurchaseInvoiceDtoSchema = z.object({
  id: z.string().uuid(),
  invoiceNumber: z.string(),
  supplierInvoiceNumber: z.string(),
  supplierId: z.string().uuid(),
  supplierName: z.string().optional(),
  branchId: z.string().uuid(),
  branchName: z.string().optional(),
  goodsReceiptId: z.string().uuid().nullable().optional(),
  grnNumber: z.string().optional(),
  invoiceDate: z.string(),
  dueDate: z.string(),
  subtotalAmount: z.string().regex(/^\d+(\.\d{1,2})?$/),
  freightAmount: z.string().regex(/^\d+(\.\d{1,2})?$/),
  totalAmount: z.string().regex(/^\d+(\.\d{1,2})?$/),
  paidAmount: z.string().regex(/^\d+(\.\d{1,2})?$/),
  outstandingAmount: z.string().regex(/^\d+(\.\d{1,2})?$/),
  paymentStatus: z.nativeEnum(PURCHASE_INVOICE_STATUS),
  journalEntryId: z.string().uuid().nullable().optional(),
  items: z.array(PurchaseInvoiceItemDtoSchema),
  createdAt: z.union([z.date(), z.string()]),
  updatedAt: z.union([z.date(), z.string()]),
});

export type PurchaseInvoiceDto = z.infer<typeof PurchaseInvoiceDtoSchema>;

export const CreatePurchaseInvoiceItemInputSchema = z.object({
  variantId: z.string().uuid("Invalid variant UUID"),
  quantity: z.number().int().positive("Quantity must be greater than zero"),
  unitCost: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, "Unit cost must be valid currency amount"),
});

export type CreatePurchaseInvoiceItemInput = z.input<
  typeof CreatePurchaseInvoiceItemInputSchema
>;

export const CreatePurchaseInvoiceInputSchema = z.object({
  supplierId: z.string().uuid("Invalid supplier UUID"),
  branchId: z.string().uuid("Invalid branch UUID"),
  goodsReceiptId: z
    .string()
    .uuid("Invalid goods receipt UUID")
    .optional()
    .nullable(),
  supplierInvoiceNumber: z.string().trim().min(2).max(100),
  invoiceDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invoice date must be YYYY-MM-DD"),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Due date must be YYYY-MM-DD"),
  freightAmount: z
    .string()
    .trim()
    .regex(
      /^\d+(\.\d{1,2})?$/,
      "Freight amount must be a valid non-negative amount",
    )
    .optional()
    .default("0.00"),
  items: z
    .array(CreatePurchaseInvoiceItemInputSchema)
    .min(1, "Invoice must contain at least one line item"),
  applyAdvance: z.boolean().optional().default(true),
});

export type CreatePurchaseInvoiceInput = z.input<
  typeof CreatePurchaseInvoiceInputSchema
>;

/**
 * ============================================================
 * 5. Supplier Payment & Advance Contracts
 * ============================================================
 */

export const SupplierPaymentAllocationDtoSchema = z.object({
  id: z.string().uuid(),
  paymentId: z.string().uuid(),
  invoiceId: z.string().uuid(),
  invoiceNumber: z.string().optional(),
  allocatedAmount: z.string().regex(/^\d+(\.\d{1,2})?$/),
});

export type SupplierPaymentAllocationDto = z.infer<
  typeof SupplierPaymentAllocationDtoSchema
>;

export const SupplierPaymentDtoSchema = z.object({
  id: z.string().uuid(),
  paymentNumber: z.string(),
  supplierId: z.string().uuid(),
  supplierName: z.string().optional(),
  branchId: z.string().uuid(),
  branchName: z.string().optional(),
  financialAccountId: z.string().uuid(),
  financialAccountName: z.string().optional(),
  amount: z.string().regex(/^\d+(\.\d{1,2})?$/),
  paymentMethod: z.string(),
  transactionReference: z.string().nullable().optional(),
  paymentDate: z.string(),
  journalEntryId: z.string().uuid().nullable().optional(),
  allocations: z.array(SupplierPaymentAllocationDtoSchema).optional(),
  createdAt: z.union([z.date(), z.string()]),
});

export type SupplierPaymentDto = z.infer<typeof SupplierPaymentDtoSchema>;

export const CreateSupplierPaymentAllocationInputSchema = z.object({
  invoiceId: z.string().uuid("Invalid invoice UUID"),
  amount: z
    .string()
    .trim()
    .regex(
      /^\d+(\.\d{1,2})?$/,
      "Allocation amount must be valid currency amount",
    ),
});

export type CreateSupplierPaymentAllocationInput = z.infer<
  typeof CreateSupplierPaymentAllocationInputSchema
>;

export const CreateSupplierPaymentInputSchema = z.object({
  supplierId: z.string().uuid("Invalid supplier UUID"),
  branchId: z.string().uuid("Invalid branch UUID"),
  financialAccountId: z.string().uuid("Invalid financial account UUID"),
  amount: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, "Payment amount must be valid currency amount"),
  paymentMethod: z.enum(["CASH", "BANK_TRANSFER"]).default("BANK_TRANSFER"),
  transactionReference: z.string().trim().max(100).optional().nullable(),
  paymentDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Payment date must be YYYY-MM-DD"),
  allocations: z.array(CreateSupplierPaymentAllocationInputSchema).optional(),
});

export type CreateSupplierPaymentInput = z.infer<
  typeof CreateSupplierPaymentInputSchema
>;

export const SupplierAdvanceDtoSchema = z.object({
  id: z.string().uuid(),
  advanceNumber: z.string(),
  supplierId: z.string().uuid(),
  supplierName: z.string().optional(),
  branchId: z.string().uuid(),
  branchName: z.string().optional(),
  paymentId: z.string().uuid(),
  initialAmount: z.string().regex(/^\d+(\.\d{1,2})?$/),
  consumedAmount: z.string().regex(/^\d+(\.\d{1,2})?$/),
  remainingAmount: z.string().regex(/^\d+(\.\d{1,2})?$/),
  status: z.nativeEnum(SUPPLIER_ADVANCE_STATUS),
  createdAt: z.union([z.date(), z.string()]),
});

export type SupplierAdvanceDto = z.infer<typeof SupplierAdvanceDtoSchema>;

export const CreateSupplierAdvanceInputSchema = z.object({
  supplierId: z.string().uuid("Invalid supplier UUID"),
  branchId: z.string().uuid("Invalid branch UUID"),
  financialAccountId: z.string().uuid("Invalid financial account UUID"),
  amount: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, "Advance amount must be valid currency amount"),
  paymentMethod: z.enum(["CASH", "BANK_TRANSFER"]).default("BANK_TRANSFER"),
  transactionReference: z.string().trim().max(100).optional().nullable(),
  paymentDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Payment date must be YYYY-MM-DD"),
});

export type CreateSupplierAdvanceInput = z.infer<
  typeof CreateSupplierAdvanceInputSchema
>;

export const ApplySupplierAdvanceInputSchema = z.object({
  supplierId: z.string().uuid("Invalid supplier UUID"),
  invoiceId: z.string().uuid("Invalid invoice UUID"),
  advanceId: z.string().uuid("Invalid advance UUID"),
  amount: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, "Applied amount must be valid currency amount"),
});

export type ApplySupplierAdvanceInput = z.infer<
  typeof ApplySupplierAdvanceInputSchema
>;

/**
 * ============================================================
 * 6. Inventory Valuation & Opening Cutover Contracts
 * ============================================================
 */

export const InventoryValuationDtoSchema = z.object({
  id: z.string().uuid(),
  branchId: z.string().uuid(),
  branchName: z.string().optional(),
  variantId: z.string().uuid(),
  variantSku: z.string().optional(),
  variantName: z.string().optional(),
  quantityOnHand: z.number().int().nonnegative(),
  totalCostValue: z.string().regex(/^\d+(\.\d{1,2})?$/),
  averageUnitCost: z.string(),
  updatedAt: z.union([z.date(), z.string()]),
});

export type InventoryValuationDto = z.infer<typeof InventoryValuationDtoSchema>;

export const InitializeOpeningValuationItemInputSchema = z.object({
  variantId: z.string().uuid("Invalid variant UUID"),
  quantityOnHand: z.number().int().nonnegative("Quantity must be non-negative"),
  averageUnitCost: z
    .string()
    .trim()
    .regex(
      /^\d+(\.\d{1,4})?$/,
      "Average unit cost must be valid currency amount",
    ),
});

export type InitializeOpeningValuationItemInput = z.input<
  typeof InitializeOpeningValuationItemInputSchema
>;

export const InitializeOpeningValuationInputSchema = z.object({
  branchId: z.string().uuid("Invalid branch UUID"),
  items: z
    .array(InitializeOpeningValuationItemInputSchema)
    .min(1, "Manifest must contain at least one item"),
});

export type InitializeOpeningValuationInput = z.input<
  typeof InitializeOpeningValuationInputSchema
>;
