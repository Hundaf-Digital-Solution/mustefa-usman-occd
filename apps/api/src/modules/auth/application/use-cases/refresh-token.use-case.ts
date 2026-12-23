import { AuthSessionRepositoryPort } from "../ports/auth-session-repository.port.js";
import { AuthUserRepositoryPort } from "../ports/auth-user-repository.port.js";
import { TokenServicePort } from "../ports/token-service.port.js";
import { AuthenticationError } from "../../../../shared/errors/app-error.js";
import { RefreshTokenRequest, RefreshTokenResponse } from "@occd/contracts";

export interface RefreshTokenResult {
  response: RefreshTokenResponse;
  newRawRefreshToken: string;
}

export class RefreshTokenUseCase {
  constructor(
    private readonly sessionRepository: AuthSessionRepositoryPort,
    private readonly userRepository: AuthUserRepositoryPort,
    private readonly tokenService: TokenServicePort,
  ) {}

  async execute(dto: RefreshTokenRequest): Promise<RefreshTokenResult> {
    const rawToken = dto.refreshToken?.trim();
    if (!rawToken) {
      throw new AuthenticationError("Refresh token is required");
    }

    const tokenHash = this.tokenService.hashRefreshToken(rawToken);
    const session = await this.sessionRepository.findByTokenHash(tokenHash);

    if (!session) {
      throw new AuthenticationError("Invalid or expired refresh token");
    }

    if (session.isRevoked) {
      throw new AuthenticationError("Session has been revoked");
    }

    if (new Date(session.expiresAt) <= new Date()) {
      await this.sessionRepository.revoke(session.id).catch(() => {});
      throw new AuthenticationError("Refresh session expired");
    }

    const user = await this.userRepository.findById(session.userId);
    if (!user || !user.isActive) {
      await this.sessionRepository
        .revokeAllForUser(session.userId)
        .catch(() => {});
      throw new AuthenticationError(
        "User account is inactive or no longer exists",
      );
    }

    // Token rotation: Issue a new refresh token and update existing session record
    const newRawRefreshToken = this.tokenService.generateRefreshToken();
    const newTokenHash = this.tokenService.hashRefreshToken(newRawRefreshToken);
    const newExpiresAt = this.tokenService.calculateRefreshTokenExpiry();

    await this.sessionRepository.rotate(session.id, newTokenHash, newExpiresAt);

    // Issue new minimal access token containing sub and sid
    const newAccessToken = this.tokenService.signAccessToken({
      sub: user.id,
      sid: session.id,
    });

    return {
      response: {
        accessToken: newAccessToken,
        tokenType: "Bearer",
        expiresIn: this.tokenService.getAccessTokenExpiresInSeconds(),
      },
      newRawRefreshToken,
    };
  }
}
