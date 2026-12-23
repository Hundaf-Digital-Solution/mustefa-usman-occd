import { eq, inArray } from "drizzle-orm";
import {
  DatabaseInstance,
  db,
} from "../../../infrastructure/database/client.js";
import { branchesTable } from "../../../infrastructure/database/schema/branches.schema.js";
import {
  BranchReadPort,
  BranchReadModel,
} from "../application/ports/branch-read.port.js";

/**
 * Drizzle ORM implementation of BranchReadPort
 * Provides read-only access to branch entities for inventory validation and presentation
 */
export class DrizzleBranchReadAdapter implements BranchReadPort {
  constructor(private readonly dbInstance: DatabaseInstance = db) {}

  async getBranchById(branchId: string): Promise<BranchReadModel | null> {
    const rows = await this.dbInstance
      .select({
        id: branchesTable.id,
        code: branchesTable.code,
        name: branchesTable.name,
        isActive: branchesTable.isActive,
      })
      .from(branchesTable)
      .where(eq(branchesTable.id, branchId))
      .limit(1);

    if (rows.length === 0) return null;
    return rows[0]!;
  }

  async getBranchesByIds(branchIds: string[]): Promise<BranchReadModel[]> {
    if (branchIds.length === 0) return [];

    const uniqueIds = Array.from(new Set(branchIds));
    const rows = await this.dbInstance
      .select({
        id: branchesTable.id,
        code: branchesTable.code,
        name: branchesTable.name,
        isActive: branchesTable.isActive,
      })
      .from(branchesTable)
      .where(inArray(branchesTable.id, uniqueIds));

    return rows;
  }

  async listBranches(): Promise<BranchReadModel[]> {
    const rows = await this.dbInstance
      .select({
        id: branchesTable.id,
        code: branchesTable.code,
        name: branchesTable.name,
        isActive: branchesTable.isActive,
      })
      .from(branchesTable)
      .where(eq(branchesTable.isActive, true));

    return rows;
  }
}
