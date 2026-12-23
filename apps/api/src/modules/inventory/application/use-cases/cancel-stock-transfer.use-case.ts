import { StockTransferRepositoryPort } from "../ports/stock-transfer-repository.port.js";
import { StockTransferDto } from "@occd/contracts";
import {
  NotFoundError,
  BusinessRuleError,
} from "../../../../shared/errors/app-error.js";

export interface CancelStockTransferCommand {
  transferId: string;
  performedByUserId: string;
  reason: string;
}

export class CancelStockTransferUseCase {
  constructor(private readonly transferRepo: StockTransferRepositoryPort) {}

  async execute(
    command: CancelStockTransferCommand,
  ): Promise<StockTransferDto> {
    const transfer = await this.transferRepo.findById(command.transferId);
    if (!transfer) {
      throw new NotFoundError(
        `Stock transfer with ID ${command.transferId} not found`,
      );
    }

    transfer.cancel(command.performedByUserId, command.reason);
    await this.transferRepo.save(transfer);

    const detailed = await this.transferRepo.findByIdWithDetails(transfer.id);
    if (!detailed) {
      throw new BusinessRuleError(
        "Failed to retrieve cancelled transfer details",
      );
    }

    return detailed;
  }
}
