"use client";

import React, { useState } from "react";
import {
  User,
  Phone,
  MapPin,
  DollarSign,
  Wine,
  AlertTriangle,
  X,
  Edit2,
} from "lucide-react";
import { type CustomerDto } from "@occd/contracts";
import {
  getCustomerBottleDebt,
  setCustomerBottleDebt,
} from "@/lib/customer-bottle-debt";
import { useToast } from "@/lib/toast-context";

interface CustomerDetailDrawerProps {
  customer: CustomerDto;
  onClose: () => void;
  onRecordPayment: (customer: CustomerDto) => void;
  onEdit?: (customer: CustomerDto) => void;
  onBottleDebtUpdated?: () => void;
}

export function CustomerDetailDrawer({
  customer,
  onClose,
  onRecordPayment,
  onEdit,
  onBottleDebtUpdated,
}: CustomerDetailDrawerProps) {
  const toast = useToast();
  const [bottleDebt, setBottleDebt] = useState<number>(
    getCustomerBottleDebt(customer.id),
  );
  const [isEditingBottles, setIsEditingBottles] = useState(false);
  const [bottleInput, setBottleInput] = useState(String(bottleDebt));

  const debtLimit = parseFloat(customer.creditLimit || "0");
  const currentDebt = parseFloat(customer.currentCreditBalance || "0");
  const remainingRoom = Math.max(0, debtLimit - currentDebt);
  const isOverLimit = currentDebt > debtLimit && debtLimit > 0;

  const handleSaveBottleDebt = () => {
    const val = Math.max(0, parseInt(bottleInput) || 0);
    setCustomerBottleDebt(customer.id, val);
    setBottleDebt(val);
    setIsEditingBottles(false);
    toast.success(`Updated bottle debt for ${customer.name} to ${val} crates.`);
    onBottleDebtUpdated?.();
  };

  return (
    <div className="bg-slate-900 border border-slate-700/80 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 text-white animate-fadeIn">
      {/* 1. Header */}
      <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center font-black text-lg">
            <User className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-bold text-slate-400">
                Customer Profile • {customer.branchName || "Regional Depot"}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                Active Retailer
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white mt-0.5">
              {customer.name}
            </h2>
            {customer.businessName && (
              <div className="text-sm font-semibold text-slate-300">
                {customer.businessName}
              </div>
            )}
          </div>
        </div>

        <button
          onClick={onClose}
          className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 2. Contact & Address Info */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-2 text-xs">
          <div className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 text-emerald-400" />
            <span>Contact Telephones</span>
          </div>
          <div className="font-mono text-sm text-white font-bold">
            {customer.phone}
          </div>
          {customer.alternatePhone && (
            <div className="font-mono text-xs text-slate-400">
              Alternate: {customer.alternatePhone}
            </div>
          )}
        </div>

        <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-2 text-xs">
          <div className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-amber-400" />
            <span>Physical Delivery Location</span>
          </div>
          <div className="text-sm text-white font-medium">
            {customer.address ||
              "Local retail district, Bale Robe / Ginir Zone"}
          </div>
          <div className="text-[10px] text-slate-500">
            Registered Depot: {customer.branchName || "Bale Robe Central Depot"}
          </div>
        </div>
      </div>

      {/* 3. Financial Debt Standing vs Debt Allowed */}
      <div className="bg-slate-950 p-5 rounded-2xl border border-slate-800 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
          <div className="flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-emerald-400" />
            <h3 className="text-sm font-black text-white">
              Financial Position & Shop Debt
            </h3>
          </div>
          <div>
            {isOverLimit ? (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" /> Exceeded Debt Limit
              </span>
            ) : currentDebt > 0 ? (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                Active Debt Balance
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                Zero Debt / Clean Standing
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs font-mono">
          <div className="bg-slate-900/80 p-3.5 rounded-xl border border-slate-800">
            <span className="text-slate-400 text-[10px] uppercase font-bold font-sans">
              Debt Allowed (Limit)
            </span>
            <div className="text-base font-black text-white mt-1">
              ETB {debtLimit.toFixed(2)}
            </div>
            <div className="text-[10px] text-slate-500 font-sans mt-0.5">
              Maximum debt permitted
            </div>
          </div>

          <div className="bg-slate-900/80 p-3.5 rounded-xl border border-slate-800">
            <span className="text-slate-400 text-[10px] uppercase font-bold font-sans">
              Shop Debt Currently Owed
            </span>
            <div className="text-base font-black text-amber-400 mt-1">
              ETB {currentDebt.toFixed(2)}
            </div>
            <div className="text-[10px] text-slate-500 font-sans mt-0.5">
              Total unpaid beverage balance
            </div>
          </div>

          <div className="bg-slate-900/80 p-3.5 rounded-xl border border-slate-800">
            <span className="text-slate-400 text-[10px] uppercase font-bold font-sans">
              Remaining Debt Room
            </span>
            <div
              className={`text-base font-black mt-1 ${remainingRoom > 0 ? "text-emerald-400" : "text-rose-400"}`}
            >
              ETB {remainingRoom.toFixed(2)}
            </div>
            <div className="text-[10px] text-slate-500 font-sans mt-0.5">
              Available before reaching limit
            </div>
          </div>
        </div>
      </div>

      {/* 4. Empty Bottles Owed Position */}
      <div className="bg-slate-950 p-5 rounded-2xl border border-slate-800 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
          <div className="flex items-center gap-2">
            <Wine className="w-5 h-5 text-amber-400" />
            <h3 className="text-sm font-black text-white">
              Returnable Glass Bottle (RGB) Debt Standing
            </h3>
          </div>
          <div className="text-xs font-mono text-amber-300">
            {bottleDebt} Crates Owed by Retailer
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-slate-900/80 p-4 rounded-xl border border-slate-800 text-xs">
          <div>
            <div className="font-bold text-white">
              Glass Crates Circulation Balance
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              These are unreturned empty glass crates held at this
              customer&apos;s shop.
            </p>
          </div>

          {isEditingBottles ? (
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="0"
                value={bottleInput}
                onChange={(e) => setBottleInput(e.target.value)}
                className="w-20 bg-slate-950 border border-amber-500 rounded-lg px-2.5 py-1 text-xs text-white font-mono font-bold"
              />
              <button
                onClick={handleSaveBottleDebt}
                className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-500 transition cursor-pointer"
              >
                Save
              </button>
              <button
                onClick={() => setIsEditingBottles(false)}
                className="px-2 py-1 rounded-lg bg-slate-800 text-slate-300 text-xs hover:bg-slate-700 transition cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <span className="text-base font-black font-mono text-amber-400">
                {bottleDebt} Empty Crates
              </span>
              <button
                onClick={() => {
                  setBottleInput(String(bottleDebt));
                  setIsEditingBottles(true);
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer"
              >
                Adjust Empties
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 5. Bottom Actions */}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
        <button
          onClick={() => onRecordPayment(customer)}
          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow-lg shadow-emerald-900/30 flex items-center gap-2 cursor-pointer"
        >
          <DollarSign className="w-4 h-4" />
          <span>Collect Cash / Pay Debt</span>
        </button>

        {onEdit && (
          <button
            onClick={() => onEdit(customer)}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition flex items-center gap-2 cursor-pointer"
          >
            <Edit2 className="w-4 h-4" />
            <span>Edit Account</span>
          </button>
        )}

        <button
          onClick={onClose}
          className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white text-xs font-bold transition cursor-pointer"
        >
          Close Drawer
        </button>
      </div>
    </div>
  );
}
