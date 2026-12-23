import { fetchApi } from "../api-client";
import {
  type BranchDto,
  type CreateBranchInput,
  type UpdateBranchInput,
} from "@occd/contracts";

export async function listBranches(
  token?: string | null,
): Promise<BranchDto[]> {
  return fetchApi<BranchDto[]>("/branches", { method: "GET" }, token);
}

export async function getBranchById(
  id: string,
  token?: string | null,
): Promise<BranchDto> {
  return fetchApi<BranchDto>(`/branches/${id}`, { method: "GET" }, token);
}

export async function createBranch(
  input: CreateBranchInput,
  token?: string | null,
): Promise<BranchDto> {
  return fetchApi<BranchDto>(
    "/branches",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    token,
  );
}

export async function updateBranch(
  id: string,
  input: UpdateBranchInput,
  token?: string | null,
): Promise<BranchDto> {
  return fetchApi<BranchDto>(
    `/branches/${id}`,
    {
      method: "PUT",
      body: JSON.stringify(input),
    },
    token,
  );
}
