import { UserRepositoryPort } from "../ports/user-repository.port.js";
import { type UserDto } from "@occd/contracts";
import { SYSTEM_ROLES, type SystemRole } from "@occd/config";
import {
  NotFoundError,
  ForbiddenError,
} from "../../../../shared/errors/app-error.js";

export interface GetUserCaller {
  id: string;
  role: SystemRole;
  branchId?: string | null;
}

export class GetUserByIdUseCase {
  constructor(private readonly userRepository: UserRepositoryPort) {}

  async execute(caller: GetUserCaller, targetUserId: string): Promise<UserDto> {
    const user = await this.userRepository.findById(targetUserId);
    if (!user) {
      throw new NotFoundError(`User with id ${targetUserId} not found`);
    }

    if (caller.role !== SYSTEM_ROLES.SUPER_ADMIN) {
      if (caller.role === SYSTEM_ROLES.BRANCH_ADMIN) {
        if (user.branchId !== caller.branchId) {
          throw new ForbiddenError("Cannot view personnel from other branches");
        }
      } else if (caller.id !== targetUserId) {
        throw new ForbiddenError("You can only view your own user profile");
      }
    }

    return user;
  }
}
