"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from "react";
import {
  AuthUserDto,
  LoginResponse,
  CurrentUserResponse,
  RefreshTokenResponse,
  ApiResponse,
  ApiErrorResponse,
} from "@occd/contracts";
import { SYSTEM_ROLES, type SystemRole } from "@occd/config";
import { API_CONFIG } from "@/config/api";

export function getRoleRedirectPath(role: SystemRole | string): string {
  switch (role) {
    case SYSTEM_ROLES.SUPER_ADMIN:
      return "/admin";
    case SYSTEM_ROLES.BRANCH_ADMIN:
      return "/branch";
    case SYSTEM_ROLES.SALES:
      return "/branch/sales";
    case SYSTEM_ROLES.DRIVER:
      return "/driver";
    case SYSTEM_ROLES.CASHIER:
      return "/branch/cashier";
    case SYSTEM_ROLES.FINANCE:
      return "/finance";
    default:
      return "/login";
  }
}

interface AuthContextType {
  user: AuthUserDto | null;
  branch: { id: string; code: string; name: string } | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (identifier: string, password: string) => Promise<AuthUserDto>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Safely parses a fetch Response body as JSON.
 * Returns null when the server responds with HTML, plain text, an empty body,
 * or malformed JSON (e.g. a platform-level "A server error occurred" page)
 * instead of throwing an opaque "Unexpected token" SyntaxError.
 */
async function parseJsonBody(res: Response): Promise<unknown | null> {
  const contentType = res.headers.get("content-type") || "";
  const text = await res.text();
  if (!text || !contentType.includes("application/json")) {
    return null;
  }
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUserDto | null>(null);
  const [branch, setBranch] = useState<{
    id: string;
    code: string;
    name: string;
  } | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // In-memory ref to accessToken for non-stale callbacks
  const accessTokenRef = useRef<string | null>(null);
  accessTokenRef.current = accessToken;

  const fetchProfile = useCallback(async (token: string): Promise<boolean> => {
    try {
      const res = await fetch(`${API_CONFIG.BASE_URL}/auth/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (res.ok) {
        const payload = (await parseJsonBody(
          res,
        )) as ApiResponse<CurrentUserResponse> | null;
        if (!payload?.success || !payload.data?.user) {
          return false;
        }
        setUser(payload.data.user);
        setBranch(payload.data.branch);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  /**
   * Silent Refresh: Invoked on app initialization/hydration.
   * Access token is held in-memory ONLY.
   * Leverages HttpOnly cookie credentials (transmitted via credentials: "include")
   * to seamlessly restore session upon page reload without relying on localStorage.
   */
  const silentRefresh = useCallback(async (): Promise<boolean> => {
    try {
      const res = await fetch(`${API_CONFIG.BASE_URL}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include", // Transmits the HttpOnly occd_refresh_token cookie
        body: JSON.stringify({}),
      });

      if (!res.ok) {
        return false;
      }

      const json = (await parseJsonBody(
        res,
      )) as ApiResponse<RefreshTokenResponse> | null;
      if (json?.success && json.data?.accessToken) {
        setAccessToken(json.data.accessToken);
        accessTokenRef.current = json.data.accessToken;
        const profileOk = await fetchProfile(json.data.accessToken);
        return profileOk;
      }
      return false;
    } catch {
      return false;
    }
  }, [fetchProfile]);

  useEffect(() => {
    let isMounted = true;
    (async () => {
      setIsLoading(true);
      await silentRefresh();
      if (isMounted) {
        setIsLoading(false);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [silentRefresh]);

  const refreshProfile = useCallback(async () => {
    if (accessTokenRef.current) {
      await fetchProfile(accessTokenRef.current);
    } else {
      await silentRefresh();
    }
  }, [fetchProfile, silentRefresh]);

  const login = async (
    identifier: string,
    password: string,
  ): Promise<AuthUserDto> => {
    setIsLoading(true);
    try {
      const res = await fetch(`${API_CONFIG.BASE_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include", // Allows browser to receive and store HttpOnly cookie
        body: JSON.stringify({ identifier, password }),
      });

      const json = (await parseJsonBody(
        res,
      )) as ApiResponse<LoginResponse> | null;

      if (!res.ok || !json?.success || !json.data) {
        const message =
          (json as ApiErrorResponse | null)?.error?.message ||
          (res.ok
            ? "The server returned an unexpected response. Please try again."
            : `Sign-in failed (HTTP ${res.status}). Please try again.`);
        throw new Error(message);
      }

      const payload = json;
      // Store access token in-memory only (NO localStorage / sessionStorage)
      setAccessToken(payload.data.accessToken);
      accessTokenRef.current = payload.data.accessToken;
      setUser(payload.data.user);

      return payload.data.user;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async (): Promise<void> => {
    try {
      await fetch(`${API_CONFIG.BASE_URL}/auth/logout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(accessTokenRef.current
            ? { Authorization: `Bearer ${accessTokenRef.current}` }
            : {}),
        },
        credentials: "include", // Sends cookie to be cleared and invalidated on server
        body: JSON.stringify({}),
      }).catch(() => {});
    } finally {
      setAccessToken(null);
      accessTokenRef.current = null;
      setUser(null);
      setBranch(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        branch,
        accessToken,
        isAuthenticated: !!user,
        isLoading,
        login,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
