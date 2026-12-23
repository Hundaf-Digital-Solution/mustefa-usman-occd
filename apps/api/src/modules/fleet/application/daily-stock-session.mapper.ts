import {
  DailyStockSessionDto,
  DailyStockSessionItemDto,
  StockAllocationRequestDto,
  StockAllocationLineDto,
} from "@occd/contracts";
import {
  DailyStockSessionEntity,
  DailyStockSessionItemEntity,
} from "../domain/daily-stock-session.entity.js";
import {
  StockAllocationRequestEntity,
  StockAllocationLineEntity,
} from "../domain/stock-allocation.entity.js";

export function toDailyStockSessionItemDto(
  item: DailyStockSessionItemEntity,
): DailyStockSessionItemDto {
  return {
    id: item.id,
    sessionId: item.sessionId,
    variantId: item.variantId,
    morningLoadedUnits: item.morningLoadedUnits,
    topUpUnits: item.topUpUnits,
    soldUnits: item.soldUnits,
    returnedSaleableUnits: item.returnedSaleableUnits,
    returnedDamagedUnits: item.returnedDamagedUnits,
    stockDiscrepancyUnits: item.stockDiscrepancyUnits,
    notes: item.notes,
  };
}

export function toDailyStockSessionDto(
  session: DailyStockSessionEntity,
): DailyStockSessionDto {
  return {
    id: session.id,
    sessionNumber: session.sessionNumber,
    sessionDate: session.sessionDate,
    branchId: session.branchId,
    vehicleId: session.vehicleId,
    driverId: session.driverId,
    status: session.status,
    openingLoadingDocumentId: session.openingLoadingDocumentId,
    totalMorningLoadedCrates: session.totalMorningLoadedCrates,
    totalMorningLoadedUnits: session.totalMorningLoadedUnits,
    totalTopUpCrates: session.totalTopUpCrates,
    totalTopUpUnits: session.totalTopUpUnits,
    totalSoldCrates: session.totalSoldCrates,
    totalSoldUnits: session.totalSoldUnits,
    totalSalesAmount: session.totalSalesAmount,
    totalReturnedSaleableCrates: session.totalReturnedSaleableCrates,
    totalReturnedSaleableUnits: session.totalReturnedSaleableUnits,
    totalReturnedDamagedCrates: session.totalReturnedDamagedCrates,
    totalReturnedDamagedUnits: session.totalReturnedDamagedUnits,
    expectedEmptiesBottles: session.expectedEmptiesBottles,
    returnedEmptiesBottles: session.returnedEmptiesBottles,
    emptiesDiscrepancyBottles: session.emptiesDiscrepancyBottles,
    stockDiscrepancyUnits: session.stockDiscrepancyUnits,
    cashCollected: session.cashCollected,
    bankCollected: session.bankCollected,
    telebirrCollected: session.telebirrCollected,
    notes: session.notes,
    openedByUserId: session.openedByUserId,
    closedByUserId: session.closedByUserId,
    openedAt: session.openedAt.toISOString(),
    closedAt: session.closedAt ? session.closedAt.toISOString() : null,
    createdAt: session.createdAt.toISOString(),
    updatedAt: session.updatedAt.toISOString(),
    items: session.items.map(toDailyStockSessionItemDto),
  };
}

export function toStockAllocationLineDto(
  line: StockAllocationLineEntity,
): StockAllocationLineDto {
  return {
    id: line.id,
    requestId: line.requestId,
    variantId: line.variantId,
    requestedCrates: line.requestedCrates,
    requestedLooseUnits: line.requestedLooseUnits,
    requestedTotalUnits: line.requestedTotalUnits,
    approvedTotalUnits: line.approvedTotalUnits,
  };
}

export function toStockAllocationRequestDto(
  request: StockAllocationRequestEntity,
): StockAllocationRequestDto {
  return {
    id: request.id,
    requestNumber: request.requestNumber,
    sessionId: request.sessionId,
    branchId: request.branchId,
    vehicleId: request.vehicleId,
    driverId: request.driverId,
    status: request.status,
    loadingDocumentId: request.loadingDocumentId,
    totalCrates: request.totalCrates,
    totalUnits: request.totalUnits,
    requestedByUserId: request.requestedByUserId,
    reviewedByUserId: request.reviewedByUserId,
    reviewedAt: request.reviewedAt ? request.reviewedAt.toISOString() : null,
    rejectionReason: request.rejectionReason,
    notes: request.notes,
    createdAt: request.createdAt.toISOString(),
    updatedAt: request.updatedAt.toISOString(),
    items: request.lines.map(toStockAllocationLineDto),
  };
}
