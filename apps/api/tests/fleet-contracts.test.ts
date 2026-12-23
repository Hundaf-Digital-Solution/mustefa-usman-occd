import { describe, it, expect } from "vitest";
import {
  VehicleDtoSchema,
  CreateVehicleInputSchema,
  UpdateVehicleInputSchema,
  VehiclesQuerySchema,
  DriverDtoSchema,
  AssignDriverInputSchema,
  UnassignDriverInputSchema,
  VehicleBalanceDtoSchema,
  VehicleBalancesQuerySchema,
  VehicleLoadingLineItemInputSchema,
  RecordVehicleLoadingInputSchema,
  VehicleLoadingDocumentDtoSchema,
  VehicleReturnLineItemInputSchema,
  RecordVehicleReturnInputSchema,
  VehicleReturnDocumentDtoSchema,
  VEHICLE_STATUS,
  VEHICLE_LOADING_STATUS,
  VEHICLE_RETURN_TYPE,
} from "@occd/contracts";

describe("Milestone 4: Fleet & Mobile Inventory Shared Contracts", () => {
  const validUuid = "11111111-1111-4111-8111-111111111111";
  const validBranchId = "22222222-2222-4222-8222-222222222222";
  const validVehicleId = "33333333-3333-4333-8333-333333333333";
  const validDriverId = "44444444-4444-4444-8444-444444444444";
  const validUserId = "55555555-5555-4555-8555-555555555555";
  const validVariantId = "66666666-6666-4666-8666-666666666666";

  // ============================================================
  // 1. Vehicle Contracts
  // ============================================================
  describe("Vehicle Master Contracts", () => {
    it("should validate a valid VehicleDto", () => {
      const dto = {
        id: validVehicleId,
        branchId: validBranchId,
        code: "TRK-ROBE-01",
        plateNumber: "ET-3-48210",
        model: "Isuzu NPR",
        capacityCrates: 350,
        status: VEHICLE_STATUS.ACTIVE,
        isActive: true,
        assignedDriverId: validDriverId,
        assignedDriverName: "Abebe Driver",
        branchName: "Bale Robe Branch",
        branchCode: "BALE_ROBE",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const parsed = VehicleDtoSchema.parse(dto);
      expect(parsed.code).toBe("TRK-ROBE-01");
      expect(parsed.status).toBe("ACTIVE");
      expect(parsed.capacityCrates).toBe(350);
    });

    it("should validate CreateVehicleInputSchema", () => {
      const input = {
        branchId: validBranchId,
        code: "TRK-GINIR-01",
        plateNumber: "ET-3-99123",
        model: "Isuzu FSR",
        capacityCrates: 500,
        status: "ACTIVE",
        isActive: true,
      };

      const parsed = CreateVehicleInputSchema.parse(input);
      expect(parsed.capacityCrates).toBe(500);
      expect(parsed.status).toBe(VEHICLE_STATUS.ACTIVE);
    });

    it("should reject CreateVehicleInput with non-positive crate capacity", () => {
      const input = {
        branchId: validBranchId,
        code: "TRK-ERR-01",
        plateNumber: "ET-3-00000",
        capacityCrates: 0,
      };

      expect(() => CreateVehicleInputSchema.parse(input)).toThrow(
        /greater than zero/,
      );
    });

    it("should reject CreateVehicleInput with invalid UUID", () => {
      const input = {
        branchId: "invalid-uuid",
        code: "TRK-01",
        plateNumber: "ET-3-00000",
        capacityCrates: 300,
      };

      expect(() => CreateVehicleInputSchema.parse(input)).toThrow(
        /Invalid branch UUID/,
      );
    });

    it("should validate UpdateVehicleInputSchema with partial fields", () => {
      const partial = {
        status: VEHICLE_STATUS.MAINTENANCE,
        capacityCrates: 400,
      };

      const parsed = UpdateVehicleInputSchema.parse(partial);
      expect(parsed.status).toBe("MAINTENANCE");
      expect(parsed.capacityCrates).toBe(400);
    });

    it("should validate VehiclesQuerySchema with pagination defaults", () => {
      const query = {
        branchId: validBranchId,
        status: "ACTIVE",
        search: "Isuzu",
        page: "2",
        limit: "20",
      };

      const parsed = VehiclesQuerySchema.parse(query);
      expect(parsed.branchId).toBe(validBranchId);
      expect(parsed.page).toBe(2);
      expect(parsed.limit).toBe(20);
    });
  });

  // ============================================================
  // 2. Driver & Assignment Contracts
  // ============================================================
  describe("Driver & Assignment Contracts", () => {
    it("should validate DriverDtoSchema", () => {
      const driver = {
        id: validDriverId,
        userId: validUserId,
        fullName: "Bekele Tesfaye",
        username: "bekele.driver",
        phone: "+251911000000",
        branchId: validBranchId,
        branchName: "Bale Robe Branch",
        branchCode: "BALE_ROBE",
        assignedVehicleId: validVehicleId,
        assignedVehiclePlate: "ET-3-48210",
        assignedVehicleCode: "TRK-ROBE-01",
        licenseNumber: "LIC-ETH-2024-9988",
        licenseExpiry: "2028-12-31T00:00:00.000Z",
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const parsed = DriverDtoSchema.parse(driver);
      expect(parsed.fullName).toBe("Bekele Tesfaye");
      expect(parsed.assignedVehicleCode).toBe("TRK-ROBE-01");
    });

    it("should validate AssignDriverInputSchema", () => {
      const input = {
        driverId: validDriverId,
        vehicleId: validVehicleId,
      };

      const parsed = AssignDriverInputSchema.parse(input);
      expect(parsed.driverId).toBe(validDriverId);
      expect(parsed.vehicleId).toBe(validVehicleId);
    });

    it("should validate UnassignDriverInputSchema", () => {
      const input = {
        vehicleId: validVehicleId,
      };

      const parsed = UnassignDriverInputSchema.parse(input);
      expect(parsed.vehicleId).toBe(validVehicleId);
    });
  });

  // ============================================================
  // 3. Vehicle Mobile Inventory Balance Contracts
  // ============================================================
  describe("Vehicle Inventory Balance Contracts", () => {
    it("should validate VehicleBalanceDtoSchema with crate projection", () => {
      const balance = {
        id: validUuid,
        vehicleId: validVehicleId,
        variantId: validVariantId,
        quantityOnHand: 245,
        crates: 10,
        looseUnits: 5,
        displayQuantity: "10 cr + 5 pcs",
        productName: "Coca-Cola Regular",
        productCode: "CC_REG",
        variantName: "350ml RGB",
        variantSku: "CC-350-RGB",
        packagingType: "RGB",
        unitsPerCrate: 24,
        vehiclePlateNumber: "ET-3-48210",
        vehicleCode: "TRK-ROBE-01",
        updatedAt: new Date().toISOString(),
      };

      const parsed = VehicleBalanceDtoSchema.parse(balance);
      expect(parsed.quantityOnHand).toBe(245);
      expect(parsed.crates).toBe(10);
      expect(parsed.looseUnits).toBe(5);
      expect(parsed.displayQuantity).toBe("10 cr + 5 pcs");
    });

    it("should reject VehicleBalanceDtoSchema with negative stock", () => {
      const balance = {
        id: validUuid,
        vehicleId: validVehicleId,
        variantId: validVariantId,
        quantityOnHand: -5,
        updatedAt: new Date().toISOString(),
      };

      expect(() => VehicleBalanceDtoSchema.parse(balance)).toThrow(
        /non-negative/,
      );
    });

    it("should validate VehicleBalancesQuerySchema", () => {
      const query = {
        vehicleId: validVehicleId,
        search: "Coca",
        packagingType: "RGB",
      };

      const parsed = VehicleBalancesQuerySchema.parse(query);
      expect(parsed.vehicleId).toBe(validVehicleId);
      expect(parsed.packagingType).toBe("RGB");
    });
  });

  // ============================================================
  // 4. Vehicle Loading Manifest Contracts
  // ============================================================
  describe("Vehicle Loading Manifest Contracts", () => {
    it("should validate line item with crates and loose units", () => {
      const item = {
        variantId: validVariantId,
        crates: 15,
        looseUnits: 4,
        batchNumber: "LOT-2026-09",
      };

      const parsed = VehicleLoadingLineItemInputSchema.parse(item);
      expect(parsed.crates).toBe(15);
      expect(parsed.looseUnits).toBe(4);
    });

    it("should validate line item with direct units", () => {
      const item = {
        variantId: validVariantId,
        units: 364,
      };

      const parsed = VehicleLoadingLineItemInputSchema.parse(item);
      expect(parsed.units).toBe(364);
    });

    it("should reject line item with 0 crates, 0 loose, and no units", () => {
      const item = {
        variantId: validVariantId,
        crates: 0,
        looseUnits: 0,
      };

      expect(() => VehicleLoadingLineItemInputSchema.parse(item)).toThrow(
        /Must provide either positive units or positive crates\/loose units/,
      );
    });

    it("should validate RecordVehicleLoadingInputSchema with multiple items", () => {
      const manifest = {
        branchId: validBranchId,
        vehicleId: validVehicleId,
        driverId: validDriverId,
        notes: "Morning route loading for Robe retail kiosks",
        items: [
          { variantId: validVariantId, crates: 20, looseUnits: 0 },
          { variantId: validUuid, units: 120 },
        ],
      };

      const parsed = RecordVehicleLoadingInputSchema.parse(manifest);
      expect(parsed.items).toHaveLength(2);
      expect(parsed.driverId).toBe(validDriverId);
    });

    it("should reject RecordVehicleLoadingInputSchema with empty items array", () => {
      const manifest = {
        branchId: validBranchId,
        vehicleId: validVehicleId,
        driverId: validDriverId,
        items: [],
      };

      expect(() => RecordVehicleLoadingInputSchema.parse(manifest)).toThrow(
        /Loading manifest must contain at least one item/,
      );
    });

    it("should validate VehicleLoadingDocumentDtoSchema", () => {
      const doc = {
        id: validUuid,
        documentNumber: "VLD-ROBE-2026-0001",
        branchId: validBranchId,
        vehicleId: validVehicleId,
        driverId: validDriverId,
        status: VEHICLE_LOADING_STATUS.CONFIRMED,
        totalCrates: 25,
        totalBaseUnits: 600,
        loadedByUserId: validUserId,
        confirmedByUserId: validUserId,
        confirmedAt: new Date().toISOString(),
        notes: "Verified at warehouse gate",
        branchName: "Bale Robe Branch",
        vehiclePlateNumber: "ET-3-48210",
        vehicleCode: "TRK-ROBE-01",
        driverName: "Bekele Driver",
        loadedByUserName: "Loader Supervisor",
        items: [
          {
            id: validUuid,
            loadingDocumentId: validUuid,
            variantId: validVariantId,
            crates: 25,
            looseUnits: 0,
            totalUnits: 600,
            variantSku: "CC-350-RGB",
            productName: "Coca-Cola Regular",
            packagingType: "RGB",
            unitsPerCrate: 24,
            createdAt: new Date().toISOString(),
          },
        ],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const parsed = VehicleLoadingDocumentDtoSchema.parse(doc);
      expect(parsed.documentNumber).toBe("VLD-ROBE-2026-0001");
      expect(parsed.status).toBe("CONFIRMED");
      expect(parsed.totalBaseUnits).toBe(600);
      expect(parsed.items).toHaveLength(1);
    });
  });

  // ============================================================
  // 5. Vehicle Return & Reconciliation Contracts
  // ============================================================
  describe("Vehicle Return & Reconciliation Contracts", () => {
    it("should validate VehicleReturnLineItemInputSchema for saleable stock", () => {
      const item = {
        variantId: validVariantId,
        returnType: VEHICLE_RETURN_TYPE.SALEABLE,
        crates: 5,
        looseUnits: 2,
      };

      const parsed = VehicleReturnLineItemInputSchema.parse(item);
      expect(parsed.returnType).toBe("SALEABLE");
      expect(parsed.crates).toBe(5);
    });

    it("should validate VehicleReturnLineItemInputSchema for damaged bottles", () => {
      const item = {
        variantId: validVariantId,
        returnType: VEHICLE_RETURN_TYPE.DAMAGED,
        units: 6,
        notes: "Broken on transit road",
      };

      const parsed = VehicleReturnLineItemInputSchema.parse(item);
      expect(parsed.returnType).toBe("DAMAGED");
      expect(parsed.units).toBe(6);
    });

    it("should validate RecordVehicleReturnInputSchema", () => {
      const input = {
        branchId: validBranchId,
        vehicleId: validVehicleId,
        driverId: validDriverId,
        notes: "Evening return after Robe route completion",
        items: [
          {
            variantId: validVariantId,
            returnType: VEHICLE_RETURN_TYPE.SALEABLE,
            crates: 4,
            looseUnits: 0,
          },
          {
            variantId: validVariantId,
            returnType: VEHICLE_RETURN_TYPE.DAMAGED,
            units: 3,
          },
        ],
      };

      const parsed = RecordVehicleReturnInputSchema.parse(input);
      expect(parsed.items).toHaveLength(2);
      expect(parsed.items[0]?.returnType).toBe("SALEABLE");
      expect(parsed.items[1]?.returnType).toBe("DAMAGED");
    });

    it("should validate VehicleReturnDocumentDtoSchema", () => {
      const doc = {
        id: validUuid,
        documentNumber: "VRD-ROBE-2026-0001",
        branchId: validBranchId,
        vehicleId: validVehicleId,
        driverId: validDriverId,
        status: "CONFIRMED",
        totalSaleableUnits: 96,
        totalDamagedUnits: 3,
        receivedByUserId: validUserId,
        notes: "Evening offload complete",
        branchName: "Bale Robe Branch",
        vehiclePlateNumber: "ET-3-48210",
        vehicleCode: "TRK-ROBE-01",
        driverName: "Bekele Driver",
        receivedByUserName: "Warehouse Receiver",
        items: [
          {
            id: validUuid,
            returnDocumentId: validUuid,
            variantId: validVariantId,
            returnType: VEHICLE_RETURN_TYPE.SALEABLE,
            crates: 4,
            looseUnits: 0,
            totalUnits: 96,
            variantSku: "CC-350-RGB",
            productName: "Coca-Cola Regular",
            packagingType: "RGB",
            createdAt: new Date().toISOString(),
          },
          {
            id: validUuid,
            returnDocumentId: validUuid,
            variantId: validVariantId,
            returnType: VEHICLE_RETURN_TYPE.DAMAGED,
            crates: 0,
            looseUnits: 3,
            totalUnits: 3,
            variantSku: "CC-350-RGB",
            productName: "Coca-Cola Regular",
            packagingType: "RGB",
            createdAt: new Date().toISOString(),
          },
        ],
        createdAt: new Date().toISOString(),
      };

      const parsed = VehicleReturnDocumentDtoSchema.parse(doc);
      expect(parsed.documentNumber).toBe("VRD-ROBE-2026-0001");
      expect(parsed.totalSaleableUnits).toBe(96);
      expect(parsed.totalDamagedUnits).toBe(3);
      expect(parsed.items).toHaveLength(2);
    });
  });
});
