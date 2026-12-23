import {
  UserRow,
  NewUserRow,
} from "../../../../infrastructure/database/schema/users.schema.js";
import { BranchRow } from "../../../../infrastructure/database/schema/branches.schema.js";

export type UserWithBranch = UserRow & {
  branch?: BranchRow | null;
};

/**
 * Port for retrieving and managing user identities for Authentication & Principal resolution
 */
export interface AuthUserRepositoryPort {
  /**
   * Finds a user by ID including assigned branch context
   */
  findById(id: string): Promise<UserWithBranch | null>;

  /**
   * Finds a user by username or email including assigned branch context
   */
  findByUsernameOrEmail(identifier: string): Promise<UserWithBranch | null>;

  /**
   * Inserts a newly provisioned user with secure password hash
   */
  createUser(user: NewUserRow): Promise<UserRow>;
}
