import { Router } from "express";
import { AppRequest } from "../../../shared/types/index.js";
import { AuthorizationError } from "../../../shared/errors/app-error.js";
import { db } from "../../../infrastructure/database/client.js";
import {
  authMiddleware,
  passwordHasher,
} from "../../auth/presentation/auth.routes.js";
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
export const createUserUseCase = new CreateUserUseCase(
  userRepository,
  passwordHasher,
);
export const updateUserUseCase = new UpdateUserUseCase(userRepository);
export const resetUserPasswordUseCase = new ResetUserPasswordUseCase(
  userRepository,
  passwordHasher,
);

export const usersController = new UsersController(
  listUsersUseCase,
  getUserByIdUseCase,
  createUserUseCase,
  updateUserUseCase,
  resetUserPasswordUseCase,
);

const router: Router = Router();

/**
 * Staff management routes: accessible to SUPER_ADMIN (organization-wide)
 * and BRANCH_ADMIN (scoped to their own branch)
 */
router.get(
  "/",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
  ),
  usersController.listUsers,
);

router.post(
  "/",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
  ),
  usersController.createUser,
);

router.get(
  "/:id",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
  ),
  usersController.getUserById,
);

router.put(
  "/:id",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
  ),
  usersController.updateUser,
);

router.post(
  "/:id/reset-password",
  authMiddleware.requireAuth,
  async (req: AppRequest, _res, next) => {
    try {
      const user = await authMiddleware.getAuthoritativeUser(req);
      // If the authenticated caller is resetting their own password, permit self-service
      if (user.id === req.params.id) {
        return next();
      }
      // Otherwise, require administrator privileges (Super Admin or Branch Admin)
      if (
        user.role !== SYSTEM_ROLES.SUPER_ADMIN &&
        user.role !== SYSTEM_ROLES.BRANCH_ADMIN
      ) {
        throw new AuthorizationError(
          `Access forbidden: Role '${user.role}' does not possess required privileges`,
        );
      }
      return next();
    } catch (error) {
      return next(error);
    }
  },
  usersController.resetPassword,
);

export const usersRoutes = router;
