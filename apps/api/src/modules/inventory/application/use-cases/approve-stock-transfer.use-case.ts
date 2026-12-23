import { StockTransferRepositoryPort } from "../ports/stock-transfer-repository.port.js";
import { StockTransferDto } from "@occd/contracts";
import {
  NotFoundError,
  BusinessRuleError,
} from "../../../../shared/errors/app-error.js";

export interface ApproveStockTransferCommand {
  transferId: string;
  performedByUserId: string;
  notes?: string | null;
}

export class ApproveStockTransferUseCase {
  constructor(private readonly transferRepo: StockTransferRepositoryPort) {}

  async execute(
    command: ApproveStockTransferCommand,
  ): Promise<StockTransferDto> {
    const transfer = await this.transferRepo.findById(command.transferId);
    if (!transfer) {
      throw new NotFoundError(
        `Stock transfer with ID ${command.transferId} not found`,
      );
    }

    transfer.approve(command.performedByUserId, command.notes);
    await this.transferRepo.save(transfer);

    const detailed = await this.transferRepo.findByIdWithDetails(transfer.id);
    if (!detailed) {
      throw new BusinessRuleError(
        "Failed to retrieve approved transfer details",
      );
    }

    return detailed;
  }
}
