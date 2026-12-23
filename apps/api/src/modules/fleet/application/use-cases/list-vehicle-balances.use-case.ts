import { VehicleBalanceDto, VehicleBalancesQuery } from "@occd/contracts";
import { VehicleRepositoryPort } from "../ports/vehicle-repository.port.js";
import { VehicleBalanceRepositoryPort } from "../ports/vehicle-balance-repository.port.js";
import { ProductReadPort } from "../../../products/application/ports/product-read.port.js";
import { NotFoundError } from "../../../../shared/errors/app-error.js";

export class ListVehicleBalancesUseCase {
  constructor(
    private readonly vehicleRepo: VehicleRepositoryPort,
    private readonly balanceRepo: VehicleBalanceRepositoryPort,
    private readonly productReadPort: ProductReadPort,
  ) {}

  async execute(
    vehicleId: string,
    query?: VehicleBalancesQuery,
  ): Promise<VehicleBalanceDto[]> {
    const vehicle = await this.vehicleRepo.findById(vehicleId);
    if (!vehicle) {
      throw new NotFoundError(`Vehicle with ID '${vehicleId}' not found.`);
    }

    const balances = await this.balanceRepo.listByVehicle(vehicleId, {
      variantId: query?.search, // Can filter by variant
      packagingType: query?.packagingType,
    });

    if (balances.length === 0) {
      return [];
    }

    const variantIds = balances.map((b) => b.variantId);
    const catalogVariants =
      await this.productReadPort.getVariantsByIds(variantIds);
    const variantMap = new Map(catalogVariants.map((v) => [v.variantId, v]));

    return balances.map((b) => {
      const variant = variantMap.get(b.variantId);
      const unitsPerCrate = variant?.unitsPerCrate || 24;
      const breakdown = b.getCrateBreakdown(unitsPerCrate);

      return {
        id: b.id,
        vehicleId: b.vehicleId,
        vehicleCode: vehicle.code,
        vehiclePlateNumber: vehicle.plateNumber,
        variantId: b.variantId,
        quantityOnHand: b.quantityOnHand,
        crates: breakdown.crates,
        looseUnits: breakdown.looseUnits,
        displayQuantity: breakdown.formatted,
        productName: variant?.productName,
        productCode: variant?.productCode,
        variantName: variant?.variantName,
        variantSku: variant?.sku,
        packagingType: variant?.packagingType,
        sizeVolume: variant?.sizeVolume,
        unitsPerCrate,
        unitPrice: variant?.unitPrice,
        updatedAt: b.updatedAt,
      };
    });
  }
}
