"use client";

import React, { useState, useEffect } from "react";
import {
  PackagePlus,
  CornerDownLeft,
  Search,
  AlertTriangle,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import {
  type VehicleLoadingDocumentDto,
  type VehicleReturnDocumentDto,
} from "@occd/contracts";

interface LoadingManifestTableProps {
  branchId: string;
  token: string | null;
  refreshKey: number;
}

export function LoadingManifestTable({
  branchId,
  token,
  refreshKey,
}: LoadingManifestTableProps) {
  const [docType, setDocType] = useState<"LOADINGS" | "RETURNS">("LOADINGS");
  const [loadings, setLoadings] = useState<VehicleLoadingDocumentDto[]>([]);
  const [returns, setReturns] = useState<VehicleReturnDocumentDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearchTerm] = useState("");

  useEffect(() => {
    if (!token || !branchId) return;

    const loadData = async () => {
      setLoading(true);
      try {
        if (docType === "LOADINGS") {
          const res = await fetchApi<
            { data: VehicleLoadingDocumentDto[] } | VehicleLoadingDocumentDto[]
          >(`/fleet/loadings?branchId=${branchId}`, {}, token);
          setLoadings(Array.isArray(res) ? res : res.data || []);
        } else {
          const res = await fetchApi<
            { data: VehicleReturnDocumentDto[] } | VehicleReturnDocumentDto[]
          >(`/fleet/returns?branchId=${branchId}`, {}, token);
          setReturns(Array.isArray(res) ? res : res.data || []);
        }
      } catch (err: unknown) {
        console.error("Failed to load documents:", err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [token, branchId, docType, refreshKey]);

  return (
    <div className="space-y-4">
      {/* Subnav Toggle & Filter */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-900/60 border border-slate-800 p-3.5 rounded-2xl">
        <div className="flex items-center gap-2 bg-slate-800/80 p-1 rounded-xl">
          <button
            onClick={() => setDocType("LOADINGS")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
              docType === "LOADINGS"
                ? "bg-cyan-500 text-slate-950 shadow-md"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <PackagePlus className="w-3.5 h-3.5" />
            <span>Loading Manifests</span>
          </button>
          <button
            onClick={() => setDocType("RETURNS")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
              docType === "RETURNS"
                ? "bg-emerald-500 text-slate-950 shadow-md"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <CornerDownLeft className="w-3.5 h-3.5" />
            <span>Return Reconciliations</span>
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Filter document number..."
            value={search}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-800/80 border border-slate-700/80 focus:border-cyan-500 rounded-xl pl-9 pr-4 py-1.5 text-xs text-white placeholder-slate-500 outline-none transition"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400">
            Loading document manifests...
          </div>
        ) : docType === "LOADINGS" ? (
          loadings.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-500">
              No vehicle loading manifests found for this branch.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800 font-semibold">
                  <tr>
                    <th className="px-5 py-3.5">Document #</th>
                    <th className="px-5 py-3.5">Vehicle</th>
                    <th className="px-5 py-3.5">Driver</th>
                    <th className="px-5 py-3.5 text-center">Total Crates</th>
                    <th className="px-5 py-3.5 text-center">Total Units</th>
                    <th className="px-5 py-3.5 text-center">Status</th>
                    <th className="px-5 py-3.5 text-right">Date & Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {loadings
                    .filter((l) =>
                      l.documentNumber
                        .toLowerCase()
                        .includes(search.toLowerCase()),
                    )
                    .map((l) => (
                      <tr
                        key={l.id}
                        className="hover:bg-slate-800/40 transition"
                      >
                        <td className="px-5 py-3.5 font-mono font-bold text-cyan-400">
                          {l.documentNumber}
                        </td>
                        <td className="px-5 py-3.5 text-white font-medium">
                          {l.vehicleCode} ({l.vehiclePlateNumber})
                        </td>
                        <td className="px-5 py-3.5 text-slate-300">
                          {l.driverName || "Driver Assigned"}
                        </td>
                        <td className="px-5 py-3.5 text-center font-bold text-cyan-400">
                          {l.totalCrates}
                        </td>
                        <td className="px-5 py-3.5 text-center text-slate-300">
                          {l.totalBaseUnits}
                        </td>
                        <td className="px-5 py-3.5 text-center">
                          <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 font-bold text-[10px]">
                            {l.status}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right text-slate-400">
                          {new Date(l.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )
        ) : returns.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500">
            No vehicle return reconciliation documents found for this branch.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800 font-semibold">
                <tr>
                  <th className="px-5 py-3.5">Document #</th>
                  <th className="px-5 py-3.5">Vehicle</th>
                  <th className="px-5 py-3.5">Driver</th>
                  <th className="px-5 py-3.5 text-center">Saleable Returned</th>
                  <th className="px-5 py-3.5 text-center">Damaged Breakage</th>
                  <th className="px-5 py-3.5 text-center">Status</th>
                  <th className="px-5 py-3.5 text-right">Date & Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {returns
                  .filter((r) =>
                    r.documentNumber
                      .toLowerCase()
                      .includes(search.toLowerCase()),
                  )
                  .map((r) => (
                    <tr key={r.id} className="hover:bg-slate-800/40 transition">
                      <td className="px-5 py-3.5 font-mono font-bold text-emerald-400">
                        {r.documentNumber}
                      </td>
                      <td className="px-5 py-3.5 text-white font-medium">
                        {r.vehicleCode} ({r.vehiclePlateNumber})
                      </td>
                      <td className="px-5 py-3.5 text-slate-300">
                        {r.driverName || "Driver Assigned"}
                      </td>
                      <td className="px-5 py-3.5 text-center font-bold text-emerald-400">
                        {r.totalSaleableUnits} units
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        {r.totalDamagedUnits > 0 ? (
                          <span className="font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full text-[11px] inline-flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            {r.totalDamagedUnits} write-off
                          </span>
                        ) : (
                          <span className="text-slate-500">0</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-bold text-[10px]">
                          {r.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right text-slate-400">
                        {new Date(r.createdAt).toLocaleString()}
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
