import { Router } from "express";
import { db } from "../../../infrastructure/database/client.js";
import { authMiddleware } from "../../auth/presentation/auth.routes.js";
import { SYSTEM_ROLES } from "@occd/config";
import {
  DrizzleCustomerRepository,
  DrizzleSaleRepository,
  DrizzlePaymentRepository,
} from "../infrastructure/index.js";
import { DrizzleBranchReadAdapter } from "../../inventory/infrastructure/drizzle-branch-read.adapter.js";
import { DrizzleProductReadAdapter } from "../../products/infrastructure/drizzle-product-read.adapter.js";
import {
  CreateCustomerUseCase,
  UpdateCustomerUseCase,
  GetCustomerUseCase,
  ListCustomersUseCase,
  ProcessRouteSaleUseCase,
  ProcessCounterSaleUseCase,
  RecordPaymentUseCase,
  GetSaleUseCase,
  ListSalesUseCase,
  ListPaymentsUseCase,
} from "../application/use-cases/index.js";
import { SalesController } from "./sales.controller.js";

// ============================================================
// Composition Root for Sales & Customer Module
// ============================================================

import { systemSettingsRepository } from "../../settings/presentation/settings.routes.js";

export const customerRepository = new DrizzleCustomerRepository(db);
export const saleRepository = new DrizzleSaleRepository(db);
export const paymentRepository = new DrizzlePaymentRepository(db);

export const branchReadAdapter = new DrizzleBranchReadAdapter(db);
export const productReadAdapter = new DrizzleProductReadAdapter(db);

export const createCustomerUseCase = new CreateCustomerUseCase(
  customerRepository,
  branchReadAdapter,
  systemSettingsRepository,
);
export const updateCustomerUseCase = new UpdateCustomerUseCase(
  customerRepository,
  branchReadAdapter,
);
export const getCustomerUseCase = new GetCustomerUseCase(
  customerRepository,
  branchReadAdapter,
);
export const listCustomersUseCase = new ListCustomersUseCase(
  customerRepository,
  branchReadAdapter,
);

export const processRouteSaleUseCase = new ProcessRouteSaleUseCase(
  db,
  branchReadAdapter,
  productReadAdapter,
);
export const processCounterSaleUseCase = new ProcessCounterSaleUseCase(
  db,
  branchReadAdapter,
  productReadAdapter,
);
export const recordPaymentUseCase = new RecordPaymentUseCase(
  db,
  branchReadAdapter,
);

export const getSaleUseCase = new GetSaleUseCase(
  saleRepository,
  customerRepository,
  branchReadAdapter,
  productReadAdapter,
);
export const listSalesUseCase = new ListSalesUseCase(
  saleRepository,
  customerRepository,
  branchReadAdapter,
  productReadAdapter,
);
export const listPaymentsUseCase = new ListPaymentsUseCase(
  paymentRepository,
  customerRepository,
  saleRepository,
  branchReadAdapter,
);

export const salesController = new SalesController(
  createCustomerUseCase,
  updateCustomerUseCase,
  getCustomerUseCase,
  listCustomersUseCase,
  processRouteSaleUseCase,
  processCounterSaleUseCase,
  recordPaymentUseCase,
  getSaleUseCase,
  listSalesUseCase,
  listPaymentsUseCase,
);

// ============================================================
// Customer Router (/api/v1/customers)
// ============================================================
const customerRouter: Router = Router();

customerRouter.post(
  "/",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.SALES,
    SYSTEM_ROLES.DRIVER,
    SYSTEM_ROLES.CASHIER,
  ),
  salesController.createCustomer,
);

customerRouter.patch(
  "/:id",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
  ),
  salesController.updateCustomer,
);

customerRouter.get(
  "/:id",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.SALES,
    SYSTEM_ROLES.DRIVER,
    SYSTEM_ROLES.CASHIER,
    SYSTEM_ROLES.FINANCE,
  ),
  salesController.getCustomerById,
);

customerRouter.get(
  "/",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.SALES,
    SYSTEM_ROLES.DRIVER,
    SYSTEM_ROLES.CASHIER,
    SYSTEM_ROLES.FINANCE,
  ),
  salesController.listCustomers,
);

// ============================================================
// Sales Router (/api/v1/sales)
// ============================================================
const salesRouter: Router = Router();

salesRouter.post(
  "/route",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.DRIVER,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.SUPER_ADMIN,
  ),
  salesController.processRouteSale,
);

salesRouter.post(
  "/counter",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.SALES,
  ),
  salesController.processCounterSale,
);

salesRouter.get(
  "/export",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.SALES,
    SYSTEM_ROLES.CASHIER,
    SYSTEM_ROLES.FINANCE,
  ),
  salesController.exportSales,
);

salesRouter.get(
  "/:id",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.SALES,
    SYSTEM_ROLES.DRIVER,
    SYSTEM_ROLES.CASHIER,
    SYSTEM_ROLES.FINANCE,
  ),
  salesController.getSaleById,
);

salesRouter.get(
  "/",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.SALES,
    SYSTEM_ROLES.DRIVER,
    SYSTEM_ROLES.CASHIER,
    SYSTEM_ROLES.FINANCE,
  ),
  salesController.listSales,
);

// ============================================================
// Payments Router (/api/v1/payments)
// ============================================================
const paymentRouter: Router = Router();

paymentRouter.post(
  "/",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.DRIVER,
    SYSTEM_ROLES.CASHIER,
    SYSTEM_ROLES.FINANCE,
  ),
  salesController.recordPayment,
);

paymentRouter.get(
  "/export",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.CASHIER,
    SYSTEM_ROLES.FINANCE,
  ),
  salesController.exportPayments,
);

paymentRouter.get(
  "/",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.CASHIER,
    SYSTEM_ROLES.FINANCE,
  ),
  salesController.listPayments,
);

export const customerRoutes: Router = customerRouter;
export const salesRoutes: Router = salesRouter;
export const paymentRoutes: Router = paymentRouter;
