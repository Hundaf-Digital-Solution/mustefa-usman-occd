import { UserRepositoryPort } from "../ports/user-repository.port.js";
import { PasswordHasherPort } from "../../../auth/application/ports/password-hasher.port.js";
import { type CreateUserInput, type UserDto } from "@occd/contracts";
import { SYSTEM_ROLES, type SystemRole } from "@occd/config";
import {
  ValidationError,
  ConflictError,
  ForbiddenError,
} from "../../../../shared/errors/app-error.js";

export interface CreateUserCaller {
  id: string;
  role: SystemRole;
  branchId?: string | null;
}

export class CreateUserUseCase {
  constructor(
    private readonly userRepository: UserRepositoryPort,
    private readonly passwordHasher: PasswordHasherPort,
  ) {}

  async execute(
    caller: CreateUserCaller,
    input: CreateUserInput,
  ): Promise<UserDto> {
    // RBAC Permissions check
    if (caller.role === SYSTEM_ROLES.SUPER_ADMIN) {
      // Super admin can create any role for any branch
    } else if (caller.role === SYSTEM_ROLES.BRANCH_ADMIN) {
      // Branch admin can ONLY create SALES, DRIVER, or CASHIER for their OWN branch
      if (
        input.role === SYSTEM_ROLES.SUPER_ADMIN ||
        input.role === SYSTEM_ROLES.BRANCH_ADMIN
      ) {
        throw new ForbiddenError(
          "Branch administrators cannot create administrators",
        );
      }
      if (input.branchId !== caller.branchId) {
        throw new ForbiddenError(
          "Branch administrators can only create users for their own branch",
        );
      }
    } else {
      throw new ForbiddenError(
        "You do not have permission to create staff accounts",
      );
    }

    if (!input.password || input.password.length < 8) {
      throw new ValidationError("Password must be at least 8 characters long");
    }

    const normalizedUsername = input.username.trim().toLowerCase();
    const existingUsername =
      await this.userRepository.findByUsername(normalizedUsername);
    if (existingUsername) {
      throw new ConflictError(`Username "${input.username}" is already in use`);
    }

    if (input.email && input.email.trim()) {
      const normalizedEmail = input.email.trim().toLowerCase();
      const existingEmail =
        await this.userRepository.findByEmail(normalizedEmail);
      if (existingEmail) {
        throw new ConflictError(`Email "${input.email}" is already in use`);
      }
    }

    const passwordHash = await this.passwordHasher.hash(input.password);

    const created = await this.userRepository.create({
      branchId: input.branchId || null,
      fullName: input.fullName.trim(),
      username: normalizedUsername,
      email: input.email?.trim().toLowerCase() || null,
      phone: input.phone?.trim() || null,
      role: input.role as Parameters<typeof this.userRepository.create>[0]["role"],
      passwordHash,
      isActive: input.isActive ?? true,
    });

    const userDto = await this.userRepository.findById(created.id);
    if (!userDto) {
      throw new Error("Failed to retrieve created user record");
    }

    return userDto;
  }
}
