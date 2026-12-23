import { describe, it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import {
  VEHICLE_STATUS,
  VEHICLE_LOADING_STATUS,
  VEHICLE_RETURN_TYPE,
} from "@occd/config";
import {
  calculateCrateBreakdown,
  toBaseUnits,
} from "../src/modules/fleet/domain/fleet.types.js";
import { VehicleEntity } from "../src/modules/fleet/domain/vehicle.entity.js";
import { DriverEntity } from "../src/modules/fleet/domain/driver.entity.js";
import { VehicleInventoryBalanceEntity } from "../src/modules/fleet/domain/vehicle-balance.entity.js";
import {
  VehicleLoadingDocumentEntity,
  VehicleLoadingLineEntity,
} from "../src/modules/fleet/domain/vehicle-loading.entity.js";
import {
  VehicleReturnDocumentEntity,
  VehicleReturnLineEntity,
} from "../src/modules/fleet/domain/vehicle-return.entity.js";
import {
  ValidationError,
  BusinessRuleError,
} from "../src/shared/errors/app-error.js";

describe("Milestone 4 — Fleet Domain Layer & Invariants Test Suite", () => {
  const branchA = randomUUID();
  const branchB = randomUUID();
  const userId = randomUUID();
  const variantA = randomUUID();
  const variantB = randomUUID();

  // =========================================================================
  // 1. Pure Calculation Functions
  // =========================================================================
  describe("Fleet Pure Calculation Functions", () => {
    it("calculateCrateBreakdown should correctly partition base units into crates and loose bottles", () => {
      const breakdown = calculateCrateBreakdown(125, 24);
      expect(breakdown.crates).toBe(5);
      expect(breakdown.looseUnits).toBe(5);
      expect(breakdown.totalUnits).toBe(125);
      expect(breakdown.formatted).toBe("5 crates, 5 units");
    });

    it("calculateCrateBreakdown should throw ValidationError for negative units or invalid unitsPerCrate", () => {
      expect(() => calculateCrateBreakdown(-10, 24)).toThrow(ValidationError);
      expect(() => calculateCrateBreakdown(100, 0)).toThrow(ValidationError);
    });

    it("toBaseUnits should calculate total units from crates and loose units", () => {
      expect(toBaseUnits({ crates: 10, looseUnits: 4 }, 24)).toBe(244);
      expect(toBaseUnits({ units: 50 }, 24)).toBe(50);
    });

    it("toBaseUnits should throw ValidationError for negative values", () => {
      expect(() => toBaseUnits({ crates: -1 }, 24)).toThrow(ValidationError);
      expect(() => toBaseUnits({ looseUnits: -5 }, 24)).toThrow(
        ValidationError,
      );
    });
  });

  // =========================================================================
  // 2. VehicleEntity
  // =========================================================================
  describe("VehicleEntity", () => {
    it("should create a valid vehicle with defaults", () => {
      const vehicle = VehicleEntity.create({
        branchId: branchA,
        code: "trk-01",
        plateNumber: "et-3-12345",
        model: "Isuzu NPR",
        capacityCrates: 250,
      });

      expect(vehicle.id).toBeDefined();
      expect(vehicle.branchId).toBe(branchA);
      expect(vehicle.code).toBe("TRK-01");
      expect(vehicle.plateNumber).toBe("ET-3-12345");
      expect(vehicle.model).toBe("Isuzu NPR");
      expect(vehicle.capacityCrates).toBe(250);
      expect(vehicle.status).toBe(VEHICLE_STATUS.ACTIVE);
      expect(vehicle.isActive).toBe(true);
    });

    it("should reconstitute an existing vehicle from primitives", () => {
      const id = randomUUID();
      const now = new Date();
      const vehicle = VehicleEntity.reconstitute({
        id,
        branchId: branchA,
        code: "TRK-02",
        plateNumber: "ET-4-99999",
        model: "Fuso Canter",
        capacityCrates: 300,
        status: VEHICLE_STATUS.MAINTENANCE,
        isActive: false,
        createdAt: now,
        updatedAt: now,
      });

      expect(vehicle.id).toBe(id);
      expect(vehicle.status).toBe(VEHICLE_STATUS.MAINTENANCE);
      expect(vehicle.isActive).toBe(false);
      const prim = vehicle.toPrimitives();
      expect(prim.id).toBe(id);
      expect(prim.capacityCrates).toBe(300);
    });

    it("should reject invalid vehicle attributes", () => {
      expect(() =>
        VehicleEntity.create({
          branchId: "invalid-uuid",
          code: "TRK-01",
          plateNumber: "ET-3-12345",
          capacityCrates: 100,
        }),
      ).toThrow(ValidationError);

      expect(() =>
        VehicleEntity.create({
          branchId: branchA,
          code: "",
          plateNumber: "ET-3-12345",
          capacityCrates: 100,
        }),
      ).toThrow(ValidationError);

      expect(() =>
        VehicleEntity.create({
          branchId: branchA,
          code: "TRK-01",
          plateNumber: "",
          capacityCrates: 100,
        }),
      ).toThrow(ValidationError);

      expect(() =>
        VehicleEntity.create({
          branchId: branchA,
          code: "TRK-01",
          plateNumber: "ET-3-12345",
          capacityCrates: 0,
        }),
      ).toThrow(ValidationError);

      expect(() =>
        VehicleEntity.create({
          branchId: branchA,
          code: "TRK-01",
          plateNumber: "ET-3-12345",
          capacityCrates: 2500,
        }),
      ).toThrow(ValidationError);
    });

    it("should update vehicle details", () => {
      const vehicle = VehicleEntity.create({
        branchId: branchA,
        code: "TRK-01",
        plateNumber: "ET-3-12345",
        capacityCrates: 200,
      });

      vehicle.updateDetails({
        code: "trk-01-rev",
        plateNumber: "et-3-55555",
        model: "Hino 300",
        capacityCrates: 220,
      });

      expect(vehicle.code).toBe("TRK-01-REV");
      expect(vehicle.plateNumber).toBe("ET-3-55555");
      expect(vehicle.model).toBe("Hino 300");
      expect(vehicle.capacityCrates).toBe(220);
    });

    it("should transition status to MAINTENANCE when stock on hand is zero", () => {
      const vehicle = VehicleEntity.create({
        branchId: branchA,
        code: "TRK-01",
        plateNumber: "ET-3-12345",
        capacityCrates: 200,
      });

      vehicle.changeStatus(VEHICLE_STATUS.MAINTENANCE, 0);
      expect(vehicle.status).toBe(VEHICLE_STATUS.MAINTENANCE);
    });

    it("should throw BusinessRuleError when transitioning to MAINTENANCE with positive stock on hand", () => {
      const vehicle = VehicleEntity.create({
        branchId: branchA,
        code: "TRK-01",
        plateNumber: "ET-3-12345",
        capacityCrates: 200,
      });

      expect(() =>
        vehicle.changeStatus(VEHICLE_STATUS.MAINTENANCE, 48),
      ).toThrow(BusinessRuleError);
      expect(() => vehicle.changeStatus(VEHICLE_STATUS.RETIRED, 12)).toThrow(
        BusinessRuleError,
      );
    });

    it("should enforce zero stock when deactivating", () => {
      const vehicle = VehicleEntity.create({
        branchId: branchA,
        code: "TRK-01",
        plateNumber: "ET-3-12345",
        capacityCrates: 200,
      });

      expect(() => vehicle.deactivate(10)).toThrow(BusinessRuleError);
      vehicle.deactivate(0);
      expect(vehicle.isActive).toBe(false);

      vehicle.activate();
      expect(vehicle.isActive).toBe(true);
    });

    it("should validate if vehicle can be loaded", () => {
      const vehicle = VehicleEntity.create({
        branchId: branchA,
        code: "TRK-01",
        plateNumber: "ET-3-12345",
        capacityCrates: 200,
      });

      expect(() => vehicle.validateCanBeLoaded()).not.toThrow();

      vehicle.changeStatus(VEHICLE_STATUS.MAINTENANCE);
      expect(() => vehicle.validateCanBeLoaded()).toThrow(BusinessRuleError);

      vehicle.changeStatus(VEHICLE_STATUS.ACTIVE);
      vehicle.deactivate();
      expect(() => vehicle.validateCanBeLoaded()).toThrow(BusinessRuleError);
    });

    it("should validate crate capacity", () => {
      const vehicle = VehicleEntity.create({
        branchId: branchA,
        code: "TRK-01",
        plateNumber: "ET-3-12345",
        capacityCrates: 150,
      });

      expect(() => vehicle.validateCrateCapacity(150)).not.toThrow();
      expect(() => vehicle.validateCrateCapacity(151)).toThrow(
        BusinessRuleError,
      );
      expect(() => vehicle.validateCrateCapacity(0)).toThrow(ValidationError);
      expect(() => vehicle.validateCrateCapacity(-5)).toThrow(ValidationError);
    });
  });

  // =========================================================================
  // 3. DriverEntity
  // =========================================================================
  describe("DriverEntity", () => {
    it("should create a valid driver profile", () => {
      const driver = DriverEntity.create({
        userId,
        branchId: branchA,
        licenseNumber: "DL-123456",
        licenseExpiry: new Date("2030-01-01"),
      });

      expect(driver.id).toBeDefined();
      expect(driver.userId).toBe(userId);
      expect(driver.branchId).toBe(branchA);
      expect(driver.licenseNumber).toBe("DL-123456");
      expect(driver.assignedVehicleId).toBeNull();
      expect(driver.isActive).toBe(true);
    });

    it("should reconstitute driver from primitives", () => {
      const id = randomUUID();
      const vehicleId = randomUUID();
      const now = new Date();
      const driver = DriverEntity.reconstitute({
        id,
        userId,
        branchId: branchA,
        assignedVehicleId: vehicleId,
        licenseNumber: "DL-99999",
        licenseExpiry: new Date("2028-05-01"),
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });

      expect(driver.id).toBe(id);
      expect(driver.assignedVehicleId).toBe(vehicleId);
      const prim = driver.toPrimitives();
      expect(prim.assignedVehicleId).toBe(vehicleId);
    });

    it("should assign vehicle when branch matches and vehicle is active", () => {
      const driver = DriverEntity.create({
        userId,
        branchId: branchA,
        licenseNumber: "DL-123456",
        licenseExpiry: new Date("2030-01-01"),
      });

      const vehicleId = randomUUID();
      driver.assignVehicle({
        id: vehicleId,
        branchId: branchA,
        status: VEHICLE_STATUS.ACTIVE,
        isActive: true,
      });

      expect(driver.assignedVehicleId).toBe(vehicleId);

      driver.unassignVehicle();
      expect(driver.assignedVehicleId).toBeNull();
    });

    it("should reject vehicle assignment if vehicle branch differs from driver branch", () => {
      const driver = DriverEntity.create({
        userId,
        branchId: branchA,
        licenseNumber: "DL-123456",
      });

      expect(() =>
        driver.assignVehicle({
          id: randomUUID(),
          branchId: branchB, // Different branch!
          status: VEHICLE_STATUS.ACTIVE,
          isActive: true,
        }),
      ).toThrow(BusinessRuleError);
    });

    it("should reject vehicle assignment if vehicle is inactive or not in ACTIVE status", () => {
      const driver = DriverEntity.create({
        userId,
        branchId: branchA,
        licenseNumber: "DL-123456",
      });

      expect(() =>
        driver.assignVehicle({
          id: randomUUID(),
          branchId: branchA,
          status: VEHICLE_STATUS.MAINTENANCE,
          isActive: true,
        }),
      ).toThrow(BusinessRuleError);

      expect(() =>
        driver.assignVehicle({
          id: randomUUID(),
          branchId: branchA,
          status: VEHICLE_STATUS.ACTIVE,
          isActive: false,
        }),
      ).toThrow(BusinessRuleError);
    });

    it("should reject vehicle assignment if driver license is expired", () => {
      const driver = DriverEntity.create({
        userId,
        branchId: branchA,
        licenseNumber: "DL-123456",
        licenseExpiry: new Date("2020-01-01"), // Expired
      });

      expect(() =>
        driver.assignVehicle(
          {
            id: randomUUID(),
            branchId: branchA,
            status: VEHICLE_STATUS.ACTIVE,
            isActive: true,
          },
          new Date("2026-09-09"),
        ),
      ).toThrow(BusinessRuleError);
    });

    it("should handle driver activation and deactivation invariants", () => {
      const driver = DriverEntity.create({
        userId,
        branchId: branchA,
        licenseNumber: "DL-123456",
      });

      expect(() => driver.deactivate(true)).toThrow(BusinessRuleError);
      driver.deactivate(false);
      expect(driver.isActive).toBe(false);

      expect(() =>
        driver.assignVehicle({
          id: randomUUID(),
          branchId: branchA,
          status: VEHICLE_STATUS.ACTIVE,
          isActive: true,
        }),
      ).toThrow(BusinessRuleError);

      driver.activate();
      expect(driver.isActive).toBe(true);
    });
  });

  // =========================================================================
  // 4. VehicleInventoryBalanceEntity
  // =========================================================================
  describe("VehicleInventoryBalanceEntity", () => {
    const vehicleId = randomUUID();

    it("should create and reconstitute a mobile vehicle balance", () => {
      const balance = VehicleInventoryBalanceEntity.create({
        vehicleId,
        variantId: variantA,
        quantityOnHand: 120,
      });

      expect(balance.id).toBeDefined();
      expect(balance.vehicleId).toBe(vehicleId);
      expect(balance.variantId).toBe(variantA);
      expect(balance.quantityOnHand).toBe(120);

      const prim = balance.toPrimitives();
      const reconstituted = VehicleInventoryBalanceEntity.reconstitute(prim);
      expect(reconstituted.quantityOnHand).toBe(120);
    });

    it("should reject negative initial quantity or non-integer", () => {
      expect(() =>
        VehicleInventoryBalanceEntity.create({
          vehicleId,
          variantId: variantA,
          quantityOnHand: -10,
        }),
      ).toThrow(ValidationError);

      expect(() =>
        VehicleInventoryBalanceEntity.create({
          vehicleId,
          variantId: variantA,
          quantityOnHand: 12.5,
        }),
      ).toThrow(ValidationError);
    });

    it("should correctly credit and debit stock", () => {
      const balance = VehicleInventoryBalanceEntity.create({
        vehicleId,
        variantId: variantA,
        quantityOnHand: 100,
      });

      balance.credit(50);
      expect(balance.quantityOnHand).toBe(150);

      balance.debit(30);
      expect(balance.quantityOnHand).toBe(120);
    });

    it("should prevent overdraft (negative mobile stock balance)", () => {
      const balance = VehicleInventoryBalanceEntity.create({
        vehicleId,
        variantId: variantA,
        quantityOnHand: 20,
      });

      expect(() => balance.debit(25)).toThrow(BusinessRuleError);
      expect(balance.quantityOnHand).toBe(20);
    });

    it("should project crate breakdown accurately", () => {
      const balance = VehicleInventoryBalanceEntity.create({
        vehicleId,
        variantId: variantA,
        quantityOnHand: 50,
      });

      const breakdown = balance.getCrateBreakdown(24);
      expect(breakdown.crates).toBe(2);
      expect(breakdown.looseUnits).toBe(2);
      expect(breakdown.totalUnits).toBe(50);
    });
  });

  // =========================================================================
  // 5. VehicleLoadingDocumentEntity & Lines
  // =========================================================================
  describe("VehicleLoadingDocumentEntity & VehicleLoadingLineEntity", () => {
    const vehicleId = randomUUID();
    const driverId = randomUUID();
    const loadedByUserId = randomUUID();
    const confirmedByUserId = randomUUID();

    it("should create loading lines and validate total units calculation", () => {
      const line = VehicleLoadingLineEntity.create({
        loadingDocumentId: randomUUID(),
        variantId: variantA,
        crates: 5,
        looseUnits: 4,
        unitsPerCrate: 24,
      });

      expect(line.crates).toBe(5);
      expect(line.looseUnits).toBe(4);
      expect(line.totalUnits).toBe(124);

      const prim = line.toPrimitives();
      const reconstituted = VehicleLoadingLineEntity.reconstitute(prim);
      expect(reconstituted.totalUnits).toBe(124);
    });

    it("should reject loading line with zero crates and zero loose units", () => {
      expect(() =>
        VehicleLoadingLineEntity.create({
          loadingDocumentId: randomUUID(),
          variantId: variantA,
          crates: 0,
          looseUnits: 0,
          unitsPerCrate: 24,
        }),
      ).toThrow(ValidationError);
    });

    it("should manage document lifecycle: create DRAFT, set lines, and confirm", () => {
      const doc = VehicleLoadingDocumentEntity.create({
        documentNumber: "VLD-AA-20260909-0001",
        branchId: branchA,
        vehicleId,
        driverId,
        loadedByUserId,
      });

      expect(doc.status).toBe(VEHICLE_LOADING_STATUS.DRAFT);
      expect(doc.lines.length).toBe(0);

      const line1 = VehicleLoadingLineEntity.create({
        loadingDocumentId: doc.id,
        variantId: variantA,
        crates: 10,
        looseUnits: 0,
        unitsPerCrate: 24,
      });
      const line2 = VehicleLoadingLineEntity.create({
        loadingDocumentId: doc.id,
        variantId: variantB,
        crates: 5,
        looseUnits: 6,
        unitsPerCrate: 24,
      });

      doc.setLines([line1, line2]);
      expect(doc.lines.length).toBe(2);
      expect(doc.totalCrates).toBe(15);
      expect(doc.totalBaseUnits).toBe(240 + 126);

      // Confirm with vehicle capacity check (capacity = 20 crates)
      doc.confirm(confirmedByUserId, 20);
      expect(doc.status).toBe(VEHICLE_LOADING_STATUS.CONFIRMED);
      expect(doc.confirmedByUserId).toBe(confirmedByUserId);
      expect(doc.confirmedAt).toBeInstanceOf(Date);
    });

    it("should reject confirmation when total crates exceeds vehicle capacity", () => {
      const doc = VehicleLoadingDocumentEntity.create({
        documentNumber: "VLD-AA-20260909-0002",
        branchId: branchA,
        vehicleId,
        driverId,
        loadedByUserId,
      });

      const line = VehicleLoadingLineEntity.create({
        loadingDocumentId: doc.id,
        variantId: variantA,
        crates: 25,
        looseUnits: 0,
        unitsPerCrate: 24,
      });
      doc.setLines([line]);

      // Capacity is 20 crates, but doc has 25 crates!
      expect(() => doc.confirm(confirmedByUserId, 20)).toThrow(
        BusinessRuleError,
      );
      expect(doc.status).toBe(VEHICLE_LOADING_STATUS.DRAFT);
    });

    it("should reject confirmation of loading document with zero lines", () => {
      const doc = VehicleLoadingDocumentEntity.create({
        documentNumber: "VLD-AA-20260909-0003",
        branchId: branchA,
        vehicleId,
        driverId,
        loadedByUserId,
      });

      expect(() => doc.confirm(confirmedByUserId)).toThrow(BusinessRuleError);
    });

    it("should cancel DRAFT document and disallow modification once confirmed/cancelled", () => {
      const doc = VehicleLoadingDocumentEntity.create({
        documentNumber: "VLD-AA-20260909-0004",
        branchId: branchA,
        vehicleId,
        driverId,
        loadedByUserId,
      });

      doc.cancel();
      expect(doc.status).toBe(VEHICLE_LOADING_STATUS.CANCELLED);

      expect(() => doc.confirm(confirmedByUserId)).toThrow(BusinessRuleError);
      expect(() => doc.setLines([])).toThrow(BusinessRuleError);
    });
  });

  // =========================================================================
  // 6. VehicleReturnDocumentEntity & Lines
  // =========================================================================
  describe("VehicleReturnDocumentEntity & VehicleReturnLineEntity", () => {
    const vehicleId = randomUUID();
    const driverId = randomUUID();
    const receivedByUserId = randomUUID();

    it("should create return lines distinguishing SALEABLE and DAMAGED stock", () => {
      const returnDocId = randomUUID();
      const saleableLine = VehicleReturnLineEntity.create({
        returnDocumentId: returnDocId,
        variantId: variantA,
        returnType: VEHICLE_RETURN_TYPE.SALEABLE,
        crates: 3,
        looseUnits: 0,
        unitsPerCrate: 24,
      });
      const damagedLine = VehicleReturnLineEntity.create({
        returnDocumentId: returnDocId,
        variantId: variantA,
        returnType: VEHICLE_RETURN_TYPE.DAMAGED,
        crates: 0,
        looseUnits: 4,
        unitsPerCrate: 24,
      });

      expect(saleableLine.returnType).toBe(VEHICLE_RETURN_TYPE.SALEABLE);
      expect(saleableLine.totalUnits).toBe(72);
      expect(damagedLine.returnType).toBe(VEHICLE_RETURN_TYPE.DAMAGED);
      expect(damagedLine.totalUnits).toBe(4);

      const doc = VehicleReturnDocumentEntity.create({
        documentNumber: "VRD-AA-20260909-0001",
        branchId: branchA,
        vehicleId,
        driverId,
        receivedByUserId,
        lines: [saleableLine, damagedLine],
      });

      expect(doc.totalSaleableUnits).toBe(72);
      expect(doc.totalDamagedUnits).toBe(4);
      expect(doc.totalUnits).toBe(76);

      const prim = doc.toPrimitives();
      const reconstituted = VehicleReturnDocumentEntity.reconstitute(prim);
      expect(reconstituted.totalSaleableUnits).toBe(72);
      expect(reconstituted.totalDamagedUnits).toBe(4);
    });

    it("should reject return document with no lines", () => {
      expect(() =>
        VehicleReturnDocumentEntity.create({
          documentNumber: "VRD-AA-20260909-0002",
          branchId: branchA,
          vehicleId,
          driverId,
          receivedByUserId,
          lines: [],
        }),
      ).toThrow(ValidationError);
    });
  });
});
