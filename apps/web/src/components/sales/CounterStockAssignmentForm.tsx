"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Store,
  Truck,
  Plus,
  Trash2,
  AlertCircle,
  CheckCircle2,
  PackagePlus,
  Boxes,
  Sunrise,
  ArrowLeft,
  Sparkles,
  Warehouse,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { isUuid } from "@/lib/utils";
import { type WarehouseBalanceDto } from "@occd/contracts";
import {
  createStockHandover,
  type StockHandoverItem,
} from "@/lib/stock-handover";
import { useToast } from "@/lib/toast-context";

export interface StockLineItem {
  variantId: string;
  productName: string;
  packagingType: string;
  crates: number;
  looseUnits: number;
  unitsPerCrate: number;
}

export interface CounterStockAssignmentFormProps {
  branchId: string;
  branchName: string;
  token: string | null;
  initialMode?: "MORNING_STAGING" | "MIDDAY_TOPUP";
  initialTarget?: "BRANCH_COUNTER" | "VEHICLE";
  backUrl?: string;
  onSuccess?: (handover: StockHandoverItem) => void;
}

export function CounterStockAssignmentForm({
  branchId,
  branchName,
  token,
  initialMode = "MORNING_STAGING",
  initialTarget = "BRANCH_COUNTER",
  backUrl,
  onSuccess,
}: CounterStockAssignmentFormProps) {
  const router = useRouter();
  const toast = useToast();

  const [mode, setMode] = useState<"MORNING_STAGING" | "MIDDAY_TOPUP">(
    initialMode,
  );
  const [targetChannel, setTargetChannel] = useState<
    "BRANCH_COUNTER" | "VEHICLE"
  >(initialTarget);

  // Recipient details
  const [salespersonId, setSalespersonId] = useState("");
  const [salespersonName, setSalespersonName] = useState("");
  const [stagingBay, setStagingBay] = useState(
    "Counter Staging Bay #1 (Main Retail Counter)",
  );

  const [driverId, setDriverId] = useState("");
  const [driverName, setDriverName] = useState("");
  const [vehiclePlate, setVehiclePlate] = useState("");

  // Branch staff & fleet
  const [branchSalesUsers, setBranchSalesUsers] = useState<
    { id: string; fullName: string; username: string }[]
  >([]);
  const [branchDrivers, setBranchDrivers] = useState<
    { id: string; fullName: string; username: string }[]
  >([]);
  const [branchVehicles, setBranchVehicles] = useState<
    {
      id: string;
      code: string;
      plateNumber: string;
      assignedDriverId?: string;
    }[]
  >([]);

  // Load real branch staff and fleet
  useEffect(() => {
    if (!isUuid(branchId) || !token) return;

    const loadStaffAndFleet = async () => {
      try {
        type UserItem = { id: string; fullName: string; username: string; role: string };
        type VehicleItem = { id: string; code: string; plateNumber: string; assignedDriverId?: string; assignedDriverName?: string };
        const [usersRes, vehiclesRes] = await Promise.all([
          fetchApi<{ data?: UserItem[] } | UserItem[]>(
            `/users?branchId=${branchId}&limit=100`,
            {},
            token,
          ),
          fetchApi<{ data?: VehicleItem[] } | VehicleItem[]>(
            `/fleet/vehicles?branchId=${branchId}&limit=50`,
            {},
            token,
          ),
        ]);

        const usersList = Array.isArray(usersRes)
          ? usersRes
          : usersRes?.data || [];
        const sales = usersList.filter((u) => u.role === "SALES");
        const drivers = usersList.filter((u) => u.role === "DRIVER");
        setBranchSalesUsers(sales);
        setBranchDrivers(drivers);

        if (sales.length > 0) {
          setSalespersonId(sales[0].id);
          setSalespersonName(sales[0].fullName || sales[0].username);
        } else {
          setSalespersonId("");
          setSalespersonName("No sales staff registered");
        }

        const vehList = Array.isArray(vehiclesRes)
          ? vehiclesRes
          : vehiclesRes?.data || [];
        setBranchVehicles(vehList);

        if (drivers.length > 0) {
          setDriverId(drivers[0].id);
          setDriverName(drivers[0].fullName || drivers[0].username);
          const matchedVeh =
            vehList.find(
              (v) =>
                v.assignedDriverId === drivers[0].id ||
                v.assignedDriverName ===
                  (drivers[0].fullName || drivers[0].username),
            ) || vehList[0];
          if (matchedVeh) {
            setVehiclePlate(`${matchedVeh.code} (${matchedVeh.plateNumber})`);
          } else {
            setVehiclePlate("Unassigned Vehicle");
          }
        } else {
          setDriverId("");
          setDriverName("No driver registered");
          if (vehList.length > 0) {
            setVehiclePlate(`${vehList[0].code} (${vehList[0].plateNumber})`);
          } else {
            setVehiclePlate("No fleet vehicles in branch");
          }
        }
      } catch (err) {
        console.error("Failed to load branch staff and fleet:", err);
      }
    };

    loadStaffAndFleet();
  }, [branchId, token]);

  // Warehouse balances
  const [warehouseBalances, setWarehouseBalances] = useState<
    WarehouseBalanceDto[]
  >([]);
  const [loadingBalances, setLoadingBalances] = useState(false);

  // Line items
  const [items, setItems] = useState<StockLineItem[]>([
    {
      variantId: "",
      productName: "",
      packagingType: "RGB",
      crates: 0,
      looseUnits: 0,
      unitsPerCrate: 24,
    },
  ]);

  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load warehouse stock balances
  useEffect(() => {
    if (!isUuid(branchId)) return;

    const loadBalances = async () => {
      setLoadingBalances(true);
      try {
        if (token) {
          const res = await fetchApi<
            { data: WarehouseBalanceDto[] } | WarehouseBalanceDto[]
          >(`/inventory/balances?branchId=${branchId}`, {}, token);
          const list = Array.isArray(res) ? res : res.data || [];
          if (list.length > 0) {
            setWarehouseBalances(list);
            return;
          }
        }
      } catch (err) {
        console.error(
          "Failed to load warehouse stock balances, using fallback:",
          err,
        );
      } finally {
        setLoadingBalances(false);
      }

      // Fallback sample catalog if empty or offline
      setWarehouseBalances([
        {
          id: "bal-01",
          branchId,
          variantId: "var-coke-300",
          productName: "Coca-Cola Regular 300ml RGB",
          packagingType: "RGB",
          unitsPerCrate: 24,
          quantityOnHand: 4800,
          availableQuantity: 4800,
          quantityReserved: 0,
          unitPrice: "35.00",
          updatedAt: new Date().toISOString(),
        },
        {
          id: "bal-02",
          branchId,
          variantId: "var-fanta-300",
          productName: "Fanta Orange 300ml RGB",
          packagingType: "RGB",
          unitsPerCrate: 24,
          quantityOnHand: 3600,
          availableQuantity: 3600,
          quantityReserved: 0,
          unitPrice: "35.00",
          updatedAt: new Date().toISOString(),
        },
        {
          id: "bal-03",
          branchId,
          variantId: "var-sprite-300",
          productName: "Sprite 300ml RGB",
          packagingType: "RGB",
          unitsPerCrate: 24,
          quantityOnHand: 2400,
          availableQuantity: 2400,
          quantityReserved: 0,
          unitPrice: "35.00",
          updatedAt: new Date().toISOString(),
        },
        {
          id: "bal-04",
          branchId,
          variantId: "var-coke-500-pet",
          productName: "Coca-Cola 500ml PET",
          packagingType: "PET",
          unitsPerCrate: 12,
          quantityOnHand: 1800,
          availableQuantity: 1800,
          quantityReserved: 0,
          unitPrice: "45.00",
          updatedAt: new Date().toISOString(),
        },
      ]);
    };

    loadBalances();
  }, [branchId, token]);

  // Set default initial items
  useEffect(() => {
    if (
      items.length === 1 &&
      !items[0].variantId &&
      warehouseBalances.length > 0
    ) {
      if (mode === "MORNING_STAGING") {
        setItems([
          {
            variantId: warehouseBalances[0]?.variantId || "",
            productName:
              warehouseBalances[0]?.productName ||
              "Coca-Cola Regular 300ml RGB",
            packagingType: warehouseBalances[0]?.packagingType || "RGB",
            crates: 75,
            looseUnits: 0,
            unitsPerCrate: warehouseBalances[0]?.unitsPerCrate || 24,
          },
          {
            variantId: warehouseBalances[1]?.variantId || "",
            productName:
              warehouseBalances[1]?.productName || "Fanta Orange 300ml RGB",
            packagingType: warehouseBalances[1]?.packagingType || "RGB",
            crates: 45,
            looseUnits: 0,
            unitsPerCrate: warehouseBalances[1]?.unitsPerCrate || 24,
          },
          {
            variantId: warehouseBalances[2]?.variantId || "",
            productName:
              warehouseBalances[2]?.productName || "Sprite 300ml RGB",
            packagingType: warehouseBalances[2]?.packagingType || "RGB",
            crates: 30,
            looseUnits: 0,
            unitsPerCrate: warehouseBalances[2]?.unitsPerCrate || 24,
          },
        ]);
      } else {
        setItems([
          {
            variantId: warehouseBalances[0]?.variantId || "",
            productName:
              warehouseBalances[0]?.productName ||
              "Coca-Cola Regular 300ml RGB",
            packagingType: warehouseBalances[0]?.packagingType || "RGB",
            crates: 25,
            looseUnits: 0,
            unitsPerCrate: warehouseBalances[0]?.unitsPerCrate || 24,
          },
          {
            variantId: warehouseBalances[1]?.variantId || "",
            productName:
              warehouseBalances[1]?.productName || "Fanta Orange 300ml RGB",
            packagingType: warehouseBalances[1]?.packagingType || "RGB",
            crates: 15,
            looseUnits: 0,
            unitsPerCrate: warehouseBalances[1]?.unitsPerCrate || 24,
          },
        ]);
      }
    }
  }, [warehouseBalances, mode, items]);

  const totalCrates = items.reduce(
    (sum, it) => sum + (Number(it.crates) || 0),
    0,
  );
  const totalUnits = items.reduce(
    (sum, it) =>
      sum +
      ((Number(it.crates) || 0) * (it.unitsPerCrate || 24) +
        (Number(it.looseUnits) || 0)),
    0,
  );

  const handleAddItem = () => {
    const defaultBal = warehouseBalances[0];
    setItems((prev) => [
      ...prev,
      {
        variantId: defaultBal?.variantId || "",
        productName: defaultBal?.productName || "Beverage Item",
        packagingType: defaultBal?.packagingType || "RGB",
        crates: 10,
        looseUnits: 0,
        unitsPerCrate: defaultBal?.unitsPerCrate || 24,
      },
    ]);
  };

  const handleRemoveItem = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleItemChange = (
    idx: number,
    field: keyof StockLineItem,
    val: string | number,
  ) => {
    setItems((prev) => {
      const copy = [...prev];
      if (field === "variantId") {
        const found = warehouseBalances.find((b) => b.variantId === val);
        copy[idx] = {
          ...copy[idx],
          variantId: String(val),
          productName: found?.productName || "Beverage Product",
          packagingType: found?.packagingType || "RGB",
          unitsPerCrate: found?.unitsPerCrate || 24,
        };
      } else {
        copy[idx] = {
          ...copy[idx],
          [field]: val,
        };
      }
      return copy;
    });
  };

  const applyVolumePreset = (presetTotal: number) => {
    if (warehouseBalances.length === 0) return;
    const b0 = warehouseBalances[0];
    const b1 = warehouseBalances[1] || b0;
    const b2 = warehouseBalances[2] || b0;

    const coke = Math.round(presetTotal * 0.5);
    const fanta = Math.round(presetTotal * 0.3);
    const sprite = Math.max(0, presetTotal - coke - fanta);

    setItems([
      {
        variantId: b0.variantId,
        productName: b0.productName || "Coca-Cola Regular 300ml RGB",
        packagingType: b0.packagingType || "RGB",
        crates: coke,
        looseUnits: 0,
        unitsPerCrate: b0.unitsPerCrate || 24,
      },
      {
        variantId: b1.variantId,
        productName: b1.productName || "Fanta Orange 300ml RGB",
        packagingType: b1.packagingType || "RGB",
        crates: fanta,
        looseUnits: 0,
        unitsPerCrate: b1.unitsPerCrate || 24,
      },
      {
        variantId: b2.variantId,
        productName: b2.productName || "Sprite 300ml RGB",
        packagingType: b2.packagingType || "RGB",
        crates: sprite,
        looseUnits: 0,
        unitsPerCrate: b2.unitsPerCrate || 24,
      },
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!branchId) {
      const msg = "Select an operational branch before dispatching stock.";
      setError(msg);
      toast.error(msg);
      return;
    }

    const validItems = items.filter(
      (it) => it.variantId && (it.crates > 0 || it.looseUnits > 0),
    );
    if (validItems.length === 0) {
      const msg =
        "Please add at least one product variant with valid crates or units.";
      setError(msg);
      toast.error(msg);
      return;
    }

    setSubmitting(true);
    try {
      const handoverType =
        mode === "MORNING_STAGING" ? "MORNING_LOAD" : "MIDDAY_TOPUP";
      const isCounter = targetChannel === "BRANCH_COUNTER";

      const created = createStockHandover({
        channel: targetChannel,
        recipientType: isCounter ? "SALES" : "DRIVER",
        recipientId: isCounter ? salespersonId : driverId,
        recipientName: isCounter ? salespersonName : driverName,
        branchId,
        branchName: branchName || "Bale Robe Regional Depot",
        type: handoverType,
        status: "PENDING_ACCEPTANCE",
        dispatchedBy: "Depot Storekeeper / Admin",
        totalCrates,
        totalUnits,
        notes:
          notes.trim() ||
          `${mode === "MORNING_STAGING" ? "Morning Staging" : "Mid-Day Top-Up"} for ${
            isCounter ? stagingBay : vehiclePlate
          }`,
        items: validItems.map((it) => ({
          productName: it.productName,
          packagingType: it.packagingType,
          crates: Number(it.crates) || 0,
          looseUnits: Number(it.looseUnits) || 0,
          totalUnits:
            (Number(it.crates) || 0) * (it.unitsPerCrate || 24) +
            (Number(it.looseUnits) || 0),
        })),
      });

      toast.success(
        `Dispatched ${totalCrates} crates across ${validItems.length} product varieties to ${
          isCounter ? salespersonName : driverName
        } (${created.handoverNumber}). Waiting for acceptance.`,
      );

      if (onSuccess) {
        onSuccess(created);
      } else if (backUrl) {
        router.push(backUrl);
      } else {
        router.back();
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to dispatch stock assignment";
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleBack = () => {
    if (backUrl) {
      router.push(backUrl);
    } else {
      router.back();
    }
  };

  return (
    <div className="w-full space-y-6 animate-in fade-in duration-200">
      {/* Top Navigation & Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={handleBack}
            className="p-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition border border-slate-700/80 cursor-pointer shadow-md group"
            title="Return to previous screen"
          >
            <ArrowLeft className="w-5 h-5 group-hover:-translate-x-0.5 transition-transform" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                <Warehouse className="w-3.5 h-3.5" />
                {branchName}
              </span>
              <span className="text-slate-600">•</span>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 uppercase tracking-wider">
                {mode === "MORNING_STAGING"
                  ? "Morning Staging"
                  : "Mid-Day Top-Up"}
              </span>
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider border ${
                  targetChannel === "BRANCH_COUNTER"
                    ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                    : "bg-indigo-500/10 text-indigo-400 border-indigo-500/20"
                }`}
              >
                {targetChannel === "BRANCH_COUNTER"
                  ? "Counter Retail Staging"
                  : "Route Delivery Truck"}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1 flex items-center gap-2.5">
              {targetChannel === "BRANCH_COUNTER" ? (
                <>
                  <Store className="w-6 h-6 text-amber-400" />
                  <span>
                    {mode === "MORNING_STAGING"
                      ? "Counter Sales Daily Stock Staging & Shift Opening"
                      : "Counter Sales Mid-Day Stock Top-Up & Adjustment"}
                  </span>
                </>
              ) : (
                <>
                  <Truck className="w-6 h-6 text-indigo-400" />
                  <span>
                    {mode === "MORNING_STAGING"
                      ? "Route Delivery Truck Daily Payload Assignment"
                      : "Route Delivery Truck Mid-Day Top-Up Allocation"}
                  </span>
                </>
              )}
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              {targetChannel === "BRANCH_COUNTER"
                ? "Allocate verified itemized beverage inventory from depot warehouse to counter retail staging."
                : `Allocate verified itemized beverage payload from depot warehouse into mobile delivery truck (${vehiclePlate}).`}
            </p>
          </div>
        </div>

        {/* Operational Mode Toggle */}
        <div className="flex items-center bg-slate-950 p-1 rounded-2xl border border-slate-800 self-start sm:self-center shrink-0">
          <button
            type="button"
            onClick={() => setMode("MORNING_STAGING")}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              mode === "MORNING_STAGING"
                ? "bg-amber-500 text-slate-950 shadow-md shadow-amber-950/30"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Sunrise className="w-3.5 h-3.5" />
            <span>Morning Staging</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("MIDDAY_TOPUP")}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              mode === "MIDDAY_TOPUP"
                ? "bg-amber-500 text-slate-950 shadow-md shadow-amber-950/30"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <PackagePlus className="w-3.5 h-3.5" />
            <span>Mid-Day Top-Up</span>
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center gap-3 text-sm font-semibold">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* 1. Target Operational Channel & Recipient Profile */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-5">
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
            <div>
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-300">
                1. Target Channel & Staff Assignment
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Designate whether stock is staged at the walk-in depot counter
                or loaded onto a route delivery truck
              </p>
            </div>

            {/* Target Channel Selector */}
            <div className="flex items-center bg-slate-950 p-1 rounded-2xl border border-slate-800">
              <button
                type="button"
                onClick={() => setTargetChannel("BRANCH_COUNTER")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  targetChannel === "BRANCH_COUNTER"
                    ? "bg-slate-800 text-amber-400 border border-amber-500/30"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Store className="w-3.5 h-3.5" />
                <span>Counter Staging</span>
              </button>
              <button
                type="button"
                onClick={() => setTargetChannel("VEHICLE")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  targetChannel === "VEHICLE"
                    ? "bg-slate-800 text-indigo-400 border border-indigo-500/30"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Truck className="w-3.5 h-3.5" />
                <span>Delivery Truck</span>
              </button>
            </div>
          </div>

          {targetChannel === "BRANCH_COUNTER" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                  Assigned Counter Salesperson
                </label>
                <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-2xl px-3.5 py-3 text-xs text-white font-semibold">
                  <Store className="w-4 h-4 text-amber-400 shrink-0" />
                  <select
                    value={salespersonId}
                    onChange={(e) => {
                      const sel = branchSalesUsers.find(
                        (u) => u.id === e.target.value,
                      );
                      setSalespersonId(e.target.value);
                      if (sel) {
                        setSalespersonName(sel.fullName || sel.username);
                      }
                    }}
                    className="bg-transparent w-full focus:outline-none cursor-pointer"
                  >
                    {branchSalesUsers.length === 0 ? (
                      <option
                        value=""
                        disabled
                        className="bg-slate-900 text-amber-400"
                      >
                        No sales staff registered for this branch
                      </option>
                    ) : (
                      branchSalesUsers.map((u) => (
                        <option
                          key={u.id}
                          value={u.id}
                          className="bg-slate-900 text-white"
                        >
                          {u.fullName || u.username} (@{u.username})
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                  Counter Staging Location / Bay
                </label>
                <input
                  type="text"
                  value={stagingBay}
                  onChange={(e) => setStagingBay(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-3.5 py-3 text-xs text-white font-medium focus:outline-none focus:border-amber-500"
                  placeholder="Counter Staging Bay #1"
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                  Assigned Route Truck Driver
                </label>
                <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-2xl px-3.5 py-3 text-xs text-white font-semibold">
                  <Truck className="w-4 h-4 text-indigo-400 shrink-0" />
                  <select
                    value={driverId}
                    onChange={(e) => {
                      const sel = branchDrivers.find(
                        (d) => d.id === e.target.value,
                      );
                      setDriverId(e.target.value);
                      if (sel) {
                        setDriverName(sel.fullName || sel.username);
                        const matched = branchVehicles.find(
                          (v) =>
                            v.assignedDriverId === sel.id ||
                            (v as { assignedDriverName?: string }).assignedDriverName ===
                              (sel.fullName || sel.username),
                        );
                        if (matched) {
                          setVehiclePlate(
                            `${matched.code} (${matched.plateNumber})`,
                          );
                        }
                      }
                    }}
                    className="bg-transparent w-full focus:outline-none cursor-pointer"
                  >
                    {branchDrivers.length === 0 ? (
                      <option
                        value=""
                        disabled
                        className="bg-slate-900 text-indigo-400"
                      >
                        No drivers registered for this branch
                      </option>
                    ) : (
                      branchDrivers.map((d) => (
                        <option
                          key={d.id}
                          value={d.id}
                          className="bg-slate-900 text-white"
                        >
                          {d.fullName || d.username} (@{d.username})
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                  Assigned Vehicle & Plate Number
                </label>
                {branchVehicles.length > 0 ? (
                  <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-2xl px-3.5 py-3 text-xs text-white font-semibold">
                    <Truck className="w-4 h-4 text-indigo-400 shrink-0" />
                    <select
                      value={vehiclePlate}
                      onChange={(e) => setVehiclePlate(e.target.value)}
                      className="bg-transparent w-full focus:outline-none cursor-pointer"
                    >
                      {branchVehicles.map((v) => (
                        <option
                          key={v.id}
                          value={`${v.code} (${v.plateNumber})`}
                          className="bg-slate-900 text-white"
                        >
                          {v.code} — {v.plateNumber}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <input
                    type="text"
                    value={vehiclePlate}
                    onChange={(e) => setVehiclePlate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-3.5 py-3 text-xs text-white font-medium focus:outline-none focus:border-indigo-500"
                    placeholder="e.g. TRK-01 (Plate 3-02919)"
                  />
                )}
              </div>
            </div>
          )}
        </div>

        {/* 2. Itemized Product Allocation Table & Presets */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
            <div>
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <Boxes className="w-4 h-4 text-amber-400" />
                2. Product Variants & Quantities
                {loadingBalances && (
                  <span className="text-xs text-amber-400 font-normal lowercase">
                    (fetching warehouse stock...)
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Specify itemized crates and loose units to be transferred from
                warehouse stock
              </p>
            </div>

            {/* Quick volume presets */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-amber-400" /> Presets:
              </span>
              {(targetChannel === "VEHICLE"
                ? [60, 120, 180, 240]
                : [50, 100, 150, 200]
              ).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => applyVolumePreset(preset)}
                  className="px-2.5 py-1 rounded-xl bg-slate-950 border border-slate-800 hover:border-amber-500/50 hover:text-amber-400 text-slate-300 text-xs font-mono font-bold transition cursor-pointer"
                >
                  +{preset} crt
                </button>
              ))}
              <button
                type="button"
                onClick={handleAddItem}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 text-xs font-bold transition border border-amber-500/30 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Product Line
              </button>
            </div>
          </div>

          {/* Table Header */}
          <div className="space-y-3">
            <div className="grid grid-cols-12 gap-3 text-[11px] font-bold uppercase tracking-wider text-slate-400 px-4">
              <div className="col-span-12 sm:col-span-6">
                Product Variant & Live Depot Availability
              </div>
              <div className="col-span-5 sm:col-span-3 text-center">
                Allocated Crates
              </div>
              <div className="col-span-5 sm:col-span-2 text-center">
                Loose Units (Bottles)
              </div>
              <div className="col-span-2 sm:col-span-1 text-right">Action</div>
            </div>

            {items.map((line, idx) => {
              const bal = warehouseBalances.find(
                (b) => b.variantId === line.variantId,
              );
              const availCrates = bal
                ? Math.floor(
                    (bal.availableQuantity || 0) / (bal.unitsPerCrate || 24),
                  )
                : 0;

              return (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-3 items-center bg-slate-950 p-4 rounded-2xl border border-slate-800/80 hover:border-slate-700 transition"
                >
                  {/* Variant Selector */}
                  <div className="col-span-12 sm:col-span-6">
                    <select
                      value={line.variantId}
                      onChange={(e) =>
                        handleItemChange(idx, "variantId", e.target.value)
                      }
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 text-xs font-semibold text-white focus:outline-none focus:border-amber-500 cursor-pointer"
                    >
                      <option value="" disabled>
                        Select product variant...
                      </option>
                      {warehouseBalances.map((b) => (
                        <option
                          key={b.variantId}
                          value={b.variantId}
                          className="bg-slate-900 text-white"
                        >
                          {b.productName} ({b.packagingType || "RGB"}) • Stock:{" "}
                          {Math.floor(
                            (b.availableQuantity || 0) /
                              (b.unitsPerCrate || 24),
                          )}{" "}
                          crt
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center gap-2 mt-1.5 px-1">
                      <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 font-mono font-semibold">
                        {line.packagingType} ({line.unitsPerCrate || 24}/crt)
                      </span>
                      <span className="text-[11px] text-emerald-400 font-mono font-medium">
                        Depot Stock: {availCrates} crates (
                        {bal?.availableQuantity || 0} units)
                      </span>
                    </div>
                  </div>

                  {/* Crates Input */}
                  <div className="col-span-5 sm:col-span-3">
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        value={line.crates || ""}
                        onChange={(e) =>
                          handleItemChange(
                            idx,
                            "crates",
                            Math.max(0, parseInt(e.target.value) || 0),
                          )
                        }
                        className="w-full text-center bg-slate-900 border border-slate-800 rounded-xl py-2.5 px-3 text-sm font-bold text-white focus:outline-none focus:border-amber-500 font-mono"
                        placeholder="0"
                      />
                      <span className="absolute right-3 top-3 text-[10px] text-slate-500 font-bold uppercase pointer-events-none">
                        crates
                      </span>
                    </div>
                  </div>

                  {/* Loose Units Input */}
                  <div className="col-span-5 sm:col-span-2">
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        value={line.looseUnits || ""}
                        onChange={(e) =>
                          handleItemChange(
                            idx,
                            "looseUnits",
                            Math.max(0, parseInt(e.target.value) || 0),
                          )
                        }
                        className="w-full text-center bg-slate-900 border border-slate-800 rounded-xl py-2.5 px-3 text-sm font-bold text-white focus:outline-none focus:border-amber-500 font-mono"
                        placeholder="0"
                      />
                      <span className="absolute right-3 top-3 text-[10px] text-slate-500 font-bold uppercase pointer-events-none">
                        btl
                      </span>
                    </div>
                  </div>

                  {/* Delete Button */}
                  <div className="col-span-2 sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(idx)}
                      disabled={items.length === 1}
                      className="p-2.5 rounded-xl text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition disabled:opacity-30 cursor-pointer"
                      title="Remove product line"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 3. Summary Tally Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-5 bg-slate-950 rounded-2xl border border-slate-800/80">
            <div>
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Total Staging Crates
              </div>
              <div className="text-2xl font-black text-amber-400 font-mono mt-1">
                {totalCrates} Crates
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Physical wooden/plastic crate units
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Total Units (Bottles / Cans)
              </div>
              <div className="text-2xl font-black text-white font-mono mt-1">
                {totalUnits} Units
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Individual unit consumption count
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Product Varieties
              </div>
              <div className="text-2xl font-black text-emerald-400 font-mono mt-1">
                {
                  items.filter(
                    (i) => i.variantId && (i.crates > 0 || i.looseUnits > 0),
                  ).length
                }{" "}
                Active SKUs
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Allocated variant lines
              </div>
            </div>
          </div>

          {/* Notes & Instructions */}
          <div>
            <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
              Dispatch Instructions & Security Notes
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Daily morning counter allocation. Check bottle seals and count intact crates before accepting."
              className="w-full bg-slate-950 border border-slate-800 rounded-2xl p-4 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-4 bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl">
          <button
            type="button"
            onClick={handleBack}
            className="px-5 py-3 rounded-2xl text-xs font-bold text-slate-400 hover:text-white bg-slate-950 border border-slate-800 transition cursor-pointer"
          >
            ← Return Without Dispatching
          </button>

          <button
            type="button"
            disabled={submitting || totalCrates <= 0}
            onClick={handleSubmit}
            className="flex items-center gap-2.5 px-8 py-3.5 rounded-2xl text-xs font-black bg-amber-500 hover:bg-amber-400 text-slate-950 transition shadow-lg shadow-amber-950/40 disabled:opacity-50 cursor-pointer active:scale-95"
          >
            {submitting ? (
              <span>Dispatching Stock Manifest...</span>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {mode === "MORNING_STAGING"
                    ? `Dispatch ${totalCrates} Crates to ${targetChannel === "BRANCH_COUNTER" ? "Counter" : "Driver"}`
                    : `Issue +${totalCrates} Crates Top-Up`}
                </span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
