"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoginRequestSchema, LoginRequest } from "@occd/contracts";
import { useAuth, getRoleRedirectPath } from "@/lib/auth-context";
import {
  ShieldCheck,
  Lock,
  User,
  AlertCircle,
  Loader2,
  Eye,
  EyeOff,
  Sparkles,
  Building,
  Landmark,
  Truck,
  Receipt,
} from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, user, isLoading: isAuthLoading } = useAuth();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [showForgotHelp, setShowForgotHelp] = useState<boolean>(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginRequest>({
    resolver: zodResolver(LoginRequestSchema),
    defaultValues: {
      identifier: "",
      password: "",
    },
  });

  // If already logged in, redirect to respective role dashboard
  useEffect(() => {
    if (!isAuthLoading && isAuthenticated && user) {
      router.replace(getRoleRedirectPath(user.role));
    }
  }, [isAuthLoading, isAuthenticated, user, router]);

  const onSubmit = async (data: LoginRequest) => {
    setErrorMessage(null);
    try {
      const cleanIdentifier = data.identifier.trim();
      const cleanPassword = data.password.trim();
      const authenticatedUser = await login(cleanIdentifier, cleanPassword);
      const targetPath = getRoleRedirectPath(authenticatedUser.role);
      router.push(targetPath);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Authentication failed. Please check your credentials.";
      setErrorMessage(message);
    }
  };

  const handleQuickLogin = (identifier: string, pass: string) => {
    setErrorMessage(null);
    setValue("identifier", identifier, { shouldValidate: true });
    setValue("password", pass, { shouldValidate: true });
    handleSubmit(() => onSubmit({ identifier, password: pass }))();
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-4 sm:p-6 text-slate-100">
      <div className="max-w-md w-full space-y-7 bg-slate-900/90 backdrop-blur-2xl border border-slate-800/80 p-8 sm:p-10 rounded-3xl shadow-2xl relative overflow-hidden">
        {/* Subtle decorative glow */}
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-red-600/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-red-800/15 rounded-full blur-3xl pointer-events-none" />

        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-tr from-red-600 to-red-500 shadow-lg shadow-red-900/40 text-white mb-1">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white">
            Mustefa Usman OCCD
          </h1>
          <p className="text-xs uppercase tracking-widest text-slate-400 font-semibold">
            Beverage Distribution & Operations Portal
          </p>
        </div>

        {/* 1-Click Quick Demo Sign-In Selector */}
        <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-3.5 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
            <span className="flex items-center gap-1 text-slate-300">
              <Sparkles className="w-3 h-3 text-red-400" /> Quick 1-Click Demo
              Login
            </span>
            <span className="text-[10px] text-slate-500">
              Auto-authenticates
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleQuickLogin("superadmin", "SuperAdmin123!")}
              className="flex items-center gap-2 p-2 rounded-xl bg-slate-800/80 hover:bg-red-600/20 hover:border-red-500/50 border border-slate-700/60 text-left transition group"
            >
              <ShieldCheck className="w-4 h-4 text-red-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white group-hover:text-red-300 truncate">
                  Super Admin
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  Enterprise Scope
                </div>
              </div>
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleQuickLogin("robe_admin", "RobeAdmin123!")}
              className="flex items-center gap-2 p-2 rounded-xl bg-slate-800/80 hover:bg-amber-600/20 hover:border-amber-500/50 border border-slate-700/60 text-left transition group"
            >
              <Building className="w-4 h-4 text-amber-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white group-hover:text-amber-300 truncate">
                  Depot Manager
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  Bale Robe Admin
                </div>
              </div>
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleQuickLogin("sales_abebe", "SalesPass123!")}
              className="flex items-center gap-2 p-2 rounded-xl bg-slate-800/80 hover:bg-orange-600/20 hover:border-orange-500/50 border border-slate-700/60 text-left transition group"
            >
              <Receipt className="w-4 h-4 text-orange-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white group-hover:text-orange-300 truncate">
                  Counter Sales
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  Walk-in POS Specialist
                </div>
              </div>
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() =>
                handleQuickLogin("driver_bekele", "DriverPass123!")
              }
              className="flex items-center gap-2 p-2 rounded-xl bg-slate-800/80 hover:bg-cyan-600/20 hover:border-cyan-500/50 border border-slate-700/60 text-left transition group"
            >
              <Truck className="w-4 h-4 text-cyan-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white group-hover:text-cyan-300 truncate">
                  Route Driver
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  Mobile Truck POS
                </div>
              </div>
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() =>
                handleQuickLogin("cashier_tigist", "CashierPass123!")
              }
              className="flex items-center gap-2 p-2 rounded-xl bg-slate-800/80 hover:bg-emerald-600/20 hover:border-emerald-500/50 border border-slate-700/60 text-left transition group col-span-2 sm:col-span-1"
            >
              <Landmark className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white group-hover:text-emerald-300 truncate">
                  Cashier Tigist
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  Cashier Verification Desk
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Error Alert Banner */}
        {errorMessage && (
          <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-2.5 text-red-400 text-xs transition-all">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{errorMessage}</span>
          </div>
        )}

        {/* Manual Login Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Identifier (Username / Email) */}
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Username or Email
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <User className="w-4 h-4" />
              </div>
              <input
                type="text"
                autoComplete="username"
                disabled={isSubmitting}
                {...register("identifier")}
                onChange={() => errorMessage && setErrorMessage(null)}
                placeholder="e.g. superadmin, robe_admin"
                className="w-full pl-10 pr-4 py-2.5 bg-slate-950/70 border border-slate-700/80 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition"
              />
            </div>
            {errors.identifier && (
              <p className="text-xs text-red-400 mt-1">
                {errors.identifier.message}
              </p>
            )}
          </div>

          {/* Password */}
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Password
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Lock className="w-4 h-4" />
              </div>
              <input
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                disabled={isSubmitting}
                {...register("password")}
                onChange={() => errorMessage && setErrorMessage(null)}
                placeholder="Enter password"
                className="w-full pl-10 pr-11 py-2.5 bg-slate-950/70 border border-slate-700/80 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-200 transition"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
            {errors.password && (
              <p className="text-xs text-red-400 mt-1">
                {errors.password.message}
              </p>
            )}
            <div className="flex items-center justify-end pt-1">
              <button
                type="button"
                onClick={() => setShowForgotHelp(true)}
                className="text-[11px] text-amber-400 hover:text-amber-300 font-semibold hover:underline cursor-pointer"
              >
                Forgot Password?
              </button>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 active:scale-[0.99] text-white text-sm font-bold tracking-wide shadow-lg shadow-red-900/30 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:pointer-events-none"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Authenticating...</span>
              </>
            ) : (
              <span>Sign In to OCCD Portal</span>
            )}
          </button>
        </form>

        {/* Credentials Cheatsheet */}
        <div className="bg-slate-950/40 border border-slate-800/80 rounded-2xl p-3 text-[11px] space-y-2">
          <div className="text-slate-400 font-semibold flex items-center justify-between">
            <span>Official Demo Credentials</span>
            <span className="text-[10px] text-slate-500">Bale Robe Depot</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 font-mono text-[10px]">
            <div className="bg-slate-900/80 p-1.5 rounded-lg border border-slate-800">
              <span className="text-orange-400 font-bold block">
                Counter Sales:
              </span>
              <span className="text-slate-300">sales_abebe</span> •{" "}
              <span className="text-slate-400">SalesPass123!</span>
            </div>
            <div className="bg-slate-900/80 p-1.5 rounded-lg border border-slate-800">
              <span className="text-amber-400 font-bold block">
                Depot Manager:
              </span>
              <span className="text-slate-300">robe_admin</span> •{" "}
              <span className="text-slate-400">RobeAdmin123!</span>
            </div>
            <div className="bg-slate-900/80 p-1.5 rounded-lg border border-slate-800">
              <span className="text-cyan-400 font-bold block">
                Route Driver:
              </span>
              <span className="text-slate-300">driver_bekele</span> •{" "}
              <span className="text-slate-400">DriverPass123!</span>
            </div>
            <div className="bg-slate-900/80 p-1.5 rounded-lg border border-slate-800">
              <span className="text-emerald-400 font-bold block">
                Cashier & Accountant:
              </span>
              <span className="text-slate-300">cashier_tigist</span> •{" "}
              <span className="text-slate-400">CashierPass123!</span>
            </div>
          </div>
        </div>

        {/* Security Notice */}
        <div className="pt-2 border-t border-slate-800/80 text-center">
          <p className="text-[11px] text-slate-500">
            Authorized personnel only. Multi-branch isolated session active.
          </p>
        </div>
      </div>

      {/* Forgot Password Assistance Dialog */}
      {showForgotHelp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="relative w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-7 shadow-2xl space-y-5 text-white">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-800">
              <div className="p-2.5 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">
                  Forgot Password Assistance
                </h3>
                <p className="text-[11px] text-slate-400">
                  Self-service temporary reset workflow
                </p>
              </div>
            </div>

            <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
              <p>
                To maintain regional depot data security, passwords cannot be
                reset via insecure email links.
              </p>
              <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 space-y-1.5 text-[11px]">
                <strong className="text-amber-400 block font-semibold">
                  How to reset your password:
                </strong>
                <ol className="list-decimal pl-4 space-y-1 text-slate-300">
                  <li>
                    Contact your <strong>Depot Administrator</strong> or{" "}
                    <strong>Super Admin</strong>.
                  </li>
                  <li>
                    They will generate an instant{" "}
                    <strong>Temporary Password</strong> for your account.
                  </li>
                  <li>Sign in with your temporary password.</li>
                  <li>
                    You will be immediately prompted to set your new personal
                    permanent password.
                  </li>
                </ol>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowForgotHelp(false)}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition cursor-pointer border border-slate-700"
            >
              Understood
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
