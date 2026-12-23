export interface StockHandoverLineItem {
  variantId?: string;
  productName: string;
  packagingType?: string;
  crates: number;
  looseUnits: number;
  totalUnits: number;
}

export type StockHandoverStatus =
  "REQUESTED" | "PENDING_ACCEPTANCE" | "ACCEPTED" | "DISPUTED" | "REJECTED";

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
  status: StockHandoverStatus;
  dispatchedBy: string;
  dispatchedAt: string;
  acceptedAt?: string;
  acceptedBy?: string;
  disputeReason?: string;
  rejectionReason?: string;
  items: StockHandoverLineItem[];
  totalCrates: number;
  totalUnits: number;
  notes?: string;
  isStaffRequest?: boolean;
  requestMessage?: string;
  requestedAt?: string;
  adminResponseNote?: string;
  respondedAt?: string;
  respondedBy?: string;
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
        const parsed: StockHandoverItem[] = JSON.parse(raw);
        // Cleanse contaminated items from localStorage:
        // Do not allow Bale Robe mock staff (Bekele Tadesse / Abebe Kebede) to pollute non-Bale-Robe branches
        const cleaned = parsed.filter((item) => {
          const isBaleRobeItem =
            item.branchId === "1919c7d5-b1ac-465f-8afd-18358e548b82" ||
            item.branchId === "branch_bale_robe" ||
            (item.branchName && item.branchName.toLowerCase().includes("robe"));

          if (!isBaleRobeItem) {
            if (
              item.recipientId === "driver_bekele" ||
              item.recipientId === "sales_abebe" ||
              item.recipientName === "Bekele Tadesse" ||
              item.recipientName === "Abebe Kebede"
            ) {
              return false;
            }
          }
          return true;
        });

        if (cleaned.length !== parsed.length) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
        }
        list = cleaned;
      }
    } catch {
      list = [...SEED_HANDOVERS];
    }
  }

  if (branchId) {
    const isBaleRobe =
      branchId === "1919c7d5-b1ac-465f-8afd-18358e548b82" ||
      branchId === "branch_bale_robe" ||
      branchId.toLowerCase().includes("robe");

    return list.filter((item) => {
      if (!item.branchId) return false;
      if (item.branchId === branchId) {
        // Strict isolation: only Bale Robe can have Bale Robe mock staff
        if (!isBaleRobe) {
          if (
            item.recipientId === "driver_bekele" ||
            item.recipientId === "sales_abebe" ||
            item.recipientName === "Bekele Tadesse" ||
            item.recipientName === "Abebe Kebede"
          ) {
            return false;
          }
        }
        return true;
      }
      // Only Bale Robe Regional Depot gets the default seed Bale Robe handovers
      if (isBaleRobe && item.branchId === "branch_bale_robe") {
        return true;
      }
      return false;
    });
  }
  return list;
}

export function getPendingHandover(
  userIdOrPlate: string,
  channel: "BRANCH_COUNTER" | "VEHICLE",
  branchId?: string,
  driverUserId?: string,
): StockHandoverItem | null {
  const all = getStockHandovers(branchId);
  const target = userIdOrPlate?.trim().toLowerCase() || "";
  const extraId = driverUserId?.trim().toLowerCase() || "";

  return (
    all.find((h) => {
      if (h.status !== "PENDING_ACCEPTANCE") return false;
      if (channel === "BRANCH_COUNTER") {
        if (h.channel !== "BRANCH_COUNTER") return false;
        if (!target) return true;
        const rId = (h.recipientId || "").toLowerCase();
        const rName = (h.recipientName || "").toLowerCase();
        return (
          rId === target ||
          rName.includes(target) ||
          (extraId && rId === extraId)
        );
      }
      if (channel === "VEHICLE") {
        if (h.channel !== "VEHICLE") return false;
        if (!target && !extraId) return true;
        const vPlate = (h.vehiclePlate || "").toLowerCase();
        const rId = (h.recipientId || "").toLowerCase();
        const rName = (h.recipientName || "").toLowerCase();

        const matchPlate =
          target &&
          (vPlate === target ||
            vPlate.includes(target) ||
            target.includes(vPlate));
        const matchRecipient =
          (target && (rId === target || rName.includes(target))) ||
          (extraId && (rId === extraId || rName.includes(extraId)));

        return Boolean(matchPlate || matchRecipient);
      }
      return false;
    }) || null
  );
}

