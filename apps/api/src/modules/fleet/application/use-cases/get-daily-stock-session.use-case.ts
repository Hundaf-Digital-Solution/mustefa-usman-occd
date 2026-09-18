import { DailyStockSessionDto } from "@occd/contracts";
import { DatabaseInstance } from "../../../../infrastructure/database/client.js";
import { DrizzleDailyStockSessionRepository } from "../../infrastructure/drizzle-daily-stock-session.repository.js";
import { toDailyStockSessionDto } from "../daily-stock-session.mapper.js";
import { NotFoundError } from "../../../../shared/errors/app-error.js";

export class GetDailyStockSessionUseCase {
  constructor(private readonly db: DatabaseInstance) {}

  async execute(id: string): Promise<DailyStockSessionDto> {
    const sessionRepo = new DrizzleDailyStockSessionRepository(this.db);
    const session = await sessionRepo.findById(id);

    if (!session) {
      throw new NotFoundError(`Daily stock session with ID '${id}' not found.`);
    }

    return toDailyStockSessionDto(session);
  }
}
