import { AuthUserRepositoryPort } from "../ports/auth-user-repository.port.js";
import { PasswordHasherPort } from "../ports/password-hasher.port.js";
import { TokenServicePort } from "../ports/token-service.port.js";
import { AuthSessionRepositoryPort } from "../ports/auth-session-repository.port.js";
import { AuthenticationError } from "../../../../shared/errors/app-error.js";
import { LoginRequest, LoginResponse } from "@occd/contracts";

export interface LoginContext {
  userAgent?: string | null;
  ipAddress?: string | null;
}

export interface LoginResult {
  response: LoginResponse;
  rawRefreshToken: string;
}

export class LoginUseCase {
  // Constant-time dummy hash to mitigate username enumeration via timing attacks
  private static readonly DUMMY_HASH =
    "$argon2id$v=19$m=65536,t=3,p=4$dHVtbXlzYWx0MTIzNDU2Nzg$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

  constructor(
    private readonly userRepository: AuthUserRepositoryPort,
    private readonly passwordHasher: PasswordHasherPort,
    private readonly tokenService: TokenServicePort,
    private readonly sessionRepository: AuthSessionRepositoryPort,
  ) {}

  async execute(
    dto: LoginRequest,
    context?: LoginContext,
  ): Promise<LoginResult> {
    const identifier = dto.identifier.trim();
    const user = await this.userRepository.findByUsernameOrEmail(identifier);

    if (!user) {
      // Execute dummy verify to prevent timing discrimination of valid vs invalid usernames
      await this.passwordHasher
        .verify(dto.password, LoginUseCase.DUMMY_HASH)
        .catch(() => {});
      throw new AuthenticationError("Invalid username/email or password");
    }

    const isPasswordValid = await this.passwordHasher.verify(
      dto.password,
      user.passwordHash,
    );
    if (!isPasswordValid) {
      throw new AuthenticationError("Invalid username/email or password");
    }

    if (!user.isActive) {
      throw new AuthenticationError(
        "Account is inactive. Please contact your administrator.",
      );
    }

    // Generate and Hash Refresh Token for persistence
    const rawRefreshToken = this.tokenService.generateRefreshToken();
    const tokenHash = this.tokenService.hashRefreshToken(rawRefreshToken);
    const expiresAt = this.tokenService.calculateRefreshTokenExpiry();

    const session = await this.sessionRepository.create({
      userId: user.id,
      tokenHash,
      expiresAt,
      userAgent: context?.userAgent,
      ipAddress: context?.ipAddress,
    });

    // Sign minimal Access Token containing sub (user ID) and sid (session ID)
    const accessToken = this.tokenService.signAccessToken({
      sub: user.id,
      sid: session.id,
    });

    return {
      response: {
        accessToken,
        tokenType: "Bearer",
        expiresIn: this.tokenService.getAccessTokenExpiresInSeconds(),
        user: {
          id: user.id,
          fullName: user.fullName,
          username: user.username,
          email: user.email,
          role: user.role,
          branchId: user.branchId,
          isActive: user.isActive,
        },
      },
      rawRefreshToken,
    };
  }
}
