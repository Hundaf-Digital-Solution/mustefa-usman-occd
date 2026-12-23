"use client";

import React, { useState } from "react";
import {
  Truck,
  UserCheck,
  Boxes,
  PackagePlus,
  CornerDownLeft,
  Search,
  CheckCircle2,
  AlertCircle,
  Wrench,
} from "lucide-react";
import { type VehicleDto } from "@occd/contracts";

interface VehicleTableProps {
  vehicles: VehicleDto[];
  loading: boolean;
  onAssignDriver: (vehicle: VehicleDto) => void;
  onViewStock: (vehicle: VehicleDto) => void;
  onLoadVehicle: (vehicle: VehicleDto) => void;
  onReturnVehicle: (vehicle: VehicleDto) => void;
}

export function VehicleTable({
  vehicles,
  loading,
  onAssignDriver,
  onViewStock,
  onLoadVehicle,
  onReturnVehicle,
}: VehicleTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const filtered = vehicles.filter((v) => {
    const term = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !term ||
      v.code.toLowerCase().includes(term) ||
      v.plateNumber.toLowerCase().includes(term) ||
      (v.assignedDriverName &&
        v.assignedDriverName.toLowerCase().includes(term)) ||
      (v.model && v.model.toLowerCase().includes(term)) ||
      (v.capacityCrates && v.capacityCrates.toString().includes(term));

    const matchesStatus = statusFilter === "ALL" || v.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const hasActiveFilters = Boolean(searchTerm || statusFilter !== "ALL");

  return (
    <div className="space-y-4">
      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-900/60 border border-slate-800 p-3.5 rounded-2xl">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search code, plate number, driver, model..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-800/80 border border-slate-700/80 focus:border-cyan-500 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 outline-none transition"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <span className="text-xs text-slate-400 font-medium">Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-slate-800/80 border border-slate-700/80 focus:border-cyan-500 rounded-xl px-3 py-2 text-xs text-white outline-none transition cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active Fleet</option>
            <option value="MAINTENANCE">In Maintenance</option>
            <option value="INACTIVE">Inactive</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm("");
                setStatusFilter("ALL");
              }}
              className="px-2.5 py-2 text-xs font-semibold text-cyan-400 hover:text-cyan-300 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 rounded-xl transition cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Table Container */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400">
            Loading vehicles...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-800 flex items-center justify-center text-slate-500 mx-auto">
              <Truck className="w-6 h-6" />
            </div>
            <div className="text-sm font-bold text-slate-300">
              No Vehicles Found
            </div>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              No fleet vehicles matched your search filters. Click
              &quot;Register Vehicle&quot; to add a new truck.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800 font-semibold">
                <tr>
                  <th className="px-5 py-3.5">Vehicle Code & Plate</th>
                  <th className="px-5 py-3.5">Model</th>
                  <th className="px-5 py-3.5 text-center">Crate Capacity</th>
                  <th className="px-5 py-3.5">Assigned Driver</th>
                  <th className="px-5 py-3.5 text-center">Status</th>
                  <th className="px-5 py-3.5 text-right">Quick Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filtered.map((v) => (
                  <tr
                    key={v.id}
                    className="hover:bg-slate-800/40 transition group"
                  >
                    {/* Vehicle Code & Plate */}
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-slate-800 flex items-center justify-center text-cyan-400 font-bold shrink-0">
                          <Truck className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-bold text-white text-sm">
                            {v.code}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono tracking-wide">
                            {v.plateNumber}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Model */}
                    <td className="px-5 py-4 text-slate-300">
                      {v.model || (
                        <span className="text-slate-500 italic">
                          Unspecified
                        </span>
                      )}
                    </td>

                    {/* Crate Capacity */}
                    <td className="px-5 py-4 text-center">
                      <span className="font-bold text-cyan-400 bg-cyan-500/10 px-2.5 py-1 rounded-full text-xs">
                        {v.capacityCrates} crates
                      </span>
                    </td>

                    {/* Assigned Driver */}
                    <td className="px-5 py-4">
                      {v.assignedDriverName ? (
                        <div className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{v.assignedDriverName}</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 text-amber-400 text-[11px]">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>Unassigned</span>
                        </div>
                      )}
                    </td>

                    {/* Status */}
                    <td className="px-5 py-4 text-center">
                      {v.status === "ACTIVE" && (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-[10px] font-bold">
                          ACTIVE
                        </span>
                      )}
                      {v.status === "MAINTENANCE" && (
                        <span className="px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-400 text-[10px] font-bold flex items-center justify-center gap-1 w-fit mx-auto">
                          <Wrench className="w-3 h-3" />
                          MAINTENANCE
                        </span>
                      )}
                      {v.status === "INACTIVE" && (
                        <span className="px-2.5 py-1 rounded-full bg-slate-700 text-slate-400 text-[10px] font-bold">
                          INACTIVE
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => onViewStock(v)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition flex items-center gap-1 text-[11px] font-medium"
                          title="View on-hand mobile stock on truck"
                        >
                          <Boxes className="w-3.5 h-3.5 text-cyan-400" />
                          <span>Stock</span>
                        </button>

                        <button
                          onClick={() => onLoadVehicle(v)}
                          className="px-2.5 py-1.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 hover:text-cyan-300 transition flex items-center gap-1 text-[11px] font-semibold"
                          title="Record dispatch loading manifest"
                        >
                          <PackagePlus className="w-3.5 h-3.5" />
                          <span>Load</span>
                        </button>

                        <button
                          onClick={() => onReturnVehicle(v)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 hover:text-emerald-300 transition flex items-center gap-1 text-[11px] font-semibold"
                          title="Evening return reconciliation & damage write-off"
                        >
                          <CornerDownLeft className="w-3.5 h-3.5" />
                          <span>Return</span>
                        </button>

                        <button
                          onClick={() => onAssignDriver(v)}
                          className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition"
                          title="Assign or change driver"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
