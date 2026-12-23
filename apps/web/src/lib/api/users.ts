import { fetchApi, fetchApiWithResponse } from "../api-client";
import {
  type UserDto,
  type CreateUserInput,
  type UpdateUserInput,
  type ResetPasswordInput,
  type ListUsersQuery,
  type ApiResponse,
} from "@occd/contracts";

export async function listUsers(
  query: Partial<ListUsersQuery> = {},
  token?: string | null,
): Promise<ApiResponse<UserDto[]>> {
  const params = new URLSearchParams();
  if (query.branchId) params.append("branchId", query.branchId);
  if (query.role) params.append("role", query.role);
  if (query.isActive !== undefined)
    params.append("isActive", String(query.isActive));
  if (query.search) params.append("search", query.search);
  if (query.page) params.append("page", String(query.page));
  if (query.limit) params.append("limit", String(query.limit));

  const qs = params.toString();
  const endpoint = `/users${qs ? `?${qs}` : ""}`;
  return fetchApiWithResponse<UserDto[]>(endpoint, { method: "GET" }, token);
}

export async function getUserById(
  id: string,
  token?: string | null,
): Promise<UserDto> {
  return fetchApi<UserDto>(`/users/${id}`, { method: "GET" }, token);
}

export async function createUser(
  input: CreateUserInput,
  token?: string | null,
): Promise<UserDto> {
  return fetchApi<UserDto>(
    "/users",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    token,
  );
}

export async function updateUser(
  id: string,
  input: UpdateUserInput,
  token?: string | null,
): Promise<UserDto> {
  return fetchApi<UserDto>(
    `/users/${id}`,
    {
      method: "PUT",
      body: JSON.stringify(input),
    },
    token,
  );
}

export async function resetUserPassword(
  id: string,
  input: ResetPasswordInput,
  token?: string | null,
): Promise<{ success: boolean; message: string }> {
  return fetchApi<{ success: boolean; message: string }>(
    `/users/${id}/reset-password`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    token,
  );
}
