import { Router } from "express";
import { db } from "../../../infrastructure/database/client.js";
import { DrizzleAuthUserRepository } from "../infrastructure/drizzle-auth-user.repository.js";
import { DrizzleAuthSessionRepository } from "../infrastructure/drizzle-auth-session.repository.js";
import { Argon2PasswordHasher } from "../infrastructure/argon2-password-hasher.js";
import { JwtTokenService } from "../infrastructure/jwt-token.service.js";
import { LoginUseCase } from "../application/use-cases/login.use-case.js";
import { RefreshTokenUseCase } from "../application/use-cases/refresh-token.use-case.js";
import { LogoutUseCase } from "../application/use-cases/logout.use-case.js";
import { GetCurrentUserUseCase } from "../application/use-cases/get-current-user.use-case.js";
import { AuthController } from "./auth.controller.js";
import { createAuthMiddleware } from "./auth.middleware.js";
import { loginRateLimiter } from "./login-rate-limiter.middleware.js";

// Composition Root for Auth Module
const userRepository = new DrizzleAuthUserRepository(db);
const sessionRepository = new DrizzleAuthSessionRepository(db);
const passwordHasher = new Argon2PasswordHasher();
const tokenService = new JwtTokenService();

export const loginUseCase = new LoginUseCase(
  userRepository,
  passwordHasher,
  tokenService,
  sessionRepository,
);
export const refreshTokenUseCase = new RefreshTokenUseCase(
  sessionRepository,
  userRepository,
  tokenService,
);
export const logoutUseCase = new LogoutUseCase(sessionRepository, tokenService);
export const getCurrentUserUseCase = new GetCurrentUserUseCase(userRepository);

export const authController = new AuthController(
  loginUseCase,
  refreshTokenUseCase,
  logoutUseCase,
  getCurrentUserUseCase,
);

export const authMiddleware = createAuthMiddleware(
  tokenService,
  userRepository,
);

// Express Router definition
const router: Router = Router();

router.post("/login", loginRateLimiter.middleware(), authController.login);
router.post("/refresh", authController.refresh);
router.post("/logout", authController.logout);
router.get("/me", authMiddleware.requireAuth, authController.me);

export const authRoutes = router;
export { tokenService, passwordHasher, userRepository, sessionRepository };
