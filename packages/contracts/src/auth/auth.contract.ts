import { z } from "zod";
import { SYSTEM_ROLES } from "@occd/config";

/**
 * Public/Safe Authenticated User Data
 */
export const AuthUserDtoSchema = z.object({
  id: z.string().uuid(),
  fullName: z.string().min(1),
  username: z.string().min(1),
  email: z.string().email().nullable(),
  role: z.enum([
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.SALES,
    SYSTEM_ROLES.DRIVER,
    SYSTEM_ROLES.CASHIER,
    SYSTEM_ROLES.FINANCE,
  ]),
  branchId: z.string().uuid().nullable(),
  isActive: z.boolean(),
});

export type AuthUserDto = z.infer<typeof AuthUserDtoSchema>;

/**
 * Login Request Schema
 * Accepts either username or email as the login identifier
 */
export const LoginRequestSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, "Username or email is required")
    .max(255),
  password: z
    .string()
    .min(1, "Password is required")
    .max(128, "Password must not exceed 128 characters"),
});

export type LoginRequest = z.infer<typeof LoginRequestSchema>;

/**
 * Login Response Schema
 */
export const LoginResponseSchema = z.object({
  accessToken: z.string().min(1),
  tokenType: z.literal("Bearer").default("Bearer"),
  expiresIn: z.number().int().positive(), // in seconds
  user: AuthUserDtoSchema,
});

export type LoginResponse = z.infer<typeof LoginResponseSchema>;

/**
 * Refresh Token Request Schema
 * Can be provided via request body or HttpOnly cookie
 */
export const RefreshTokenRequestSchema = z.object({
  refreshToken: z.string().trim().optional(),
});

export type RefreshTokenRequest = z.infer<typeof RefreshTokenRequestSchema>;

/**
 * Refresh Token Response Schema
 */
export const RefreshTokenResponseSchema = z.object({
  accessToken: z.string().min(1),
  tokenType: z.literal("Bearer").default("Bearer"),
  expiresIn: z.number().int().positive(),
});

export type RefreshTokenResponse = z.infer<typeof RefreshTokenResponseSchema>;

/**
 * Logout Request Schema
 */
export const LogoutRequestSchema = z.object({
  refreshToken: z.string().trim().optional(),
});

export type LogoutRequest = z.infer<typeof LogoutRequestSchema>;

/**
 * Current User Profile Schema
 */
export const CurrentUserResponseSchema = z.object({
  user: AuthUserDtoSchema,
  branch: z
    .object({
      id: z.string().uuid(),
      code: z.string(),
      name: z.string(),
    })
    .nullable(),
});

export type CurrentUserResponse = z.infer<typeof CurrentUserResponseSchema>;
