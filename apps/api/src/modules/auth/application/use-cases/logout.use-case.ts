import { AuthSessionRepositoryPort } from "../ports/auth-session-repository.port.js";
import { TokenServicePort } from "../ports/token-service.port.js";

export class LogoutUseCase {
  constructor(
    private readonly sessionRepository: AuthSessionRepositoryPort,
    private readonly tokenService: TokenServicePort,
  ) {}

  async execute(refreshToken?: string): Promise<{ success: boolean }> {
    if (refreshToken && refreshToken.trim()) {
      const tokenHash = this.tokenService.hashRefreshToken(refreshToken.trim());
      const session = await this.sessionRepository.findByTokenHash(tokenHash);
      if (session) {
        await this.sessionRepository.revoke(session.id);
      }
    }

    return { success: true };
  }
}
