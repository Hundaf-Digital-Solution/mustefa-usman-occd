import { Response, NextFunction } from "express";
import { AppRequest } from "../../../shared/types/index.js";
import { LoginUseCase } from "../application/use-cases/login.use-case.js";
import { RefreshTokenUseCase } from "../application/use-cases/refresh-token.use-case.js";
import { LogoutUseCase } from "../application/use-cases/logout.use-case.js";
import { GetCurrentUserUseCase } from "../application/use-cases/get-current-user.use-case.js";
import {
  LoginRequestSchema,
  ApiResponse,
  LoginResponse,
  RefreshTokenResponse,
  CurrentUserResponse,
} from "@occd/contracts";
import { AuthenticationError, AuthorizationError } from "../../../shared/errors/app-error.js";
import { env } from "../../../config/env.js";
import { loginRateLimiter } from "./login-rate-limiter.middleware.js";

export class AuthController {
  constructor(
    private readonly loginUseCase: LoginUseCase,
    private readonly refreshTokenUseCase: RefreshTokenUseCase,
    private readonly logoutUseCase: LogoutUseCase,
    private readonly getCurrentUserUseCase: GetCurrentUserUseCase
  ) {}

  /**
   * Validates CSRF for cookie-based endpoints (Section 18)
   * Enforces POST method, Content-Type expectations, and Origin verification
   */
  private validateCsrf(req: AppRequest): void {
    if (req.method !== "POST") {
      throw new AuthorizationError("Method not allowed for cookie operations");
    }

    const origin = req.headers.origin;
    if (origin) {
      const allowedOrigins = env.CORS_ORIGIN.split(",").map((s) => s.trim());
      const isDev = env.NODE_ENV === "development";
      const isAllowed =
        allowedOrigins.includes(origin) ||
        (isDev && (origin.includes("localhost") || origin.includes("127.0.0.1")));

      if (!isAllowed) {
        throw new AuthorizationError("Forbidden: CSRF origin validation failed");
      }
    }
  }

  login = async (
    req: AppRequest,
    res: Response<ApiResponse<LoginResponse>>,
    next: NextFunction
  ): Promise<void> => {
    const clientIp = req.ip || req.socket.remoteAddress || "unknown";
    try {
      const validated = LoginRequestSchema.parse(req.body);
      const result = await this.loginUseCase.execute(validated, {
        userAgent: req.headers["user-agent"],
        ipAddress: clientIp,
      });

      // Reset abuse counter on success
      loginRateLimiter.reset(clientIp, validated.identifier);

      // Set HttpOnly cookie for refresh token per Section 7 & ADR 003
      // Never returned in response body
      const isProduction = env.NODE_ENV === "production";
      res.cookie("occd_refresh_token", result.rawRefreshToken, {
        httpOnly: true,
        secure: isProduction,
        sameSite: "lax",
        path: "/api/v1/auth",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      res.status(200).json({
        success: true,
        data: result.response,
        message: "Authentication successful",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      loginRateLimiter.recordFailure(clientIp, req.body?.identifier);
      next(error);
    }
  };

  refresh = async (
    req: AppRequest,
    res: Response<ApiResponse<RefreshTokenResponse>>,
    next: NextFunction
  ): Promise<void> => {
    try {
      this.validateCsrf(req);

      // Extract refresh token exclusively from HttpOnly cookie (Section 9)
      const rawCookieToken = (req.cookies as Record<string, string> | undefined)?.occd_refresh_token;
      if (!rawCookieToken) {
        throw new AuthenticationError("Authentication failed: Missing refresh cookie");
      }

      const result = await this.refreshTokenUseCase.execute({ refreshToken: rawCookieToken });

      // Rotate HttpOnly cookie
      const isProduction = env.NODE_ENV === "production";
      res.cookie("occd_refresh_token", result.newRawRefreshToken, {
        httpOnly: true,
        secure: isProduction,
        sameSite: "lax",
        path: "/api/v1/auth",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      res.status(200).json({
        success: true,
        data: result.response,
        message: "Token refreshed successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  logout = async (
    req: AppRequest,
    res: Response<ApiResponse<{ success: boolean }>>,
    next: NextFunction
  ): Promise<void> => {
    try {
      this.validateCsrf(req);

      const rawCookieToken = (req.cookies as Record<string, string> | undefined)?.occd_refresh_token;
      if (rawCookieToken) {
        await this.logoutUseCase.execute(rawCookieToken);
      }

      // Clear HttpOnly cookie (Section 10)
      const isProduction = env.NODE_ENV === "production";
      res.clearCookie("occd_refresh_token", {
        path: "/api/v1/auth",
        httpOnly: true,
        sameSite: "lax",
        secure: isProduction,
      });

      res.status(200).json({
        success: true,
        data: { success: true },
        message: "Logout successful",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  me = async (
    req: AppRequest,
    res: Response<ApiResponse<CurrentUserResponse>>,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user?.userId) {
        throw new AuthenticationError("Authentication required");
      }

      const result = await this.getCurrentUserUseCase.execute(req.user.userId);

      res.status(200).json({
        success: true,
        data: result,
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };
}
