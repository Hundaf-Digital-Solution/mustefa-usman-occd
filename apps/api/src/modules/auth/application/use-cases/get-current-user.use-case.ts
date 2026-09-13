import { AuthUserRepositoryPort } from "../ports/auth-user-repository.port.js";
import { AuthenticationError } from "../../../../shared/errors/app-error.js";
import { CurrentUserResponse } from "@occd/contracts";

export class GetCurrentUserUseCase {
  constructor(private readonly userRepository: AuthUserRepositoryPort) {}

  async execute(userId: string): Promise<CurrentUserResponse> {
    const user = await this.userRepository.findById(userId);

    if (!user) {
      throw new AuthenticationError("User identity could not be verified");
    }

    if (!user.isActive) {
      throw new AuthenticationError("User account is inactive");
    }

    return {
      user: {
        id: user.id,
        fullName: user.fullName,
        username: user.username,
        email: user.email,
        role: user.role,
        branchId: user.branchId,
        isActive: user.isActive,
      },
      branch: user.branch
        ? {
            id: user.branch.id,
            code: user.branch.code,
            name: user.branch.name,
          }
        : null,
    };
  }
}
