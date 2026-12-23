"use client";

import React, { useState, useEffect } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { SYSTEM_ROLES } from "@occd/config";
import { useAuth } from "@/lib/auth-context";
import { fetchApi } from "@/lib/api-client";
import { MidDayTopUpForm } from "@/components/common/MidDayTopUpForm";

export default function DriverTopUpPage() {
  const { user, branch, accessToken } = useAuth();
  const [vehiclePlate, setVehiclePlate] = useState("");
  const [branchId, setBranchId] = useState(branch?.id || user?.branchId || "");
  const branchName = branch?.name || "Branch Depot";

  useEffect(() => {
    if (!accessToken) return;
    const loadVehicle = async () => {
      try {
        const res = await fetchApi<{
          vehicle?: {
            id: string;
            plateNumber: string;
            branchId: string;
            model: string;
          };
          driver?: { id: string; fullName: string };
        }>("/fleet/my-vehicle", {}, accessToken);
        if (res?.vehicle?.plateNumber) {
          setVehiclePlate(res.vehicle.plateNumber);
        }
        if (res?.vehicle?.branchId) {
          setBranchId(res.vehicle.branchId);
        }
      } catch {
        // Fallback default
      }
    };
    loadVehicle();
  }, [accessToken]);

  const recipientName = user?.fullName || user?.username || "Route Driver";
  const recipientId = user?.id || user?.username || "";

  return (
    <ProtectedRoute
      allowedRoles={[
        SYSTEM_ROLES.DRIVER,
        SYSTEM_ROLES.BRANCH_ADMIN,
        SYSTEM_ROLES.SUPER_ADMIN,
      ]}
    >
      <AppShell
        title="Route Truck Replenishment Request"
        subtitle={`Request mobile delivery truck stock replenishment from the central depot warehouse • ${branchName}`}
      >
        <MidDayTopUpForm
          channel="VEHICLE"
          recipientType="DRIVER"
          recipientName={recipientName}
          recipientId={recipientId}
          branchId={branchId}
          branchName={branchName}
          vehiclePlate={vehiclePlate}
          backUrl="/driver"
        />
      </AppShell>
    </ProtectedRoute>
  );
}
