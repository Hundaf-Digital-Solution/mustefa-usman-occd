import { pathToFileURL } from "node:url";
import { db, closeDatabaseConnections } from "./client.js";
import { branchesTable } from "./schema/branches.schema.js";
import { INITIAL_BRANCHES } from "@occd/config";
import { logger } from "../../config/logger.js";

/**
 * Foundational Database Seed Script
 *
 * Inserts the two authorized initial OCCD branches (Bale Robe & Ginir)
 * in an idempotent fashion without populating mock users, arbitrary products, or fake credentials.
 */
export async function seedFoundationalData(): Promise<void> {
  logger.info("Starting foundational database seeding...");

  try {
    for (const initialBranch of INITIAL_BRANCHES) {
      const existing = await db.query.branchesTable.findFirst({
        where: (b, { eq }) => eq(b.code, initialBranch.code),
      });

      if (!existing) {
        await db.insert(branchesTable).values({
          code: initialBranch.code,
          name: initialBranch.name,
          region: "Oromia Regional State",
          zone:
            initialBranch.code === "BALE_ROBE" ? "Bale Zone" : "East Bale Zone",
          address: `${initialBranch.name} Warehouse Depot`,
          isActive: true,
        });
        logger.info({ branch: initialBranch.code }, "Inserted initial branch");
      } else {
        logger.info(
          { branch: initialBranch.code },
          "Branch already exists, skipping",
        );
      }
    }

    logger.info("Foundational database seeding completed successfully.");
  } catch (error) {
    logger.error({ err: error }, "Error seeding foundational database data");
    throw error;
  }
}

// Execute standalone if called directly
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  seedFoundationalData()
    .then(async () => {
      await closeDatabaseConnections();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error(err);
      await closeDatabaseConnections();
      process.exit(1);
    });
}
