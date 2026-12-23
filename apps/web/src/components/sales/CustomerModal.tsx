"use client";

import React, { useState, useEffect } from "react";
import { X, User, AlertCircle, ShieldCheck } from "lucide-react";
import { type CustomerDto } from "@occd/contracts";
import { fetchApi } from "@/lib/api-client";

import { useToast } from "@/lib/toast-context";

interface CustomerModalProps {
  customer?: CustomerDto | null;
  isOpen: boolean;
  inline?: boolean;
  onClose: () => void;
  onSuccess: (customer: CustomerDto) => void;
  branchId?: string; // Pre-selected branch for branch admin
  branches?: Array<{ id: string; name: string; code: string }>;
  accessToken: string | null;
  canEditBranch?: boolean; // True for super admin
}

export function CustomerModal({
  customer,
  isOpen,
  inline = true,
  onClose,
  onSuccess,
  branchId: defaultBranchId,
  branches: initialBranches,
  accessToken,
  canEditBranch = false,
}: CustomerModalProps) {
  const isEditing = Boolean(customer);
  const toast = useToast();

  const [name, setName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [phone, setPhone] = useState("");
  const [alternatePhone, setAlternatePhone] = useState("");
  const [address, setAddress] = useState("");
  const [creditLimit, setCreditLimit] = useState("25000.00");
  const [universalCreditLimit, setUniversalCreditLimit] =
    useState<string>("25000.00");
  const [branchId, setBranchId] = useState(
    defaultBranchId || (initialBranches && initialBranches[0]?.id) || "",
  );
  const [branches, setBranches] = useState<
    Array<{ id: string; name: string; code: string }>
  >(initialBranches && initialBranches.length > 0 ? initialBranches : []);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch active universal credit limit from settings
  useEffect(() => {
    if (accessToken && isOpen) {
      fetchApi<{ universalCreditLimit: string }>(
        "/settings/credit-limit",
        {},
        accessToken,
      )
        .then((res) => {
          if (res && res.universalCreditLimit) {
            setUniversalCreditLimit(res.universalCreditLimit);
            if (!customer) {
              setCreditLimit(res.universalCreditLimit);
            }
          }
        })
        .catch(() => {});
    }
  }, [accessToken, isOpen, customer]);

  // Sync branches from prop whenever parent updates
  useEffect(() => {
    if (initialBranches && initialBranches.length > 0) {
      setBranches(initialBranches);
      if (!branchId) setBranchId(initialBranches[0].id);
    }
  }, [initialBranches, branchId]);

  useEffect(() => {
    if (customer) {
      setName(customer.name);
      setBusinessName(customer.businessName || "");
      setPhone(customer.phone);
      setAlternatePhone(customer.alternatePhone || "");
      setAddress(customer.address || "");
      setCreditLimit(customer.creditLimit);
      setBranchId(customer.branchId);
    } else {
      setName("");
      setBusinessName("");
      setPhone("");
      setAlternatePhone("");
      setAddress("");
      setCreditLimit(universalCreditLimit || "25000.00");
      setBranchId(
        defaultBranchId || (branches.length > 0 ? branches[0].id : ""),
      );
    }
    setError(null);
  }, [customer, defaultBranchId, isOpen, branches, universalCreditLimit]);

  // Load branches if canEditBranch
  useEffect(() => {
    if (canEditBranch && accessToken && isOpen) {
      const loadBranches = async () => {
        try {
          let list: Array<{
            id: string;
            name: string;
            code: string;
            isActive?: boolean;
          }> = [];
          try {
            list = await fetchApi("/branches", {}, accessToken);
          } catch {
            list = await fetchApi("/inventory/branches", {}, accessToken);
          }
          if (Array.isArray(list)) {
            const active = list.filter((b) => b.isActive !== false);
            setBranches(active);
            if (!branchId && active.length > 0) setBranchId(active[0].id);
          }
        } catch {
          // ignore network failure
        }
      };
      loadBranches();
    }
  }, [canEditBranch, accessToken, isOpen, branchId]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) {
      toast.error("Session expired. Please sign in again.");
      return;
    }

    if (!name.trim()) {
      const msg = "Customer name is required.";
      setError(msg);
      toast.error(msg);
      return;
    }
    if (!phone.trim()) {
      const msg = "Customer phone number is required.";
      setError(msg);
      toast.error(msg);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      if (isEditing && customer) {
        const payload = {
          name: name.trim(),
          businessName: businessName.trim() || null,
          phone: phone.trim(),
          alternatePhone: alternatePhone.trim() || null,
          address: address.trim() || null,
          creditLimit: parseFloat(creditLimit || "0").toFixed(2),
        };

        const res = await fetchApi<{ data: CustomerDto } | CustomerDto>(
          `/customers/${customer.id}`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          },
          accessToken,
        );

        const updated =
          "data" in res && res.data ? res.data : (res as CustomerDto);
        toast.success(`Customer "${updated.name}" updated successfully.`);
        onSuccess(updated);
        onClose();
      } else {
        const targetBranchId = branchId || defaultBranchId;
        if (!targetBranchId) {
          throw new Error("Branch depot is required to register a customer.");
        }

        const payload = {
          branchId: targetBranchId,
          name: name.trim(),
          businessName: businessName.trim() || null,
          phone: phone.trim(),
          alternatePhone: alternatePhone.trim() || null,
          address: address.trim() || null,
          creditLimit: parseFloat(universalCreditLimit || "25000.00").toFixed(
            2,
          ),
        };

        const res = await fetchApi<{ data: CustomerDto } | CustomerDto>(
          "/customers",
          {
            method: "POST",
            body: JSON.stringify(payload),
          },
          accessToken,
        );

        const created =
          "data" in res && res.data ? res.data : (res as CustomerDto);
        toast.success(`Customer "${created.name}" registered successfully.`);
        onSuccess(created);
        onClose();
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to save customer.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const content = (
    <div
      className={
        inline
          ? "bg-slate-900 border border-emerald-500/30 rounded-3xl w-full p-6 sm:p-8 shadow-2xl space-y-5 my-6 relative overflow-hidden transition-all duration-300 text-white"
          : "relative w-full max-w-lg bg-slate-900 border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden my-8 text-white"
      }
    >
      {inline && (
        <div className="absolute top-0 right-0 w-64 h-32 bg-emerald-600/10 rounded-full blur-3xl pointer-events-none" />
      )}
      {/* Header */}
      <div className="p-5 bg-slate-950/60 border-b border-slate-800 flex items-center justify-between rounded-t-2xl">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-200">
          <User className="w-4 h-4 text-emerald-400" />
          <span>
            {isEditing ? "Edit Customer Details" : "Register New Customer"}
          </span>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
        {error && (
          <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {canEditBranch && !isEditing && (
          <div>
            <label className="block text-slate-300 font-medium mb-1">
              Regional Distribution Branch{" "}
              <span className="text-red-400">*</span>
            </label>
            <select
              required
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="w-full bg-slate-800/80 border border-slate-700/80 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white outline-none transition"
            >
              <option value="">Select Branch...</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-slate-300 font-medium mb-1">
              Customer / Owner Name <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Abebe Bekele"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-slate-800/80 border border-slate-700/80 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 outline-none transition"
            />
          </div>
          <div>
            <label className="block text-slate-300 font-medium mb-1">
              Shop / Trade Name
            </label>
            <div className="space-y-1.5">
              <select
                onChange={(e) => {
                  const val = e.target.value;
                  if (val && val !== "CUSTOM") {
                    setBusinessName((prev) =>
                      prev ? `${prev} - ${val}` : val,
                    );
                  }
                }}
                defaultValue=""
                className="w-full bg-slate-800/80 border border-slate-700/80 focus:border-emerald-500 rounded-xl px-3 py-1.5 text-[11px] text-emerald-400 outline-none transition"
              >
                <option value="" disabled>
                  ⚡ Select Shop / Business Type...
                </option>
                <option value="Kiosk (Suq)">🏪 Neighborhood Kiosk (Suq)</option>
                <option value="Grocery & Mini-Market">
                  🛒 Grocery & Mini-Market
                </option>
                <option value="Hotel & Restaurant">
                  🏨 Hotel, Cafe & Restaurant
                </option>
                <option value="Bar & Lounge">🍻 Bar & Lounge</option>
                <option value="Sub-Distributor Wholesale">
                  📦 Wholesaler / Sub-Distributor
                </option>
                <option value="CUSTOM">Custom / Other...</option>
              </select>
              <input
                type="text"
                placeholder="e.g. Bale Grocery & Bar"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="w-full bg-slate-800/80 border border-slate-700/80 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 outline-none transition"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-slate-300 font-medium mb-1">
              Primary Phone <span className="text-red-400">*</span>
            </label>
            <input
              type="tel"
              required
              placeholder="+251 9..."
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full bg-slate-800/80 border border-slate-700/80 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 outline-none transition"
            />
          </div>
          <div>
            <label className="block text-slate-300 font-medium mb-1">
              Alternate Phone
            </label>
            <input
              type="tel"
              placeholder="Optional secondary phone"
              value={alternatePhone}
              onChange={(e) => setAlternatePhone(e.target.value)}
              className="w-full bg-slate-800/80 border border-slate-700/80 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 outline-none transition"
            />
          </div>
        </div>

        <div>
          <label className="block text-slate-300 font-medium mb-1">
            Physical Delivery Address
          </label>
          <div className="space-y-1.5">
            <select
              onChange={(e) => {
                const val = e.target.value;
                if (val && val !== "CUSTOM") {
                  setAddress(val);
                }
              }}
              defaultValue=""
              className="w-full bg-slate-800/80 border border-slate-700/80 focus:border-emerald-500 rounded-xl px-3 py-1.5 text-[11px] text-emerald-400 outline-none transition"
            >
              <option value="" disabled>
                ⚡ Pick Standard Town & Kebele Area...
              </option>
              <option value="Bale Robe - Kebele 01 (Central Market)">
                Bale Robe - Kebele 01 (Central Market)
              </option>
              <option value="Bale Robe - Kebele 02 (Near Bus Station)">
                Bale Robe - Kebele 02 (Near Bus Station)
              </option>
              <option value="Bale Robe - Kebele 03 (University Area)">
                Bale Robe - Kebele 03 (University Area)
              </option>
              <option value="Bale Robe - Main Commercial Road">
                Bale Robe - Main Commercial Road
              </option>
              <option value="Ginir - Kebele 01 (Commercial Avenue)">
                Ginir - Kebele 01 (Commercial Avenue)
              </option>
              <option value="Ginir - Kebele 02 (Station Road)">
                Ginir - Kebele 02 (Station Road)
              </option>
              <option value="Ginir - Outer Ring Wholesale District">
                Ginir - Outer Ring Wholesale District
              </option>
              <option value="Goba Town - Central Market">
                Goba Town - Central Market
              </option>
              <option value="CUSTOM">Custom Address...</option>
            </select>
            <input
              type="text"
              placeholder="e.g. Bale Robe, Kebele 03, Near Central Market"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full bg-slate-800/80 border border-slate-700/80 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 outline-none transition"
            />
          </div>
        </div>

        {/* Universal Company Credit Limit Card */}
        <div className="bg-slate-950/60 border border-emerald-500/20 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Company Universal Credit Limit</span>
            </div>
            <span className="font-mono font-bold text-xs text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-lg border border-emerald-500/20">
              {Number(
                isEditing ? creditLimit : universalCreditLimit,
              ).toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{" "}
              ETB
            </span>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Under company policy, all customer accounts are strictly flat and
            automatically protected by the universal credit ceiling configured
            centrally by Super Admin.
          </p>
        </div>

        <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition shadow flex items-center gap-2"
          >
            {submitting
              ? "Saving Customer..."
              : isEditing
                ? "Save Changes"
                : "Register Customer"}
          </button>
        </div>
      </form>
    </div>
  );

  return inline ? (
    content
  ) : (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto">
      {content}
    </div>
  );
}
