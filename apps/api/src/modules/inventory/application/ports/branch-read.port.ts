/**
 * Read model for branch metadata consumed by inventory use cases
 */
export interface BranchReadModel {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
}

/**
 * Port for querying branch existence and metadata in the inventory bounded context
 */
export interface BranchReadPort {
  /**
   * Retrieves a single branch by its UUID
   */
  getBranchById(branchId: string): Promise<BranchReadModel | null>;

  /**
   * Retrieves multiple branches by their UUIDs
   */
  getBranchesByIds(branchIds: string[]): Promise<BranchReadModel[]>;

  /**
   * Retrieves all active operational branches
   */
  listBranches(): Promise<BranchReadModel[]>;
}
