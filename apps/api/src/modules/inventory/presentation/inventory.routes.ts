import { Router } from "express";
import { db } from "../../../infrastructure/database/client.js";
import { authMiddleware } from "../../auth/presentation/auth.routes.js";
import { SYSTEM_ROLES } from "@occd/config";
import { DrizzleWarehouseBalanceRepository } from "../infrastructure/drizzle-warehouse-balance.repository.js";
import { DrizzleInventoryMovementRepository } from "../infrastructure/drizzle-inventory-movement.repository.js";
import { DrizzleStockTransferRepository } from "../infrastructure/drizzle-stock-transfer.repository.js";
import { DrizzleInventoryTransactionAdapter } from "../infrastructure/drizzle-inventory-transaction.adapter.js";
import { DrizzleBranchReadAdapter } from "../infrastructure/drizzle-branch-read.adapter.js";
import { DrizzleProductReadAdapter } from "../../products/infrastructure/drizzle-product-read.adapter.js";
import {
  GetWarehouseBalancesUseCase,
  RecordStockAdjustmentUseCase,
  ReceiveStockUseCase,
  TransferStockUseCase,
  ListMovementsUseCase,
  InitializeOpeningBalanceUseCase,
  CreateStockTransferUseCase,
  ApproveStockTransferUseCase,
  DispatchStockTransferUseCase,
  ReceiveStockTransferUseCase,
  CancelStockTransferUseCase,
  ListStockTransfersUseCase,
  GetStockTransferByIdUseCase,
} from "../application/use-cases/index.js";
import { InventoryController } from "./inventory.controller.js";

// ============================================================
// Composition Root for Inventory Module
// ============================================================

export const warehouseBalanceRepository = new DrizzleWarehouseBalanceRepository(
  db,
);
export const inventoryMovementRepository =
  new DrizzleInventoryMovementRepository(db);
export const stockTransferRepository = new DrizzleStockTransferRepository(db);
export const inventoryTransactionAdapter =
  new DrizzleInventoryTransactionAdapter(db);
export const branchReadAdapter = new DrizzleBranchReadAdapter(db);
export const productReadAdapter = new DrizzleProductReadAdapter(db);

export const getWarehouseBalancesUseCase = new GetWarehouseBalancesUseCase(
  warehouseBalanceRepository,
  productReadAdapter,
  branchReadAdapter,
);

export const recordStockAdjustmentUseCase = new RecordStockAdjustmentUseCase(
  inventoryTransactionAdapter,
  productReadAdapter,
  branchReadAdapter,
);

export const receiveStockUseCase = new ReceiveStockUseCase(
  inventoryTransactionAdapter,
  productReadAdapter,
  branchReadAdapter,
);

export const transferStockUseCase = new TransferStockUseCase(
  inventoryTransactionAdapter,
  productReadAdapter,
  branchReadAdapter,
);

export const listMovementsUseCase = new ListMovementsUseCase(
  inventoryMovementRepository,
  productReadAdapter,
  branchReadAdapter,
);

export const initializeOpeningBalanceUseCase =
  new InitializeOpeningBalanceUseCase(
    inventoryTransactionAdapter,
    productReadAdapter,
    branchReadAdapter,
  );

export const createStockTransferUseCase = new CreateStockTransferUseCase(
  stockTransferRepository,
  productReadAdapter,
  branchReadAdapter,
);

export const approveStockTransferUseCase = new ApproveStockTransferUseCase(
  stockTransferRepository,
);

export const dispatchStockTransferUseCase = new DispatchStockTransferUseCase(
  stockTransferRepository,
  inventoryTransactionAdapter,
  productReadAdapter,
  branchReadAdapter,
);

export const receiveStockTransferUseCase = new ReceiveStockTransferUseCase(
  stockTransferRepository,
  inventoryTransactionAdapter,
  productReadAdapter,
  branchReadAdapter,
);

export const cancelStockTransferUseCase = new CancelStockTransferUseCase(
  stockTransferRepository,
);

export const listStockTransfersUseCase = new ListStockTransfersUseCase(
  stockTransferRepository,
);

export const getStockTransferByIdUseCase = new GetStockTransferByIdUseCase(
  stockTransferRepository,
);

export const inventoryController = new InventoryController(
  getWarehouseBalancesUseCase,
  recordStockAdjustmentUseCase,
  receiveStockUseCase,
  transferStockUseCase,
  listMovementsUseCase,
  initializeOpeningBalanceUseCase,
  branchReadAdapter,
  createStockTransferUseCase,
  approveStockTransferUseCase,
  dispatchStockTransferUseCase,
  receiveStockTransferUseCase,
  cancelStockTransferUseCase,
  listStockTransfersUseCase,
  getStockTransferByIdUseCase,
);

// ============================================================
// Express Inventory Router Definition
// ============================================================

const inventoryRouter: Router = Router();

/**
 * GET /api/v1/inventory/branches
 * List operational branches
 */