export function getAcceptedHandovers(
  userIdOrPlate: string,
  channel: "BRANCH_COUNTER" | "VEHICLE",
  branchId?: string,
  driverUserId?: string,
): StockHandoverItem[] {
  const all = getStockHandovers(branchId);
  const target = userIdOrPlate?.trim().toLowerCase() || "";
  const extraId = driverUserId?.trim().toLowerCase() || "";

  return all.filter((h) => {
    if (h.status !== "ACCEPTED") return false;
    if (channel === "BRANCH_COUNTER") {
      if (h.channel !== "BRANCH_COUNTER") return false;
      if (!target) return true;
      const rId = (h.recipientId || "").toLowerCase();
      const rName = (h.recipientName || "").toLowerCase();
      return (
        rId === target || rName.includes(target) || (extraId && rId === extraId)
      );
    }
    if (channel === "VEHICLE") {
      if (h.channel !== "VEHICLE") return false;
      if (!target && !extraId) return true;
      const vPlate = (h.vehiclePlate || "").toLowerCase();
      const rId = (h.recipientId || "").toLowerCase();
      const rName = (h.recipientName || "").toLowerCase();

      const matchPlate =
        target &&
        (vPlate === target ||
          vPlate.includes(target) ||
          target.includes(vPlate));
      const matchRecipient =
        (target && (rId === target || rName.includes(target))) ||
        (extraId && (rId === extraId || rName.includes(extraId)));

      return Boolean(matchPlate || matchRecipient);
    }
    return false;
  });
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
    window.dispatchEvent(
      new CustomEvent("occd_stock_handover_updated", { detail: handover }),
    );
  } catch (err) {
    console.error("Failed to save stock handover:", err);
  }
}

export function acceptStockHandover(
  id: string,
  acceptedBy: string,
): StockHandoverItem | null {
  const all = getStockHandovers();
  let updatedItem: StockHandoverItem | null = null;
  const timeStr = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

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
      if (updatedItem) {
        window.dispatchEvent(
          new CustomEvent("occd_stock_handover_updated", {
            detail: updatedItem,
          }),
        );
      }
    } catch (err) {
      console.error("Failed to accept stock handover:", err);
    }
  }
  return updatedItem;
}

export function disputeStockHandover(
  id: string,
  reason: string,
): StockHandoverItem | null {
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
      if (updatedItem) {
        window.dispatchEvent(
          new CustomEvent("occd_stock_handover_updated", {
            detail: updatedItem,
          }),
        );
      }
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
  data: Omit<
    StockHandoverItem,
    "id" | "handoverNumber" | "status" | "dispatchedAt"
  > & {
    status?: StockHandoverStatus;
    dispatchedAt?: string;
  },
): StockHandoverItem {
  const all = getStockHandovers();
  const nextNum = String(all.length + 1).padStart(3, "0");
  const timeStr = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  const newItem: StockHandoverItem = {
    ...data,
    id: `sh_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    handoverNumber: `SH-${data.branchName ? data.branchName.substring(0, 4).toUpperCase() : "DEPOT"}-2026-${nextNum}`,
    status: data.status || "PENDING_ACCEPTANCE",
    dispatchedAt: data.dispatchedAt || timeStr,
  };

  saveStockHandover(newItem);
  return newItem;
}

export function requestStaffTopUp(
  data: Omit<
    StockHandoverItem,
    "id" | "handoverNumber" | "status" | "dispatchedAt" | "dispatchedBy"
  > & {
    status?: "REQUESTED";
  },
): StockHandoverItem {
  const all = getStockHandovers();
  const nextNum = String(all.length + 1).padStart(3, "0");
  const timeStr = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  const newItem: StockHandoverItem = {
    ...data,
    id: `topup_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    handoverNumber: `TU-${data.branchName ? data.branchName.substring(0, 4).toUpperCase() : "DEPOT"}-2026-${nextNum}`,
    type: "MIDDAY_TOPUP",
    status: "REQUESTED",
    isStaffRequest: true,
    requestedAt: timeStr,
    dispatchedBy: "",
    dispatchedAt: "",
  };

  saveStockHandover(newItem);
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("occd_topup_requested", { detail: newItem }),
    );
  }
  return newItem;
}

export function getPendingStaffTopUpRequests(
  branchId?: string,
): StockHandoverItem[] {
  const all = getStockHandovers(branchId);
  return all.filter(
    (item) => item.type === "MIDDAY_TOPUP" && item.status === "REQUESTED",
  );
}

