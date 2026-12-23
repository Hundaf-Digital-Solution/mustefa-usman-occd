import { describe, it, expect } from "vitest";
import { Money } from "@occd/contracts";
import { InventoryValuation } from "../src/modules/procurement/domain/inventory-valuation.entity.js";

describe("Milestone 7 - Slice 7: Inventory Valuation & AVCO Engine", () => {
  const branchId = "11111111-1111-4111-8111-111111111111";
  const variantId = "22222222-2222-4222-8222-222222222222";

  it("should create a new inventory valuation record with zero inventory", () => {
    const valuation = InventoryValuation.create({
      branchId,
      variantId,
      quantityOnHand: 0,
      totalCostValue: "0.00",
      averageUnitCost: "0.0000",
    });

    expect(valuation.id).toBeDefined();
    expect(valuation.branchId).toBe(branchId);
    expect(valuation.variantId).toBe(variantId);
    expect(valuation.quantityOnHand).toBe(0);
    expect(valuation.totalCostValue).toBe("0.00");
    expect(valuation.averageUnitCost).toBe("0.0000");
  });

  it("should calculate correct AVCO on first intake", () => {
    const valuation = InventoryValuation.create({
      branchId,
      variantId,
      quantityOnHand: 0,
      totalCostValue: "0.00",
      averageUnitCost: "0.0000",
    });

    // Intake 100 units with landed cost 4000.00 (40.00 per unit)
    valuation.recordIntake(100, Money.fromDecimal("4000.00"));

    expect(valuation.quantityOnHand).toBe(100);
    expect(valuation.totalCostValue).toBe("4000.00");
    expect(valuation.averageUnitCost).toBe("40.0000");
  });

  it("should update moving weighted average cost (AVCO) on subsequent intakes", () => {
    const valuation = InventoryValuation.create({
      branchId,
      variantId,
      quantityOnHand: 100,
      totalCostValue: "4000.00",
      averageUnitCost: "40.0000",
    });

    // Second intake: 100 units at 4600.00 (46.00 per unit)
    // New total qty: 200, new total value: 8600.00, new AVCO: 8600 / 200 = 43.0000
    valuation.recordIntake(100, Money.fromDecimal("4600.00"));

    expect(valuation.quantityOnHand).toBe(200);
    expect(valuation.totalCostValue).toBe("8600.00");
    expect(valuation.averageUnitCost).toBe("43.0000");

    // Third intake with fractional unit cost:
    // 50 units with landed cost ETB 2,500.00 (50.00 per unit)
    // Total qty: 250, total value: 11,100.00, AVCO: 11,100 / 250 = 44.4000
    valuation.recordIntake(50, Money.fromDecimal("2500.00"));

    expect(valuation.quantityOnHand).toBe(250);
    expect(valuation.totalCostValue).toBe("11100.00");
    expect(valuation.averageUnitCost).toBe("44.4000");
  });

  it("should deplete stock and calculate exact COGS on partial issuance without changing AVCO", () => {
    const valuation = InventoryValuation.create({
      branchId,
      variantId,
      quantityOnHand: 200,
      totalCostValue: "8600.00",
      averageUnitCost: "43.0000",
    });

    // Issue 60 units
    // COGS = 60 * 43.00 = 2,580.00
    const cogs = valuation.recordIssuance(60);

    expect(cogs.toFixed(2)).toBe("2580.00");
    expect(valuation.quantityOnHand).toBe(140);
    expect(valuation.totalCostValue).toBe("6020.00");
    // AVCO stays constant during stock issuance
    expect(valuation.averageUnitCost).toBe("43.0000");
  });

  it("should completely zero out valuation value and AVCO upon complete inventory depletion to prevent penny leakage", () => {
    // Edge case: AVCO with repeating decimals, e.g., 3 units costing 100.00 (33.3333 AVCO)
    const valuation = InventoryValuation.create({
      branchId,
      variantId,
      quantityOnHand: 3,
      totalCostValue: "100.00",
      averageUnitCost: "33.3333",
    });

    // Partial issue 2 units: 2 * 33.3333 = 66.67 COGS
    const cogs1 = valuation.recordIssuance(2);
    expect(cogs1.toFixed(2)).toBe("66.67");
    expect(valuation.quantityOnHand).toBe(1);
    expect(valuation.totalCostValue).toBe("33.33");

    // Final issue of remaining 1 unit: MUST absorb entire remaining totalCostValue (33.33)
    const cogs2 = valuation.recordIssuance(1);
    expect(cogs2.toFixed(2)).toBe("33.33");
    expect(valuation.quantityOnHand).toBe(0);
    expect(valuation.totalCostValue).toBe("0.00");
    expect(valuation.averageUnitCost).toBe("0.0000");
  });

  it("should disallow issuing more units than quantity on hand", () => {
    const valuation = InventoryValuation.create({
      branchId,
      variantId,
      quantityOnHand: 50,
      totalCostValue: "2000.00",
      averageUnitCost: "40.0000",
    });

    expect(() => valuation.recordIssuance(51)).toThrow(
      "Insufficient inventory for valuation issuance. Available: 50, Requested: 51",
    );
  });

  it("should disallow zero or negative quantity in intake or issuance", () => {
    const valuation = InventoryValuation.create({
      branchId,
      variantId,
      quantityOnHand: 50,
      totalCostValue: "2000.00",
      averageUnitCost: "40.0000",
    });

    expect(() =>
      valuation.recordIntake(0, Money.fromDecimal("100.00")),
    ).toThrow("Intake quantity must be greater than zero");
    expect(() =>
      valuation.recordIntake(-5, Money.fromDecimal("100.00")),
    ).toThrow("Intake quantity must be greater than zero");
    expect(() => valuation.recordIssuance(0)).toThrow(
      "Issued quantity must be greater than zero",
    );
    expect(() => valuation.recordIssuance(-10)).toThrow(
      "Issued quantity must be greater than zero",
    );
  });
});
