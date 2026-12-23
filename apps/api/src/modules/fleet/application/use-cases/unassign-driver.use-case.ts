import { UnassignDriverInput, DriverDto } from "@occd/contracts";
import { DriverRepositoryPort } from "../ports/driver-repository.port.js";
import { VehicleBalanceRepositoryPort } from "../ports/vehicle-balance-repository.port.js";
import { BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import { UserReadPort } from "../ports/user-read.port.js";
import {
  NotFoundError,
  BusinessRuleError,
} from "../../../../shared/errors/app-error.js";

export class UnassignDriverUseCase {
  constructor(
    private readonly driverRepo: DriverRepositoryPort,
    private readonly balanceRepo: VehicleBalanceRepositoryPort,
    private readonly branchReadPort: BranchReadPort,
    private readonly userReadPort: UserReadPort,
  ) {}

  async execute(input: UnassignDriverInput): Promise<DriverDto> {
    const driver = await this.driverRepo.findByAssignedVehicleId(
      input.vehicleId,
    );
    if (!driver) {
      throw new NotFoundError(
        `No driver currently assigned to vehicle '${input.vehicleId}'.`,
      );
    }

    // Guard: Prevent unassigning vehicle if mobile inventory is still on board
    const onHandUnits = await this.balanceRepo.getTotalUnitsOnVehicle(
      input.vehicleId,
    );
    if (onHandUnits > 0) {
      throw new BusinessRuleError(
        `Cannot unassign driver while vehicle holds mobile inventory (${onHandUnits} base units). Return or reconcile inventory before unassigning.`,
      );
    }

    driver.unassignVehicle();
    const saved = await this.driverRepo.save(driver);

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
      assignedVehicleId: null,
      licenseNumber: saved.licenseNumber,
      licenseExpiry: saved.licenseExpiry,
      isActive: saved.isActive,
      createdAt: saved.createdAt,
      updatedAt: saved.updatedAt,
    };
  }
}
