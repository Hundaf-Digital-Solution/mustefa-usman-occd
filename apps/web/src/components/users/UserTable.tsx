"use client";

import React from "react";
import { UserDto, BranchDto } from "@occd/contracts";
import { SYSTEM_ROLES } from "@occd/config";
import {
  ShieldCheck,
  Building,
  UserCheck,
  UserX,
  KeyRound,
  Edit2,
  Search,
  Filter,
  User,
  Truck,
  DollarSign,
  Briefcase,
  X,
} from "lucide-react";

interface UserTableProps {
  users: UserDto[];
  branches: BranchDto[];
  isLoading: boolean;
  search: string;
  onSearchChange: (val: string) => void;
  selectedBranchId: string;
  onBranchChange: (val: string) => void;
  selectedRole: string;
  onRoleChange: (val: string) => void;
  onEditUser: (user: UserDto) => void;
  onResetPassword: (user: UserDto) => void;
  onToggleStatus?: (user: UserDto) => void;
  canManageUser: (user: UserDto) => boolean;
  isSuperAdmin?: boolean;
}

export function UserTable({
  users,
  branches,
  isLoading,
  search,
  onSearchChange,
  selectedBranchId,
  onBranchChange,
  selectedRole,
  onRoleChange,
  onEditUser,
  onResetPassword,
  onToggleStatus,
  canManageUser,
  isSuperAdmin = true,
}: UserTableProps) {
  const getRoleBadge = (role: string) => {
    switch (role) {
      case SYSTEM_ROLES.SUPER_ADMIN:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-950/50 text-purple-300 border border-purple-800/50">
            <ShieldCheck className="w-3.5 h-3.5" />
            Super Admin
          </span>
        );
      case SYSTEM_ROLES.BRANCH_ADMIN:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-950/50 text-blue-300 border border-blue-800/50">
            <Building className="w-3.5 h-3.5" />
            Depot Admin
          </span>
        );
      case SYSTEM_ROLES.SALES:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-950/50 text-emerald-300 border border-emerald-800/50">
            <Briefcase className="w-3.5 h-3.5" />
            Salesperson
          </span>
        );
      case SYSTEM_ROLES.DRIVER:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-950/50 text-amber-300 border border-amber-800/50">
            <Truck className="w-3.5 h-3.5" />
            Route Driver
          </span>
        );
      case SYSTEM_ROLES.CASHIER:
      case SYSTEM_ROLES.FINANCE:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-cyan-950/50 text-cyan-300 border border-cyan-800/50">
            <DollarSign className="w-3.5 h-3.5" />
            Cashier & Accountant
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-800 text-slate-300 border border-slate-700">
            <User className="w-3.5 h-3.5" />
            {role}
          </span>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between bg-slate-900/60 p-3.5 rounded-xl border border-slate-800 backdrop-blur-md">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by name, username, email, or phone..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-950 border border-slate-800 rounded-lg text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
            <Filter className="w-3.5 h-3.5" />
            Filters:
          </div>

          {/* Branch Filter */}
          {isSuperAdmin ? (
            <select
              value={selectedBranchId}
              onChange={(e) => onBranchChange(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-slate-950 border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
            >
              <option value="">All Branches</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>
          ) : (
            <div className="px-2.5 py-1.5 text-xs bg-slate-950 border border-slate-800 rounded-lg text-emerald-400 font-semibold flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-slate-500" />
              <span>{branches[0]?.name || "Branch Depot"}</span>
            </div>
          )}

          {/* Role Filter */}
          <select
            value={selectedRole}
            onChange={(e) => onRoleChange(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-slate-950 border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
          >
            <option value="">All Roles</option>
            {isSuperAdmin && (
              <option value={SYSTEM_ROLES.SUPER_ADMIN}>Super Admin</option>
            )}
            <option value={SYSTEM_ROLES.BRANCH_ADMIN}>Branch Admin</option>
            <option value={SYSTEM_ROLES.SALES}>Salesperson</option>
            <option value={SYSTEM_ROLES.DRIVER}>Route Driver</option>
            <option value={SYSTEM_ROLES.CASHIER}>Cashier</option>
          </select>

          {(search || selectedBranchId || selectedRole) && (
            <button
              type="button"
              onClick={() => {
                onSearchChange("");
                onBranchChange("");
                onRoleChange("");
              }}
              className="px-2.5 py-1.5 rounded-lg border border-dashed border-slate-700 hover:border-slate-500 text-slate-400 hover:text-slate-200 text-xs font-medium transition cursor-pointer flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Table Container */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/40 backdrop-blur-md overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800/80 bg-slate-950/60 text-slate-400 text-xs font-semibold uppercase tracking-wider">
                <th className="py-3 px-4">Staff Member</th>
                <th className="py-3 px-4">Role & Access</th>
                <th className="py-3 px-4">Assigned Branch</th>
                <th className="py-3 px-4">Contact Info</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50 text-sm">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="py-4 px-4">
                      <div className="h-4 bg-slate-800 rounded w-36 mb-1.5" />
                      <div className="h-3 bg-slate-800/60 rounded w-24" />
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-5 bg-slate-800 rounded-full w-24" />
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-4 bg-slate-800 rounded w-28" />
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-4 bg-slate-800 rounded w-32" />
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-5 bg-slate-800 rounded-full w-16" />
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className="h-7 bg-slate-800 rounded w-20 ml-auto" />
                    </td>
                  </tr>
                ))
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <User className="w-10 h-10 mx-auto mb-2 text-slate-600" />
                    <p className="font-medium text-slate-300">
                      No staff members found
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Try adjusting your search criteria or register new branch
                      personnel.
                    </p>
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const manageable = canManageUser(u);
                  return (
                    <tr
                      key={u.id}
                      className="hover:bg-slate-800/30 transition-colors duration-150 group"
                    >
                      {/* Name and Username */}
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-100">
                          {u.fullName}
                        </div>
                        <div className="text-xs font-mono text-slate-400">
                          @{u.username}
                        </div>
                      </td>

                      {/* Role Badge */}
                      <td className="py-3.5 px-4">{getRoleBadge(u.role)}</td>

                      {/* Branch Depot */}
                      <td className="py-3.5 px-4">
                        {u.branchName ? (
                          <div className="inline-flex items-center gap-1.5 text-xs text-slate-300">
                            <Building className="w-3.5 h-3.5 text-slate-500" />
                            <span>{u.branchName}</span>
                            {u.branchCode && (
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 font-mono">
                                {u.branchCode}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-500 italic">
                            All Branches (Global)
                          </span>
                        )}
                      </td>

                      {/* Contact Info */}
                      <td className="py-3.5 px-4 text-xs">
                        <div className="text-slate-300">
                          {u.email || "No email"}
                        </div>
                        {u.phone && (
                          <div className="text-slate-500 mt-0.5">{u.phone}</div>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        {u.isActive ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-950/40 text-emerald-400 border border-emerald-800/40">
                            <UserCheck className="w-3 h-3" />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-rose-950/40 text-rose-400 border border-rose-800/40">
                            <UserX className="w-3 h-3" />
                            Inactive
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {manageable ? (
                            <>
                              <button
                                type="button"
                                onClick={() => onResetPassword(u)}
                                title="Reset Password"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-amber-950/40 border border-transparent hover:border-amber-800/50 transition-colors"
                              >
                                <KeyRound className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onEditUser(u)}
                                title="Edit Personnel"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-300 hover:bg-emerald-950/40 border border-transparent hover:border-emerald-800/50 transition-colors"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              {onToggleStatus && (
                                <button
                                  type="button"
                                  onClick={() => onToggleStatus(u)}
                                  title={
                                    u.isActive
                                      ? "Deactivate User"
                                      : "Activate User"
                                  }
                                  className={`p-1.5 rounded-lg text-slate-400 border border-transparent transition-colors ${
                                    u.isActive
                                      ? "hover:text-rose-400 hover:bg-rose-950/40 hover:border-rose-800/50"
                                      : "hover:text-emerald-400 hover:bg-emerald-950/40 hover:border-emerald-800/50"
                                  }`}
                                >
                                  {u.isActive ? (
                                    <UserX className="w-4 h-4" />
                                  ) : (
                                    <UserCheck className="w-4 h-4" />
                                  )}
                                </button>
                              )}
                            </>
                          ) : (
                            <span className="text-[11px] text-slate-600 italic px-2">
                              Protected
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
