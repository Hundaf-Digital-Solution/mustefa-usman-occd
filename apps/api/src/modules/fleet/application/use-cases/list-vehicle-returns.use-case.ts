import {
  VehicleReturnsQuery,
  VehicleReturnDocumentDto,
  PaginatedApiResponse,
} from "@occd/contracts";
import { VehicleReturnRepositoryPort } from "../ports/vehicle-return-repository.port.js";
import { VehicleRepositoryPort } from "../ports/vehicle-repository.port.js";
import { DriverRepositoryPort } from "../ports/driver-repository.port.js";
import { BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import { ProductReadPort } from "../../../products/application/ports/product-read.port.js";
import { UserReadPort } from "../ports/user-read.port.js";

export class ListVehicleReturnsUseCase {
  constructor(
    private readonly returnRepo: VehicleReturnRepositoryPort,
    private readonly vehicleRepo: VehicleRepositoryPort,
    private readonly driverRepo: DriverRepositoryPort,
    private readonly branchReadPort: BranchReadPort,
    private readonly productReadPort: ProductReadPort,
    private readonly userReadPort: UserReadPort,
  ) {}

  async execute(
    query: VehicleReturnsQuery,
  ): Promise<PaginatedApiResponse<VehicleReturnDocumentDto>> {
    const paginated = await this.returnRepo.list({
      branchId: query.branchId,
      vehicleId: query.vehicleId,
      driverId: query.driverId,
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

    // Collect distinct IDs for batch resolution
    const branchIds = [...new Set(paginated.items.map((d) => d.branchId))];
    const vehicleIds = [...new Set(paginated.items.map((d) => d.vehicleId))];
    const driverIds = [...new Set(paginated.items.map((d) => d.driverId))];
    const userIds = [
      ...new Set(paginated.items.map((d) => d.receivedByUserId)),
    ];

    const allVariantIds = [
      ...new Set(
        paginated.items.flatMap((d) => d.lines.map((l) => l.variantId)),
      ),
    ];

    const [branches, users, catalogVariants] = await Promise.all([
      this.branchReadPort.getBranchesByIds(branchIds),
      this.userReadPort.getUsersByIds(userIds),
      this.productReadPort.getVariantsByIds(allVariantIds),
    ]);

    const branchMap = new Map(branches.map((b) => [b.id, b]));
    const userMap = new Map(users.map((u) => [u.id, u]));
    const variantMap = new Map(catalogVariants.map((v) => [v.variantId, v]));

    // Resolve vehicles and drivers
    const [vehicles, drivers] = await Promise.all([
      Promise.all(vehicleIds.map((id) => this.vehicleRepo.findById(id))),
      Promise.all(driverIds.map((id) => this.driverRepo.findById(id))),
    ]);

    const vehicleMap = new Map(
      vehicles.filter(Boolean).map((v) => [v!.id, v!]),
    );
    const driverMap = new Map(drivers.filter(Boolean).map((d) => [d!.id, d!]));

    const items: VehicleReturnDocumentDto[] = paginated.items.map((doc) => {
      const branch = branchMap.get(doc.branchId);
      const vehicle = vehicleMap.get(doc.vehicleId);
      const driver = driverMap.get(doc.driverId);
      const receiverUser = userMap.get(doc.receivedByUserId);

      return {
        id: doc.id,
        documentNumber: doc.documentNumber,
        branchId: doc.branchId,
        branchName: branch?.name,
        vehicleId: doc.vehicleId,
        vehicleCode: vehicle?.code,
        vehiclePlateNumber: vehicle?.plateNumber,
        driverId: doc.driverId,
        driverName: driver ? driver.licenseNumber : undefined,
        status: doc.status,
        totalSaleableUnits: doc.totalSaleableUnits,
        totalDamagedUnits: doc.totalDamagedUnits,
        receivedByUserId: doc.receivedByUserId,
        receivedByUserName: receiverUser?.fullName,
        notes: doc.notes,
        items: doc.lines.map((line) => {
          const variant = variantMap.get(line.variantId);
          return {
            id: line.id,
            returnDocumentId: doc.id,
            variantId: line.variantId,
            returnType: line.returnType,
            crates: line.crates,
            looseUnits: line.looseUnits,
            totalUnits: line.totalUnits,
            batchNumber: line.batchNumber,
            variantSku: variant?.sku,
            variantName: variant?.variantName,
            productName: variant?.productName,
            packagingType: variant?.packagingType,
            unitsPerCrate: variant?.unitsPerCrate,
            createdAt: line.createdAt,
          };
        }),
        createdAt: doc.createdAt,
      };
    });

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
