"use client";

import { useState, useEffect, useCallback } from "react";
import { fetchApi } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";

export interface BranchItem {
  id: string;
  name: string;
  code: string;
  isActive?: boolean;
}

export function useBranches() {
  const { accessToken } = useAuth();
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadBranches = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);

    try {
      let list: BranchItem[] = [];
      try {
        list = await fetchApi<BranchItem[]>("/branches", {}, accessToken);
      } catch {
        list = await fetchApi<BranchItem[]>(
          "/inventory/branches",
          {},
          accessToken,
        );
      }

      if (Array.isArray(list)) {
        // Dynamically accept any active operational branch in the system
        const activeOnly = list.filter((b) => b.isActive !== false);
        activeOnly.sort((a, b) => a.name.localeCompare(b.name));
        setBranches(activeOnly);
      } else {
        setBranches([]);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to load branches";
      setError(msg);
      // Keep previous branches or fallback to empty array
      setBranches((prev) => (prev.length > 0 ? prev : []));
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    loadBranches();
  }, [loadBranches]);

  return {
    branches,
    loading,
    error,
    refreshBranches: loadBranches,
  };
}
