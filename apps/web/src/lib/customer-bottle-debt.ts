/**
 * Customer Bottle Debt Tracker
 * Tracks empty bottle crates owed by retailer customers.
 * Bottle debt increases when a retailer buys RGB beverages without returning empties (borrowing bottles).
 * Bottle debt decreases when a retailer returns extra empty crates (paying down bottle debt).
 */

const STORAGE_KEY = "occd_customer_bottle_debt_v1";

// Default realistic balances for initial registered customers
const INITIAL_BOTTLE_DEBTS: Record<string, number> = {
  // Haji Mohammed Abdi Store
  "4fea31f8-bba4-40bd-8fc1-8a0afa996c98": 4,
  // W/ro Aster Worku Grocery
  "8770b362-7ba5-4611-8b1f-e78ec31008fb": 8,
  // Ato Dereje Mengistu Mini Mart
  "6c9649fb-ec22-4787-8512-6944ad6e351b": 0,
};

export function getAllCustomerBottleDebts(): Record<string, number> {
  if (typeof window === "undefined") return INITIAL_BOTTLE_DEBTS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_BOTTLE_DEBTS));
      return INITIAL_BOTTLE_DEBTS;
    }
    return { ...INITIAL_BOTTLE_DEBTS, ...JSON.parse(raw) };
  } catch {
    return INITIAL_BOTTLE_DEBTS;
  }
}

export function getCustomerBottleDebt(customerId: string): number {
  const map = getAllCustomerBottleDebts();
  return map[customerId] ?? 0;
}

export function recordCustomerBottleChange(
  customerId: string,
  bottleDeltaCrates: number,
): number {
  if (typeof window === "undefined") return 0;
  try {
    const map = getAllCustomerBottleDebts();
    const current = map[customerId] ?? 0;
    const updated = Math.max(0, current + bottleDeltaCrates);
    map[customerId] = updated;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    return updated;
  } catch (err) {
    console.error("Failed to record customer bottle debt:", err);
    return 0;
  }
}

export function setCustomerBottleDebt(
  customerId: string,
  crates: number,
): void {
  if (typeof window === "undefined") return;
  try {
    const map = getAllCustomerBottleDebts();
    map[customerId] = Math.max(0, crates);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch (err) {
    console.error("Failed to set customer bottle debt:", err);
  }
}
