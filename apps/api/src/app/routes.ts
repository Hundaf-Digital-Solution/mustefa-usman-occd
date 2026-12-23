import { Router } from "express";
import { healthRoutes } from "../modules/health/presentation/health.routes.js";
import { authRoutes } from "../modules/auth/presentation/auth.routes.js";
import {
  categoryRoutes,
  brandRoutes,
  productsRoutes,
} from "../modules/products/presentation/products.routes.js";
import { inventoryRoutes } from "../modules/inventory/presentation/inventory.routes.js";
import { branchesRoutes } from "../modules/branches/presentation/branches.routes.js";
import { usersRoutes } from "../modules/users/presentation/users.routes.js";
import { fleetRoutes } from "../modules/fleet/presentation/fleet.routes.js";
import {
  customerRoutes,
  salesRoutes,
  paymentRoutes,
} from "../modules/sales/presentation/sales.routes.js";
import { financeRoutes } from "../modules/finance/presentation/finance.routes.js";
import { procurementRoutes } from "../modules/procurement/presentation/procurement.routes.js";
import { settingsRoutes } from "../modules/settings/presentation/settings.routes.js";
import {
  auditLogRoutes,
  auditTrailMiddleware,
} from "../modules/audit/presentation/audit.routes.js";

const apiV1Router: Router = Router();

// Immutable audit trail: records every state-changing API request.
// Mounted first so it wraps all downstream routes; writes are fail-safe.
apiV1Router.use(auditTrailMiddleware);

// Mount Audit Trail query endpoint (/api/v1/audit-logs)
apiV1Router.use("/audit-logs", auditLogRoutes);

// Mount Health Check endpoint (/api/v1/health)
apiV1Router.use("/", healthRoutes);

// Mount Authentication & Session endpoints (/api/v1/auth)
apiV1Router.use("/auth", authRoutes);

// Mount Regional Branches endpoint (/api/v1/branches)
apiV1Router.use("/branches", branchesRoutes);

// Mount Users & Staff Directory endpoints (/api/v1/users)
apiV1Router.use("/users", usersRoutes);

// Mount Product Master Data endpoints (/api/v1/categories, /api/v1/brands, /api/v1/products)
apiV1Router.use("/categories", categoryRoutes);
apiV1Router.use("/brands", brandRoutes);
apiV1Router.use("/products", productsRoutes);

// Mount Warehouse Inventory endpoints (/api/v1/inventory)
apiV1Router.use("/inventory", inventoryRoutes);

// Mount Fleet & Mobile Loading endpoints (/api/v1/fleet)
apiV1Router.use("/fleet", fleetRoutes);

// Mount Sales & Customer Credit endpoints (/api/v1/customers, /api/v1/sales, /api/v1/payments)
apiV1Router.use("/customers", customerRoutes);
apiV1Router.use("/sales", salesRoutes);
apiV1Router.use("/payments", paymentRoutes);

// Mount Finance & General Ledger endpoints (/api/v1/finance)
apiV1Router.use("/finance", financeRoutes);

// Mount Procurement, Landed Costing & Inventory Valuation endpoints (/api/v1/procurement)
apiV1Router.use("/procurement", procurementRoutes);

// Mount System Settings & Operational Policies (/api/v1/settings)
apiV1Router.use("/settings", settingsRoutes);

export const v1Router: Router = apiV1Router;
