"use client";

import React from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import { MorningShiftOpeningPanel } from "@/components/admin/MorningShiftOpeningPanel";

export default function BranchDispatchPage() {
  const { branch, user } = useAuth();
  const branchName =
    branch?.name || (user?.branchId ? "Branch Depot" : "Regional Depot");
  const branchId = branch?.id || user?.branchId || "";

  return (
    <ProtectedRoute
      allowedRoles={[SYSTEM_ROLES.BRANCH_ADMIN, SYSTEM_ROLES.SUPER_ADMIN]}
    >
      <AppShell
        title="Staff Stock Dispatch & Adjustments"
        subtitle={`Allocate morning staging, issue mid-day top-up adjustments & track live staff handovers • ${branchName}`}
      >
        <div className="w-full space-y-6">
          <MorningShiftOpeningPanel
            branchName={branchName}
            branchId={branchId}
          />
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
