import { describe, it, expect, beforeEach } from "vitest";
import {
  getStockHandovers,
  getPendingHandover,
  getAcceptedHandovers,
  createStockHandover,
  requestStaffTopUp,
  getStaffActiveRequest,
  getPendingStaffTopUpRequests,
  assignAndDispatchTopUpRequest,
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

    const disputed = disputeStockHandover(
      pending!.id,
      "Missing 5 crates of Coke",
    );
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

  it("should handle full mid-day top-up lifecycle: request -> admin notified -> admin assign & dispatch -> staff notified -> staff accepts", () => {
    // 1. Driver or salesman requests mid-day replenishment with specific beverage types and amounts
    const req = requestStaffTopUp({
      channel: "VEHICLE",
      recipientType: "DRIVER",
      recipientId: "driver_lemma",
      recipientName: "Lemma Driver",
      vehiclePlate: "67890878GHJ",
      branchId: "branch_bale_robe",
      branchName: "Bale Robe Regional Depot",
      type: "MIDDAY_TOPUP",
      totalCrates: 30,
      totalUnits: 720,
      notes:
        "Need 20 crates Coke and 10 crates Sprite for afternoon delivery rush",
      items: [
        {
          productName: "Coca-Cola Regular 300ml RGB",
          packagingType: "RGB",
          crates: 20,
          looseUnits: 0,
          totalUnits: 480,
        },
        {
          productName: "Sprite 300ml RGB",
          packagingType: "RGB",
          crates: 10,
          looseUnits: 0,
          totalUnits: 240,
        },
      ],
    });

    expect(req.status).toBe("REQUESTED");
    expect(req.isStaffRequest).toBe(true);

    // Staff sees active request pending admin assignment, but NOT yet pending acceptance
    const staffActiveReq = getStaffActiveRequest(
      "67890878GHJ",
      "VEHICLE",
      "branch_bale_robe",
    );
    expect(staffActiveReq).not.toBeNull();
    expect(staffActiveReq?.id).toBe(req.id);
    expect(
      getPendingHandover("67890878GHJ", "VEHICLE", "branch_bale_robe"),
    ).toBeNull();

    // 2. Admin is notified (sees in pending top-up requests)
    const adminPendingRequests =
      getPendingStaffTopUpRequests("branch_bale_robe");
    expect(adminPendingRequests.length).toBeGreaterThanOrEqual(1);
    const foundInAdmin = adminPendingRequests.find((r) => r.id === req.id);
    expect(foundInAdmin).toBeDefined();
    expect(foundInAdmin?.totalCrates).toBe(30);
    expect(foundInAdmin?.items.length).toBe(2);

    // 3. Admin assigns and dispatches the stock (with loading bay notes)
    const dispatched = assignAndDispatchTopUpRequest(req.id, {
      adminName: "Admin Mustefa Usman",
      adminNote: "Staged at Loading Dock TRK-01 for immediate route departure",
      items: [
        {
          productName: "Coca-Cola Regular 300ml RGB",
          packagingType: "RGB",
          crates: 20,
          looseUnits: 0,
          totalUnits: 480,
        },
        {
          productName: "Sprite 300ml RGB",
          packagingType: "RGB",
          crates: 10,
          looseUnits: 0,
          totalUnits: 240,
        },
      ],
    });

    expect(dispatched?.status).toBe("PENDING_ACCEPTANCE");
    expect(dispatched?.dispatchedBy).toBe("Admin Mustefa Usman");
    expect(dispatched?.adminResponseNote).toContain("Staged at Loading Dock");

    // Admin pending list is now cleared for this item
    const adminRemainingRequests =
      getPendingStaffTopUpRequests("branch_bale_robe");
    expect(adminRemainingRequests.find((r) => r.id === req.id)).toBeUndefined();

    // 4. Staff is notified back: getPendingHandover now finds it!
    const staffInbound = getPendingHandover(
      "67890878GHJ",
      "VEHICLE",
      "branch_bale_robe",
    );
    expect(staffInbound).not.toBeNull();
    expect(staffInbound?.id).toBe(req.id);
    expect(staffInbound?.totalCrates).toBe(30);

    // 5. Staff confirms and accepts stock on their popup modal
    const accepted = acceptStockHandover(staffInbound!.id, "Lemma Driver");
    expect(accepted?.status).toBe("ACCEPTED");
    expect(accepted?.acceptedBy).toBe("Lemma Driver");

    // Inbound is now resolved, and accepted handovers contains this top-up
    expect(
      getPendingHandover("67890878GHJ", "VEHICLE", "branch_bale_robe"),
    ).toBeNull();
    const acceptedList = getAcceptedHandovers(
      "67890878GHJ",
      "VEHICLE",
      "branch_bale_robe",
    );
    expect(acceptedList.some((h) => h.id === req.id)).toBe(true);
  });
});
