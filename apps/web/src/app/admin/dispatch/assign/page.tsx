"use client";

import React, { Suspense, useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { SYSTEM_ROLES } from "@occd/config";
import { useBranches } from "@/lib/use-branches";
import { useAuth } from "@/lib/auth-context";
import { CounterStockAssignmentForm } from "@/components/sales/CounterStockAssignmentForm";
import { Building2 } from "lucide-react";

function AssignStockContent() {
  const searchParams = useSearchParams();
  const { branches, loading, error } = useBranches();
  const { accessToken } = useAuth();

  const queryBranchId = searchParams.get("branchId");
  const queryMode =
    searchParams.get("mode") === "MIDDAY_TOPUP"
      ? "MIDDAY_TOPUP"
      : "MORNING_STAGING";
  const queryTarget =
    searchParams.get("target") === "VEHICLE" ? "VEHICLE" : "BRANCH_COUNTER";

  const [selectedBranchId, setSelectedBranchId] = useState<string>(
    queryBranchId || "",
  );

  useEffect(() => {
    if (branches.length > 0) {
      if (queryBranchId && branches.some((b) => b.id === queryBranchId)) {
        setSelectedBranchId(queryBranchId);
      } else if (
        !selectedBranchId ||
        !branches.some((b) => b.id === selectedBranchId)
      ) {
        setSelectedBranchId(branches[0].id);
      }
    }
  }, [branches, queryBranchId, selectedBranchId]);

  const selectedBranch =
    branches.find((b) => b.id === selectedBranchId) || branches[0];
  const branchName = selectedBranch?.name || "Bale Robe Regional Depot";
  const branchId = selectedBranch?.id || "";

  return (
    <AppShell
      title="Stock Dispatch & Allocation Desk"
      subtitle={`HQ Dispatch Console: Stage morning shift quota or issue mid-day top-ups across regional branches • ${branchName}`}
      actions={
        <div className="flex items-center gap-2 bg-slate-900 border border-slate-700/80 px-3 py-1.5 rounded-xl shadow-sm">
          <Building2 className="w-4 h-4 text-slate-400" />
          <select
            value={selectedBranchId}
            onChange={(e) => setSelectedBranchId(e.target.value)}
            className="bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer"
          >
            {branches.map((b) => (
              <option
                key={b.id}
                value={b.id}
                className="bg-slate-900 text-white"
              >
                {b.name}
              </option>
            ))}
          </select>
        </div>
      }
    >
      {branchId ? (
        <CounterStockAssignmentForm
          branchId={branchId}
          branchName={branchName}
          token={accessToken}
          initialMode={queryMode}
          initialTarget={queryTarget}
          backUrl="/admin/dispatch"
        />
      ) : (
        <div className="p-8 text-center text-slate-400">
          {loading
            ? "Loading branches..."
            : error ||
              "No operational branches found. Create a branch before dispatching stock."}
        </div>
      )}
    </AppShell>
  );
}

export default function AdminStockAssignPage() {
  return (
    <ProtectedRoute allowedRoles={[SYSTEM_ROLES.SUPER_ADMIN]}>
      <Suspense
        fallback={
          <div className="p-8 text-center text-slate-400">
            Loading stock assignment desk...
          </div>
        }
      >
        <AssignStockContent />
      </Suspense>
    </ProtectedRoute>
  );
}