export function getStaffTopUpRequests(branchId?: string): StockHandoverItem[] {
  const all = getStockHandovers(branchId);
  return all.filter((item) => item.type === "MIDDAY_TOPUP");
}

export function getStaffActiveRequest(
  userIdOrPlate: string,
  channel: "BRANCH_COUNTER" | "VEHICLE",
  branchId?: string,
  driverUserId?: string,
): StockHandoverItem | null {
  const all = getStockHandovers(branchId);
  const target = userIdOrPlate?.trim().toLowerCase() || "";
  const extraId = driverUserId?.trim().toLowerCase() || "";

  return (
    all.find((h) => {
      if (h.status !== "REQUESTED") return false;
      if (channel === "BRANCH_COUNTER") {
        if (h.channel !== "BRANCH_COUNTER") return false;
        if (!target) return true;
        const rId = (h.recipientId || "").toLowerCase();
        const rName = (h.recipientName || "").toLowerCase();
        return (
          rId === target ||
          rName.includes(target) ||
          (extraId && rId === extraId)
        );
      }
      if (channel === "VEHICLE") {
        if (h.channel !== "VEHICLE") return false;
        if (!target && !extraId) return true;
        const vPlate = (h.vehiclePlate || "").toLowerCase();
        const rId = (h.recipientId || "").toLowerCase();
        const rName = (h.recipientName || "").toLowerCase();

        const matchPlate =
          target &&
          (vPlate === target ||
            vPlate.includes(target) ||
            target.includes(vPlate));
        const matchRecipient =
          (target && (rId === target || rName.includes(target))) ||
          (extraId && (rId === extraId || rName.includes(extraId)));

        return Boolean(matchPlate || matchRecipient);
      }
      return false;
    }) || null
  );
}

export function assignAndDispatchTopUpRequest(
  id: string,
  options: {
    items?: StockHandoverLineItem[];
    adminNote?: string;
    adminName: string;
  },
): StockHandoverItem | null {
  const all = getStockHandovers();
  let updatedItem: StockHandoverItem | null = null;
  const timeStr = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  const updated = all.map((h) => {
    if (h.id === id) {
      const itemsToUse =
        options.items && options.items.length > 0 ? options.items : h.items;
      const totalCrates = itemsToUse.reduce(
        (sum, it) => sum + (it.crates || 0),
        0,
      );
      const totalUnits = itemsToUse.reduce(
        (sum, it) =>
          sum + (it.totalUnits || it.crates * 24 + (it.looseUnits || 0)),
        0,
      );

      updatedItem = {
        ...h,
        items: itemsToUse,
        totalCrates,
        totalUnits,
        status: "PENDING_ACCEPTANCE" as const,
        adminResponseNote:
          options.adminNote || `Approved and staged by ${options.adminName}`,
        respondedAt: timeStr,
        respondedBy: options.adminName,
        dispatchedBy: options.adminName,
        dispatchedAt: timeStr,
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
      if (updatedItem) {
        window.dispatchEvent(
          new CustomEvent("occd_stock_handover_updated", {
            detail: updatedItem,
          }),
        );
      }
    } catch (err) {
      console.error("Failed to assign and dispatch top up request:", err);
    }
  }
  return updatedItem;
}

export function respondToStaffTopUpRequest(
  id: string,
  adminResponseNote: string,
  adminName: string,
): StockHandoverItem | null {
  return assignAndDispatchTopUpRequest(id, {
    adminNote: adminResponseNote,
    adminName,
  });
}

export function rejectStaffTopUpRequest(
  id: string,
  rejectionReason: string,
  adminName: string,
): StockHandoverItem | null {
  const all = getStockHandovers();
  let updatedItem: StockHandoverItem | null = null;
  const timeStr = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  const updated = all.map((h) => {
    if (h.id === id) {
      updatedItem = {
        ...h,
        status: "REJECTED" as const,
        rejectionReason,
        adminResponseNote: `Rejected by ${adminName}: ${rejectionReason}`,
        respondedAt: timeStr,
        respondedBy: adminName,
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
      if (updatedItem) {
        window.dispatchEvent(
          new CustomEvent("occd_stock_handover_updated", {
            detail: updatedItem,
          }),
        );
      }
    } catch (err) {
      console.error("Failed to reject top up request:", err);
    }
  }
  return updatedItem;
}
