import { API_CONFIG } from "@/config/api";
import { ApiResponse, ApiErrorResponse } from "@occd/contracts";

export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode: number,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function fetchApi<T>(
  endpoint: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const url = endpoint.startsWith("http") ? endpoint : `${API_CONFIG.BASE_URL}${endpoint}`;

  const headers = new Headers(options.headers || {});
  headers.set("Content-Type", "application/json");

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const body = await response.json();

  if (!response.ok || body.success === false) {
    const errorBody = body as ApiErrorResponse;
    const errorCode = errorBody.error?.code || `HTTP_${response.status}`;
    const errorMessage = errorBody.error?.message || "An unexpected error occurred";
    throw new ApiError(errorCode, errorMessage, response.status, errorBody.error?.details);
  }

  return (body as ApiResponse<T>).data;
}

export async function fetchApiWithResponse<T>(
  endpoint: string,
  options: RequestInit = {},
  token?: string | null
): Promise<ApiResponse<T>> {
  const url = endpoint.startsWith("http") ? endpoint : `${API_CONFIG.BASE_URL}${endpoint}`;

  const headers = new Headers(options.headers || {});
  headers.set("Content-Type", "application/json");

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const body = await response.json();

  if (!response.ok || body.success === false) {
    const errorBody = body as ApiErrorResponse;
    const errorCode = errorBody.error?.code || `HTTP_${response.status}`;
    const errorMessage = errorBody.error?.message || "An unexpected error occurred";
    throw new ApiError(errorCode, errorMessage, response.status, errorBody.error?.details);
  }

  return body as ApiResponse<T>;
}

