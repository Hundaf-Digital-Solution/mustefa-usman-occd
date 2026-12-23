import { Router } from "express";
import { authMiddleware } from "../../auth/presentation/auth.routes.js";
import { SYSTEM_ROLES } from "@occd/config";
import { BranchesController } from "./branches.controller.js";

const branchesController = new BranchesController();
const router: Router = Router();

router.get("/", authMiddleware.requireAuth, branchesController.listBranches);

router.get(
  "/:id",
  authMiddleware.requireAuth,
  branchesController.getBranchById,
);

router.post(
  "/",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN),
  branchesController.createBranch,
);

router.put(
  "/:id",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN),
  branchesController.updateBranch,
);

export const branchesRoutes = router;
