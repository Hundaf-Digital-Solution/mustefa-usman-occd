import {
  type CreateGoodsReceiptInput,
  type GoodsReceiptDto,
  CreateGoodsReceiptInputSchema,
  GoodsReceiptDtoSchema,
} from "@occd/contracts";
import { STOCK_MOVEMENT_TYPES, PURCHASE_ORDER_STATUS } from "@occd/config";
import { type GoodsReceiptRepositoryPort } from "../ports/goods-receipt-repository.port.js";
import { type PurchaseOrderRepositoryPort } from "../ports/purchase-order-repository.port.js";
import { type WarehouseBalanceRepositoryPort } from "../../../inventory/application/ports/warehouse-balance-repository.port.js";
import { type InventoryMovementRepositoryPort } from "../../../inventory/application/ports/inventory-movement-repository.port.js";
import { type BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import { GoodsReceipt } from "../../domain/goods-receipt.entity.js";
import { WarehouseInventoryBalanceEntity } from "../../../inventory/domain/warehouse-balance.entity.js";
import { InventoryMovementEntity } from "../../../inventory/domain/inventory-movement.entity.js";

export class ReceiveGoodsUseCase {
  constructor(
    private readonly goodsReceiptRepo: GoodsReceiptRepositoryPort,
    private readonly purchaseOrderRepo: PurchaseOrderRepositoryPort,
    private readonly warehouseBalanceRepo: WarehouseBalanceRepositoryPort,
    private readonly inventoryMovementRepo: InventoryMovementRepositoryPort,
    private readonly branchReadPort: BranchReadPort,
  ) {}

  async execute(
    input: CreateGoodsReceiptInput,
    receivedByUserId: string,
  ): Promise<GoodsReceiptDto> {
    const validated = CreateGoodsReceiptInputSchema.parse(input);

    const po = await this.purchaseOrderRepo.findById(validated.purchaseOrderId);
    if (!po) {
      throw new Error(
        `Purchase order with ID '${validated.purchaseOrderId}' not found`,
      );
    }

    if (
      po.status !== PURCHASE_ORDER_STATUS.APPROVED &&
      po.status !== PURCHASE_ORDER_STATUS.PARTIALLY_RECEIVED
    ) {
      throw new Error(
        `Cannot receive goods for purchase order in '${po.status}' status`,
      );
    }

    const branch = await this.branchReadPort.getBranchById(po.branchId);
    if (!branch) {
      throw new Error(`Branch with ID '${po.branchId}' not found`);
    }

    const grnNumber = await this.goodsReceiptRepo.generateGrnNumber(
      branch.code,
    );

    const grn = GoodsReceipt.create({
      grnNumber,
      purchaseOrderId: po.id,
      supplierId: po.supplierId,
      supplierName: po.supplierName,
      branchId: po.branchId,
      branchCode: branch.code,
      branchName: branch.name,
      supplierDeliveryNote: validated.supplierDeliveryNote,
      receivedDate: validated.receivedDate,
      receivedByUserId,
      items: validated.items.map((i) => ({
        id: crypto.randomUUID(),
        goodsReceiptId: "",
        variantId: i.variantId,
        quantityAccepted: i.quantityAccepted,
        quantityRejected: i.quantityRejected,
        unitCost: i.unitCost,
        batchNumber: i.batchNumber ?? null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
    });

    // 1. Update PO lines and status
    for (const item of validated.items) {
      if (item.quantityAccepted > 0) {
        po.recordReceipt(item.variantId, item.quantityAccepted);
      }
    }

    // 2. Increase physical warehouse balances and log immutable inventory movements
    for (const item of validated.items) {
      if (item.quantityAccepted > 0) {
        let balance = await this.warehouseBalanceRepo.findByBranchAndVariant(
          po.branchId,
          item.variantId,
        );

        if (!balance) {
          balance = WarehouseInventoryBalanceEntity.create({
            branchId: po.branchId,
            variantId: item.variantId,
            quantityOnHand: item.quantityAccepted,
            quantityReserved: 0,
          });
        } else {
          balance.applyDelta(item.quantityAccepted);
        }

        await this.warehouseBalanceRepo.save(balance);

        const movement = InventoryMovementEntity.create({
          movementType: STOCK_MOVEMENT_TYPES.PURCHASE_RECEIPT,
          variantId: item.variantId,
          quantityDelta: item.quantityAccepted,
          destinationBranchId: po.branchId,
          performedByUserId: receivedByUserId,
          referenceType: "GOODS_RECEIPT",
          referenceId: grn.id,
          batchNumber: item.batchNumber ?? null,
          notes: `Goods receipt ${grnNumber} for PO ${po.poNumber}`,
        });

        await this.inventoryMovementRepo.save(movement);
      }
    }

    // 3. Save PO and GRN
    // NOTE: Physical stock increases, but 0 GL entries are created at dock intake.
    await this.purchaseOrderRepo.save(po);
    const savedGrn = await this.goodsReceiptRepo.save(grn);

    return GoodsReceiptDtoSchema.parse(savedGrn.toJSON());
  }
}
