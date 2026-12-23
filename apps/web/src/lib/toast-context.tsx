"use client";

import React, { createContext, useContext, useState, useCallback } from "react";
import {
  CheckCircle2,
  AlertCircle,
  Info,
  AlertTriangle,
  X,
} from "lucide-react";

export type ToastType = "success" | "error" | "info" | "warning";

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
  duration: number;
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastType, duration?: number) => void;
  success: (message: string, duration?: number) => void;
  error: (message: string, duration?: number) => void;
  info: (message: string, duration?: number) => void;
  warning: (message: string, duration?: number) => void;
  removeToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastType = "success", duration: number = 4000) => {
      const id = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      const newToast: ToastItem = { id, message, type, duration };

      setToasts((prev) => [...prev, newToast]);

      if (duration > 0) {
        setTimeout(() => {
          removeToast(id);
        }, duration);
      }
    },
    [removeToast],
  );

  const success = useCallback(
    (msg: string, dur?: number) => showToast(msg, "success", dur),
    [showToast],
  );
  const error = useCallback(
    (msg: string, dur?: number) => showToast(msg, "error", dur),
    [showToast],
  );
  const info = useCallback(
    (msg: string, dur?: number) => showToast(msg, "info", dur),
    [showToast],
  );
  const warning = useCallback(
    (msg: string, dur?: number) => showToast(msg, "warning", dur),
    [showToast],
  );

  return (
    <ToastContext.Provider
      value={{ showToast, success, error, info, warning, removeToast }}
    >
      {children}

      {/* Floating Modern Toast Stack Container - High z-index to overlay all modals and drawers */}
      <div
        style={{ zIndex: 999999 }}
        className="fixed top-5 right-5 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none"
      >
        {toasts.map((t) => {
          const isSuccess = t.type === "success";
          const isError = t.type === "error";
          const isWarning = t.type === "warning";

          const borderClass = isSuccess
            ? "border-emerald-500 shadow-emerald-950/70"
            : isError
              ? "border-rose-500 shadow-rose-950/70"
              : isWarning
                ? "border-amber-500 shadow-amber-950/70"
                : "border-cyan-500 shadow-cyan-950/70";

          const textClass = isSuccess
            ? "text-emerald-100"
            : isError
              ? "text-rose-100"
              : isWarning
                ? "text-amber-100"
                : "text-cyan-100";

          const IconComponent = isSuccess
            ? CheckCircle2
            : isError
              ? AlertCircle
              : isWarning
                ? AlertTriangle
                : Info;

          const iconColor = isSuccess
            ? "text-emerald-400"
            : isError
              ? "text-rose-400"
              : isWarning
                ? "text-amber-400"
                : "text-cyan-400";

          return (
            <div
              key={t.id}
              role="alert"
              className={`pointer-events-auto flex items-start gap-3 p-4 rounded-2xl border-2 bg-slate-900 shadow-2xl transition-all duration-300 transform translate-y-0 opacity-100 animate-in fade-in slide-in-from-top-3 ${borderClass} ${textClass}`}
            >
              <IconComponent
                className={`w-5 h-5 shrink-0 mt-0.5 ${iconColor}`}
              />
              <div className="flex-1 text-xs font-bold leading-relaxed">
                {t.message}
              </div>
              <button
                type="button"
                onClick={() => removeToast(t.id)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}
