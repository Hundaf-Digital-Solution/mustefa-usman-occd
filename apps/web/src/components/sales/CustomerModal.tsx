"use client";

import React, { useState, useEffect } from "react";
import { X, User, AlertCircle } from "lucide-react";
import { type CustomerDto } from "@occd/contracts";
import { fetchApi } from "@/lib/api-client";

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

  const [name, setName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [phone, setPhone] = useState("");
  const [alternatePhone, setAlternatePhone] = useState("");
  const [address, setAddress] = useState("");
  const [creditLimit, setCreditLimit] = useState("0.00");
  const [branchId, setBranchId] = useState(defaultBranchId || "");
  const [branches, setBranches] = useState<Array<{ id: string; name: string; code: string }>>(
    initialBranches && initialBranches.length > 0 ? initialBranches : []
  );

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      setCreditLimit("0.00");
      setBranchId(defaultBranchId || (branches.length > 0 ? branches[0].id : ""));
    }
    setError(null);
  }, [customer, defaultBranchId, isOpen, branches]);

  // Load branches if canEditBranch
  useEffect(() => {
    if (initialBranches && initialBranches.length > 0) {
      setBranches(initialBranches);
      if (!branchId) setBranchId(initialBranches[0].id);
      return;
    }

    if (canEditBranch && accessToken && isOpen) {
      const loadBranches = async () => {
        try {
          let list: Array<{ id: string; name: string; code: string; isActive?: boolean }> = [];
          try {
            list = await fetchApi("/branches", {}, accessToken);
          } catch {
            list = await fetchApi("/inventory/branches", {}, accessToken);
          }
          if (Array.isArray(list) && list.length > 0) {
            const active = list.filter((b) => b.isActive !== false);
            setBranches(active);
            if (!branchId && active.length > 0) setBranchId(active[0].id);
          } else {
            throw new Error("No branches returned");
          }
        } catch {
          const fallback = [
            { id: "c97926b1-975a-4093-99df-51d5b335e300", name: "Bale Robe Branch", code: "BALE_ROBE" },
            { id: "5761469b-0be4-497e-ab02-5ecf83a61c32", name: "Ginir Branch", code: "GINIR" },
          ];
          setBranches(fallback);
          if (!branchId) setBranchId(fallback[0].id);
        }
      };
      loadBranches();
    }
  }, [canEditBranch, accessToken, isOpen, initialBranches, branchId]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;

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
            method: "PUT",
            body: JSON.stringify(payload),
          },
          accessToken
        );

        const updated = "data" in res && res.data ? res.data : (res as CustomerDto);
        onSuccess(updated);
        onClose();
      } else {
        const targetBranchId = branchId || defaultBranchId;
        if (!targetBranchId) {
          throw new Error("Branch is required to register a customer.");
        }

        const payload = {
          branchId: targetBranchId,
          name: name.trim(),
          businessName: businessName.trim() || null,
          phone: phone.trim(),
          alternatePhone: alternatePhone.trim() || null,
          address: address.trim() || null,
          creditLimit: parseFloat(creditLimit || "0").toFixed(2),
        };

        const res = await fetchApi<{ data: CustomerDto } | CustomerDto>(
          "/customers",
          {
            method: "POST",
            body: JSON.stringify(payload),
          },
          accessToken
        );

        const created = "data" in res && res.data ? res.data : (res as CustomerDto);
        onSuccess(created);
        onClose();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save customer.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const content = (
    <div className={inline ? "bg-slate-900 border border-emerald-500/30 rounded-3xl w-full p-6 sm:p-8 shadow-2xl space-y-5 my-6 relative overflow-hidden transition-all duration-300 text-white" : "relative w-full max-w-lg bg-slate-900 border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden my-8 text-white"}>
      {inline && <div className="absolute top-0 right-0 w-64 h-32 bg-emerald-600/10 rounded-full blur-3xl pointer-events-none" />}
      {/* Header */}
      <div className="p-5 bg-slate-950/60 border-b border-slate-800 flex items-center justify-between rounded-t-2xl">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-200">
          <User className="w-4 h-4 text-emerald-400" />
          <span>{isEditing ? "Edit Customer Details" : "Register New Customer"}</span>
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
                Regional Distribution Branch <span className="text-red-400">*</span>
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
              <input
                type="text"
                placeholder="e.g. Bale Grocery & Bar"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="w-full bg-slate-800/80 border border-slate-700/80 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 outline-none transition"
              />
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
              <label className="block text-slate-300 font-medium mb-1">Alternate Phone</label>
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
            <label className="block text-slate-300 font-medium mb-1">Physical Delivery Address</label>
            <input
              type="text"
              placeholder="e.g. Bale Robe, Kebele 03, Near Central Market"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full bg-slate-800/80 border border-slate-700/80 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 outline-none transition"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-slate-300 font-medium">
                Credit Limit (ETB)
              </label>
              <span className="text-[10px] text-slate-400">
                0.00 = Cash on delivery only
              </span>
            </div>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">
                ETB
              </span>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={creditLimit}
                onChange={(e) => setCreditLimit(e.target.value)}
                className="w-full bg-slate-800/80 border border-slate-700/80 focus:border-emerald-500 rounded-xl pl-12 pr-4 py-2 text-xs text-white placeholder-slate-500 outline-none transition font-mono font-bold"
              />
            </div>
            <p className="text-[10px] text-slate-500 mt-1">
              Limits how much unpaid stock or debt this customer is authorized to take across routes and counter POS.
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
              {submitting ? "Saving Customer..." : isEditing ? "Save Changes" : "Register Customer"}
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
