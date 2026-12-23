import { DriversQuery, DriverDto, PaginatedApiResponse } from "@occd/contracts";
import { DriverRepositoryPort } from "../ports/driver-repository.port.js";
import { VehicleRepositoryPort } from "../ports/vehicle-repository.port.js";
import { BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import { UserReadPort } from "../ports/user-read.port.js";

export class ListDriversUseCase {
  constructor(
    private readonly driverRepo: DriverRepositoryPort,
    private readonly vehicleRepo: VehicleRepositoryPort,
    private readonly branchReadPort: BranchReadPort,
    private readonly userReadPort: UserReadPort,
  ) {}

  async execute(query: DriversQuery): Promise<PaginatedApiResponse<DriverDto>> {
    const paginated = await this.driverRepo.list({
      branchId: query.branchId,
      search: query.search,
      hasVehicle: query.hasVehicle,
      isActive: query.isActive,
      page: query.page,
      limit: query.limit,
    });

    if (paginated.items.length === 0) {
      return {
        data: [],
        meta: {
          total: paginated.total,
          page: paginated.page,
          limit: paginated.limit,
          totalPages: paginated.totalPages,
        },
      };
    }

    // Batch enrich branch details
    const branchIds = [...new Set(paginated.items.map((d) => d.branchId))];
    const branches = await this.branchReadPort.getBranchesByIds(branchIds);
    const branchMap = new Map(branches.map((b) => [b.id, b]));

    // Batch enrich user details
    const userIds = [...new Set(paginated.items.map((d) => d.userId))];
    const users = await this.userReadPort.getUsersByIds(userIds);
    const userMap = new Map(users.map((u) => [u.id, u]));

    // Enrich assigned vehicle details
    const items: DriverDto[] = await Promise.all(
      paginated.items.map(async (driver) => {
        const branch = branchMap.get(driver.branchId);
        const user = userMap.get(driver.userId);

        let vehicleCode: string | undefined;
        let vehiclePlate: string | undefined;

        if (driver.assignedVehicleId) {
          const vehicle = await this.vehicleRepo.findById(
            driver.assignedVehicleId,
          );
          if (vehicle) {
            vehicleCode = vehicle.code;
            vehiclePlate = vehicle.plateNumber;
          }
        }

        return {
          id: driver.id,
          userId: driver.userId,
          fullName: user?.fullName || "Driver",
          username: user?.username || "driver",
          phone: user?.phone || null,
          branchId: driver.branchId,
          branchName: branch?.name,
          branchCode: branch?.code,
          assignedVehicleId: driver.assignedVehicleId,
          assignedVehiclePlate: vehiclePlate,
          assignedVehicleCode: vehicleCode,
          licenseNumber: driver.licenseNumber,
          licenseExpiry: driver.licenseExpiry,
          isActive: driver.isActive,
          createdAt: driver.createdAt,
          updatedAt: driver.updatedAt,
        };
      }),
    );

    return {
      data: items,
      meta: {
        total: paginated.total,
        page: paginated.page,
        limit: paginated.limit,
        totalPages: paginated.totalPages,
      },
    };
  }
}
