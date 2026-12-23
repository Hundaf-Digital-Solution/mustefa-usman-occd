import { VehicleDto } from "@occd/contracts";
import { VehicleRepositoryPort } from "../ports/vehicle-repository.port.js";
import { DriverRepositoryPort } from "../ports/driver-repository.port.js";
import { BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import { UserReadPort } from "../ports/user-read.port.js";
import { NotFoundError } from "../../../../shared/errors/app-error.js";

export class GetVehicleUseCase {
  constructor(
    private readonly vehicleRepo: VehicleRepositoryPort,
    private readonly driverRepo: DriverRepositoryPort,
    private readonly branchReadPort: BranchReadPort,
    private readonly userReadPort?: UserReadPort,
  ) {}

  async execute(id: string): Promise<VehicleDto> {
    const vehicle = await this.vehicleRepo.findById(id);
    if (!vehicle) {
      throw new NotFoundError(`Vehicle with ID '${id}' not found.`);
    }

    const [branch, driver] = await Promise.all([
      this.branchReadPort.getBranchById(vehicle.branchId),
      this.driverRepo.findByAssignedVehicleId(vehicle.id),
    ]);

    let driverName: string | undefined;
    if (driver && this.userReadPort) {
      const user = await this.userReadPort.getUserById(driver.userId);
      driverName = user?.fullName || user?.username;
    }

    return {
      id: vehicle.id,
      branchId: vehicle.branchId,
      branchName: branch?.name,
      branchCode: branch?.code,
      code: vehicle.code,
      plateNumber: vehicle.plateNumber,
      model: vehicle.model,
      capacityCrates: vehicle.capacityCrates,
      status: vehicle.status,
      isActive: vehicle.isActive,
      assignedDriverId: driver ? driver.id : null,
      assignedDriverName: driverName,
      createdAt: vehicle.createdAt,
      updatedAt: vehicle.updatedAt,
    };
  }
}
