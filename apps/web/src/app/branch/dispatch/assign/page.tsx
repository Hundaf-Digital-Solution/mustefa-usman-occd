"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { SYSTEM_ROLES } from "@occd/config";
import { useAuth } from "@/lib/auth-context";
import { CounterStockAssignmentForm } from "@/components/sales/CounterStockAssignmentForm";

function BranchAssignStockContent() {
  const searchParams = useSearchParams();
  const { branch, accessToken } = useAuth();

  const queryMode =
    searchParams.get("mode") === "MIDDAY_TOPUP"
      ? "MIDDAY_TOPUP"
      : "MORNING_STAGING";
  const queryTarget =
    searchParams.get("target") === "VEHICLE" ? "VEHICLE" : "BRANCH_COUNTER";

  const branchName = branch?.name || "Bale Robe Regional Depot";
  const branchId = branch?.id || "";

  return (
    <AppShell
      title="Staff Stock Dispatch & Allocations"
      subtitle={`Depot Dispatch Desk: Allocate morning staging or issue mid-day top-ups for counter & delivery fleet • ${branchName}`}
    >
      {branchId ? (
        <CounterStockAssignmentForm
          branchId={branchId}
          branchName={branchName}
          token={accessToken}
          initialMode={queryMode}
          initialTarget={queryTarget}
          backUrl="/branch/dispatch"
        />
      ) : (
        <div className="p-8 text-center text-slate-400">
          Loading your branch workspace...
        </div>
      )}
    </AppShell>
  );
}

export default function BranchStockAssignPage() {
  return (
    <ProtectedRoute
      allowedRoles={[SYSTEM_ROLES.BRANCH_ADMIN, SYSTEM_ROLES.SUPER_ADMIN]}
    >
      <Suspense
        fallback={
          <div className="p-8 text-center text-slate-400">
            Loading stock assignment desk...
          </div>
        }
      >
        <BranchAssignStockContent />
      </Suspense>
    </ProtectedRoute>
  );
}