inventoryRouter.get(
  "/branches",
  authMiddleware.requireAuth,
  inventoryController.listBranches,
);

/**
 * GET /api/v1/inventory/balances
 * List warehouse balances with filtering & pagination
 */
inventoryRouter.get(
  "/balances",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
    SYSTEM_ROLES.SALES,
    SYSTEM_ROLES.CASHIER,
  ),
  inventoryController.listBalances,
);

/**
 * GET /api/v1/inventory/warehouse-balances (alias)
 */
inventoryRouter.get(
  "/warehouse-balances",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
    SYSTEM_ROLES.SALES,
    SYSTEM_ROLES.CASHIER,
  ),
  inventoryController.listBalances,
);

/**
 * GET /api/v1/inventory/balances/:variantId
 * Retrieve specific variant stock balance at a branch
 */
inventoryRouter.get(
  "/balances/:variantId",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
    SYSTEM_ROLES.SALES,
    SYSTEM_ROLES.CASHIER,
  ),
  inventoryController.getBalanceByVariant,
);

/**
 * POST /api/v1/inventory/adjustments
 * Record physical stock adjustment (recount, damage, breakage)
 */
inventoryRouter.post(
  "/adjustments",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
  ),
  authMiddleware.requireBranchAccess((req) => req.body?.branchId),
  inventoryController.recordStockAdjustment,
);

/**
 * POST /api/v1/inventory/receipts
 * Receive factory/supplier shipments into branch warehouse
 */
inventoryRouter.post(
  "/receipts",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
  ),
  authMiddleware.requireBranchAccess((req) => req.body?.branchId),
  inventoryController.receiveStock,
);

/**
 * GET /api/v1/inventory/transfers
 * List inter-branch stock transfers with status and branch filtering
 */
inventoryRouter.get(
  "/transfers",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
  ),
  inventoryController.listStockTransfers,
);

/**
 * POST /api/v1/inventory/transfers
 * Create or request an inter-branch stock transfer
 */
inventoryRouter.post(
  "/transfers",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
  ),
  authMiddleware.requireBranchAccess((req) => req.body?.sourceBranchId),
  inventoryController.createStockTransfer,
);

/**
 * POST /api/v1/inventory/transfers/orders
 * Explicit endpoint to create workflow transfer orders
 */
inventoryRouter.post(
  "/transfers/orders",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
  ),
  authMiddleware.requireBranchAccess((req) => req.body?.sourceBranchId),
  inventoryController.createStockTransfer,
);

/**
 * POST /api/v1/inventory/transfers/direct
 * Direct synchronous transfer (fast-path / legacy support)
 */
inventoryRouter.post(
  "/transfers/direct",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
  ),
  authMiddleware.requireBranchAccess((req) => req.body?.sourceBranchId),
  inventoryController.transferStock,
);

/**
 * GET /api/v1/inventory/transfers/:id
 * Retrieve specific stock transfer details with items and tracking
 */
inventoryRouter.get(
  "/transfers/:id",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
  ),
  inventoryController.getStockTransferById,
);

/**
 * POST /api/v1/inventory/transfers/:id/approve
 * Approve a requested stock transfer
 */
inventoryRouter.post(
  "/transfers/:id/approve",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
  ),
  inventoryController.approveStockTransfer,
);

/**
 * POST /api/v1/inventory/transfers/:id/dispatch
 * Dispatch stock transfer from source warehouse (stock enters IN_TRANSIT)
 */
inventoryRouter.post(
  "/transfers/:id/dispatch",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
  ),
  inventoryController.dispatchStockTransfer,
);

/**
 * POST /api/v1/inventory/transfers/:id/receive
 * Receive stock transfer at destination branch, adding good units & logging breakage
 */
inventoryRouter.post(
  "/transfers/:id/receive",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
  ),
  inventoryController.receiveStockTransfer,
);

/**
 * POST /api/v1/inventory/transfers/:id/cancel
 * Cancel an un-dispatched stock transfer
 */
inventoryRouter.post(
  "/transfers/:id/cancel",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
  ),
  inventoryController.cancelStockTransfer,
);

/**
 * GET /api/v1/inventory/movements
 * Query append-only stock movement audit ledger
 */
inventoryRouter.get(
  "/movements",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
  ),
  authMiddleware.requireBranchAccess(
    (req) => req.query?.branchId as string | undefined,
  ),
  inventoryController.listMovements,
);

/**
 * POST /api/v1/inventory/opening-balance (and /opening-balances alias)
 * Initialize branch warehouse opening balance
 */
inventoryRouter.post(
  "/opening-balance",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN),
  inventoryController.initializeOpeningBalance,
);

inventoryRouter.post(
  "/opening-balances",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN),
  inventoryController.initializeOpeningBalance,
);

const branchRouter: Router = Router();
branchRouter.get(
  "/",
  authMiddleware.requireAuth,
  inventoryController.listBranches,
);

export const branchesRoutes = branchRouter;
export const inventoryRoutes = inventoryRouter;
