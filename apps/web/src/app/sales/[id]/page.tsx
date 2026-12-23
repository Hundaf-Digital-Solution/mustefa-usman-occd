"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import { ArrowLeft, RefreshCw, AlertCircle } from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { type SaleDto } from "@occd/contracts";
import { TransactionDetailView } from "@/components/sales/TransactionDetailView";

export default function SaleDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { accessToken } = useAuth();
  const saleId = params.id as string;

  const [sale, setSale] = useState<SaleDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken || !saleId) return;

    const loadSale = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchApi<{ sale: SaleDto } | SaleDto>(
          `/sales/${saleId}`,
          {},
          accessToken,
        );
        const data = "sale" in res ? res.sale : res;
        setSale(data);
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : "Failed to load transaction audit details.";
        setError(msg);
      } finally {
        setLoading(false);
      }
    };

    loadSale();
  }, [accessToken, saleId]);

  return (
    <ProtectedRoute
      allowedRoles={[
        SYSTEM_ROLES.SUPER_ADMIN,
        SYSTEM_ROLES.BRANCH_ADMIN,
        SYSTEM_ROLES.CASHIER,
        SYSTEM_ROLES.SALES,
        SYSTEM_ROLES.DRIVER,
        SYSTEM_ROLES.FINANCE,
      ]}
    >
      <AppShell
        title="Transaction Audit & Receipt Details"
        subtitle={`Audit breakdown for invoice #${sale?.saleNumber || saleId}`}
        actions={
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
        }
      >
        <div className="w-full space-y-6">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 text-slate-400 space-y-3">
              <RefreshCw className="w-8 h-8 animate-spin text-emerald-400" />
              <p className="text-sm">Loading complete transaction record...</p>
            </div>
          ) : error || !sale ? (
            <div className="bg-rose-500/10 border border-rose-500/30 rounded-3xl p-8 text-center space-y-3">
              <AlertCircle className="w-8 h-8 text-rose-400 mx-auto" />
              <h3 className="text-base font-bold text-rose-400">
                Unable to load transaction
              </h3>
              <p className="text-xs text-slate-400">
                {error || "Transaction not found."}
              </p>
              <button
                onClick={() => router.back()}
                className="mt-2 px-4 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold hover:bg-slate-700 transition"
              >
                Return to Previous Page
              </button>
            </div>
          ) : (
            <TransactionDetailView sale={sale} onClose={() => router.back()} />
          )}
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
