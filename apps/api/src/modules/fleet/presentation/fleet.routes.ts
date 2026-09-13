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
  branchReadAdapter
);

export const updateVehicleUseCase = new UpdateVehicleUseCase(
  vehicleRepository,
  vehicleBalanceRepository,
  driverRepository,
  branchReadAdapter
);

export const getVehicleUseCase = new GetVehicleUseCase(
  vehicleRepository,
  driverRepository,
  branchReadAdapter
);

export const listVehiclesUseCase = new ListVehiclesUseCase(
  vehicleRepository,
  driverRepository,
  branchReadAdapter
);

export const assignDriverUseCase = new AssignDriverUseCase(
  driverRepository,
  vehicleRepository,
  branchReadAdapter,
  userReadAdapter
);

export const unassignDriverUseCase = new UnassignDriverUseCase(
  driverRepository,
  vehicleBalanceRepository,
  branchReadAdapter,
  userReadAdapter
);

export const listDriversUseCase = new ListDriversUseCase(
  driverRepository,
  vehicleRepository,
  branchReadAdapter,
  userReadAdapter
);

export const recordVehicleLoadingUseCase = new RecordVehicleLoadingUseCase(
  db,
  branchReadAdapter,
  productReadAdapter
);

export const recordVehicleReturnUseCase = new RecordVehicleReturnUseCase(
  db,
  branchReadAdapter,
  productReadAdapter
);

export const listVehicleBalancesUseCase = new ListVehicleBalancesUseCase(
  vehicleRepository,
  vehicleBalanceRepository,
  productReadAdapter
);

export const listVehicleLoadingsUseCase = new ListVehicleLoadingsUseCase(
  vehicleLoadingRepository,
  vehicleRepository,
  driverRepository,
  branchReadAdapter,
  productReadAdapter,
  userReadAdapter
);

export const listVehicleReturnsUseCase = new ListVehicleReturnsUseCase(
  vehicleReturnRepository,
  vehicleRepository,
  driverRepository,
  branchReadAdapter,
  productReadAdapter,
  userReadAdapter
);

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
  driverRepository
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
  fleetController.getMyVehicle
);

/**
 * Vehicle Master Data Endpoints
 */
fleetRouter.post(
  "/vehicles",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN, SYSTEM_ROLES.BRANCH_ADMIN),
  authMiddleware.requireBranchAccess((req) => req.body?.branchId),
  fleetController.registerVehicle
);

fleetRouter.get(
  "/vehicles",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.DRIVER,
    SYSTEM_ROLES.FINANCE
  ),
  fleetController.listVehicles
);

fleetRouter.get(
  "/vehicles/:id",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.DRIVER,
    SYSTEM_ROLES.FINANCE
  ),
  fleetController.getVehicle
);

fleetRouter.put(
  "/vehicles/:id",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN, SYSTEM_ROLES.BRANCH_ADMIN),
  fleetController.updateVehicle
);

fleetRouter.get(
  "/vehicles/:id/balances",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.DRIVER,
    SYSTEM_ROLES.FINANCE
  ),
  fleetController.getVehicleBalances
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
    SYSTEM_ROLES.FINANCE
  ),
  fleetController.listDrivers
);

fleetRouter.post(
  "/drivers/assign",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN, SYSTEM_ROLES.BRANCH_ADMIN),
  fleetController.assignDriver
);

fleetRouter.post(
  "/drivers/unassign",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN, SYSTEM_ROLES.BRANCH_ADMIN),
  fleetController.unassignDriver
);

/**
 * Vehicle Loading Dispatch Manifest Endpoints
 */
fleetRouter.post(
  "/loadings",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN, SYSTEM_ROLES.BRANCH_ADMIN),
  authMiddleware.requireBranchAccess((req) => req.body?.branchId),
  fleetController.recordLoading
);

fleetRouter.get(
  "/loadings",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.DRIVER,
    SYSTEM_ROLES.FINANCE
  ),
  fleetController.listLoadings
);

/**
 * Vehicle Evening Return & Reconciliation Endpoints
 */
fleetRouter.post(
  "/returns",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN, SYSTEM_ROLES.BRANCH_ADMIN),
  authMiddleware.requireBranchAccess((req) => req.body?.branchId),
  fleetController.recordReturn
);

fleetRouter.get(
  "/returns",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.DRIVER,
    SYSTEM_ROLES.FINANCE
  ),
  fleetController.listReturns
);

export const fleetRoutes: Router = fleetRouter;
