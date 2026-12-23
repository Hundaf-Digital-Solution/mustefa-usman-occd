import { Router } from "express";
import { db } from "../../../infrastructure/database/client.js";
import { authMiddleware } from "../../auth/presentation/auth.routes.js";
import { SYSTEM_ROLES } from "@occd/config";
import {
  DrizzleVehicleRepository,
  DrizzleDriverRepository,
  DrizzleVehicleBalanceRepository,
  DrizzleVehicleLoadingRepository,
  DrizzleVehicleReturnRepository,
  DrizzleUserReadAdapter,
} from "../infrastructure/index.js";
import { DrizzleBranchReadAdapter } from "../../inventory/infrastructure/drizzle-branch-read.adapter.js";
import { DrizzleProductReadAdapter } from "../../products/infrastructure/drizzle-product-read.adapter.js";
import {
  RegisterVehicleUseCase,
  UpdateVehicleUseCase,
  GetVehicleUseCase,
  ListVehiclesUseCase,
  AssignDriverUseCase,
  UnassignDriverUseCase,
  ListDriversUseCase,
  RecordVehicleLoadingUseCase,
  RecordVehicleReturnUseCase,
  ListVehicleBalancesUseCase,
  ListVehicleLoadingsUseCase,
  ListVehicleReturnsUseCase,
  StartDailyStockSessionUseCase,
  CloseDailyStockSessionUseCase,
  ListDailyStockSessionsUseCase,
  GetDailyStockSessionUseCase,
  RequestStockAllocationUseCase,
  ApproveStockAllocationUseCase,
  RejectStockAllocationUseCase,
  DispatchStockAllocationUseCase,
  ListStockAllocationsUseCase,
  GetStockAllocationUseCase,
} from "../application/use-cases/index.js";
import { FleetController } from "./fleet.controller.js";

// ============================================================
// Composition Root for Fleet Module
// ============================================================

export const vehicleRepository = new DrizzleVehicleRepository(db);
export const driverRepository = new DrizzleDriverRepository(db);
export const vehicleBalanceRepository = new DrizzleVehicleBalanceRepository(db);
export const vehicleLoadingRepository = new DrizzleVehicleLoadingRepository(db);
export const vehicleReturnRepository = new DrizzleVehicleReturnRepository(db);
export const userReadAdapter = new DrizzleUserReadAdapter(db);
export const branchReadAdapter = new DrizzleBranchReadAdapter(db);
export const productReadAdapter = new DrizzleProductReadAdapter(db);

export const registerVehicleUseCase = new RegisterVehicleUseCase(
  vehicleRepository,
  branchReadAdapter,
);

export const updateVehicleUseCase = new UpdateVehicleUseCase(
  vehicleRepository,
  vehicleBalanceRepository,
  driverRepository,
  branchReadAdapter,
);

export const getVehicleUseCase = new GetVehicleUseCase(
  vehicleRepository,
  driverRepository,
  branchReadAdapter,
  userReadAdapter,
);

export const listVehiclesUseCase = new ListVehiclesUseCase(
  vehicleRepository,
  driverRepository,
  branchReadAdapter,
  userReadAdapter,
);

export const assignDriverUseCase = new AssignDriverUseCase(
  driverRepository,
  vehicleRepository,
  branchReadAdapter,
  userReadAdapter,
);

export const unassignDriverUseCase = new UnassignDriverUseCase(
  driverRepository,
  vehicleBalanceRepository,
  branchReadAdapter,
  userReadAdapter,
);

export const listDriversUseCase = new ListDriversUseCase(
  driverRepository,
  vehicleRepository,
  branchReadAdapter,
  userReadAdapter,
);

export const recordVehicleLoadingUseCase = new RecordVehicleLoadingUseCase(
  db,
  branchReadAdapter,
  productReadAdapter,
);

export const recordVehicleReturnUseCase = new RecordVehicleReturnUseCase(
  db,
  branchReadAdapter,
  productReadAdapter,
);

export const listVehicleBalancesUseCase = new ListVehicleBalancesUseCase(
  vehicleRepository,
  vehicleBalanceRepository,
  productReadAdapter,
);

export const listVehicleLoadingsUseCase = new ListVehicleLoadingsUseCase(
  vehicleLoadingRepository,
  vehicleRepository,
  driverRepository,
  branchReadAdapter,
  productReadAdapter,
  userReadAdapter,
);

export const listVehicleReturnsUseCase = new ListVehicleReturnsUseCase(
  vehicleReturnRepository,
  vehicleRepository,
  driverRepository,
  branchReadAdapter,
  productReadAdapter,
  userReadAdapter,
);

export const startDailyStockSessionUseCase = new StartDailyStockSessionUseCase(
  db,
  branchReadAdapter,
  productReadAdapter,
);

export const closeDailyStockSessionUseCase = new CloseDailyStockSessionUseCase(
  db,
  branchReadAdapter,
  productReadAdapter,
);

export const listDailyStockSessionsUseCase = new ListDailyStockSessionsUseCase(
  db,
);
export const getDailyStockSessionUseCase = new GetDailyStockSessionUseCase(db);

export const requestStockAllocationUseCase = new RequestStockAllocationUseCase(
  db,
  branchReadAdapter,
  productReadAdapter,
);

export const approveStockAllocationUseCase = new ApproveStockAllocationUseCase(
  db,
);
export const rejectStockAllocationUseCase = new RejectStockAllocationUseCase(
  db,
);
export const dispatchStockAllocationUseCase =
  new DispatchStockAllocationUseCase(db, branchReadAdapter, productReadAdapter);

