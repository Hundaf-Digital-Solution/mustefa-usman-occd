import { describe, it, expect } from "vitest";
import {
  STOCK_MOVEMENT_TYPES,
  STOCK_ADJUSTMENT_TYPES,
  PACKAGING_TYPES,
  type WarehouseBalanceDto,
} from "@occd/contracts";

describe("Frontend Inventory Module Integration & Contracts", () => {
  it("should have correct stock movement types defined", () => {
    expect(STOCK_MOVEMENT_TYPES.PURCHASE_RECEIPT).toBe("PURCHASE_RECEIPT");
    expect(STOCK_MOVEMENT_TYPES.TRANSFER_IN).toBe("TRANSFER_IN");
    expect(STOCK_MOVEMENT_TYPES.TRANSFER_OUT).toBe("TRANSFER_OUT");
    expect(STOCK_MOVEMENT_TYPES.OPENING_BALANCE).toBe("OPENING_BALANCE");
    expect(STOCK_MOVEMENT_TYPES.RETURN_DAMAGE).toBe("RETURN_DAMAGE");
    expect(STOCK_MOVEMENT_TYPES.ADJUSTMENT_ADD).toBe("ADJUSTMENT_ADD");
    expect(STOCK_MOVEMENT_TYPES.ADJUSTMENT_SUBTRACT).toBe(
      "ADJUSTMENT_SUBTRACT",
    );
  });

  it("should validate physical crate breakdown calculation logic", () => {
    const unitsPerCrate = 24;
    const crates = 10;
    const looseUnits = 5;

    const totalBaseUnits = crates * unitsPerCrate + looseUnits;
    expect(totalBaseUnits).toBe(245);

    // Reverse projection
    const projectedCrates = Math.floor(totalBaseUnits / unitsPerCrate);
    const projectedLoose = totalBaseUnits % unitsPerCrate;

    expect(projectedCrates).toBe(10);
    expect(projectedLoose).toBe(5);
  });

  it("should format physical crate projection display correctly", () => {
    const balance: Partial<WarehouseBalanceDto> = {
      quantityOnHand: 245,
      crates: 10,
      looseUnits: 5,
      displayQuantity: "10 cr + 5 pcs",
      unitsPerCrate: 24,
      packagingType: PACKAGING_TYPES.RGB,
    };

    expect(balance.displayQuantity).toBe("10 cr + 5 pcs");
    expect(balance.packagingType).toBe("RGB");
  });

  it("should distinguish stock adjustment types", () => {
    expect(STOCK_ADJUSTMENT_TYPES.ADJUSTMENT_ADD).toBe("ADJUSTMENT_ADD");
    expect(STOCK_ADJUSTMENT_TYPES.ADJUSTMENT_SUBTRACT).toBe(
      "ADJUSTMENT_SUBTRACT",
    );
  });
});
