import { AccessTokenPayload } from "../../domain/auth.types.js";

/**
 * Token Lifecycle & Cryptographic Service Port
 */
export interface TokenServicePort {
  /**
   * Signs a short-lived access token containing minimal claims
   */
  signAccessToken(payload: Omit<AccessTokenPayload, "iat" | "exp">): string;

  /**
   * Verifies and decodes an access token
   * Throws AuthenticationError if invalid or expired
   */
  verifyAccessToken(token: string): AccessTokenPayload;

  /**
   * Generates a cryptographically strong random raw refresh token
   */
  generateRefreshToken(): string;

  /**
   * Generates a SHA-256 hash of a raw refresh token for safe database persistence
   */
  hashRefreshToken(rawToken: string): string;

  /**
   * Returns access token lifetime in seconds
   */
  getAccessTokenExpiresInSeconds(): number;

  /**
   * Returns refresh token expiration date based on configured duration
   */
  calculateRefreshTokenExpiry(): Date;
}
