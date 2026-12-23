import { DatabaseInstance } from "../../../infrastructure/database/client.js";

/**
 * Common Database client type supporting both standalone DB instance and transaction contexts
 */
export type DbClient =
  | DatabaseInstance
  | Parameters<Parameters<DatabaseInstance["transaction"]>[0]>[0];
