import { Router } from "express";
import { db } from "../../../infrastructure/database/client.js";
import { authMiddleware } from "../../auth/presentation/auth.routes.js";
import { SYSTEM_ROLES } from "@occd/config";
import { DrizzleSystemSettingsRepository } from "../infrastructure/drizzle-system-settings.repository.js";
import { GetUniversalCreditLimitUseCase } from "../application/use-cases/get-universal-credit-limit.use-case.js";
import { UpdateUniversalCreditLimitUseCase } from "../application/use-cases/update-universal-credit-limit.use-case.js";
import { SettingsController } from "./settings.controller.js";

export const systemSettingsRepository = new DrizzleSystemSettingsRepository(db);
export const getUniversalCreditLimitUseCase = new GetUniversalCreditLimitUseCase(
  systemSettingsRepository
);
export const updateUniversalCreditLimitUseCase = new UpdateUniversalCreditLimitUseCase(
  systemSettingsRepository
);
export const settingsController = new SettingsController(
  getUniversalCreditLimitUseCase,
  updateUniversalCreditLimitUseCase
);

const settingsRouter: Router = Router();

// GET /api/v1/settings/credit-limit - Accessible to all authenticated users
settingsRouter.get(
  "/credit-limit",
  authMiddleware.requireAuth,
  settingsController.getUniversalCreditLimit
);

// PUT /api/v1/settings/credit-limit - Strictly restricted to SUPER_ADMIN
settingsRouter.put(
  "/credit-limit",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN),
  settingsController.updateUniversalCreditLimit
);

export const settingsRoutes = settingsRouter;
