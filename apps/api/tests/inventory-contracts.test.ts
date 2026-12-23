import { describe, it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import {
  STOCK_MOVEMENT_TYPES,
  WarehouseBalanceDtoSchema,
  InventoryBalancesQuerySchema,
  InventoryMovementDtoSchema,
  InventoryMovementsQuerySchema,
  RecordStockAdjustmentSchema,
  RecordStockReceiptSchema,
  RecordStockTransferSchema,
  InitializeOpeningBalanceSchema,
  CrateBreakdownSchema,
} from "@occd/contracts";

describe("Milestone 3 — Inventory Contracts & Schemas Test Suite", () => {
  const validBranchId = randomUUID();
  const validVariantId = randomUUID();
  const validDestBranchId = randomUUID();
  const validUserId = randomUUID();

  // =========================================================================
  // 1. Crate Breakdown Projection Schema
  // =========================================================================
  describe("CrateBreakdownSchema", () => {
    it("should accept valid crate breakdown projection", () => {
      const valid = {
        crates: 10,
        looseUnits: 4,
        totalUnits: 244,
        formatted: "10 crates, 4 bottles",
      };
      const result = CrateBreakdownSchema.safeParse(valid);
      expect(result.success).toBe(true);
    });

    it("should reject negative crates or loose units", () => {
      const invalid = {
        crates: -1,
        looseUnits: 4,
        totalUnits: 244,
        formatted: "invalid",
      };
      const result = CrateBreakdownSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });
  });

  // =========================================================================
  // 2. Warehouse Balance DTO & Query Schemas
  // =========================================================================
  describe("WarehouseBalanceDtoSchema", () => {
    it("should accept a valid warehouse balance DTO", () => {
      const validPayload = {
        id: randomUUID(),
        branchId: validBranchId,
        variantId: validVariantId,
        quantityOnHand: 240,
        quantityReserved: 24,
        availableQuantity: 216,
        crates: 10,
        looseUnits: 0,
        displayQuantity: "10 crates, 0 bottles",
        productName: "Coca-Cola 350ml RGB",
        productCode: "CC_RGB_350",
        variantName: "Standard Glass Bottle",
        variantSku: "CC-RGB-350",
        packagingType: "RGB",
        sizeVolume: "350ml",
        unitsPerCrate: 24,
        branchName: "Bale Robe Branch",
        branchCode: "BALE_ROBE",
        updatedAt: new Date().toISOString(),
      };

      const result = WarehouseBalanceDtoSchema.safeParse(validPayload);
      expect(result.success).toBe(true);
    });

    it("should reject invalid UUIDs for branchId and variantId", () => {
      const invalidPayload = {
        id: "not-a-uuid",
        branchId: "invalid-branch",
        variantId: "invalid-variant",
        quantityOnHand: 100,
        quantityReserved: 0,
        availableQuantity: 100,
        updatedAt: new Date().toISOString(),
      };

      const result = WarehouseBalanceDtoSchema.safeParse(invalidPayload);
      expect(result.success).toBe(false);
      if (!result.success) {
        const paths = result.error.issues.map((i) => i.path[0]);
        expect(paths).toContain("id");
        expect(paths).toContain("branchId");
        expect(paths).toContain("variantId");
      }
    });

    it("should reject negative quantityOnHand", () => {
      const invalidPayload = {
        id: randomUUID(),
        branchId: validBranchId,
        variantId: validVariantId,
        quantityOnHand: -10,
        quantityReserved: 0,
        availableQuantity: -10,
        updatedAt: new Date().toISOString(),
      };

      const result = WarehouseBalanceDtoSchema.safeParse(invalidPayload);
      expect(result.success).toBe(false);
    });
  });

  describe("InventoryBalancesQuerySchema", () => {
    it("should parse query with defaults", () => {
      const result = InventoryBalancesQuerySchema.safeParse({});
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.page).toBe(1);
        expect(result.data.limit).toBe(20);
        expect(result.data.sortOrder).toBe("desc");
      }
    });

    it("should parse valid filters including branchId and packagingType", () => {
      const query = {
        branchId: validBranchId,
        search: "Coca",
        packagingType: "RGB",
        lowStockOnly: "true",
        page: "2",
        limit: "50",
      };

      const result = InventoryBalancesQuerySchema.safeParse(query);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.branchId).toBe(validBranchId);
        expect(result.data.search).toBe("Coca");
        expect(result.data.packagingType).toBe("RGB");
        expect(result.data.lowStockOnly).toBe(true);
        expect(result.data.page).toBe(2);
        expect(result.data.limit).toBe(50);
      }
    });

    it("should reject invalid branchId in query", () => {
      const result = InventoryBalancesQuerySchema.safeParse({
        branchId: "invalid-branch-id",
      });
      expect(result.success).toBe(false);
    });
  });

  // =========================================================================
  // 3. Inventory Movement DTO & Query Schemas
  // =========================================================================
  describe("InventoryMovementDtoSchema", () => {
    it("should accept valid movement DTO with PURCHASE_RECEIPT", () => {
      const validMovement = {
        id: randomUUID(),
        movementType: STOCK_MOVEMENT_TYPES.PURCHASE_RECEIPT,
        variantId: validVariantId,
        quantityDelta: 480,
        sourceBranchId: null,
        destinationBranchId: validBranchId,
        performedByUserId: validUserId,
        referenceType: "FACTORY_INVOICE",
        referenceId: randomUUID(),
        batchNumber: "LOT-2026-09-01",
        notes: "Received from EABSC central plant",
        deltaCrates: 20,
        deltaLooseUnits: 0,
        variantSku: "CC-RGB-350",
        variantName: "Standard Glass Bottle",
        createdAt: new Date().toISOString(),
      };

      const result = InventoryMovementDtoSchema.safeParse(validMovement);
      expect(result.success).toBe(true);
    });

    it("should reject invalid movement type", () => {
      const invalidMovement = {
        id: randomUUID(),
        movementType: "NON_EXISTENT_MOVEMENT_TYPE",
        variantId: validVariantId,
        quantityDelta: 100,
        createdAt: new Date().toISOString(),
      };

      const result = InventoryMovementDtoSchema.safeParse(invalidMovement);
      expect(result.success).toBe(false);
    });

    it("should allow signed quantity delta (both positive and negative)", () => {
      const positiveResult = InventoryMovementDtoSchema.safeParse({
        id: randomUUID(),
        movementType: STOCK_MOVEMENT_TYPES.ADJUSTMENT_ADD,
        variantId: validVariantId,
        quantityDelta: 10,
        createdAt: new Date(),
      });
      expect(positiveResult.success).toBe(true);

      const negativeResult = InventoryMovementDtoSchema.safeParse({
        id: randomUUID(),
        movementType: STOCK_MOVEMENT_TYPES.ADJUSTMENT_SUBTRACT,
        variantId: validVariantId,
        quantityDelta: -10,
        createdAt: new Date(),
      });
      expect(negativeResult.success).toBe(true);
    });
  });

  describe("InventoryMovementsQuerySchema", () => {
    it("should validate movement query with valid movementType enum", () => {
      const query = {
        branchId: validBranchId,
        variantId: validVariantId,
        movementType: STOCK_MOVEMENT_TYPES.PURCHASE_RECEIPT,
        startDate: "2026-09-01",
        endDate: "2026-09-09",
      };

      const result = InventoryMovementsQuerySchema.safeParse(query);
      expect(result.success).toBe(true);
    });

    it("should reject query with unrecognized movementType", () => {
      const result = InventoryMovementsQuerySchema.safeParse({
        movementType: "FAKE_MOVEMENT",
      });
      expect(result.success).toBe(false);
    });
  });

  // =========================================================================
  // 4. Stock Adjustment Contract
  // =========================================================================
  describe("RecordStockAdjustmentSchema", () => {
    it("should accept valid stock adjustment with units", () => {
      const validAdjustment = {
        branchId: validBranchId,
        variantId: validVariantId,
        adjustmentType: "ADJUSTMENT_ADD",
        units: 48,
        reason: "COUNT_SURPLUS",
        notes: "Found extra case in warehouse corner",
      };

      const result = RecordStockAdjustmentSchema.safeParse(validAdjustment);
      expect(result.success).toBe(true);
    });

    it("should accept valid stock adjustment with crates and looseUnits", () => {
      const validAdjustment = {
        branchId: validBranchId,
        variantId: validVariantId,
        adjustmentType: "ADJUSTMENT_SUBTRACT",
        crates: 2,
        looseUnits: 5,
        reason: "BREAKAGE_WAREHOUSE",
        notes: "Broken in warehouse during unloading",
      };

      const result = RecordStockAdjustmentSchema.safeParse(validAdjustment);
      expect(result.success).toBe(true);
    });

    it("should reject adjustment when neither units nor crates/looseUnits are provided", () => {
      const invalidAdjustment = {
        branchId: validBranchId,
        variantId: validVariantId,
        adjustmentType: "ADJUSTMENT_ADD",
        reason: "AUDIT_RECONCILIATION",
      };

      const result = RecordStockAdjustmentSchema.safeParse(invalidAdjustment);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain(
          "Must provide either positive units or positive crates/loose units",
        );
      }
    });

    it("should reject invalid adjustment type", () => {
      const invalidAdjustment = {
        branchId: validBranchId,
        variantId: validVariantId,
        adjustmentType: "MULTIPLY_STOCK",
        units: 10,
        reason: "Testing invalid type",
      };

      const result = RecordStockAdjustmentSchema.safeParse(invalidAdjustment);
      expect(result.success).toBe(false);
    });

    it("should reject missing or empty reason", () => {
      const invalidAdjustment = {
        branchId: validBranchId,
        variantId: validVariantId,
        adjustmentType: "ADJUSTMENT_SUBTRACT",
        units: 10,
        reason: " ",
      };

      const result = RecordStockAdjustmentSchema.safeParse(invalidAdjustment);
      expect(result.success).toBe(false);
    });

    it("should reject negative units", () => {
      const invalidAdjustment = {
        branchId: validBranchId,
        variantId: validVariantId,
        adjustmentType: "ADJUSTMENT_SUBTRACT",
        units: -10,
        reason: "Negative count",
      };

      const result = RecordStockAdjustmentSchema.safeParse(invalidAdjustment);
      expect(result.success).toBe(false);
    });
  });

  // =========================================================================
  // 5. Stock Receipt Contract
  // =========================================================================
  describe("RecordStockReceiptSchema", () => {
    it("should accept valid stock receipt payload", () => {
      const validReceipt = {
        branchId: validBranchId,
        supplierReference: "INV-EABSC-2026-0819",
        notes: "Supplier truck arrival",
        items: [
          {
            variantId: validVariantId,
            crates: 50,
            looseUnits: 0,
            batchNumber: "LOT-9921",
          },
          {
            variantId: randomUUID(),
            units: 120,
          },
        ],
      };

      const result = RecordStockReceiptSchema.safeParse(validReceipt);
      expect(result.success).toBe(true);
    });

    it("should reject receipt with empty items array", () => {
      const invalidReceipt = {
        branchId: validBranchId,
        items: [],
      };

      const result = RecordStockReceiptSchema.safeParse(invalidReceipt);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain(
          "Receipt must contain at least one item",
        );
      }
    });

    it("should reject receipt item with invalid variant UUID", () => {
      const invalidReceipt = {
        branchId: validBranchId,
        items: [
          {
            variantId: "not-a-uuid",
            crates: 10,
          },
        ],
      };

      const result = RecordStockReceiptSchema.safeParse(invalidReceipt);
      expect(result.success).toBe(false);
    });

    it("should reject receipt item with no positive units or crates", () => {
      const invalidReceipt = {
        branchId: validBranchId,
        items: [
          {
            variantId: validVariantId,
            crates: 0,
            looseUnits: 0,
          },
        ],
      };

      const result = RecordStockReceiptSchema.safeParse(invalidReceipt);
      expect(result.success).toBe(false);
    });
  });

  // =========================================================================
  // 6. Stock Transfer Contract
  // =========================================================================
  describe("RecordStockTransferSchema", () => {
    it("should accept valid transfer between distinct branches", () => {
      const validTransfer = {
        sourceBranchId: validBranchId,
        destinationBranchId: validDestBranchId,
        notes: "Inter-branch stock rebalance for Bale Robe to Ginir",
        items: [
          {
            variantId: validVariantId,
            crates: 25,
            looseUnits: 0,
          },
        ],
      };

      const result = RecordStockTransferSchema.safeParse(validTransfer);
      expect(result.success).toBe(true);
    });

    it("should reject transfer when source and destination branch are identical", () => {
      const invalidTransfer = {
        sourceBranchId: validBranchId,
        destinationBranchId: validBranchId, // same!
        notes: "Same branch transfer",
        items: [
          {
            variantId: validVariantId,
            crates: 10,
          },
        ],
      };

      const result = RecordStockTransferSchema.safeParse(invalidTransfer);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain(
          "Source and destination branches cannot be the same",
        );
      }
    });

    it("should reject transfer with empty items array", () => {
      const invalidTransfer = {
        sourceBranchId: validBranchId,
        destinationBranchId: validDestBranchId,
        items: [],
      };

      const result = RecordStockTransferSchema.safeParse(invalidTransfer);
      expect(result.success).toBe(false);
    });

    it("should reject invalid UUIDs in transfer payload", () => {
      const invalidTransfer = {
        sourceBranchId: "invalid-source",
        destinationBranchId: "invalid-dest",
        items: [
          {
            variantId: validVariantId,
            units: 50,
          },
        ],
      };

      const result = RecordStockTransferSchema.safeParse(invalidTransfer);
      expect(result.success).toBe(false);
    });
  });

  // =========================================================================
  // 7. Opening Balance Contract
  // =========================================================================
  describe("InitializeOpeningBalanceSchema", () => {
    it("should accept valid opening balance initialization", () => {
      const validOpeningBalance = {
        branchId: validBranchId,
        notes: "Initial branch inventory setup",
        items: [
          {
            variantId: validVariantId,
            crates: 100,
            looseUnits: 0,
          },
          {
            variantId: randomUUID(),
            units: 500,
          },
        ],
      };

      const result =
        InitializeOpeningBalanceSchema.safeParse(validOpeningBalance);
      expect(result.success).toBe(true);
    });

    it("should reject opening balance with empty items array", () => {
      const invalidPayload = {
        branchId: validBranchId,
        items: [],
      };

      const result = InitializeOpeningBalanceSchema.safeParse(invalidPayload);
      expect(result.success).toBe(false);
    });

    it("should reject negative units in opening balance", () => {
      const invalidPayload = {
        branchId: validBranchId,
        items: [
          {
            variantId: validVariantId,
            units: -5,
          },
        ],
      };

      const result = InitializeOpeningBalanceSchema.safeParse(invalidPayload);
      expect(result.success).toBe(false);
    });

    it("should reject invalid branch UUID", () => {
      const invalidPayload = {
        branchId: "invalid-uuid",
        items: [
          {
            variantId: validVariantId,
            units: 50,
          },
        ],
      };

      const result = InitializeOpeningBalanceSchema.safeParse(invalidPayload);
      expect(result.success).toBe(false);
    });
  });
});
