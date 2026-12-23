import { UserRepositoryPort } from "../ports/user-repository.port.js";
import { type UpdateUserInput, type UserDto } from "@occd/contracts";
import { SYSTEM_ROLES, type SystemRole } from "@occd/config";
import {
  NotFoundError,
  ConflictError,
  ForbiddenError,
} from "../../../../shared/errors/app-error.js";

export interface UpdateUserCaller {
  id: string;
  role: SystemRole;
  branchId?: string | null;
}

export class UpdateUserUseCase {
  constructor(private readonly userRepository: UserRepositoryPort) {}

  async execute(
    caller: UpdateUserCaller,
    targetUserId: string,
    input: UpdateUserInput,
  ): Promise<UserDto> {
    const existing = await this.userRepository.findById(targetUserId);
    if (!existing) {
      throw new NotFoundError(`User with id ${targetUserId} not found`);
    }

    // RBAC validation
    if (caller.role === SYSTEM_ROLES.SUPER_ADMIN) {
      // Super admin has global modification power
    } else if (caller.role === SYSTEM_ROLES.BRANCH_ADMIN) {
      if (existing.branchId !== caller.branchId) {
        throw new ForbiddenError(
          "Cannot modify staff members from other branches",
        );
      }
      if (
        existing.role === SYSTEM_ROLES.SUPER_ADMIN ||
        existing.role === SYSTEM_ROLES.BRANCH_ADMIN
      ) {
        throw new ForbiddenError("Cannot modify administrator accounts");
      }
      if (
        input.role &&
        (input.role === SYSTEM_ROLES.SUPER_ADMIN ||
          input.role === SYSTEM_ROLES.BRANCH_ADMIN)
      ) {
        throw new ForbiddenError("Cannot elevate user to administrator");
      }
      if (input.branchId && input.branchId !== caller.branchId) {
        throw new ForbiddenError("Cannot reassign staff to other branches");
      }
    } else {
      throw new ForbiddenError(
        "You do not have permission to update staff accounts",
      );
    }

    if (input.email && input.email.trim()) {
      const normalizedEmail = input.email.trim().toLowerCase();
      const duplicateEmail =
        await this.userRepository.findByEmail(normalizedEmail);
      if (duplicateEmail && duplicateEmail.id !== targetUserId) {
        throw new ConflictError(
          `Email "${input.email}" is already in use by another user`,
        );
      }
    }

    const updatePayload: Record<string, unknown> = {};
    if (input.fullName !== undefined)
      updatePayload.fullName = input.fullName.trim();
    if (input.email !== undefined) {
      updatePayload.email = input.email
        ? input.email.trim().toLowerCase()
        : null;
    }
    if (input.phone !== undefined) {
      updatePayload.phone = input.phone ? input.phone.trim() : null;
    }
    if (input.role !== undefined) updatePayload.role = input.role;
    if (input.branchId !== undefined) updatePayload.branchId = input.branchId;
    if (input.isActive !== undefined) updatePayload.isActive = input.isActive;

    await this.userRepository.update(targetUserId, updatePayload);

    const updated = await this.userRepository.findById(targetUserId);
    if (!updated) {
      throw new Error("Failed to retrieve updated user record");
    }

    return updated;
  }
}
