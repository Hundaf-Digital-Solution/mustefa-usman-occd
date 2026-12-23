import jwt from "jsonwebtoken";
import { randomBytes, createHash } from "node:crypto";
import { TokenServicePort } from "../application/ports/token-service.port.js";
import { AccessTokenPayload } from "../domain/auth.types.js";
import { AuthenticationError } from "../../../shared/errors/app-error.js";
import { env } from "../../../config/env.js";

export class JwtTokenService implements TokenServicePort {
  private readonly secret: string;
  private readonly accessExpiresInSeconds: number = 15 * 60; // 15 minutes
  private readonly refreshExpiresInDays: number = 7; // 7 days

  constructor(secret?: string) {
    this.secret = secret || env.JWT_SECRET;
    if (!this.secret || this.secret.length < 32) {
      throw new Error(
        "JWT_SECRET is missing or does not meet minimum 32-character length requirement",
      );
    }
  }

  signAccessToken(payload: Omit<AccessTokenPayload, "iat" | "exp">): string {
    return jwt.sign(payload, this.secret, {
      expiresIn: this.accessExpiresInSeconds,
      algorithm: "HS256",
    });
  }

  verifyAccessToken(token: string): AccessTokenPayload {
    try {
      const decoded = jwt.verify(token, this.secret, {
        algorithms: ["HS256"],
      }) as AccessTokenPayload;

      if (!decoded.sub || !decoded.sid) {
        throw new AuthenticationError("Malformed access token claims");
      }

      return decoded;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new AuthenticationError("Access token has expired");
      }
      if (error instanceof jwt.JsonWebTokenError) {
        throw new AuthenticationError("Invalid access token signature");
      }
      if (error instanceof AuthenticationError) {
        throw error;
      }
      throw new AuthenticationError("Authentication token verification failed");
    }
  }

  generateRefreshToken(): string {
    // 48 bytes of cryptographically secure random entropy
    return randomBytes(48).toString("base64url");
  }

  hashRefreshToken(rawToken: string): string {
    return createHash("sha256").update(rawToken).digest("hex");
  }

  getAccessTokenExpiresInSeconds(): number {
    return this.accessExpiresInSeconds;
  }

  calculateRefreshTokenExpiry(): Date {
    const expiry = new Date();
    expiry.setDate(expiry.getDate() + this.refreshExpiresInDays);
    return expiry;
  }
}
