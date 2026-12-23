import {
  ListDailyStockSessionsQuery,
  DailyStockSessionDto,
  PaginatedResult,
} from "@occd/contracts";
import { DatabaseInstance } from "../../../../infrastructure/database/client.js";
import { DrizzleDailyStockSessionRepository } from "../../infrastructure/drizzle-daily-stock-session.repository.js";
import { toDailyStockSessionDto } from "../daily-stock-session.mapper.js";

export class ListDailyStockSessionsUseCase {
  constructor(private readonly db: DatabaseInstance) {}

  async execute(
    query: ListDailyStockSessionsQuery,
  ): Promise<PaginatedResult<DailyStockSessionDto>> {
    const sessionRepo = new DrizzleDailyStockSessionRepository(this.db);
    const result = await sessionRepo.list(query);

    return {
      items: result.items.map(toDailyStockSessionDto),
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
    };
  }
}
