export interface ShiftHandoverItem {
  id: string;
  shiftNumber: string;
  userId: string;
  staffName: string;
  staffRole: "DRIVER" | "SALES";
  channel: "VEHICLE" | "COUNTER";
  branchId: string;
  branchName: string;
  vehiclePlate?: string;
  submittedAt: string;
  status: "SUBMITTED" | "VERIFIED";
  verifiedAt?: string;
  verifiedBy?: string;
  productsSold: Array<{
    productName: string;
    packagingType?: string;
    crates: number;
    looseUnits: number;
    totalUnits: number;
  }>;
  finance: {
    totalGross: number;
    cashCollected: number;
    transferCollected: number;
    creditIssued: number;
  };
  bottles: {
    emptiesReturnedCrates: number;
    bottleCreditCrates: number;
    totalCirculationCrates: number;
  };
  notes?: string;
}

const STORAGE_KEY = "occd_shift_handovers_v1";

export function getShiftHandovers(): ShiftHandoverItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function saveShiftHandover(handover: ShiftHandoverItem): void {
  if (typeof window === "undefined") return;
  try {
    const current = getShiftHandovers();
    const filtered = current.filter((h) => h.id !== handover.id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify([handover, ...filtered]));
  } catch (err) {
    console.error("Failed to save shift handover:", err);
  }
}

export function verifyShiftHandover(id: string, verifiedBy: string): void {
  if (typeof window === "undefined") return;
  try {
    const current = getShiftHandovers();
    const updated = current.map((h) =>
      h.id === id
        ? {
            ...h,
            status: "VERIFIED" as const,
            verifiedAt: new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
            verifiedBy,
          }
        : h,
    );
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (err) {
    console.error("Failed to verify shift handover:", err);
  }
}
