import { VehiclesQuery, VehicleDto, PaginatedApiResponse } from "@occd/contracts";
import { VehicleRepositoryPort } from "../ports/vehicle-repository.port.js";
import { DriverRepositoryPort } from "../ports/driver-repository.port.js";
import { BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";

export class ListVehiclesUseCase {
  constructor(
    private readonly vehicleRepo: VehicleRepositoryPort,
    private readonly driverRepo: DriverRepositoryPort,
    private readonly branchReadPort: BranchReadPort
  ) {}

  async execute(query: VehiclesQuery): Promise<PaginatedApiResponse<VehicleDto>> {
    const paginated = await this.vehicleRepo.list({
      branchId: query.branchId,
      status: query.status,
      search: query.search,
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
    const branchIds = [...new Set(paginated.items.map((v) => v.branchId))];
    const branches = await this.branchReadPort.getBranchesByIds(branchIds);
    const branchMap = new Map(branches.map((b) => [b.id, b]));

    // Enrich assigned driver details
    const items: VehicleDto[] = await Promise.all(
      paginated.items.map(async (v) => {
        const branch = branchMap.get(v.branchId);
        const driver = await this.driverRepo.findByAssignedVehicleId(v.id);

        return {
          id: v.id,
          branchId: v.branchId,
          branchName: branch?.name,
          branchCode: branch?.code,
          code: v.code,
          plateNumber: v.plateNumber,
          model: v.model,
          capacityCrates: v.capacityCrates,
          status: v.status,
          isActive: v.isActive,
          assignedDriverId: driver ? driver.id : null,
          createdAt: v.createdAt,
          updatedAt: v.updatedAt,
        };
      })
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
