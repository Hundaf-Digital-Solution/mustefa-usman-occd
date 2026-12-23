import { UpdateVehicleInput, VehicleDto } from "@occd/contracts";
import { VehicleRepositoryPort } from "../ports/vehicle-repository.port.js";
import { VehicleBalanceRepositoryPort } from "../ports/vehicle-balance-repository.port.js";
import { DriverRepositoryPort } from "../ports/driver-repository.port.js";
import { BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import {
  ConflictError,
  NotFoundError,
} from "../../../../shared/errors/app-error.js";

export class UpdateVehicleUseCase {
  constructor(
    private readonly vehicleRepo: VehicleRepositoryPort,
    private readonly balanceRepo: VehicleBalanceRepositoryPort,
    private readonly driverRepo: DriverRepositoryPort,
    private readonly branchReadPort: BranchReadPort,
  ) {}

  async execute(id: string, input: UpdateVehicleInput): Promise<VehicleDto> {
    const vehicle = await this.vehicleRepo.findById(id);
    if (!vehicle) {
      throw new NotFoundError(`Vehicle with ID '${id}' not found.`);
    }

    // 1. Uniqueness check if code is being changed
    if (input.code && input.code.trim().toUpperCase() !== vehicle.code) {
      const existing = await this.vehicleRepo.findByCode(input.code);
      if (existing && existing.id !== id) {
        throw new ConflictError(
          `Vehicle with code '${input.code}' already exists.`,
        );
      }
    }

    // 2. Uniqueness check if plate number is being changed
    if (
      input.plateNumber &&
      input.plateNumber.trim().toUpperCase() !== vehicle.plateNumber
    ) {
      const existing = await this.vehicleRepo.findByPlateNumber(
        input.plateNumber,
      );
      if (existing && existing.id !== id) {
        throw new ConflictError(
          `Vehicle with plate number '${input.plateNumber}' already exists.`,
        );
      }
    }

    // 3. Status transition verification (requires zero stock for MAINTENANCE / RETIRED)
    if (input.status && input.status !== vehicle.status) {
      const onHandUnits = await this.balanceRepo.getTotalUnitsOnVehicle(
        vehicle.id,
      );
      vehicle.changeStatus(input.status, onHandUnits);
    }

    // 4. Active state transition verification
    if (input.isActive !== undefined && input.isActive !== vehicle.isActive) {
      if (!input.isActive) {
        const onHandUnits = await this.balanceRepo.getTotalUnitsOnVehicle(
          vehicle.id,
        );
        vehicle.deactivate(onHandUnits);
      } else {
        vehicle.activate();
      }
    }

    // 5. Update editable profile details
    vehicle.updateDetails({
      code: input.code,
      plateNumber: input.plateNumber,
      model: input.model,
      capacityCrates: input.capacityCrates,
    });

    const saved = await this.vehicleRepo.save(vehicle);

    // Enrich with driver and branch metadata
    const [branch, driver] = await Promise.all([
      this.branchReadPort.getBranchById(saved.branchId),
      this.driverRepo.findByAssignedVehicleId(saved.id),
    ]);

    return {
      id: saved.id,
      branchId: saved.branchId,
      branchName: branch?.name,
      branchCode: branch?.code,
      code: saved.code,
      plateNumber: saved.plateNumber,
      model: saved.model,
      capacityCrates: saved.capacityCrates,
      status: saved.status,
      isActive: saved.isActive,
      assignedDriverId: driver ? driver.id : null,
      createdAt: saved.createdAt,
      updatedAt: saved.updatedAt,
    };
  }
}
