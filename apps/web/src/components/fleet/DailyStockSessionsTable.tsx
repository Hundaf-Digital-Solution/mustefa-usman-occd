"use client";

import React, { useState, useEffect } from "react";
import { Search, Filter, Eye, CheckSquare, RefreshCw, X } from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { STOCK_SESSION_STATUS } from "@occd/config";
import { type DailyStockSessionDto } from "@occd/contracts";
import { DailyStockSessionDetailModal } from "./DailyStockSessionDetailModal";
import { CloseSessionModal } from "./CloseSessionModal";

interface DailyStockSessionsTableProps {
  branchId: string;
  token: string | null;
  refreshKey: number;
  onRefreshNeeded: () => void;
}

export function DailyStockSessionsTable({
  branchId,
  token,
  refreshKey,
  onRefreshNeeded,
}: DailyStockSessionsTableProps) {
  const [sessions, setSessions] = useState<DailyStockSessionDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Selected session for detail modal
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(
    null,
  );

  // Selected session for close modal
  const [closingSession, setClosingSession] =
    useState<DailyStockSessionDto | null>(null);

  useEffect(() => {
    if (!token || !branchId) return;

    const loadSessions = async () => {
      setLoading(true);
      try {
        const queryParams = new URLSearchParams({ branchId });
        if (statusFilter !== "ALL") {
          queryParams.set("status", statusFilter);
        }
        const res = await fetchApi<
          { data: DailyStockSessionDto[] } | DailyStockSessionDto[]
        >(`/fleet/sessions?${queryParams.toString()}`, {}, token);

        const list = Array.isArray(res) ? res : res.data || [];
        setSessions(list);
      } catch (err: unknown) {
        console.error("Failed to load daily stock sessions:", err);
      } finally {
        setLoading(false);
      }
    };

    loadSessions();
  }, [token, branchId, statusFilter, refreshKey]);

  // Multi-field search filtering
  const filteredSessions = sessions.filter((s) => {
    if (!search.trim()) return true;
    const term = search.trim().toLowerCase();
    return (
      s.sessionNumber?.toLowerCase().includes(term) ||
      (s.vehiclePlateNumber &&
        s.vehiclePlateNumber.toLowerCase().includes(term)) ||
      (s.vehicleCode && s.vehicleCode.toLowerCase().includes(term)) ||
      (s.driverName && s.driverName.toLowerCase().includes(term)) ||
      (s.sessionDate && s.sessionDate.toLowerCase().includes(term)) ||
      (s.notes && s.notes.toLowerCase().includes(term))
    );
  });

  return (
    <div className="space-y-4">
      {/* Control Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by session #, plate, code, driver, date, notes..."
            className="w-full pl-9 pr-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-amber-500 shadow-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-transparent text-xs font-semibold text-slate-700 dark:text-slate-300 outline-none cursor-pointer"
            >
              <option value="ALL">All Statuses</option>
              <option value={STOCK_SESSION_STATUS.OPEN}>Open Shifts</option>
              <option value={STOCK_SESSION_STATUS.CLOSED}>
                Closed & Reconciled
              </option>
              <option value={STOCK_SESSION_STATUS.CANCELLED}>Cancelled</option>
            </select>
          </div>

          {(search || statusFilter !== "ALL") && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setStatusFilter("ALL");
              }}
              className="px-2.5 py-1.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white text-xs font-medium transition cursor-pointer flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}

          <button
            onClick={onRefreshNeeded}
            title="Refresh sessions list"
            className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shadow-sm transition cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-850/70 text-slate-600 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800">
                <th className="px-4 py-3">Session #</th>
                <th className="px-4 py-3">Shift Date</th>
                <th className="px-4 py-3">Truck & Driver</th>
                <th className="px-3 py-3 text-right">Morning Load</th>
                <th className="px-3 py-3 text-right">Top-Ups</th>
                <th className="px-3 py-3 text-right">Sold</th>
                <th className="px-3 py-3 text-right">Returns</th>
                <th className="px-3 py-3 text-right">Variance</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {loading && sessions.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-4 py-12 text-center text-slate-400"
                  >
                    Loading daily stock sessions...
                  </td>
                </tr>
              ) : filteredSessions.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-4 py-12 text-center text-slate-400"
                  >
                    {search || statusFilter !== "ALL"
                      ? "No sessions match your search or filter criteria."
                      : "No daily stock sessions found for this branch depot."}
                  </td>
                </tr>
              ) : (
                filteredSessions.map((session) => (
                  <tr
                    key={session.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="px-4 py-3 font-mono font-bold text-slate-900 dark:text-white">
                      {session.sessionNumber}
                    </td>

                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300 font-medium">
                      {session.sessionDate}
                    </td>

                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {session.vehiclePlateNumber || session.vehicleCode}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {session.driverName || "Driver Assigned"}
                      </div>
                    </td>

                    <td className="px-3 py-3 text-right font-mono font-semibold text-slate-900 dark:text-white">
                      {session.totalMorningLoadedCrates} crt
                    </td>

                    <td className="px-3 py-3 text-right font-mono text-amber-600 dark:text-amber-400 font-semibold">
                      {session.totalTopUpCrates > 0
                        ? `+${session.totalTopUpCrates} crt`
                        : "—"}
                    </td>

                    <td className="px-3 py-3 text-right font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                      {session.totalSoldCrates > 0
                        ? `-${session.totalSoldCrates} crt`
                        : "—"}
                    </td>

                    <td className="px-3 py-3 text-right font-mono text-slate-600 dark:text-slate-400">
                      {session.status === STOCK_SESSION_STATUS.CLOSED ? (
                        <span>
                          {session.totalReturnedSaleableCrates} crt{" "}
                          {session.totalReturnedDamagedCrates > 0 && (
                            <span className="text-rose-500">
                              ({session.totalReturnedDamagedCrates} dmg)
                            </span>
                          )}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>

                    <td className="px-3 py-3 text-right font-mono font-bold">
                      {session.status === STOCK_SESSION_STATUS.CLOSED ? (
                        session.stockDiscrepancyUnits === 0 ? (
                          <span className="text-emerald-600 dark:text-emerald-400">
                            0
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-400 text-[11px]">
                            {session.stockDiscrepancyUnits > 0
                              ? `+${session.stockDiscrepancyUnits}`
                              : session.stockDiscrepancyUnits}{" "}
                            u
                          </span>
                        )
                      ) : (
                        "—"
                      )}
                    </td>

                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          session.status === STOCK_SESSION_STATUS.OPEN
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-500/30"
                            : session.status === STOCK_SESSION_STATUS.CLOSED
                              ? "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                              : "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-400"
                        }`}
                      >
                        {session.status}
                      </span>
                    </td>

                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                      <button
                        onClick={() => setSelectedSessionId(session.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-slate-400" />
                        Manifest
                      </button>

                      {session.status === STOCK_SESSION_STATUS.OPEN && (
                        <button
                          onClick={() => setClosingSession(session)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer shadow-sm shadow-emerald-600/20"
                        >
                          <CheckSquare className="w-3.5 h-3.5" />
                          Close Shift
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manifest Detail Modal */}
      {selectedSessionId && (
        <DailyStockSessionDetailModal
          isOpen={!!selectedSessionId}
          onClose={() => setSelectedSessionId(null)}
          sessionId={selectedSessionId}
          token={token}
        />
      )}

      {/* Close Shift Modal */}
      {closingSession && (
        <CloseSessionModal
          isOpen={!!closingSession}
          onClose={() => setClosingSession(null)}
          session={closingSession}
          token={token}
          onSuccess={() => {
            setClosingSession(null);
            onRefreshNeeded();
          }}
        />
      )}
    </div>
  );
}
