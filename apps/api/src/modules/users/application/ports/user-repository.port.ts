import {
  UserRow,
  NewUserRow,
} from "../../../../infrastructure/database/schema/users.schema.js";
import { type UserDto } from "@occd/contracts";

export interface UserListFilters {
  branchId?: string;
  role?: string;
  isActive?: boolean;
  search?: string;
  page?: number;
  limit?: number;
}

export interface UserRepositoryPort {
  findMany(
    filters: UserListFilters,
  ): Promise<{ items: UserDto[]; total: number }>;
  findById(id: string): Promise<UserDto | null>;
  findByUsername(username: string): Promise<UserRow | null>;
  findByEmail(email: string): Promise<UserRow | null>;
  create(data: NewUserRow): Promise<UserRow>;
  update(
    id: string,
    data: Partial<Omit<NewUserRow, "id" | "createdAt">>,
  ): Promise<UserRow>;
  resetPassword(id: string, passwordHash: string): Promise<void>;
  countByRole(branchId?: string): Promise<Record<string, number>>;
}
