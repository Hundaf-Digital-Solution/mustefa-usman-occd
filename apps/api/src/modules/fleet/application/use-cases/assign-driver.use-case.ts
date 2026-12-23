import { AssignDriverInput, DriverDto } from "@occd/contracts";
import { DriverRepositoryPort } from "../ports/driver-repository.port.js";
import { VehicleRepositoryPort } from "../ports/vehicle-repository.port.js";
import { BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import { UserReadPort } from "../ports/user-read.port.js";
import { NotFoundError } from "../../../../shared/errors/app-error.js";

export class AssignDriverUseCase {
  constructor(
    private readonly driverRepo: DriverRepositoryPort,
    private readonly vehicleRepo: VehicleRepositoryPort,
    private readonly branchReadPort: BranchReadPort,
    private readonly userReadPort: UserReadPort,
  ) {}

  async execute(input: AssignDriverInput): Promise<DriverDto> {
    const driver = await this.driverRepo.findById(input.driverId);
    if (!driver) {
      throw new NotFoundError(`Driver with ID '${input.driverId}' not found.`);
    }

    const vehicle = await this.vehicleRepo.findById(input.vehicleId);
    if (!vehicle) {
      throw new NotFoundError(
        `Vehicle with ID '${input.vehicleId}' not found.`,
      );
    }

    // 1. If another driver was previously assigned to this vehicle, unassign them
    const previousDriver = await this.driverRepo.findByAssignedVehicleId(
      vehicle.id,
    );
    if (previousDriver && previousDriver.id !== driver.id) {
      previousDriver.unassignVehicle();
      await this.driverRepo.save(previousDriver);
    }

    // 2. Assign vehicle to driver (domain invariants verified inside entity)
    driver.assignVehicle({
      id: vehicle.id,
      branchId: vehicle.branchId,
      status: vehicle.status,
      isActive: vehicle.isActive,
    });

    const saved = await this.driverRepo.save(driver);

    // 3. Enrich with user, branch, and vehicle details
    const [user, branch] = await Promise.all([
      this.userReadPort.getUserById(saved.userId),
      this.branchReadPort.getBranchById(saved.branchId),
    ]);

    return {
      id: saved.id,
      userId: saved.userId,
      fullName: user?.fullName || "Driver",
      username: user?.username || "driver",
      phone: user?.phone || null,
      branchId: saved.branchId,
      branchName: branch?.name,
      branchCode: branch?.code,
      assignedVehicleId: vehicle.id,
      assignedVehiclePlate: vehicle.plateNumber,
      assignedVehicleCode: vehicle.code,
      licenseNumber: saved.licenseNumber,
      licenseExpiry: saved.licenseExpiry,
      isActive: saved.isActive,
      createdAt: saved.createdAt,
      updatedAt: saved.updatedAt,
    };
  }
}
