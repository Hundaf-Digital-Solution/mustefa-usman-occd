import {
  type WarehouseBalanceDto,
  type InventoryMovementDto,
} from "@occd/contracts";
import { WarehouseInventoryBalanceEntity } from "../../domain/warehouse-balance.entity.js";
import { InventoryMovementEntity } from "../../domain/inventory-movement.entity.js";
import { ProductVariantReadModel } from "../../../products/application/ports/product-read.port.js";
import { BranchReadModel } from "../ports/branch-read.port.js";

/**
 * Maps domain entities and contextual read models to shared contract DTOs
 */
export class InventoryDtoMapper {
  /**
   * Projects a WarehouseInventoryBalanceEntity into a complete WarehouseBalanceDto
   */
  static toWarehouseBalanceDto(
    entity: WarehouseInventoryBalanceEntity,
    variant?: ProductVariantReadModel | null,
    branch?: BranchReadModel | null,
  ): WarehouseBalanceDto {
    const unitsPerCrate =
      variant?.unitsPerCrate && variant.unitsPerCrate > 0
        ? variant.unitsPerCrate
        : 24;
    const breakdown = entity.getCrateBreakdown(unitsPerCrate);

    return {
      id: entity.id,
      branchId: entity.branchId,
      variantId: entity.variantId,
      quantityOnHand: entity.quantityOnHand,
      quantityReserved: entity.quantityReserved,
      availableQuantity: entity.availableQuantity,
      crates: breakdown.crates,
      looseUnits: breakdown.looseUnits,
      displayQuantity: breakdown.formatted,
      productName: variant?.productName,
      productCode: variant?.productCode,
      variantName: variant?.variantName,
      variantSku: variant?.sku,
      packagingType: variant?.packagingType,
      sizeVolume: variant?.sizeVolume,
      unitsPerCrate: variant?.unitsPerCrate,
      unitPrice: variant?.unitPrice,
      branchName: branch?.name,
      branchCode: branch?.code,
      updatedAt: entity.updatedAt,
    };
  }

  /**
   * Projects an InventoryMovementEntity into a complete InventoryMovementDto
   */
  static toInventoryMovementDto(
    entity: InventoryMovementEntity,
    variant?: ProductVariantReadModel | null,
    options?: {
      sourceBranch?: BranchReadModel | null;
      destinationBranch?: BranchReadModel | null;
      performedByUserName?: string | null;
    },
  ): InventoryMovementDto {
    let deltaCrates: number | undefined;
    let deltaLooseUnits: number | undefined;

    if (variant && variant.unitsPerCrate > 0) {
      const sign = entity.quantityDelta < 0 ? -1 : 1;
      const absDelta = Math.abs(entity.quantityDelta);
      const rawCrates = sign * Math.floor(absDelta / variant.unitsPerCrate);
      const rawLoose = sign * (absDelta % variant.unitsPerCrate);
      deltaCrates = rawCrates === 0 ? 0 : rawCrates;
      deltaLooseUnits = rawLoose === 0 ? 0 : rawLoose;
    }

    return {
      id: entity.id,
      movementType: entity.movementType,
      variantId: entity.variantId,
      quantityDelta: entity.quantityDelta,
      sourceBranchId: entity.sourceBranchId,
      sourceVehicleId: entity.sourceVehicleId,
      destinationBranchId: entity.destinationBranchId,
      destinationVehicleId: entity.destinationVehicleId,
      performedByUserId: entity.performedByUserId,
      referenceType: entity.referenceType,
      referenceId: entity.referenceId,
      batchNumber: entity.batchNumber,
      notes: entity.notes,
      deltaCrates,
      deltaLooseUnits,
      variantSku: variant?.sku,
      variantName: variant?.variantName,
      productName: variant?.productName,
      performedByUserName: options?.performedByUserName ?? undefined,
      sourceBranchName: options?.sourceBranch?.name,
      destinationBranchName: options?.destinationBranch?.name,
      createdAt: entity.createdAt,
    };
  }
}
