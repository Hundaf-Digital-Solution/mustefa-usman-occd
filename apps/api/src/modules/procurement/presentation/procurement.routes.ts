import { Router } from "express";
import { db } from "../../../infrastructure/database/client.js";
import { authMiddleware } from "../../auth/presentation/auth.routes.js";
import { SYSTEM_ROLES } from "@occd/config";

// Repositories
import { DrizzleSupplierRepository } from "../infrastructure/drizzle-supplier.repository.js";
import { DrizzlePurchaseOrderRepository } from "../infrastructure/drizzle-purchase-order.repository.js";
import { DrizzleGoodsReceiptRepository } from "../infrastructure/drizzle-goods-receipt.repository.js";
import { DrizzlePurchaseInvoiceRepository } from "../infrastructure/drizzle-purchase-invoice.repository.js";
import { DrizzleSupplierPaymentRepository } from "../infrastructure/drizzle-supplier-payment.repository.js";
import { DrizzleSupplierAdvanceRepository } from "../infrastructure/drizzle-supplier-advance.repository.js";
import { DrizzleInventoryValuationRepository } from "../infrastructure/drizzle-inventory-valuation.repository.js";
import { DrizzleInventoryMovementRepository } from "../../inventory/infrastructure/drizzle-inventory-movement.repository.js";
import { DrizzleWarehouseBalanceRepository } from "../../inventory/infrastructure/drizzle-warehouse-balance.repository.js";
import { DrizzleBranchReadAdapter } from "../../inventory/infrastructure/drizzle-branch-read.adapter.js";
import { DrizzleProductReadAdapter } from "../../products/infrastructure/drizzle-product-read.adapter.js";
import { DrizzleAccountRepository } from "../../finance/infrastructure/drizzle-account.repository.js";
import { DrizzleJournalRepository } from "../../finance/infrastructure/drizzle-journal.repository.js";
import { DrizzleFinancialAccountRepository } from "../../finance/infrastructure/drizzle-financial-account.repository.js";

// Services & Use Cases
import { LandedCostAllocationService } from "../domain/landed-cost-allocation.service.js";
import { PostJournalEntryUseCase } from "../../finance/application/use-cases/post-journal-entry.use-case.js";
import {
  CreateSupplierUseCase,
  UpdateSupplierUseCase,
  GetSupplierUseCase,
  ListSuppliersUseCase,
  CreatePurchaseOrderUseCase,
  ApprovePurchaseOrderUseCase,
  GetPurchaseOrderUseCase,
  ListPurchaseOrdersUseCase,
  ReceiveGoodsUseCase,
  GetGoodsReceiptUseCase,
  ListGoodsReceiptsUseCase,
  PostPurchaseInvoiceUseCase,
  GetPurchaseInvoiceUseCase,
  ListPurchaseInvoicesUseCase,
  RecordSupplierPaymentUseCase,
  RecordSupplierAdvanceUseCase,
  ApplySupplierAdvanceUseCase,
} from "../application/use-cases/index.js";
import { InitializeOpeningValuationUseCase } from "../application/use-cases/initialize-opening-valuation.use-case.js";
import { GetInventoryValuationUseCase } from "../application/use-cases/get-inventory-valuation.use-case.js";
import { ListInventoryValuationsUseCase } from "../application/use-cases/list-inventory-valuations.use-case.js";
import { ProcurementController } from "./procurement.controller.js";

// Instantiate Repositories
export const supplierRepo = new DrizzleSupplierRepository(db);
export const purchaseOrderRepo = new DrizzlePurchaseOrderRepository(db);
export const goodsReceiptRepo = new DrizzleGoodsReceiptRepository(db);
export const purchaseInvoiceRepo = new DrizzlePurchaseInvoiceRepository(db);
export const supplierPaymentRepo = new DrizzleSupplierPaymentRepository(db);
export const supplierAdvanceRepo = new DrizzleSupplierAdvanceRepository(db);
export const valuationRepo = new DrizzleInventoryValuationRepository(db);
export const movementRepo = new DrizzleInventoryMovementRepository(db);
export const warehouseRepo = new DrizzleWarehouseBalanceRepository(db);
export const branchReadAdapter = new DrizzleBranchReadAdapter(db);
export const productReadAdapter = new DrizzleProductReadAdapter(db);
export const accountRepo = new DrizzleAccountRepository(db);
export const journalRepo = new DrizzleJournalRepository(db);
export const financialAccountRepo = new DrizzleFinancialAccountRepository(db);

