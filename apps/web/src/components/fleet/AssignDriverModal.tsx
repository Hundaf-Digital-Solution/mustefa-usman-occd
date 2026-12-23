"use client";

import React, { useState, useEffect } from "react";
import { X, UserCheck, UserX, AlertCircle } from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { type VehicleDto, type DriverDto } from "@occd/contracts";

interface AssignDriverModalProps {
  isOpen: boolean;
  inline?: boolean;
  onClose: () => void;
  vehicle: VehicleDto | null;
  branchId: string;
  token: string | null;
  onSuccess: () => void;
}

export function AssignDriverModal({
  isOpen,
  inline = true,
  onClose,
  vehicle,
  branchId,
  token,
  onSuccess,
}: AssignDriverModalProps) {
  const [drivers, setDrivers] = useState<DriverDto[]>([]);
  const [selectedDriverId, setSelectedDriverId] = useState<string>("");
  const [loadingDrivers, setLoadingDrivers] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const targetBranchId = branchId || vehicle?.branchId || "";

  useEffect(() => {
    if (!isOpen || !token || !targetBranchId) return;

    const loadDrivers = async () => {
      setLoadingDrivers(true);
      setError(null);
      try {
        const res = await fetchApi<{ data: DriverDto[] } | DriverDto[]>(
          `/fleet/drivers?branchId=${targetBranchId}&isActive=true`,
          {},
          token,
        );
        const list = Array.isArray(res) ? res : res.data || [];
        setDrivers(list);

        // Preselect current driver if assigned
        if (vehicle?.assignedDriverId) {
          setSelectedDriverId(vehicle.assignedDriverId);
        } else if (list.length > 0) {
          setSelectedDriverId(list[0].id);
        }
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : "Failed to load branch drivers";
        setError(msg);
      } finally {
        setLoadingDrivers(false);
      }
    };

    loadDrivers();
  }, [isOpen, token, targetBranchId, vehicle]);

  if (!isOpen || !vehicle) return null;

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedDriverId) return;

    setSubmitting(true);
    setError(null);

    try {
      await fetchApi(
        "/fleet/drivers/assign",
        {
          method: "POST",
          body: JSON.stringify({
            driverId: selectedDriverId,
            vehicleId: vehicle.id,
          }),
        },
        token,
      );
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to assign driver";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnassign = async () => {
    if (!token) return;

    setSubmitting(true);
    setError(null);

    try {
      await fetchApi(
        "/fleet/drivers/unassign",
        {
          method: "POST",
          body: JSON.stringify({
            vehicleId: vehicle.id,
          }),
        },
        token,
      );
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to unassign driver";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen || !vehicle) return null;

  const content = (
    <div
      className={
        inline
          ? "bg-slate-900 border border-cyan-500/30 rounded-3xl w-full p-6 sm:p-8 shadow-2xl space-y-5 my-6 relative overflow-hidden transition-all duration-300"
          : "bg-slate-900 border border-slate-700/80 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl"
      }
    >
      {inline && (
        <div className="absolute top-0 right-0 w-64 h-32 bg-cyan-600/10 rounded-full blur-3xl pointer-events-none" />
      )}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center">
            <UserCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">
              Driver Assignment
            </h2>
            <p className="text-xs text-slate-400">
              {vehicle.code} ({vehicle.plateNumber})
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <form onSubmit={handleAssign} className="space-y-4">
        {error && (
          <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-start gap-2.5 text-xs text-red-400">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {vehicle.assignedDriverName && (
          <div className="p-3 bg-slate-800/80 border border-slate-700/60 rounded-2xl text-xs space-y-1">
            <div className="text-slate-400">Currently Assigned Driver:</div>
            <div className="font-bold text-white flex items-center justify-between">
              <span>{vehicle.assignedDriverName}</span>
              <button
                type="button"
                onClick={handleUnassign}
                disabled={submitting}
                className="px-2.5 py-1 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 font-semibold transition flex items-center gap-1.5"
              >
                <UserX className="w-3.5 h-3.5" />
                <span>Unassign</span>
              </button>
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            Select Branch Driver
          </label>
          {loadingDrivers ? (
            <div className="py-4 text-center text-xs text-slate-400">
              Loading drivers...
            </div>
          ) : drivers.length === 0 ? (
            <div className="py-3 text-xs text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-2xl px-4 space-y-1">
              <div className="font-semibold">
                No active drivers found for{" "}
                {vehicle.branchName
                  ? `${vehicle.branchName} depot`
                  : "this branch depot"}
                .
              </div>
              <div className="text-[11px] text-amber-400/80">
                Drivers must be registered under this branch in User
                Administration with the &quot;Driver&quot; role.
              </div>
            </div>
          ) : (
            <select
              value={selectedDriverId}
              onChange={(e) => setSelectedDriverId(e.target.value)}
              className="w-full bg-slate-800/80 border border-slate-700 focus:border-cyan-500 rounded-2xl px-4 py-2.5 text-sm text-white outline-none transition"
            >
              <option value="" disabled>
                -- Select Driver --
              </option>
              {drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.fullName} (License: {d.licenseNumber})
                  {d.assignedVehiclePlate
                    ? ` — Assigned: ${d.assignedVehiclePlate}`
                    : " — Available"}
                </option>
              ))}
            </select>
          )}
          <p className="text-[11px] text-slate-500 mt-1">
            Assigning a new driver will safely replace the existing driver.
          </p>
        </div>

        <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:bg-slate-800 transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || !selectedDriverId}
            className="px-6 py-2.5 rounded-xl text-xs font-bold bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition disabled:opacity-50"
          >
            {submitting ? "Saving..." : "Save Assignment"}
          </button>
        </div>
      </form>
    </div>
  );

  return inline ? (
    content
  ) : (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
      {content}
    </div>
  );
}
