import { describe, it, expect } from "vitest";
import { LandedCostAllocationService } from "../src/modules/procurement/domain/landed-cost-allocation.service.js";
import { Money } from "@occd/contracts";

describe("Milestone 7: Landed Cost Allocation Engine Unit Tests", () => {
  const variant1 = "v1-coca-330";
  const variant2 = "v2-sprite-330";
  const variant3 = "v3-fanta-330";

  it("should allocate freight by quantity without penny loss", () => {
    const items = [
      {
        variantId: variant1,
        quantity: 500,
        unitCost: Money.fromDecimal("40.00"),
      }, // 50%
      {
        variantId: variant2,
        quantity: 300,
        unitCost: Money.fromDecimal("40.00"),
      }, // 30%
      {
        variantId: variant3,
        quantity: 200,
        unitCost: Money.fromDecimal("40.00"),
      }, // 20%
    ];
    const freight = Money.fromDecimal("1000.00");

    const result = LandedCostAllocationService.allocate(
      items,
      freight,
      "QUANTITY",
    );

    expect(result.subtotalAmount).toBe("40000.00");
    expect(result.freightAmount).toBe("1000.00");
    expect(result.totalAmount).toBe("41000.00");

    expect(result.items[0]!.allocatedFreight).toBe("500.00");
    expect(result.items[1]!.allocatedFreight).toBe("300.00");
    expect(result.items[2]!.allocatedFreight).toBe("200.00");

    // Landed unit cost: (20000 + 500) / 500 = 41.0000
    expect(result.items[0]!.landedUnitCost).toBe("41.0000");
    expect(result.items[1]!.landedUnitCost).toBe("41.0000");
    expect(result.items[2]!.landedUnitCost).toBe("41.0000");

    // Sum of allocated freights exactly equals total freight
    const sumAllocated = result.items
      .map((i) => Money.fromDecimal(i.allocatedFreight))
      .reduce((a, b) => a.add(b), Money.zero());
    expect(sumAllocated.equals(freight)).toBe(true);
  });

  it("should allocate non-divisible freight amounts using Hamilton's largest-remainder method", () => {
    // 100 ETB freight over 3 items (each qty 100) -> 33.34, 33.33, 33.33
    const items = [
      {
        variantId: variant1,
        quantity: 100,
        unitCost: Money.fromDecimal("50.00"),
      },
      {
        variantId: variant2,
        quantity: 100,
        unitCost: Money.fromDecimal("50.00"),
      },
      {
        variantId: variant3,
        quantity: 100,
        unitCost: Money.fromDecimal("50.00"),
      },
    ];
    const freight = Money.fromDecimal("100.00");

    const result = LandedCostAllocationService.allocate(
      items,
      freight,
      "QUANTITY",
    );

    const sumAllocated = result.items
      .map((i) => Money.fromDecimal(i.allocatedFreight))
      .reduce((a, b) => a.add(b), Money.zero());

    expect(sumAllocated.toFixed(2)).toBe("100.00");
    expect(sumAllocated.equals(freight)).toBe(true);

    const freights = result.items.map((i) => i.allocatedFreight).sort();
    expect(freights).toEqual(["33.33", "33.33", "33.34"]);
  });

  it("should allocate freight by value across differing price points", () => {
    const items = [
      {
        variantId: variant1,
        quantity: 100,
        unitCost: Money.fromDecimal("10.00"),
      }, // subtotal: 1,000 (10%)
      {
        variantId: variant2,
        quantity: 100,
        unitCost: Money.fromDecimal("90.00"),
      }, // subtotal: 9,000 (90%)
    ];
    const freight = Money.fromDecimal("1000.00");

    const result = LandedCostAllocationService.allocate(
      items,
      freight,
      "VALUE",
    );

    expect(result.items[0]!.allocatedFreight).toBe("100.00"); // 10% of 1000
    expect(result.items[1]!.allocatedFreight).toBe("900.00"); // 90% of 1000

    expect(result.items[0]!.lineTotal).toBe("1100.00");
    expect(result.items[1]!.lineTotal).toBe("9900.00");

    // Landed unit costs:
    // Item 1: 1100 / 100 = 11.0000
    // Item 2: 9900 / 100 = 99.0000
    expect(result.items[0]!.landedUnitCost).toBe("11.0000");
    expect(result.items[1]!.landedUnitCost).toBe("99.0000");
  });

  it("should allocate 100% of freight to a single item", () => {
    const items = [
      {
        variantId: variant1,
        quantity: 238,
        unitCost: Money.fromDecimal("40.00"),
      },
    ];
    const freight = Money.fromDecimal("480.00");

    const result = LandedCostAllocationService.allocate(
      items,
      freight,
      "QUANTITY",
    );

    expect(result.items[0]!.allocatedFreight).toBe("480.00");
    expect(result.items[0]!.lineTotal).toBe("10000.00");
    // (9520 + 480) / 238 = 10000 / 238 = 42.0168067... => 42.0168
    expect(result.items[0]!.landedUnitCost).toBe("42.0168");
  });

  it("should handle zero freight correctly", () => {
    const items = [
      {
        variantId: variant1,
        quantity: 100,
        unitCost: Money.fromDecimal("45.50"),
      },
    ];
    const freight = Money.zero();

    const result = LandedCostAllocationService.allocate(items, freight);

    expect(result.freightAmount).toBe("0.00");
    expect(result.items[0]!.allocatedFreight).toBe("0.00");
    expect(result.items[0]!.landedUnitCost).toBe("45.5000");
    expect(result.items[0]!.lineTotal).toBe("4550.00");
  });

  it("should reject invalid inputs", () => {
    expect(() =>
      LandedCostAllocationService.allocate([], Money.fromDecimal("100.00")),
    ).toThrow("Cannot allocate landed cost across an empty item list");

    expect(() =>
      LandedCostAllocationService.allocate(
        [
          {
            variantId: variant1,
            quantity: 100,
            unitCost: Money.fromDecimal("50.00"),
          },
        ],
        Money.fromDecimal("-50.00"),
      ),
    ).toThrow("Freight amount cannot be negative");

    expect(() =>
      LandedCostAllocationService.allocate(
        [
          {
            variantId: variant1,
            quantity: 0,
            unitCost: Money.fromDecimal("50.00"),
          },
        ],
        Money.fromDecimal("50.00"),
      ),
    ).toThrow("has non-positive quantity");
  });
});
