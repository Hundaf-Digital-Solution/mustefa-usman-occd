"use client";

import React from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { SYSTEM_ROLES } from "@occd/config";
import { useAuth } from "@/lib/auth-context";
import { MidDayTopUpForm } from "@/components/common/MidDayTopUpForm";

export default function CounterSalesTopUpPage() {
  const { user, branch } = useAuth();

  const recipientName =
    user?.fullName || user?.username || "Counter Sales Staff";
  const recipientId = user?.id || user?.username || "";
  const branchId = branch?.id || user?.branchId || "";
  const branchName = branch?.name || "Branch Depot";

  return (
    <ProtectedRoute
      allowedRoles={[
        SYSTEM_ROLES.SALES,
        SYSTEM_ROLES.BRANCH_ADMIN,
        SYSTEM_ROLES.SUPER_ADMIN,
      ]}
    >
      <AppShell
        title="Counter Replenishment Request"
        subtitle={`Request high-velocity beverage stock top-up from the depot storekeeper • ${branchName}`}
      >
        <MidDayTopUpForm
          channel="BRANCH_COUNTER"
          recipientType="SALES"
          recipientName={recipientName}
          recipientId={recipientId}
          branchId={branchId}
          branchName={branchName}
          backUrl="/branch/sales"
        />
      </AppShell>
    </ProtectedRoute>
  );
}