// Instantiate Services
export const landedCostService = new LandedCostAllocationService();
export const postJournalEntryUseCase = new PostJournalEntryUseCase(
  db,
  journalRepo,
  accountRepo,
);

// Instantiate Use Cases
export const createSupplierUseCase = new CreateSupplierUseCase(supplierRepo);
export const updateSupplierUseCase = new UpdateSupplierUseCase(supplierRepo);
export const getSupplierUseCase = new GetSupplierUseCase(supplierRepo);
export const listSuppliersUseCase = new ListSuppliersUseCase(supplierRepo);

export const createPurchaseOrderUseCase = new CreatePurchaseOrderUseCase(
  purchaseOrderRepo,
  supplierRepo,
  branchReadAdapter,
  productReadAdapter,
);
export const approvePurchaseOrderUseCase = new ApprovePurchaseOrderUseCase(
  purchaseOrderRepo,
);
export const getPurchaseOrderUseCase = new GetPurchaseOrderUseCase(
  purchaseOrderRepo,
);
export const listPurchaseOrdersUseCase = new ListPurchaseOrdersUseCase(
  purchaseOrderRepo,
);

export const receiveGoodsUseCase = new ReceiveGoodsUseCase(
  goodsReceiptRepo,
  purchaseOrderRepo,
  warehouseRepo,
  movementRepo,
  branchReadAdapter,
);
export const getGoodsReceiptUseCase = new GetGoodsReceiptUseCase(
  goodsReceiptRepo,
);
export const listGoodsReceiptsUseCase = new ListGoodsReceiptsUseCase(
  goodsReceiptRepo,
);

export const postPurchaseInvoiceUseCase = new PostPurchaseInvoiceUseCase(
  db,
  purchaseInvoiceRepo,
  supplierRepo,
  goodsReceiptRepo,
  valuationRepo,
  branchReadAdapter,
  productReadAdapter,
  postJournalEntryUseCase,
  accountRepo,
);
export const getPurchaseInvoiceUseCase = new GetPurchaseInvoiceUseCase(
  purchaseInvoiceRepo,
);
export const listPurchaseInvoicesUseCase = new ListPurchaseInvoicesUseCase(
  purchaseInvoiceRepo,
);

export const recordSupplierPaymentUseCase = new RecordSupplierPaymentUseCase(
  db,
  supplierPaymentRepo,
  supplierRepo,
  purchaseInvoiceRepo,
  financialAccountRepo,
  branchReadAdapter,
  postJournalEntryUseCase,
  accountRepo,
);
export const recordSupplierAdvanceUseCase = new RecordSupplierAdvanceUseCase(
  db,
  supplierAdvanceRepo,
  supplierPaymentRepo,
  supplierRepo,
  financialAccountRepo,
  branchReadAdapter,
  postJournalEntryUseCase,
  accountRepo,
);
export const applySupplierAdvanceUseCase = new ApplySupplierAdvanceUseCase(
  db,
  supplierAdvanceRepo,
  purchaseInvoiceRepo,
  supplierRepo,
  postJournalEntryUseCase,
  accountRepo,
);

export const initializeOpeningValuationUseCase =
  new InitializeOpeningValuationUseCase(
    db,
    valuationRepo,
    branchReadAdapter,
    productReadAdapter,
    postJournalEntryUseCase,
    accountRepo,
  );
