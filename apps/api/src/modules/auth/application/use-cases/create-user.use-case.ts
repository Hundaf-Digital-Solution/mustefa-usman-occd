import { AuthUserRepositoryPort } from "../ports/auth-user-repository.port.js";
import { PasswordHasherPort } from "../ports/password-hasher.port.js";
import {
  ValidationError,
  ConflictError,
} from "../../../../shared/errors/app-error.js";
import { type SystemRole } from "@occd/config";
import { UserRow } from "../../../../infrastructure/database/schema/users.schema.js";

export interface CreateUserInput {
  branchId?: string | null;
  fullName: string;
  username: string;
  email?: string | null;
  phone?: string | null;
  role: SystemRole;
  password: string;
  isActive?: boolean;
}

export class CreateUserUseCase {
  constructor(
    private readonly userRepository: AuthUserRepositoryPort,
    private readonly passwordHasher: PasswordHasherPort,
  ) {}

  async execute(
    input: CreateUserInput,
  ): Promise<Omit<UserRow, "passwordHash">> {
    if (!input.password || input.password.length < 8) {
      throw new ValidationError("Password must be at least 8 characters long");
    }

    const existing = await this.userRepository.findByUsernameOrEmail(
      input.username.trim(),
    );
    if (existing) {
      throw new ConflictError("Username is already in use");
    }

    if (input.email && input.email.trim()) {
      const existingEmail = await this.userRepository.findByUsernameOrEmail(
        input.email.trim(),
      );
      if (existingEmail) {
        throw new ConflictError("Email is already in use");
      }
    }

    const passwordHash = await this.passwordHasher.hash(input.password);

    const newUser = await this.userRepository.createUser({
      branchId: input.branchId || null,
      fullName: input.fullName.trim(),
      username: input.username.trim().toLowerCase(),
      email: input.email?.trim().toLowerCase() || null,
      phone: input.phone?.trim() || null,
      role: input.role,
      passwordHash,
      isActive: input.isActive ?? true,
    });

    const { passwordHash: _, ...safeUser } = newUser;
    return safeUser;
  }
}
