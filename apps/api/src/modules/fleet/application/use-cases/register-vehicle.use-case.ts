import { CreateVehicleInput, VehicleDto } from "@occd/contracts";
import { VehicleRepositoryPort } from "../ports/vehicle-repository.port.js";
import { BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import { VehicleEntity } from "../../domain/vehicle.entity.js";
import {
  ConflictError,
  NotFoundError,
} from "../../../../shared/errors/app-error.js";

export class RegisterVehicleUseCase {
  constructor(
    private readonly vehicleRepo: VehicleRepositoryPort,
    private readonly branchReadPort: BranchReadPort,
  ) {}

  async execute(input: CreateVehicleInput): Promise<VehicleDto> {
    // 1. Verify branch existence
    const branch = await this.branchReadPort.getBranchById(input.branchId);
    if (!branch) {
      throw new NotFoundError(`Branch with ID '${input.branchId}' not found.`);
    }

    // 2. Check code uniqueness
    const existingByCode = await this.vehicleRepo.findByCode(input.code);
    if (existingByCode) {
      throw new ConflictError(
        `Vehicle with code '${input.code}' already exists.`,
      );
    }

    // 3. Check plate number uniqueness
    const existingByPlate = await this.vehicleRepo.findByPlateNumber(
      input.plateNumber,
    );
    if (existingByPlate) {
      throw new ConflictError(
        `Vehicle with plate number '${input.plateNumber}' already exists.`,
      );
    }

    // 4. Create and persist domain entity
    const vehicle = VehicleEntity.create({
      branchId: input.branchId,
      code: input.code,
      plateNumber: input.plateNumber,
      model: input.model,
      capacityCrates: input.capacityCrates,
      status: input.status,
      isActive: input.isActive,
    });

    const saved = await this.vehicleRepo.save(vehicle);

    return {
      id: saved.id,
      branchId: saved.branchId,
      branchName: branch.name,
      branchCode: branch.code,
      code: saved.code,
      plateNumber: saved.plateNumber,
      model: saved.model,
      capacityCrates: saved.capacityCrates,
      status: saved.status,
      isActive: saved.isActive,
      assignedDriverId: null,
      createdAt: saved.createdAt,
      updatedAt: saved.updatedAt,
    };
  }
}
