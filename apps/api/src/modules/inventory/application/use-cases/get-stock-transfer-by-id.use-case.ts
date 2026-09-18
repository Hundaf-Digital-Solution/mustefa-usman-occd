import { StockTransferRepositoryPort } from "../ports/stock-transfer-repository.port.js";
import { StockTransferDto } from "@occd/contracts";
import { NotFoundError } from "../../../../shared/errors/app-error.js";

export class GetStockTransferByIdUseCase {
  constructor(private readonly transferRepo: StockTransferRepositoryPort) {}

  async execute(transferId: string): Promise<StockTransferDto> {
    const transfer = await this.transferRepo.findByIdWithDetails(transferId);
    if (!transfer) {
      throw new NotFoundError(`Stock transfer with ID ${transferId} not found`);
    }

    return transfer;
  }
}
