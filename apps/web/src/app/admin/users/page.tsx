"use client";

import React, { useState, useEffect, useCallback } from "react";
import { UserDto, BranchDto } from "@occd/contracts";
import { SYSTEM_ROLES } from "@occd/config";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { listUsers, updateUser } from "@/lib/api/users";
import { listBranches } from "@/lib/api/branches";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/lib/toast-context";
import { UserTable } from "@/components/users/UserTable";
import { CreateUserModal } from "@/components/users/CreateUserModal";
import { EditUserModal } from "@/components/users/EditUserModal";
import { ResetPasswordModal } from "@/components/users/ResetPasswordModal";
import { CreateBranchModal } from "@/components/users/CreateBranchModal";
import {
  Users,
  Building,
  UserPlus,
  Truck,
  Briefcase,
  DollarSign,
  RefreshCw,
  AlertCircle,
} from "lucide-react";

export default function UsersAdminPage() {
  const { accessToken, user: caller, isAuthenticated } = useAuth();
  const toast = useToast();
  const isSuperAdmin = caller?.role === SYSTEM_ROLES.SUPER_ADMIN;

  const [users, setUsers] = useState<UserDto[]>([]);
  const [branches, setBranches] = useState<BranchDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [selectedBranchId, setSelectedBranchId] = useState(
    isSuperAdmin ? "" : caller?.branchId || "",
  );
  const [selectedRole, setSelectedRole] = useState("");

  useEffect(() => {
    if (!isSuperAdmin && caller?.branchId) {
      setSelectedBranchId(caller.branchId);
    }
  }, [isSuperAdmin, caller?.branchId]);

  // Modals state
  const [isCreateUserOpen, setIsCreateUserOpen] = useState(false);
  const [isCreateBranchOpen, setIsCreateBranchOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserDto | null>(null);
  const [resettingUser, setResettingUser] = useState<UserDto | null>(null);

  // Load branches
  const loadBranches = useCallback(async () => {
    try {
      const data = await listBranches(accessToken);
      if (!isSuperAdmin && caller?.branchId) {
        setBranches(data.filter((b) => b.id === caller.branchId));
      } else {
        setBranches(data);
      }
    } catch (err: unknown) {
      console.error("Failed to load branches:", err);
    }
  }, [accessToken, isSuperAdmin, caller?.branchId]);

  // Load users
  const loadUsers = useCallback(async () => {
    if (!accessToken) return;
    try {
      setIsLoading(true);
      setError(null);
      const effectiveBranchId = isSuperAdmin
        ? selectedBranchId
        : caller?.branchId || selectedBranchId;
      const res = await listUsers(
        {
          search: search || undefined,
          branchId: effectiveBranchId || undefined,
          role: selectedRole || undefined,
          limit: 100,
        },
        accessToken,
      );
      setUsers(res.data || []);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to load staff directory.";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [
    accessToken,
    search,
    selectedBranchId,
    selectedRole,
    isSuperAdmin,
    caller?.branchId,
  ]);

  useEffect(() => {
    if (isAuthenticated) {
      loadBranches();
      loadUsers();
    }
  }, [isAuthenticated, loadBranches, loadUsers]);

  // Toggle user active status
  const handleToggleStatus = async (user: UserDto) => {
    if (!accessToken) return;
    try {
      const nextStatus = !user.isActive;
      await updateUser(user.id, { isActive: nextStatus }, accessToken);
      toast.success(
        `User ${user.fullName} is now ${nextStatus ? "Active" : "Inactive"}`,
      );
      loadUsers();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to update user status.";
      toast.error(msg);
    }
  };

  // Determine if caller has permission to edit/reset the target user
  const canManageUser = (target: UserDto): boolean => {
    if (!caller) return false;
    if (isSuperAdmin) return true;
    if (caller.role === SYSTEM_ROLES.BRANCH_ADMIN) {
      // Cannot manage admins
      if (
        target.role === SYSTEM_ROLES.SUPER_ADMIN ||
        target.role === SYSTEM_ROLES.BRANCH_ADMIN
      ) {
        return false;
      }
      // Must be same branch
      return target.branchId === caller.branchId;
    }
    return false;
  };

  // Aggregate stats
  const totalStaff = users.length;
  const adminCount = users.filter(
    (u) => u.role === SYSTEM_ROLES.BRANCH_ADMIN,
  ).length;
  const salesCount = users.filter((u) => u.role === SYSTEM_ROLES.SALES).length;
  const driverCount = users.filter(
    (u) => u.role === SYSTEM_ROLES.DRIVER,
  ).length;
  const cashierCount = users.filter(
    (u) => u.role === SYSTEM_ROLES.CASHIER || u.role === SYSTEM_ROLES.FINANCE,
  ).length;

  return (
    <ProtectedRoute
      allowedRoles={[SYSTEM_ROLES.SUPER_ADMIN, SYSTEM_ROLES.BRANCH_ADMIN]}
    >
      <AppShell
        title={
          isSuperAdmin
            ? "Staff & Personnel Management"
            : "Depot Staff Directory"
        }
        subtitle={
          isSuperAdmin
            ? "Role-based access control (RBAC) across Bale Robe, Ginir, and regional branch depots"
            : "Manage salespersons, route drivers, and cashier personnel for this branch"
        }
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                loadBranches();
                loadUsers();
                toast.info("Staff directory refreshed");
              }}
              title="Refresh Directory"
              className="p-2 rounded-xl text-slate-400 hover:text-slate-200 bg-slate-800 border border-slate-700 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
            </button>

            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setIsCreateBranchOpen(true)}
                className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-blue-200 bg-blue-950/60 hover:bg-blue-900/60 border border-blue-800/60 rounded-xl transition-colors shadow-sm"
              >
                <Building className="w-3.5 h-3.5" />
                <span>Add Branch Depot</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsCreateUserOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl shadow-md shadow-emerald-950/40 transition-all duration-150"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add Staff Member</span>
            </button>
          </div>
        }
      >
        <div className="w-full space-y-6">
          {/* KPI Cards Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            <div className="bg-slate-900/60 border border-slate-800 p-3.5 rounded-xl backdrop-blur-md">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400 font-medium">
                  Total Staff
                </span>
                <Users className="w-4 h-4 text-slate-500" />
              </div>
              <div className="text-xl font-bold text-slate-100 mt-1">
                {totalStaff}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                All depot personnel
              </div>
            </div>

            <div className="bg-slate-900/60 border border-slate-800 p-3.5 rounded-xl backdrop-blur-md">
              <div className="flex items-center justify-between">
                <span className="text-xs text-blue-400 font-medium">
                  Depot Admins
                </span>
                <Building className="w-4 h-4 text-blue-400" />
              </div>
              <div className="text-xl font-bold text-blue-300 mt-1">
                {adminCount}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Branch supervisors
              </div>
            </div>

            <div className="bg-slate-900/60 border border-slate-800 p-3.5 rounded-xl backdrop-blur-md">
              <div className="flex items-center justify-between">
                <span className="text-xs text-emerald-400 font-medium">
                  Salespersons
                </span>
                <Briefcase className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-xl font-bold text-emerald-300 mt-1">
                {salesCount}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Warehouse sales
              </div>
            </div>

            <div className="bg-slate-900/60 border border-slate-800 p-3.5 rounded-xl backdrop-blur-md">
              <div className="flex items-center justify-between">
                <span className="text-xs text-amber-400 font-medium">
                  Route Drivers
                </span>
                <Truck className="w-4 h-4 text-amber-400" />
              </div>
              <div className="text-xl font-bold text-amber-300 mt-1">
                {driverCount}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Mobile distribution
              </div>
            </div>

            <div className="bg-slate-900/60 border border-slate-800 p-3.5 rounded-xl backdrop-blur-md col-span-2 sm:col-span-1">
              <div className="flex items-center justify-between">
                <span className="text-xs text-cyan-400 font-medium">
                  Cashier & Accountant
                </span>
                <DollarSign className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="text-xl font-bold text-cyan-300 mt-1">
                {cashierCount}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Finance & treasury desk
              </div>
            </div>
          </div>

          {/* Error Alert */}
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-950/50 border border-rose-800/50 flex items-center gap-2.5 text-xs text-rose-300">
              <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Main Staff Directory Table */}
          <UserTable
            users={users}
            branches={branches}
            isLoading={isLoading}
            search={search}
            onSearchChange={setSearch}
            selectedBranchId={selectedBranchId}
            onBranchChange={setSelectedBranchId}
            selectedRole={selectedRole}
            onRoleChange={setSelectedRole}
            onEditUser={(u) => setEditingUser(u)}
            onResetPassword={(u) => setResettingUser(u)}
            onToggleStatus={handleToggleStatus}
            canManageUser={canManageUser}
            isSuperAdmin={isSuperAdmin}
          />

          {/* Modals */}
          <CreateUserModal
            isOpen={isCreateUserOpen}
            onClose={() => setIsCreateUserOpen(false)}
            onSuccess={() => {
              loadUsers();
              toast.success("Staff user account created successfully");
            }}
            branches={branches}
          />

          <EditUserModal
            isOpen={!!editingUser}
            onClose={() => setEditingUser(null)}
            onSuccess={() => {
              loadUsers();
              toast.success("User account updated successfully");
            }}
            user={editingUser}
            branches={branches}
          />

          <ResetPasswordModal
            isOpen={!!resettingUser}
            onClose={() => setResettingUser(null)}
            onSuccess={() => {
              loadUsers();
              toast.success("User credentials updated successfully");
            }}
            user={resettingUser}
          />

          <CreateBranchModal
            isOpen={isCreateBranchOpen}
            onClose={() => setIsCreateBranchOpen(false)}
            onSuccess={() => {
              loadBranches();
              loadUsers();
              toast.success("Regional depot created successfully");
            }}
          />
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
