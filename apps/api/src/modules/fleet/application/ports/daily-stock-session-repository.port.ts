import { type StockSessionStatus } from "@occd/config";
import { DailyStockSessionEntity } from "../../domain/daily-stock-session.entity.js";

export interface DailyStockSessionFilterOptions {
  branchId?: string;
  vehicleId?: string;
  driverId?: string;
  status?: StockSessionStatus;
  date?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedDailyStockSessions {
  items: DailyStockSessionEntity[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface DailyStockSessionRepositoryPort {
  findById(id: string): Promise<DailyStockSessionEntity | null>;
  findBySessionNumber(
    sessionNumber: string,
  ): Promise<DailyStockSessionEntity | null>;
  findActiveSession(
    branchId: string,
    vehicleId: string,
    date: string,
  ): Promise<DailyStockSessionEntity | null>;
  findActiveByVehicleId(
    vehicleId: string,
  ): Promise<DailyStockSessionEntity | null>;
  list(
    filter?: DailyStockSessionFilterOptions,
  ): Promise<PaginatedDailyStockSessions>;
  save(session: DailyStockSessionEntity): Promise<DailyStockSessionEntity>;
  generateNextSessionNumber(branchCode: string): Promise<string>;
}
