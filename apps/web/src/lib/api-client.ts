import { API_CONFIG } from "@/config/api";
import { ApiResponse, ApiErrorResponse } from "@occd/contracts";

export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode: number,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function normalizeEndpoint(endpoint: string): string {
  if (endpoint.startsWith("http://") || endpoint.startsWith("https://")) {
    return endpoint;
  }
  let clean = endpoint.trim();
  if (clean.startsWith("/api/v1")) {
    clean = clean.slice(7);
  } else if (clean.startsWith("api/v1")) {
    clean = clean.slice(6);
  }
  if (!clean.startsWith("/")) {
    clean = `/${clean}`;
  }
  return `${API_CONFIG.BASE_URL}${clean}`;
}

async function request(
  url: string,
  options: RequestInit,
  token?: string | null,
): Promise<{ response: Response; body: ApiResponse<unknown> }> {
  const headers = new Headers(options.headers || {});
  headers.set("Content-Type", "application/json");

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      "NETWORK_ERROR",
      "Unable to reach the server. Check your connection and try again.",
      0,
    );
  }

  const raw = await response.text();
  let body: unknown = null;
  if (raw) {
    try {
      body = JSON.parse(raw);
    } catch {
      body = null;
    }
  }

  if (!body || typeof body !== "object") {
    const contentType = response.headers.get("content-type") || "";
    const preview = raw.slice(0, 120).replace(/\s+/g, " ").trim();
    throw new ApiError(
      `HTTP_${response.status}`,
      response.ok
        ? "The server returned an invalid response."
        : `The server returned an unexpected response (HTTP ${response.status}` +
            `${contentType ? `, ${contentType}` : ""}` +
            `${preview ? `): ${preview}` : ")"}.`,
      response.status,
    );
  }

  if (!response.ok || (body as ApiResponse<unknown>).success === false) {
    const errorBody = body as ApiErrorResponse;
    const errorCode = errorBody.error?.code || `HTTP_${response.status}`;
    const errorMessage =
      errorBody.error?.message || "An unexpected error occurred";
    throw new ApiError(
      errorCode,
      errorMessage,
      response.status,
      errorBody.error?.details,
    );
  }

  return { response, body: body as ApiResponse<unknown> };
}

export async function fetchApi<T>(
  endpoint: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const url = normalizeEndpoint(endpoint);
  const { body } = await request(url, options, token);
  return body.data as T;
}

export async function fetchApiWithResponse<T>(
  endpoint: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<ApiResponse<T>> {
  const url = normalizeEndpoint(endpoint);
  const { body } = await request(url, options, token);
  return body as ApiResponse<T>;
}
