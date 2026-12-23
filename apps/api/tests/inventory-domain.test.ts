import { describe, it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { STOCK_MOVEMENT_TYPES } from "@occd/config";
import {
  calculateCrateBreakdown,
  toBaseUnits,
} from "../src/modules/inventory/domain/inventory.types.js";
import { WarehouseInventoryBalanceEntity } from "../src/modules/inventory/domain/warehouse-balance.entity.js";
import { InventoryMovementEntity } from "../src/modules/inventory/domain/inventory-movement.entity.js";
import {
  ValidationError,
  BusinessRuleError,
} from "../src/shared/errors/app-error.js";

describe("Milestone 3 — Inventory Domain Layer Test Suite", () => {
  const validBranchId = randomUUID();
  const validVariantId = randomUUID();
  const validDestBranchId = randomUUID();
  const validUserId = randomUUID();

  // =========================================================================
  // 1. Domain Calculation Rules
  // =========================================================================
  describe("Domain Calculation Rules", () => {
    describe("calculateCrateBreakdown", () => {
      it("should compute exact crate counts with 0 loose units", () => {
        const result = calculateCrateBreakdown(240, 24);
        expect(result.crates).toBe(10);
        expect(result.looseUnits).toBe(0);
        expect(result.totalUnits).toBe(240);
        expect(result.formatted).toBe("10 crates, 0 units");
      });

      it("should compute crate counts with remaining loose units", () => {
        const result = calculateCrateBreakdown(250, 24);
        expect(result.crates).toBe(10);
        expect(result.looseUnits).toBe(10);
        expect(result.totalUnits).toBe(250);
        expect(result.formatted).toBe("10 crates, 10 units");
      });

      it("should handle 0 total units", () => {
        const result = calculateCrateBreakdown(0, 24);
        expect(result.crates).toBe(0);
        expect(result.looseUnits).toBe(0);
        expect(result.totalUnits).toBe(0);
        expect(result.formatted).toBe("0 crates, 0 units");
      });

      it("should throw ValidationError if totalUnits is negative", () => {
        expect(() => calculateCrateBreakdown(-1, 24)).toThrow(ValidationError);
      });

      it("should throw ValidationError if unitsPerCrate is less than 1", () => {
        expect(() => calculateCrateBreakdown(100, 0)).toThrow(ValidationError);
      });
    });

    describe("toBaseUnits", () => {
      it("should return direct units when units is provided", () => {
        const baseUnits = toBaseUnits({ units: 150 }, 24);
        expect(baseUnits).toBe(150);
      });

      it("should compute base units from crates and looseUnits", () => {
        const baseUnits = toBaseUnits({ crates: 5, looseUnits: 4 }, 24);
        expect(baseUnits).toBe(124); // (5 * 24) + 4
      });

      it("should compute base units from only crates", () => {
        const baseUnits = toBaseUnits({ crates: 8 }, 12);
        expect(baseUnits).toBe(96); // 8 * 12
      });

      it("should compute base units from only looseUnits", () => {
        const baseUnits = toBaseUnits({ looseUnits: 7 }, 24);
        expect(baseUnits).toBe(7);
      });

      it("should throw ValidationError if units is negative", () => {
        expect(() => toBaseUnits({ units: -5 }, 24)).toThrow(ValidationError);
      });

      it("should throw ValidationError if crates is negative", () => {
        expect(() => toBaseUnits({ crates: -2 }, 24)).toThrow(ValidationError);
      });
    });
  });

  // =========================================================================
  // 2. WarehouseInventoryBalanceEntity
  // =========================================================================
  describe("WarehouseInventoryBalanceEntity", () => {
    it("should create a valid entity with default 0 stock", () => {
      const balance = WarehouseInventoryBalanceEntity.create({
        branchId: validBranchId,
        variantId: validVariantId,
      });

      expect(balance.id).toBeDefined();
      expect(balance.branchId).toBe(validBranchId);
      expect(balance.variantId).toBe(validVariantId);
      expect(balance.quantityOnHand).toBe(0);
      expect(balance.quantityReserved).toBe(0);
      expect(balance.availableQuantity).toBe(0);
      expect(balance.updatedAt).toBeInstanceOf(Date);
    });

    it("should reconstitute an entity from persistent storage", () => {
      const fixedId = randomUUID();
      const fixedDate = new Date("2026-09-01T00:00:00Z");

      const balance = WarehouseInventoryBalanceEntity.reconstitute({
        id: fixedId,
        branchId: validBranchId,
        variantId: validVariantId,
        quantityOnHand: 500,
        quantityReserved: 50,
        updatedAt: fixedDate,
      });

      expect(balance.id).toBe(fixedId);
      expect(balance.quantityOnHand).toBe(500);
      expect(balance.quantityReserved).toBe(50);
      expect(balance.availableQuantity).toBe(450);
      expect(balance.updatedAt).toEqual(fixedDate);
    });

    it("should reject invalid branch or variant UUIDs", () => {
      expect(() =>
        WarehouseInventoryBalanceEntity.create({
          branchId: "invalid-branch",
          variantId: validVariantId,
        }),
      ).toThrow(ValidationError);

      expect(() =>
        WarehouseInventoryBalanceEntity.create({
          branchId: validBranchId,
          variantId: "invalid-variant",
        }),
      ).toThrow(ValidationError);
    });

    it("should reject negative quantity on hand or reserved", () => {
      expect(() =>
        WarehouseInventoryBalanceEntity.create({
          branchId: validBranchId,
          variantId: validVariantId,
          quantityOnHand: -10,
        }),
      ).toThrow(ValidationError);

      expect(() =>
        WarehouseInventoryBalanceEntity.create({
          branchId: validBranchId,
          variantId: validVariantId,
          quantityReserved: -5,
        }),
      ).toThrow(ValidationError);
    });

    it("should reject quantityOnHand less than quantityReserved", () => {
      expect(() =>
        WarehouseInventoryBalanceEntity.create({
          branchId: validBranchId,
          variantId: validVariantId,
          quantityOnHand: 20,
          quantityReserved: 50,
        }),
      ).toThrow(ValidationError);
    });

    describe("applyDelta", () => {
      it("should increase quantity on hand on positive delta", () => {
        const balance = WarehouseInventoryBalanceEntity.create({
          branchId: validBranchId,
          variantId: validVariantId,
          quantityOnHand: 100,
        });

        balance.applyDelta(50);
        expect(balance.quantityOnHand).toBe(150);
        expect(balance.availableQuantity).toBe(150);
      });

      it("should decrease quantity on hand on negative delta", () => {
        const balance = WarehouseInventoryBalanceEntity.create({
          branchId: validBranchId,
          variantId: validVariantId,
          quantityOnHand: 100,
        });

        balance.applyDelta(-30);
        expect(balance.quantityOnHand).toBe(70);
      });

      it("should throw BusinessRuleError when negative delta would cause negative balance", () => {
        const balance = WarehouseInventoryBalanceEntity.create({
          branchId: validBranchId,
          variantId: validVariantId,
          quantityOnHand: 50,
        });

        expect(() => balance.applyDelta(-60)).toThrow(BusinessRuleError);
      });

      it("should throw BusinessRuleError when delta reduces stock below reserved quantity", () => {
        const balance = WarehouseInventoryBalanceEntity.create({
          branchId: validBranchId,
          variantId: validVariantId,
          quantityOnHand: 100,
          quantityReserved: 40,
        });

        // 100 - 70 = 30, which is less than 40 reserved!
        expect(() => balance.applyDelta(-70)).toThrow(BusinessRuleError);
      });

      it("should throw ValidationError if delta is zero", () => {
        const balance = WarehouseInventoryBalanceEntity.create({
          branchId: validBranchId,
          variantId: validVariantId,
          quantityOnHand: 100,
        });

        expect(() => balance.applyDelta(0)).toThrow(ValidationError);
      });

      it("should throw ValidationError if delta is not an integer", () => {
        const balance = WarehouseInventoryBalanceEntity.create({
          branchId: validBranchId,
          variantId: validVariantId,
          quantityOnHand: 100,
        });

        expect(() => balance.applyDelta(5.5)).toThrow(ValidationError);
      });
    });

    describe("reservation operations", () => {
      it("should successfully reserve available stock", () => {
        const balance = WarehouseInventoryBalanceEntity.create({
          branchId: validBranchId,
          variantId: validVariantId,
          quantityOnHand: 100,
          quantityReserved: 20,
        });

        // available = 80
        balance.reserve(30);
        expect(balance.quantityReserved).toBe(50);
        expect(balance.availableQuantity).toBe(50);
      });

      it("should throw BusinessRuleError when reservation exceeds available stock", () => {
        const balance = WarehouseInventoryBalanceEntity.create({
          branchId: validBranchId,
          variantId: validVariantId,
          quantityOnHand: 50,
          quantityReserved: 30,
        });

        // available = 20
        expect(() => balance.reserve(25)).toThrow(BusinessRuleError);
      });

      it("should successfully release reserved stock", () => {
        const balance = WarehouseInventoryBalanceEntity.create({
          branchId: validBranchId,
          variantId: validVariantId,
          quantityOnHand: 100,
          quantityReserved: 40,
        });

        balance.releaseReservation(20);
        expect(balance.quantityReserved).toBe(20);
        expect(balance.availableQuantity).toBe(80);
      });

      it("should throw BusinessRuleError when releasing more than reserved", () => {
        const balance = WarehouseInventoryBalanceEntity.create({
          branchId: validBranchId,
          variantId: validVariantId,
          quantityOnHand: 100,
          quantityReserved: 10,
        });

        expect(() => balance.releaseReservation(15)).toThrow(BusinessRuleError);
      });

      it("should successfully fulfill a reservation", () => {
        const balance = WarehouseInventoryBalanceEntity.create({
          branchId: validBranchId,
          variantId: validVariantId,
          quantityOnHand: 100,
          quantityReserved: 40,
        });

        balance.fulfillReservation(30);
        expect(balance.quantityOnHand).toBe(70);
        expect(balance.quantityReserved).toBe(10);
        expect(balance.availableQuantity).toBe(60);
      });
    });

    it("should correctly project crate breakdown using getCrateBreakdown", () => {
      const balance = WarehouseInventoryBalanceEntity.create({
        branchId: validBranchId,
        variantId: validVariantId,
        quantityOnHand: 248,
      });

      const breakdown = balance.getCrateBreakdown(24);
      expect(breakdown.crates).toBe(10);
      expect(breakdown.looseUnits).toBe(8);
      expect(breakdown.formatted).toBe("10 crates, 8 units");
    });

    it("should export primitives cleanly", () => {
      const balance = WarehouseInventoryBalanceEntity.create({
        branchId: validBranchId,
        variantId: validVariantId,
        quantityOnHand: 120,
        quantityReserved: 20,
      });

      const primitives = balance.toPrimitives();
      expect(primitives.branchId).toBe(validBranchId);
      expect(primitives.variantId).toBe(validVariantId);
      expect(primitives.quantityOnHand).toBe(120);
      expect(primitives.quantityReserved).toBe(20);
    });
  });

  // =========================================================================
  // 3. InventoryMovementEntity
  // =========================================================================
  describe("InventoryMovementEntity", () => {
    it("should create a valid inventory movement entity", () => {
      const movement = InventoryMovementEntity.create({
        movementType: STOCK_MOVEMENT_TYPES.PURCHASE_RECEIPT,
        variantId: validVariantId,
        quantityDelta: 240,
        destinationBranchId: validBranchId,
        performedByUserId: validUserId,
        referenceType: "FACTORY_INVOICE",
        referenceId: randomUUID(),
        batchNumber: "LOT-2026-09",
        notes: "Factory delivery batch",
      });

      expect(movement.id).toBeDefined();
      expect(movement.movementType).toBe(STOCK_MOVEMENT_TYPES.PURCHASE_RECEIPT);
      expect(movement.variantId).toBe(validVariantId);
      expect(movement.quantityDelta).toBe(240);
      expect(movement.destinationBranchId).toBe(validBranchId);
      expect(movement.performedByUserId).toBe(validUserId);
      expect(movement.referenceType).toBe("FACTORY_INVOICE");
      expect(movement.createdAt).toBeInstanceOf(Date);
    });

    it("should reconstitute an inventory movement entity from primitives", () => {
      const fixedId = randomUUID();
      const fixedDate = new Date("2026-09-02T10:00:00Z");

      const movement = InventoryMovementEntity.reconstitute({
        id: fixedId,
        movementType: STOCK_MOVEMENT_TYPES.ADJUSTMENT_ADD,
        variantId: validVariantId,
        quantityDelta: 12,
        sourceBranchId: null,
        sourceVehicleId: null,
        destinationBranchId: validBranchId,
        destinationVehicleId: null,
        performedByUserId: validUserId,
        referenceType: "MANUAL_COUNT",
        referenceId: null,
        batchNumber: null,
        notes: "Audited stock count",
        createdAt: fixedDate,
      });

      expect(movement.id).toBe(fixedId);
      expect(movement.createdAt).toEqual(fixedDate);
      expect(movement.quantityDelta).toBe(12);
    });

    it("should reject invalid movement type", () => {
      expect(() =>
        InventoryMovementEntity.create({
          movementType: "INVALID_TYPE" as any,
          variantId: validVariantId,
          quantityDelta: 50,
        }),
      ).toThrow(ValidationError);
    });

    it("should reject zero quantity delta", () => {
      expect(() =>
        InventoryMovementEntity.create({
          movementType: STOCK_MOVEMENT_TYPES.ADJUSTMENT_ADD,
          variantId: validVariantId,
          quantityDelta: 0,
          notes: "Testing zero",
        }),
      ).toThrow(ValidationError);
    });

    it("should reject non-integer quantity delta", () => {
      expect(() =>
        InventoryMovementEntity.create({
          movementType: STOCK_MOVEMENT_TYPES.ADJUSTMENT_ADD,
          variantId: validVariantId,
          quantityDelta: 10.5,
          notes: "Testing non-integer",
        }),
      ).toThrow(ValidationError);
    });

    it("should reject same-branch inter-branch transfer", () => {
      expect(() =>
        InventoryMovementEntity.create({
          movementType: STOCK_MOVEMENT_TYPES.TRANSFER_OUT,
          variantId: validVariantId,
          quantityDelta: -50,
          sourceBranchId: validBranchId,
          destinationBranchId: validBranchId, // same!
        }),
      ).toThrow(ValidationError);
    });

    it("should reject manual adjustment without notes or justification", () => {
      expect(() =>
        InventoryMovementEntity.create({
          movementType: STOCK_MOVEMENT_TYPES.ADJUSTMENT_SUBTRACT,
          variantId: validVariantId,
          quantityDelta: -10,
          notes: "",
        }),
      ).toThrow(ValidationError);

      expect(() =>
        InventoryMovementEntity.create({
          movementType: STOCK_MOVEMENT_TYPES.ADJUSTMENT_ADD,
          variantId: validVariantId,
          quantityDelta: 10,
          notes: " ",
        }),
      ).toThrow(ValidationError);
    });

    it("should allow negative quantity delta for outbound movements", () => {
      const movement = InventoryMovementEntity.create({
        movementType: STOCK_MOVEMENT_TYPES.TRANSFER_OUT,
        variantId: validVariantId,
        quantityDelta: -100,
        sourceBranchId: validBranchId,
        destinationBranchId: validDestBranchId,
      });

      expect(movement.quantityDelta).toBe(-100);
    });

    it("should export movement primitives cleanly", () => {
      const movement = InventoryMovementEntity.create({
        movementType: STOCK_MOVEMENT_TYPES.PURCHASE_RECEIPT,
        variantId: validVariantId,
        quantityDelta: 24,
        destinationBranchId: validBranchId,
      });

      const primitives = movement.toPrimitives();
      expect(primitives.movementType).toBe(
        STOCK_MOVEMENT_TYPES.PURCHASE_RECEIPT,
      );
      expect(primitives.quantityDelta).toBe(24);
      expect(primitives.variantId).toBe(validVariantId);
    });
  });
});
