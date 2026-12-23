"use client";

import React, { useState, useEffect } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { SYSTEM_ROLES } from "@occd/config";
import { MorningShiftOpeningPanel } from "@/components/admin/MorningShiftOpeningPanel";
import { useBranches } from "@/lib/use-branches";
import { Building2 } from "lucide-react";

export default function AdminDispatchPage() {
  const { branches, loading, error } = useBranches();
  const [selectedBranchId, setSelectedBranchId] = useState<string>("");

  useEffect(() => {
    if (branches.length > 0) {
      const exists = branches.some((b) => b.id === selectedBranchId);
      if (!exists) {
        setSelectedBranchId(branches[0].id);
      }
    }
  }, [branches, selectedBranchId]);

  const selectedBranch =
    branches.find((b) => b.id === selectedBranchId) || branches[0];
  const branchName = selectedBranch?.name || "Bale Robe Regional Depot";
  const branchId = selectedBranch?.id || "";

  return (
    <ProtectedRoute allowedRoles={[SYSTEM_ROLES.SUPER_ADMIN]}>
      <AppShell
        title="Enterprise Stock Dispatch & Adjustments"
        subtitle={`HQ Oversight: Allocate morning staging, issue staff top-ups & monitor acceptance across branches • ${branchName}`}
        actions={
          <div className="flex items-center gap-2 bg-slate-900 border border-slate-700/80 px-3 py-1.5 rounded-xl">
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
        <div className="w-full space-y-6">
          {branchId ? (
            <MorningShiftOpeningPanel
              branchName={branchName}
              branchId={branchId}
            />
          ) : (
            <div className="p-8 text-center text-slate-400 bg-slate-900/90 border border-slate-800 rounded-3xl">
              {loading
                ? "Loading branches..."
                : error ||
                  "No operational branches found. Create a branch before dispatching stock."}
            </div>
          )}
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
