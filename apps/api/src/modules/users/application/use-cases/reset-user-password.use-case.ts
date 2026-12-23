import { UserRepositoryPort } from "../ports/user-repository.port.js";
import { PasswordHasherPort } from "../../../auth/application/ports/password-hasher.port.js";
import { type ResetPasswordInput } from "@occd/contracts";
import { SYSTEM_ROLES, type SystemRole } from "@occd/config";
import {
  NotFoundError,
  ValidationError,
  ForbiddenError,
} from "../../../../shared/errors/app-error.js";

export interface ResetPasswordCaller {
  id: string;
  role: SystemRole;
  branchId?: string | null;
}

export class ResetUserPasswordUseCase {
  constructor(
    private readonly userRepository: UserRepositoryPort,
    private readonly passwordHasher: PasswordHasherPort,
  ) {}

  async execute(
    caller: ResetPasswordCaller,
    targetUserId: string,
    input: ResetPasswordInput,
  ): Promise<void> {
    const existing = await this.userRepository.findById(targetUserId);
    if (!existing) {
      throw new NotFoundError(`User with id ${targetUserId} not found`);
    }

    if (caller.id === targetUserId) {
      // Self-service password change: Any authenticated user can set their own password
    } else if (caller.role === SYSTEM_ROLES.SUPER_ADMIN) {
      // Super admin can reset any password
    } else if (caller.role === SYSTEM_ROLES.BRANCH_ADMIN) {
      if (existing.branchId !== caller.branchId) {
        throw new ForbiddenError(
          "Cannot reset password for users from other branches",
        );
      }
      if (
        existing.role === SYSTEM_ROLES.SUPER_ADMIN ||
        existing.role === SYSTEM_ROLES.BRANCH_ADMIN
      ) {
        throw new ForbiddenError("Cannot reset password for administrators");
      }
    } else {
      throw new ForbiddenError(
        "You do not have permission to reset staff passwords",
      );
    }

    if (!input.newPassword || input.newPassword.length < 8) {
      throw new ValidationError("Password must be at least 8 characters long");
    }

    const passwordHash = await this.passwordHasher.hash(input.newPassword);
    await this.userRepository.resetPassword(targetUserId, passwordHash);
  }
}
