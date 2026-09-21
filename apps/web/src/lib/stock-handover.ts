export interface StockHandoverLineItem {
  variantId?: string;
  productName: string;
  packagingType?: string;
  crates: number;
  looseUnits: number;
  totalUnits: number;
}

export interface StockHandoverItem {
  id: string;
  handoverNumber: string;
  channel: "BRANCH_COUNTER" | "VEHICLE";
  recipientType: "SALES" | "DRIVER";
  recipientId: string;
  recipientName: string;
  vehiclePlate?: string;
  branchId: string;
  branchName: string;
  type: "MORNING_LOAD" | "MIDDAY_TOPUP";
  status: "PENDING_ACCEPTANCE" | "ACCEPTED" | "DISPUTED";
  dispatchedBy: string;
  dispatchedAt: string;
  acceptedAt?: string;
  acceptedBy?: string;
  disputeReason?: string;
  items: StockHandoverLineItem[];
  totalCrates: number;
  totalUnits: number;
  notes?: string;
}

const STORAGE_KEY = "occd_stock_handovers_v1";

const SEED_HANDOVERS: StockHandoverItem[] = [
  {
    id: "sh_init_robe_sales",
    handoverNumber: "SH-ROBE-2026-001",
    channel: "BRANCH_COUNTER",
    recipientType: "SALES",
    recipientId: "sales_abebe",
    recipientName: "Abebe Kebede",
    branchId: "branch_bale_robe",
    branchName: "Bale Robe Regional Depot",
    type: "MORNING_LOAD",
    status: "PENDING_ACCEPTANCE",
    dispatchedBy: "Admin Mustefa Usman",
    dispatchedAt: "08:00 AM",
    totalCrates: 150,
    totalUnits: 3600,
    notes: "Morning walk-in counter opening staging quota",
    items: [
      {
        productName: "Coca-Cola Regular 300ml RGB",
        packagingType: "RGB",
        crates: 75,
        looseUnits: 0,
        totalUnits: 1800,
      },
      {
        productName: "Fanta Orange 300ml RGB",
        packagingType: "RGB",
        crates: 45,
        looseUnits: 0,
        totalUnits: 1080,
      },
      {
        productName: "Sprite 300ml RGB",
        packagingType: "RGB",
        crates: 30,
        looseUnits: 0,
        totalUnits: 720,
      },
    ],
  },
  {
    id: "sh_init_robe_driver",
    handoverNumber: "SH-ROBE-2026-002",
    channel: "VEHICLE",
    recipientType: "DRIVER",
    recipientId: "driver_bekele",
    recipientName: "Bekele Tadesse",
    vehiclePlate: "TRK-01",
    branchId: "branch_bale_robe",
    branchName: "Bale Robe Regional Depot",
    type: "MORNING_LOAD",
    status: "PENDING_ACCEPTANCE",
    dispatchedBy: "Admin Mustefa Usman",
    dispatchedAt: "08:15 AM",
    totalCrates: 180,
    totalUnits: 4320,
    notes: "Route Delivery Morning Payload for TRK-01",
    items: [
      {
        productName: "Coca-Cola Regular 300ml RGB",
        packagingType: "RGB",
        crates: 90,
        looseUnits: 0,
        totalUnits: 2160,
      },
      {
        productName: "Fanta Orange 300ml RGB",
        packagingType: "RGB",
        crates: 50,
        looseUnits: 0,
        totalUnits: 1200,
      },
      {
        productName: "Sprite 300ml RGB",
        packagingType: "RGB",
        crates: 40,
        looseUnits: 0,
        totalUnits: 960,
      },
    ],
  },
];

let memoryStore: StockHandoverItem[] | null = null;

export function getStockHandovers(branchId?: string): StockHandoverItem[] {
  let list: StockHandoverItem[];
  if (typeof window === "undefined") {
    if (!memoryStore) {
      memoryStore = [...SEED_HANDOVERS];
    }
    list = memoryStore;
  } else {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_HANDOVERS));
        list = [...SEED_HANDOVERS];
      } else {
        list = JSON.parse(raw);
      }
    } catch {
      list = [...SEED_HANDOVERS];
    }
  }

  if (branchId) {
    return list.filter((item) => !item.branchId || item.branchId === branchId || item.branchId.includes(branchId));
  }
  return list;
}

export function getPendingHandover(
  userIdOrPlate: string,
  channel: "BRANCH_COUNTER" | "VEHICLE",
  branchId?: string
): StockHandoverItem | null {
  const all = getStockHandovers(branchId);
  return (
    all.find((h) => {
      if (h.status !== "PENDING_ACCEPTANCE") return false;
      if (channel === "BRANCH_COUNTER") {
        return h.channel === "BRANCH_COUNTER";
      }
      return (
        h.channel === "VEHICLE" &&
        (!h.vehiclePlate || h.vehiclePlate === userIdOrPlate || h.recipientId === userIdOrPlate)
      );
    }) || null
  );
}

export function saveStockHandover(handover: StockHandoverItem): void {
  const all = getStockHandovers();
  const filtered = all.filter((h) => h.id !== handover.id);
  const updated = [handover, ...filtered];

  if (typeof window === "undefined") {
    memoryStore = updated;
    return;
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (err) {
    console.error("Failed to save stock handover:", err);
  }
}

export function acceptStockHandover(id: string, acceptedBy: string): StockHandoverItem | null {
  const all = getStockHandovers();
  let updatedItem: StockHandoverItem | null = null;
  const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  const updated = all.map((h) => {
    if (h.id === id) {
      updatedItem = {
        ...h,
        status: "ACCEPTED" as const,
        acceptedAt: timeStr,
        acceptedBy,
      };
      return updatedItem;
    }
    return h;
  });

  if (typeof window === "undefined") {
    memoryStore = updated;
  } else {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (err) {
      console.error("Failed to accept stock handover:", err);
    }
  }
  return updatedItem;
}

export function disputeStockHandover(id: string, reason: string): StockHandoverItem | null {
  const all = getStockHandovers();
  let updatedItem: StockHandoverItem | null = null;

  const updated = all.map((h) => {
    if (h.id === id) {
      updatedItem = {
        ...h,
        status: "DISPUTED" as const,
        disputeReason: reason,
      };
      return updatedItem;
    }
    return h;
  });

  if (typeof window === "undefined") {
    memoryStore = updated;
  } else {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (err) {
      console.error("Failed to dispute stock handover:", err);
    }
  }
  return updatedItem;
}

export function resetStockHandoversForTest(): void {
  memoryStore = [...SEED_HANDOVERS];
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_HANDOVERS));
    } catch {
      // Ignore
    }
  }
}

export function createStockHandover(
  data: Omit<StockHandoverItem, "id" | "handoverNumber" | "status" | "dispatchedAt"> & {
    status?: "PENDING_ACCEPTANCE" | "ACCEPTED";
  }
): StockHandoverItem {
  const all = getStockHandovers();
  const nextNum = String(all.length + 1).padStart(3, "0");
  const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  const newItem: StockHandoverItem = {
    ...data,
    id: `sh_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    handoverNumber: `SH-${data.branchName ? data.branchName.substring(0, 4).toUpperCase() : "DEPOT"}-2026-${nextNum}`,
    status: data.status || "PENDING_ACCEPTANCE",
    dispatchedAt: timeStr,
  };

  saveStockHandover(newItem);
  return newItem;
}
