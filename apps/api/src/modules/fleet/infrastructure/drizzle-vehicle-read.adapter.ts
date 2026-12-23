import { eq, and } from "drizzle-orm";
import { vehiclesTable } from "../../../infrastructure/database/schema/vehicles.schema.js";
import { driversTable } from "../../../infrastructure/database/schema/drivers.schema.js";
import { inventoryVehicleBalancesTable } from "../../../infrastructure/database/schema/inventory.schema.js";
import {
  VehicleReadPort,
  VehicleReadDto,
  DriverReadDto,
  VehicleBalanceReadDto,
} from "../application/ports/vehicle-read.port.js";
import { VEHICLE_STATUS } from "@occd/config";
import { type DbClient } from "./fleet-infrastructure.types.js";

/**
 * Inter-Module Read Adapter: Vehicle & Mobile Inventory
 *
 * Provides safe, decoupled read access to vehicle and mobile stock data for other modules
 * (Sales, Distribution, Mobile Reconciliation) without leaking internal fleet details.
 */
export class DrizzleVehicleReadAdapter implements VehicleReadPort {
  constructor(private readonly db: DbClient) {}

  async getVehicleById(id: string): Promise<VehicleReadDto | null> {
    const rows = await this.db
      .select({
        id: vehiclesTable.id,
        branchId: vehiclesTable.branchId,
        code: vehiclesTable.code,
        plateNumber: vehiclesTable.plateNumber,
        model: vehiclesTable.model,
        capacityCrates: vehiclesTable.capacityCrates,
        status: vehiclesTable.status,
        isActive: vehiclesTable.isActive,
      })
      .from(vehiclesTable)
      .where(eq(vehiclesTable.id, id))
      .limit(1);

    if (rows.length === 0) return null;
    return rows[0]!;
  }

  async getDriverByUserId(userId: string): Promise<DriverReadDto | null> {
    const rows = await this.db
      .select({
        id: driversTable.id,
        userId: driversTable.userId,
        branchId: driversTable.branchId,
        assignedVehicleId: driversTable.assignedVehicleId,
        licenseNumber: driversTable.licenseNumber,
        licenseExpiry: driversTable.licenseExpiry,
        isActive: driversTable.isActive,
      })
      .from(driversTable)
      .where(eq(driversTable.userId, userId))
      .limit(1);

    if (rows.length === 0) return null;
    return rows[0]!;
  }

  async getDriverById(id: string): Promise<DriverReadDto | null> {
    const rows = await this.db
      .select({
        id: driversTable.id,
        userId: driversTable.userId,
        branchId: driversTable.branchId,
        assignedVehicleId: driversTable.assignedVehicleId,
        licenseNumber: driversTable.licenseNumber,
        licenseExpiry: driversTable.licenseExpiry,
        isActive: driversTable.isActive,
      })
      .from(driversTable)
      .where(eq(driversTable.id, id))
      .limit(1);

    if (rows.length === 0) return null;
    return rows[0]!;
  }

  async getVehicleBalance(
    vehicleId: string,
    variantId: string,
  ): Promise<number> {
    const rows = await this.db
      .select({ quantityOnHand: inventoryVehicleBalancesTable.quantityOnHand })
      .from(inventoryVehicleBalancesTable)
      .where(
        and(
          eq(inventoryVehicleBalancesTable.vehicleId, vehicleId),
          eq(inventoryVehicleBalancesTable.variantId, variantId),
        ),
      )
      .limit(1);

    if (rows.length === 0) return 0;
    return rows[0]!.quantityOnHand;
  }

  async getVehicleBalances(
    vehicleId: string,
  ): Promise<VehicleBalanceReadDto[]> {
    const rows = await this.db
      .select({
        variantId: inventoryVehicleBalancesTable.variantId,
        quantityOnHand: inventoryVehicleBalancesTable.quantityOnHand,
      })
      .from(inventoryVehicleBalancesTable)
      .where(eq(inventoryVehicleBalancesTable.vehicleId, vehicleId));

    return rows;
  }

  async isVehicleAvailableForLoading(
    vehicleId: string,
  ): Promise<{ available: boolean; reason?: string }> {
    const vehicle = await this.getVehicleById(vehicleId);

    if (!vehicle) {
      return { available: false, reason: "Vehicle not found" };
    }
    if (!vehicle.isActive) {
      return { available: false, reason: "Vehicle is marked as inactive" };
    }
    if (vehicle.status !== VEHICLE_STATUS.ACTIVE) {
      return {
        available: false,
        reason: `Vehicle is in status '${vehicle.status}', must be ACTIVE`,
      };
    }

    return { available: true };
  }
}
