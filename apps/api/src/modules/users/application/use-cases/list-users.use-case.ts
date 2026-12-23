import {
  UserRepositoryPort,
  UserListFilters,
} from "../ports/user-repository.port.js";
import { type UserDto } from "@occd/contracts";
import { SYSTEM_ROLES, type SystemRole } from "@occd/config";
import { ForbiddenError } from "../../../../shared/errors/app-error.js";

export interface ListUsersCaller {
  id: string;
  role: SystemRole;
  branchId?: string | null;
}

export class ListUsersUseCase {
  constructor(private readonly userRepository: UserRepositoryPort) {}

  async execute(
    caller: ListUsersCaller,
    query: UserListFilters,
  ): Promise<{ items: UserDto[]; total: number }> {
    let effectiveBranchId = query.branchId;

    if (caller.role === SYSTEM_ROLES.SUPER_ADMIN) {
      // Super admin can view all or filter by any branch
      effectiveBranchId = query.branchId;
    } else if (caller.role === SYSTEM_ROLES.BRANCH_ADMIN) {
      // Branch admin is locked to their own branch
      if (!caller.branchId) {
        throw new ForbiddenError("Branch administrator has no assigned branch");
      }
      effectiveBranchId = caller.branchId;
    } else {
      throw new ForbiddenError(
        "You do not have permission to view staff directories",
      );
    }

    return this.userRepository.findMany({
      ...query,
      branchId: effectiveBranchId,
    });
  }
}
