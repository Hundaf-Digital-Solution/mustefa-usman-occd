import { Router } from "express";
import { db } from "../../../infrastructure/database/client.js";
import { authMiddleware, passwordHasher } from "../../auth/presentation/auth.routes.js";
import { SYSTEM_ROLES } from "@occd/config";
import { DrizzleUserRepository } from "../infrastructure/drizzle-user.repository.js";
import {
  ListUsersUseCase,
  GetUserByIdUseCase,
  CreateUserUseCase,
  UpdateUserUseCase,
  ResetUserPasswordUseCase,
} from "../application/use-cases/index.js";
import { UsersController } from "./users.controller.js";

// Composition Root for Users Module
export const userRepository = new DrizzleUserRepository(db);

export const listUsersUseCase = new ListUsersUseCase(userRepository);
export const getUserByIdUseCase = new GetUserByIdUseCase(userRepository);
export const createUserUseCase = new CreateUserUseCase(userRepository, passwordHasher);
export const updateUserUseCase = new UpdateUserUseCase(userRepository);
export const resetUserPasswordUseCase = new ResetUserPasswordUseCase(
  userRepository,
  passwordHasher
);

export const usersController = new UsersController(
  listUsersUseCase,
  getUserByIdUseCase,
  createUserUseCase,
  updateUserUseCase,
  resetUserPasswordUseCase
);

const router: Router = Router();

/**
 * Staff management routes: accessible to SUPER_ADMIN (organization-wide)
 * and BRANCH_ADMIN (scoped to their own branch)
 */
router.get(
  "/",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN, SYSTEM_ROLES.BRANCH_ADMIN),
  usersController.listUsers
);

router.post(
  "/",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN, SYSTEM_ROLES.BRANCH_ADMIN),
  usersController.createUser
);

router.get(
  "/:id",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN, SYSTEM_ROLES.BRANCH_ADMIN),
  usersController.getUserById
);

router.put(
  "/:id",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN, SYSTEM_ROLES.BRANCH_ADMIN),
  usersController.updateUser
);

router.post(
  "/:id/reset-password",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN, SYSTEM_ROLES.BRANCH_ADMIN),
  usersController.resetPassword
);

export const usersRoutes = router;
