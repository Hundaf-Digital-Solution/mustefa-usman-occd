"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Zap,
  Store,
  Truck,
  CheckCircle2,
  Clock,
  MessageSquare,
  Boxes,
  ArrowRight,
} from "lucide-react";
import {
  type StockHandoverItem,
  getStaffTopUpRequests,
} from "@/lib/stock-handover";
import { AdminTopUpAssignModal } from "@/components/admin/AdminTopUpAssignModal";

interface ActiveStaffRequestsCardProps {
  branchId: string;
  branchName: string;
  adminName?: string;
  onRequestUpdated?: () => void;
  isSuperAdmin?: boolean;
}

export function ActiveStaffRequestsCard({
  branchId,
  branchName,
  adminName = "Branch Admin",
  onRequestUpdated,
  isSuperAdmin = false,
}: ActiveStaffRequestsCardProps) {
  const router = useRouter();
  const [requests, setRequests] = useState<StockHandoverItem[]>([]);
  const [selectedRequestForModal, setSelectedRequestForModal] =
    useState<StockHandoverItem | null>(null);

  const loadRequests = useCallback(() => {
    const list = getStaffTopUpRequests(branchId);
    setRequests(list);
  }, [branchId]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  // Real-time synchronization
  useEffect(() => {
    const handleSync = () => {
      loadRequests();
    };
    window.addEventListener("storage", handleSync);
    window.addEventListener("occd_stock_handover_updated", handleSync);
    window.addEventListener("occd_topup_requested", handleSync);

    const interval = setInterval(loadRequests, 3500);

    return () => {
      window.removeEventListener("storage", handleSync);
      window.removeEventListener("occd_stock_handover_updated", handleSync);
      window.removeEventListener("occd_topup_requested", handleSync);
      clearInterval(interval);
    };
  }, [loadRequests]);

  const handleApproveAndStage = (req: StockHandoverItem) => {
    setSelectedRequestForModal(req);
  };

  const handleOpenInAssignDesk = (req: StockHandoverItem) => {
    const base = isSuperAdmin
      ? "/admin/dispatch/assign"
      : "/branch/dispatch/assign";
    router.push(
      `${base}?mode=MIDDAY_TOPUP&target=${req.channel}&branchId=${req.branchId || branchId}`,
    );
  };

  if (requests.length === 0) {
    return (
      <div className="w-full bg-slate-900/80 border border-slate-800 rounded-2xl p-4 flex items-center justify-between shadow-lg">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-slate-800 text-slate-400 flex items-center justify-center">
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-bold text-white">
              Staff Mid-Day Replenishment Channel
            </div>
            <div className="text-[11px] text-slate-400">
              No pending replenishment requests from counter sales or route
              delivery fleet • {branchName}
            </div>
          </div>
        </div>
        <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono">
          ✓ All Staff Fully Stocked
        </span>
      </div>
    );
  }

  return (
    <div className="w-full bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4 animate-in fade-in duration-200">
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shadow-lg shadow-amber-950/30">
            <Zap className="w-5 h-5 fill-amber-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-black text-white">
                Live Field Staff Replenishment Requests & Communication
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 uppercase tracking-wider">
                {
                  requests.filter((r) => r.status === "PENDING_ACCEPTANCE")
                    .length
                }{" "}
                Active
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Review urgent mid-day inventory replenishment requests from
              walk-in counter and mobile route drivers
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {requests.map((req) => {
          const isCounter = req.channel === "BRANCH_COUNTER";
          const isRequested = req.status === "REQUESTED";
          const isDispatched = req.status === "PENDING_ACCEPTANCE";
          const isAccepted = req.status === "ACCEPTED";
          const isRejected = req.status === "REJECTED";

          return (
            <div
              key={req.id}
              className="bg-slate-950 border border-slate-800/90 hover:border-slate-700 rounded-2xl p-4 transition space-y-3"
            >
              {/* Header row of request */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-900 pb-2.5">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                      isCounter
                        ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                        : "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20"
                    }`}
                  >
                    {isCounter ? (
                      <Store className="w-4 h-4" />
                    ) : (
                      <Truck className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white flex items-center gap-1.5">
                      <span>{req.recipientName}</span>
                      <span className="text-slate-600">•</span>
                      <span className="text-[11px] text-slate-400">
                        {isCounter
                          ? "Counter Retail Bay"
                          : `Route Truck (${req.vehiclePlate || "Fleet Truck"})`}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-500 font-mono">
                      Request ID: {req.handoverNumber} •{" "}
                      {req.requestedAt || req.dispatchedAt || "Today"}
                    </div>
                  </div>
                </div>

                {/* Status Badge */}
                <div>
                  {isAccepted ? (
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1 font-mono">
                      <CheckCircle2 className="w-3 h-3" /> FULFILLED & ACCEPTED
                    </span>
                  ) : isRequested ? (
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center gap-1 font-mono animate-pulse">
                      <Zap className="w-3 h-3 fill-amber-400" /> AWAITING ADMIN
                      ASSIGNMENT
                    </span>
                  ) : isDispatched ? (
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 flex items-center gap-1 font-mono">
                      <Clock className="w-3 h-3" /> DISPATCHED • AWAITING STAFF
                      ACCEPTANCE
                    </span>
                  ) : isRejected ? (
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30 flex items-center gap-1 font-mono">
                      REJECTED
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-800 text-slate-400 font-mono">
                      {req.status}
                    </span>
                  )}
                </div>
              </div>

              {/* Volume & Itemized chips */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900/60 p-3 rounded-xl border border-slate-800/80">
                <div className="space-y-1">
                  <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider flex items-center gap-1.5">
                    <Boxes className="w-3 h-3 text-amber-400" />
                    Requested Replenishment Items:
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {req.items.map((item, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-800 text-[10px] font-mono text-slate-300 flex items-center gap-1"
                      >
                        <strong className="text-amber-400">
                          {item.crates} crt
                        </strong>
                        <span className="truncate max-w-[130px]">
                          {item.productName}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-[10px] text-slate-500 uppercase font-bold">
                    Total Requested
                  </div>
                  <div className="text-base font-black text-amber-400 font-mono">
                    +{req.totalCrates} Crates
                  </div>
                </div>
              </div>

              {/* Staff message / notes */}
              {req.notes && (
                <div className="text-xs text-slate-300 bg-slate-900/40 px-3 py-2 rounded-xl border border-slate-800/50 flex items-start gap-2">
                  <MessageSquare className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block">
                      Staff Message:
                    </span>
                    <span>{req.notes}</span>
                  </div>
                </div>
              )}

              {/* Admin response history or input */}
              {req.adminResponseNote && (
                <div className="text-xs text-emerald-300 bg-emerald-500/10 px-3 py-2 rounded-xl border border-emerald-500/20 flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider block">
                      Admin Fulfillment Note:
                    </span>
                    <span>{req.adminResponseNote}</span>
                  </div>
                </div>
              )}

              {/* Action Buttons for Pending Request */}
              {isRequested && (
                <div className="pt-2 border-t border-slate-900 flex flex-col sm:flex-row items-center justify-between gap-2">
                  <div className="text-xs text-slate-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-400" />
                    <span>
                      Requested at {req.requestedAt || "Today"}. Review products
                      and assign payload:
                    </span>
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                    <button
                      type="button"
                      onClick={() => handleApproveAndStage(req)}
                      className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition shadow-md shadow-amber-950/30 cursor-pointer active:scale-95"
                    >
                      <Zap className="w-3.5 h-3.5 fill-slate-950" />
                      <span>
                        Assign & Dispatch Top-Up (+{req.totalCrates} Crt)
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenInAssignDesk(req)}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 text-xs font-bold transition cursor-pointer"
                      title="Open in full dispatch desk to customize quantities"
                    >
                      <span>Custom Staging</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {isDispatched && (
                <div className="pt-2 border-t border-slate-900 flex items-center justify-between text-xs text-slate-400">
                  <span>
                    Dispatched by {req.dispatchedBy} at {req.dispatchedAt}.
                    Awaiting driver/counter acceptance.
                  </span>
                  <button
                    type="button"
                    onClick={() => handleApproveAndStage(req)}
                    className="text-amber-400 hover:underline text-[11px] font-bold"
                  >
                    Adjust Staging
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <AdminTopUpAssignModal
        isOpen={Boolean(selectedRequestForModal)}
        inline={true}
        onClose={() => setSelectedRequestForModal(null)}
        request={selectedRequestForModal}
        adminName={adminName}
        onSuccess={() => {
          loadRequests();
          onRequestUpdated?.();
        }}
      />
    </div>
  );
}
