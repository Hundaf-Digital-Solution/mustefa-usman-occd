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

export const CANONICAL_BRANCHES: BranchItem[] = [
  {
    id: "2d9eba6d-88c5-42a9-bef8-50034893b62e",
    name: "Bale Robe Regional Depot",
    code: "BALE_ROBE",
    isActive: true,
  },
  {
    id: "1cef559f-5d92-4fcc-86c1-7a5511226375",
    name: "Ginir Branch",
    code: "GINIR",
    isActive: true,
  },
];

export function useBranches() {
  const { accessToken } = useAuth();
  const [branches, setBranches] = useState<BranchItem[]>(CANONICAL_BRANCHES);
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
        list = await fetchApi<BranchItem[]>("/inventory/branches", {}, accessToken);
      }

      if (Array.isArray(list) && list.length > 0) {
        // Filter active branches and exclude test artifacts
        const activeOnly = list.filter((b) => {
          if (b.isActive === false) return false;
          const isTestFixture =
            b.code.startsWith("IM-") ||
            b.code.startsWith("ADV_") ||
            b.code.startsWith("COGS_") ||
            b.code.startsWith("ROBE__") ||
            b.code.startsWith("GINIR__") ||
            b.code.startsWith("RV_") ||
            b.code.startsWith("FS") ||
            b.code.startsWith("EX") ||
            b.code.startsWith("BR_");
          return !isTestFixture;
        });

        if (activeOnly.length > 0) {
          // Sort with Bale Robe first
          activeOnly.sort((a, b) => {
            if (a.code === "BALE_ROBE") return -1;
            if (b.code === "BALE_ROBE") return 1;
            return a.name.localeCompare(b.name);
          });
          setBranches(activeOnly);
          return;
        }
      }

      // If list is empty or filtered out, use canonical branches
      setBranches(CANONICAL_BRANCHES);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load branches";
      setError(msg);
      setBranches(CANONICAL_BRANCHES);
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