export const listStockAllocationsUseCase = new ListStockAllocationsUseCase(db);
export const getStockAllocationUseCase = new GetStockAllocationUseCase(db);

export const fleetController = new FleetController(
  registerVehicleUseCase,
  updateVehicleUseCase,
  getVehicleUseCase,
  listVehiclesUseCase,
  assignDriverUseCase,
  unassignDriverUseCase,
  listDriversUseCase,
  recordVehicleLoadingUseCase,
  recordVehicleReturnUseCase,
  listVehicleBalancesUseCase,
  listVehicleLoadingsUseCase,
  listVehicleReturnsUseCase,
  driverRepository,
  startDailyStockSessionUseCase,
  closeDailyStockSessionUseCase,
  listDailyStockSessionsUseCase,
  getDailyStockSessionUseCase,
  requestStockAllocationUseCase,
  approveStockAllocationUseCase,
  rejectStockAllocationUseCase,
  dispatchStockAllocationUseCase,
  listStockAllocationsUseCase,
  getStockAllocationUseCase,
);

// ============================================================
// Express Fleet Router Definition
// ============================================================

const fleetRouter: Router = Router();

/**
 * Driver Self-Service: Current Assigned Vehicle & Mobile Stock
 * GET /api/v1/fleet/my-vehicle
 */
fleetRouter.get(
  "/my-vehicle",
  authMiddleware.requireAuth,
  fleetController.getMyVehicle,
);

/**
 * Vehicle Master Data Endpoints
 */
fleetRouter.post(
  "/vehicles",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
  ),
  authMiddleware.requireBranchAccess((req) => req.body?.branchId),
  fleetController.registerVehicle,
);

fleetRouter.get(
  "/vehicles",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.DRIVER,
    SYSTEM_ROLES.FINANCE,
  ),
  fleetController.listVehicles,
);

fleetRouter.get(
  "/vehicles/:id",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.DRIVER,
    SYSTEM_ROLES.FINANCE,
  ),
  fleetController.getVehicle,
);

fleetRouter.put(
  "/vehicles/:id",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
  ),
  fleetController.updateVehicle,
);

fleetRouter.get(
  "/vehicles/:id/balances",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.DRIVER,
    SYSTEM_ROLES.FINANCE,
  ),
  fleetController.getVehicleBalances,
);

/**
 * Driver Assignment Endpoints
 */
fleetRouter.get(
  "/drivers",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
  ),
  fleetController.listDrivers,
);

fleetRouter.post(
  "/drivers/assign",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
  ),
  fleetController.assignDriver,
);

fleetRouter.post(
  "/drivers/unassign",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
  ),
  fleetController.unassignDriver,
);

/**
 * Vehicle Loading Dispatch Manifest Endpoints
 */
fleetRouter.post(
  "/loadings",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
  ),
  authMiddleware.requireBranchAccess((req) => req.body?.branchId),
  fleetController.recordLoading,
);

fleetRouter.get(
  "/loadings",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.DRIVER,
    SYSTEM_ROLES.FINANCE,
  ),
  fleetController.listLoadings,
);

/**
 * Vehicle Evening Return & Reconciliation Endpoints
 */
fleetRouter.post(
  "/returns",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
  ),
  authMiddleware.requireBranchAccess((req) => req.body?.branchId),
  fleetController.recordReturn,
);

fleetRouter.get(
  "/returns",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.DRIVER,
    SYSTEM_ROLES.FINANCE,
  ),
  fleetController.listReturns,
);

/**
 * Daily Stock Session Endpoints
 */
fleetRouter.post(
  "/sessions",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.DRIVER,
    SYSTEM_ROLES.SALES,
  ),
  authMiddleware.requireBranchAccess((req) => req.body?.branchId),
  fleetController.startSession,
);

fleetRouter.get(
  "/sessions",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.DRIVER,
    SYSTEM_ROLES.SALES,
    SYSTEM_ROLES.FINANCE,
    SYSTEM_ROLES.CASHIER,
  ),
  fleetController.listSessions,
);

fleetRouter.get(
  "/sessions/:id",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.DRIVER,
    SYSTEM_ROLES.SALES,
    SYSTEM_ROLES.FINANCE,
    SYSTEM_ROLES.CASHIER,
  ),
  fleetController.getSession,
);

fleetRouter.post(
  "/sessions/:id/close",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.DRIVER,
    SYSTEM_ROLES.SALES,
    SYSTEM_ROLES.CASHIER,
  ),
  fleetController.closeSession,
);

/**
 * Mid-Day Top-Up Stock Allocation Endpoints
 */
fleetRouter.post(
  "/allocations",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.DRIVER,
    SYSTEM_ROLES.SALES,
  ),
  authMiddleware.requireBranchAccess((req) => req.body?.branchId),
  fleetController.requestAllocation,
);

fleetRouter.get(
  "/allocations",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.DRIVER,
    SYSTEM_ROLES.SALES,
    SYSTEM_ROLES.FINANCE,
  ),
  fleetController.listAllocations,
);

fleetRouter.get(
  "/allocations/:id",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.DRIVER,
    SYSTEM_ROLES.SALES,
    SYSTEM_ROLES.FINANCE,
  ),
  fleetController.getAllocation,
);

fleetRouter.post(
  "/allocations/:id/approve",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
  ),
  fleetController.approveAllocation,
);

fleetRouter.post(
  "/allocations/:id/reject",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
  ),
  fleetController.rejectAllocation,
);

fleetRouter.post(
  "/allocations/:id/dispatch",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
  ),
  fleetController.dispatchAllocation,
);

export const fleetRoutes: Router = fleetRouter;
