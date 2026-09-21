import { describe, it, expect, beforeEach } from "vitest";
import {
  getStockHandovers,
  getPendingHandover,
  createStockHandover,
  acceptStockHandover,
  disputeStockHandover,
  resetStockHandoversForTest,
} from "./lib/stock-handover";

describe("Stock Handover & Staff Acceptance Workflow", () => {
  beforeEach(() => {
    resetStockHandoversForTest();
  });

  it("should provide initial pending stock handovers for Counter Sales and Driver", () => {
    const handovers = getStockHandovers();
    expect(handovers.length).toBeGreaterThanOrEqual(2);

    const salesHandover = handovers.find((h) => h.channel === "BRANCH_COUNTER");
    expect(salesHandover).toBeDefined();
    expect(salesHandover?.status).toBe("PENDING_ACCEPTANCE");
    expect(salesHandover?.totalCrates).toBe(150);

    const driverHandover = handovers.find((h) => h.channel === "VEHICLE");
    expect(driverHandover).toBeDefined();
    expect(driverHandover?.status).toBe("PENDING_ACCEPTANCE");
    expect(driverHandover?.totalCrates).toBe(180);
  });

  it("should allow a salesperson to accept inbound stock handover", () => {
    const pending = getPendingHandover("sales_abebe", "BRANCH_COUNTER");
    expect(pending).not.toBeNull();

    const accepted = acceptStockHandover(pending!.id, "Abebe Kebede");
    expect(accepted).not.toBeNull();
    expect(accepted?.status).toBe("ACCEPTED");
    expect(accepted?.acceptedBy).toBe("Abebe Kebede");
    expect(accepted?.acceptedAt).toBeDefined();

    // Verify pending is now cleared
    const checkPending = getPendingHandover("sales_abebe", "BRANCH_COUNTER");
    expect(checkPending).toBeNull();
  });

  it("should allow a driver to accept truck payload loading", () => {
    const pending = getPendingHandover("TRK-01", "VEHICLE");
    expect(pending).not.toBeNull();

    const accepted = acceptStockHandover(pending!.id, "Bekele Tadesse");
    expect(accepted).not.toBeNull();
    expect(accepted?.status).toBe("ACCEPTED");
    expect(accepted?.acceptedBy).toBe("Bekele Tadesse");
  });

  it("should record a discrepancy dispute with a reason", () => {
    const pending = getPendingHandover("sales_abebe", "BRANCH_COUNTER");
    expect(pending).not.toBeNull();

    const disputed = disputeStockHandover(pending!.id, "Missing 5 crates of Coke");
    expect(disputed?.status).toBe("DISPUTED");
    expect(disputed?.disputeReason).toBe("Missing 5 crates of Coke");
  });

  it("should create a mid-day top-up allocation for staff", () => {
    const topup = createStockHandover({
      channel: "BRANCH_COUNTER",
      recipientType: "SALES",
      recipientId: "sales_abebe",
      recipientName: "Abebe Kebede",
      branchId: "branch_bale_robe",
      branchName: "Bale Robe Regional Depot",
      type: "MIDDAY_TOPUP",
      status: "PENDING_ACCEPTANCE",
      dispatchedBy: "Depot Storekeeper",
      totalCrates: 50,
      totalUnits: 1200,
      notes: "Mid-day rush top-up",
      items: [
        {
          productName: "Coca-Cola Regular 300ml RGB",
          crates: 50,
          looseUnits: 0,
          totalUnits: 1200,
        },
      ],
    });

    expect(topup.id).toBeDefined();
    expect(topup.handoverNumber).toContain("2026-");
    expect(topup.type).toBe("MIDDAY_TOPUP");
    expect(topup.status).toBe("PENDING_ACCEPTANCE");
  });
});
