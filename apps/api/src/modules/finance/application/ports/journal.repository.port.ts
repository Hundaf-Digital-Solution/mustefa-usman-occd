import { JournalEntry } from "../../domain/journal-entry.entity.js";
import { type JournalSourceModule, type JournalStatus } from "@occd/config";

export interface ListJournalsFilters {
  branchId?: string;
  sourceModule?: JournalSourceModule;
  status?: JournalStatus;
  startDate?: string;
  endDate?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface JournalRepositoryPort {
  save(entry: JournalEntry, client?: unknown): Promise<JournalEntry>;
  findById(id: string, client?: unknown): Promise<JournalEntry | null>;
  findByNumber(
    entryNumber: string,
    client?: unknown,
  ): Promise<JournalEntry | null>;
  list(
    params: ListJournalsFilters,
    client?: unknown,
  ): Promise<{ entries: JournalEntry[]; total: number }>;
  generateNextJournalNumber(
    branchCode?: string | null,
    client?: unknown,
  ): Promise<string>;
}
