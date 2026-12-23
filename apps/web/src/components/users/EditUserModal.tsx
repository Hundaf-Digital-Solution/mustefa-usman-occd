"use client";

import React, { useState, useEffect } from "react";
import { UserDto, BranchDto, UpdateUserInput } from "@occd/contracts";
import { SYSTEM_ROLES } from "@occd/config";
import { updateUser } from "@/lib/api/users";
import { useAuth } from "@/lib/auth-context";
import {
  X,
  Edit2,
  ShieldCheck,
  Building,
  Mail,
  Phone,
  AlertCircle,
  Loader2,
  CheckCircle2,
} from "lucide-react";

interface EditUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  user: UserDto | null;
  branches: BranchDto[];
}

export function EditUserModal({
  isOpen,
  onClose,
  onSuccess,
  user,
  branches,
}: EditUserModalProps) {
  const { accessToken, user: caller } = useAuth();
  const isSuperAdmin = caller?.role === SYSTEM_ROLES.SUPER_ADMIN;

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<string>("");
  const [branchId, setBranchId] = useState<string>("");
  const [isActive, setIsActive] = useState(true);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setEmail(user.email || "");
      setPhone(user.phone || "");
      setRole(user.role);
      setBranchId(user.branchId || "");
      setIsActive(user.isActive);
    }
  }, [user]);

  if (!isOpen || !user) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fullName.trim()) {
      setError("Full name is required.");
      return;
    }

    try {
      setIsLoading(true);
      const payload: UpdateUserInput = {
        fullName: fullName.trim(),
        email: email.trim() ? email.trim().toLowerCase() : null,
        phone: phone.trim() || null,
        isActive,
      };

      if (isSuperAdmin) {
        payload.role = role as UpdateUserInput["role"];
        payload.branchId = branchId || null;
      } else if (caller?.role === SYSTEM_ROLES.BRANCH_ADMIN) {
        payload.role = role as UpdateUserInput["role"];
      }

      await updateUser(user.id, payload, accessToken);
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to update user profile.";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-950/60 text-emerald-400 border border-emerald-800/60">
              <Edit2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                Edit Staff Personnel
              </h2>
              <p className="text-xs font-mono text-slate-400">
                @{user.username}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-rose-950/50 border border-rose-800/50 flex items-center gap-2.5 text-xs text-rose-300">
            <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Full Name */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Full Name <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-950 border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Role Selection */}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Assigned Role
              </label>
              <div className="relative">
                <ShieldCheck className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  disabled={
                    !isSuperAdmin && caller?.role !== SYSTEM_ROLES.BRANCH_ADMIN
                  }
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-950 border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSuperAdmin && (
                    <>
                      <option value={SYSTEM_ROLES.SUPER_ADMIN}>
                        Super Admin
                      </option>
                      <option value={SYSTEM_ROLES.BRANCH_ADMIN}>
                        Branch Admin
                      </option>
                    </>
                  )}
                  <option value={SYSTEM_ROLES.SALES}>Salesperson</option>
                  <option value={SYSTEM_ROLES.DRIVER}>Route Driver</option>
                  <option value={SYSTEM_ROLES.CASHIER}>
                    Cashier & Accountant
                  </option>
                </select>
              </div>
            </div>

            {/* Branch Assignment */}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Assigned Branch Depot
              </label>
              <div className="relative">
                <Building className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <select
                  value={branchId}
                  onChange={(e) => setBranchId(e.target.value)}
                  disabled={!isSuperAdmin}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-950 border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <option value="">Global / Headquarters</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Email */}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-950 border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                />
              </div>
            </div>

            {/* Phone */}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Phone Number
              </label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-950 border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                />
              </div>
            </div>
          </div>

          {/* Account Status Toggle */}
          <div className="pt-2">
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Account Status
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsActive(true)}
                className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-medium border transition-all ${
                  isActive
                    ? "bg-emerald-950/60 border-emerald-500 text-emerald-300"
                    : "bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700"
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Active Personnel
              </button>
              <button
                type="button"
                onClick={() => setIsActive(false)}
                className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-medium border transition-all ${
                  !isActive
                    ? "bg-rose-950/60 border-rose-500 text-rose-300"
                    : "bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700"
                }`}
              >
                <X className="w-3.5 h-3.5" />
                Suspended / Inactive
              </button>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800/80">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-xl shadow-lg shadow-emerald-950/40 transition-all duration-150"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving Changes...
                </>
              ) : (
                <>
                  <Edit2 className="w-4 h-4" />
                  Update Personnel
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
