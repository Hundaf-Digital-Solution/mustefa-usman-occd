"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-context";
import { SYSTEM_ROLES } from "@occd/config";
import { ForcePasswordChangeModal } from "@/components/auth/ForcePasswordChangeModal";
import {
  ShieldCheck,
  LayoutDashboard,
  Package,
  Warehouse,
  Receipt,
  Truck,
  Users,
  Landmark,
  LogOut,
  Menu,
  X,
  Building,
  Sparkles,
  Sun,
  Moon,
  UserCheck,
  Store,
  Boxes,
  BarChart3,
  Zap,
} from "lucide-react";
import {
  type StockHandoverItem,
  getPendingStaffTopUpRequests,
} from "@/lib/stock-handover";
import { AdminTopUpAssignModal } from "@/components/admin/AdminTopUpAssignModal";

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
  visible?: boolean;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

interface AppShellProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export function AppShell({
  children,
  title,
  subtitle,
  actions,
}: AppShellProps) {
  const { user, branch, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const role = user?.role;
  const isSuperAdmin = role === SYSTEM_ROLES.SUPER_ADMIN;
  const isBranchAdmin = role === SYSTEM_ROLES.BRANCH_ADMIN;
  const isSales = role === SYSTEM_ROLES.SALES;
  const isDriver = role === SYSTEM_ROLES.DRIVER;
  const isCashier = role === SYSTEM_ROLES.CASHIER;
  const isFinance = role === SYSTEM_ROLES.FINANCE;

  // Mid-Day Top-Up Requests Tracking for Depot Admin
  const [pendingTopUps, setPendingTopUps] = useState<StockHandoverItem[]>([]);
  const [selectedTopUp, setSelectedTopUp] = useState<StockHandoverItem | null>(
    null,
  );

  const loadPendingTopUps = React.useCallback(() => {
    if (isSuperAdmin || isBranchAdmin) {
      const bId =
        (isSuperAdmin ? undefined : branch?.id || user?.branchId) || undefined;
      const list = getPendingStaffTopUpRequests(bId);
      setPendingTopUps(list);
    }
  }, [isSuperAdmin, isBranchAdmin, branch?.id, user?.branchId]);

  React.useEffect(() => {
    loadPendingTopUps();
  }, [loadPendingTopUps]);

  React.useEffect(() => {
    if (!isSuperAdmin && !isBranchAdmin) return;
    const handleSync = () => {
      loadPendingTopUps();
    };
    window.addEventListener("storage", handleSync);
    window.addEventListener("occd_stock_handover_updated", handleSync);
    window.addEventListener("occd_topup_requested", handleSync);

    const interval = setInterval(loadPendingTopUps, 4000);

    return () => {
      window.removeEventListener("storage", handleSync);
      window.removeEventListener("occd_stock_handover_updated", handleSync);
      window.removeEventListener("occd_topup_requested", handleSync);
      clearInterval(interval);
    };
  }, [isSuperAdmin, isBranchAdmin, loadPendingTopUps]);

  // Determine base dashboard path
  const dashboardPath = isSuperAdmin
    ? "/admin"
    : isBranchAdmin
      ? "/branch"
      : isSales
        ? "/branch/sales"
        : isCashier
          ? "/branch/cashier"
          : isFinance
            ? "/finance"
            : "/driver";

  const navigationGroups: NavGroup[] = [
    {
      title: "Daily Operations",
      items: [
        {
          name: isDriver
            ? "Driver Route Console"
            : isSales
              ? "Counter POS Hub"
              : isCashier
                ? "Cashier Desk"
                : isFinance
                  ? "Finance & Accounts"
                  : isSuperAdmin
                    ? "Enterprise Overview"
                    : "Depot Overview",
          href: dashboardPath,
          icon: isSales
            ? Store
            : isDriver
              ? Truck
              : isCashier
                ? ShieldCheck
                : isFinance
                  ? Landmark
                  : LayoutDashboard,
          active:
            pathname === dashboardPath ||
            (isSuperAdmin && pathname === "/admin") ||
            (isBranchAdmin && pathname === "/branch"),
          visible: true,
        },
        {
          name: isSuperAdmin ? "Dispatch & Staging" : "Daily Stock & Dispatch",
          href: isSuperAdmin ? "/admin/dispatch" : "/branch/dispatch",
          icon: Boxes,
          active: pathname.includes("/dispatch"),
          visible: isSuperAdmin || isBranchAdmin,
        },
        {
          name: isSuperAdmin
            ? "Fleet & Vehicle Registry"
            : "Daily Fleet Staging",
          href: isSuperAdmin ? "/admin/fleet" : "/branch/fleet",
          icon: Truck,
          active: pathname.includes("/fleet"),
          visible: isSuperAdmin || isBranchAdmin,
        },
        {
          name: "Cashier Oversight Desk",
          href: "/branch/cashier",
          icon: ShieldCheck,
          active: pathname.startsWith("/branch/cashier"),
          visible: isSuperAdmin || isBranchAdmin,
        },
      ],
    },
    {
      title: "Inventory & Commerce",
      items: [
        {
          name: isSuperAdmin ? "Warehouse Balances" : "Warehouse Stock",
          href: isSuperAdmin ? "/admin/inventory" : "/branch/inventory",
          icon: Warehouse,
          active: pathname.includes("/inventory"),
          visible: isSuperAdmin || isBranchAdmin || isFinance,
        },
        {
          name: "Master Products",
          href: "/admin/products",
          icon: Package,
          active: pathname.startsWith("/admin/products"),
          visible: isSuperAdmin,
        },
        {
          name: isSuperAdmin
            ? "Commercial Invoices"
            : isBranchAdmin
              ? "Sales & Invoices Ledger"
              : isCashier
                ? "Sales & Invoices"
                : "Sales Invoices",
          href: "/branch/invoices",
          icon: Receipt,
          active: pathname.startsWith("/branch/invoices"),
          visible:
            isSuperAdmin || isBranchAdmin || isFinance || isCashier || isSales,
        },
        {
          name: isDriver
            ? "Route Performance Report"
            : isSales
              ? "Sales Performance Report"
              : isCashier
                ? "Cashier Clearance Report"
                : isSuperAdmin
                  ? "Enterprise Reports & Graphs"
                  : "Depot Reports & Graphs",
          href: "/branch/reports",
          icon: BarChart3,
          active:
            pathname.startsWith("/branch/reports") ||
            pathname.startsWith("/admin/reports") ||
            pathname === "/reports",
          visible: true,
        },
      ],
    },
    {
      title: "Administration",
      items: [
        {
          name: isDriver
            ? "Route Customers"
            : isCashier
              ? "Customer Credit & Debt"
              : isSuperAdmin
                ? "Enterprise Retailers"
                : "Customer Accounts",
          href: isSuperAdmin ? "/admin/customers" : "/branch/customers",
          icon: Users,
          active: pathname.includes("/customers"),
          visible: true,
        },
        {
          name: isSuperAdmin ? "Staff & Access Control" : "Depot Staff",
          href: "/admin/users",
          icon: UserCheck,
          active: pathname.startsWith("/admin/users"),
          visible: isSuperAdmin || isBranchAdmin,
        },
      ],
    },
  ];

  return (
    <div className="h-screen w-screen overflow-hidden bg-slate-950 text-slate-100 flex flex-col md:flex-row antialiased">
      <ForcePasswordChangeModal />
      {/* Mobile Top Navbar */}
      <div className="md:hidden flex items-center justify-between px-4 py-3 bg-slate-900 border-b border-slate-800 sticky top-0 z-40 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-red-600 flex items-center justify-center text-white font-bold shadow-md shadow-red-900/40">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-black tracking-tight text-white leading-tight">
              Mustefa Usman OCCD
            </div>
            <div className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
              Soft Drinks ERP
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={toggleTheme}
            className="p-2 rounded-xl bg-slate-800 text-amber-400 hover:text-amber-300"
            title="Toggle theme"
          >
            {theme === "dark" ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Moon className="w-4 h-4 text-indigo-400" />
            )}
          </button>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>

      {/* Persistent Left Sidebar - FIXED and pinned, never scrolling away */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 h-full bg-slate-900/95 backdrop-blur-xl border-r border-slate-800/80 flex flex-col shrink-0 transition-transform duration-300 md:static md:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand Header */}
        <div className="p-5 border-b border-slate-800/80 flex items-center gap-3 shrink-0">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-red-600 to-red-500 flex items-center justify-center text-white font-black shadow-lg shadow-red-900/40 shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-black tracking-tight text-white truncate">
              Mustefa Usman OCCD
            </div>
            <div className="text-[10px] text-red-400 font-bold uppercase tracking-wider flex items-center gap-1">
              <Sparkles className="w-2.5 h-2.5" />
              {isSuperAdmin ? "Super Admin Command" : "Distribution ERP"}
            </div>
          </div>
        </div>

        {/* Navigation List - Only the navigation items scroll if height is constrained */}
        <nav className="flex-1 p-4 space-y-6 overflow-y-auto custom-scrollbar">
          {navigationGroups.map((group) => {
            const visibleItems = group.items.filter(
              (item) => item.visible !== false,
            );
            if (visibleItems.length === 0) return null;

            return (
              <div key={group.title || "group"} className="space-y-1">
                {group.title && (
                  <div className="px-3 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                    {group.title}
                  </div>
                )}
                <div className="space-y-1">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.name}
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition group ${
                          item.active
                            ? "bg-red-600 text-white shadow-md shadow-red-900/30"
                            : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/70"
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 transition ${
                            item.active
                              ? "text-white"
                              : "text-slate-400 group-hover:text-red-400"
                          }`}
                        />
                        <span className="truncate">{item.name}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* User Profile & Branch Pill */}
        <div className="p-4 border-t border-slate-800/80 bg-slate-950/90 space-y-3 shrink-0 relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-slate-800 flex items-center justify-center text-xs font-bold text-slate-300 shrink-0">
              {user?.fullName?.charAt(0) || "U"}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-white truncate">
                {user?.fullName || "Active User"}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-red-500/20 text-red-400 font-bold uppercase tracking-wider">
                  {user?.role?.replace("_", " ")}
                </span>
                <span className="text-[9px] text-slate-400 truncate">
                  {branch?.name || (isSuperAdmin ? "Cross-Branch" : "Assigned")}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => logout()}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold bg-slate-800/90 hover:bg-rose-600 hover:text-white text-slate-300 transition cursor-pointer border border-slate-700/50 hover:border-rose-500 active:scale-[0.98]"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Backdrop for mobile drawer */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden"
        />
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top Header Bar */}
        <header className="h-16 px-6 sm:px-8 border-b border-slate-800/80 bg-slate-900/60 backdrop-blur-md flex items-center justify-between shrink-0 gap-4 z-20">
          <div className="min-w-0 flex items-center gap-3">
            <div>
              <h1 className="text-base sm:text-lg font-black text-white tracking-tight leading-tight truncate">
                {title || "Operations Command Center"}
              </h1>
              {subtitle && (
                <p className="text-xs text-slate-400 leading-none mt-0.5 truncate hidden sm:block">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Pending Mid-Day Top-Up Notification Badge for Admin */}
            {(isSuperAdmin || isBranchAdmin) && pendingTopUps.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedTopUp(pendingTopUps[0])}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-400 text-xs font-bold transition cursor-pointer animate-pulse shrink-0"
                title="Review and dispatch pending staff mid-day top-up request"
              >
                <Zap className="w-3.5 h-3.5 fill-amber-400" />
                <span className="font-mono">
                  {pendingTopUps.length} Top-Up Request
                  {pendingTopUps.length > 1 ? "s" : ""}
                </span>
              </button>
            )}

            {/* Active Branch Scope Pill - Only shown when no action buttons crowd the header */}
            {!actions && (
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800/80 border border-slate-700/60 text-xs">
                <Building className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-slate-300 font-medium">Scope:</span>
                <span className="text-white font-bold">
                  {branch?.name ||
                    (isSuperAdmin
                      ? "All Distribution Depots"
                      : "Assigned Depot")}
                </span>
              </div>
            )}

            {actions && (
              <div className="flex items-center gap-2 shrink-0">{actions}</div>
            )}

            {/* Light / Dark Mode Switcher */}
            <button
              onClick={toggleTheme}
              title={
                theme === "dark"
                  ? "Switch to Light Mode"
                  : "Switch to Dark Mode"
              }
              className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 border border-slate-700/60 text-amber-400 hover:text-amber-300 transition shadow-sm"
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4 text-indigo-400" />
              )}
            </button>
          </div>
        </header>

        {/* Scrollable Page Canvas - ONLY page contents scroll vertically */}
        <main className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6 custom-scrollbar">
          {children}
        </main>

        {(isSuperAdmin || isBranchAdmin) && (
          <AdminTopUpAssignModal
            isOpen={Boolean(selectedTopUp)}
            onClose={() => setSelectedTopUp(null)}
            request={selectedTopUp}
            adminName={user?.fullName || user?.username || "Depot Admin"}
            onSuccess={() => {
              loadPendingTopUps();
            }}
          />
        )}
      </div>
    </div>
  );
}