export const getInventoryValuationUseCase = new GetInventoryValuationUseCase(
  valuationRepo,
  branchReadAdapter,
  productReadAdapter,
);
export const listInventoryValuationsUseCase =
  new ListInventoryValuationsUseCase(
    valuationRepo,
    branchReadAdapter,
    productReadAdapter,
  );

// Instantiate Controller
export const procurementController = new ProcurementController(
  createSupplierUseCase,
  updateSupplierUseCase,
  getSupplierUseCase,
  listSuppliersUseCase,
  createPurchaseOrderUseCase,
  approvePurchaseOrderUseCase,
  getPurchaseOrderUseCase,
  listPurchaseOrdersUseCase,
  receiveGoodsUseCase,
  getGoodsReceiptUseCase,
  listGoodsReceiptsUseCase,
  postPurchaseInvoiceUseCase,
  getPurchaseInvoiceUseCase,
  listPurchaseInvoicesUseCase,
  recordSupplierPaymentUseCase,
  recordSupplierAdvanceUseCase,
  applySupplierAdvanceUseCase,
  initializeOpeningValuationUseCase,
  getInventoryValuationUseCase,
  listInventoryValuationsUseCase,
);

// ============================================================
// Main Procurement Router (/api/v1/procurement)
// ============================================================
const router: Router = Router();

// Standard Auth Guard for all procurement routes
router.use(authMiddleware.requireAuth);

// 1. Suppliers (/api/v1/procurement/suppliers)
router.post(
  "/suppliers",
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
  ),
  procurementController.createSupplier,
);
router.patch(
  "/suppliers/:id",
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
  ),
  procurementController.updateSupplier,
);
router.get(
  "/suppliers/:id",
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
  ),
  procurementController.getSupplier,
);
router.get(
  "/suppliers",
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
  ),
  procurementController.listSuppliers,
);

// 2. Purchase Orders (/api/v1/procurement/purchase-orders)
router.post(
  "/purchase-orders",
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
  ),
  procurementController.createPurchaseOrder,
);
router.post(
  "/purchase-orders/:id/approve",
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
  ),
  procurementController.approvePurchaseOrder,
);
router.get(
  "/purchase-orders/:id",
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
  ),
  procurementController.getPurchaseOrder,
);
router.get(
  "/purchase-orders",
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
  ),
  procurementController.listPurchaseOrders,
);

// 3. Goods Receipts (/api/v1/procurement/goods-receipts)
router.post(
  "/goods-receipts",
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
  ),
  procurementController.receiveGoods,
);
router.get(
  "/goods-receipts/:id",
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
  ),
  procurementController.getGoodsReceipt,
);
router.get(
  "/goods-receipts",
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
  ),
  procurementController.listGoodsReceipts,
);

// 4. Purchase Invoices (/api/v1/procurement/purchase-invoices)
router.post(
  "/purchase-invoices",
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
  ),
  procurementController.postPurchaseInvoice,
);
router.get(
  "/purchase-invoices/:id",
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
  ),
  procurementController.getPurchaseInvoice,
);
router.get(
  "/purchase-invoices",
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
  ),
  procurementController.listPurchaseInvoices,
);

// 5. Supplier Settlements & Advances (/api/v1/procurement/supplier-payments & supplier-advances)
router.post(
  "/supplier-payments",
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
  ),
  procurementController.recordSupplierPayment,
);
router.post(
  "/supplier-advances",
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
  ),
  procurementController.recordSupplierAdvance,
);
router.post(
  "/supplier-advances/apply",
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
  ),
  procurementController.applySupplierAdvance,
);

// 6. Opening Cutover & Inventory Valuations (/api/v1/procurement/inventory-valuations)
router.post(
  "/inventory-valuations/opening",
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
  ),
  procurementController.initializeOpeningValuation,
);
router.get(
  "/inventory-valuations/:variantId",
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
  ),
  procurementController.getInventoryValuation,
);
router.get(
  "/inventory-valuations",
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
  ),
  procurementController.listInventoryValuations,
);

export const procurementRoutes: Router = router;
