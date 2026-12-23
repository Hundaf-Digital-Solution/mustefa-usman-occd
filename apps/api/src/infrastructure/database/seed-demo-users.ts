import { pathToFileURL } from "node:url";
import { db, closeDatabaseConnections } from "./client.js";
import { usersTable, driversTable, vehiclesTable } from "./schema/index.js";
import { SYSTEM_ROLES } from "@occd/config";
import { Argon2PasswordHasher } from "../../modules/auth/infrastructure/argon2-password-hasher.js";
import { eq } from "drizzle-orm";

async function seedDemoUsers() {
  console.log("Seeding predictable portal demo users...");
  const hasher = new Argon2PasswordHasher();

  // Find Bale Robe and Ginir branches
  const robeBranch = await db.query.branchesTable.findFirst({
    where: (b) => eq(b.code, "BALE_ROBE"),
  });
  const ginirBranch = await db.query.branchesTable.findFirst({
    where: (b) => eq(b.code, "GINIR"),
  });

  if (!robeBranch || !ginirBranch) {
    throw new Error(
      "Base branches (BALE_ROBE, GINIR) not found. Run db:seed first!",
    );
  }

  const demoAccounts = [
    {
      fullName: "System Super Administrator",
      username: "superadmin",
      email: "superadmin@occd.et",
      phone: "+251911000001",
      role: SYSTEM_ROLES.SUPER_ADMIN,
      branchId: null,
      password: "SuperAdmin123!",
    },
    {
      fullName: "Bale Robe Depot Manager",
      username: "robe_admin",
      email: "robe_admin@occd.et",
      phone: "+251911000002",
      role: SYSTEM_ROLES.BRANCH_ADMIN,
      branchId: robeBranch.id,
      password: "RobeAdmin123!",
    },
    {
      fullName: "Ginir Depot Manager",
      username: "ginir_admin",
      email: "ginir_admin@occd.et",
      phone: "+251911000003",
      role: SYSTEM_ROLES.BRANCH_ADMIN,
      branchId: ginirBranch.id,
      password: "GinirAdmin123!",
    },
    {
      fullName: "Chief Financial Accountant",
      username: "finance_admin",
      email: "finance@occd.et",
      phone: "+251911000004",
      role: SYSTEM_ROLES.FINANCE,
      branchId: robeBranch.id,
      password: "FinancePass123!",
    },
    {
      fullName: "Bekele Tadesse (Route Driver)",
      username: "driver_bekele",
      email: "driver_bekele@occd.et",
      phone: "+251911000005",
      role: SYSTEM_ROLES.DRIVER,
      branchId: robeBranch.id,
      password: "DriverPass123!",
    },
  ];

  for (const account of demoAccounts) {
    const passwordHash = await hasher.hash(account.password);
    const existing = await db.query.usersTable.findFirst({
      where: (u) => eq(u.username, account.username),
    });

    let userId: string;
    if (existing) {
      await db
        .update(usersTable)
        .set({
          fullName: account.fullName,
          email: account.email,
          phone: account.phone,
          role: account.role,
          branchId: account.branchId,
          passwordHash,
          isActive: true,
        })
        .where(eq(usersTable.id, existing.id));
      userId = existing.id;
      console.log(
        `Updated existing demo user: ${account.username} (Role: ${account.role})`,
      );
    } else {
      const [inserted] = await db
        .insert(usersTable)
        .values({
          fullName: account.fullName,
          username: account.username,
          email: account.email,
          phone: account.phone,
          role: account.role,
          branchId: account.branchId,
          passwordHash,
          isActive: true,
        })
        .returning();
      if (!inserted) {
        throw new Error(`Failed to insert demo user ${account.username}`);
      }
      userId = inserted.id;
      console.log(
        `Created new demo user: ${account.username} (Role: ${account.role})`,
      );
    }

    // If driver, ensure driver record exists
    if (account.role === SYSTEM_ROLES.DRIVER) {
      const existingDriver = await db.query.driversTable.findFirst({
        where: (d) => eq(d.userId, userId),
      });

      if (!existingDriver) {
        // Find or create vehicle
        let vehicle = await db.query.vehiclesTable.findFirst({
          where: (v) => eq(v.branchId, robeBranch.id),
        });

        if (!vehicle) {
          const [newVehicle] = await db
            .insert(vehiclesTable)
            .values({
              branchId: robeBranch.id,
              code: "TRK-01",
              plateNumber: "ET-3-A12345",
              model: "Isuzu NPR 400",
              capacityCrates: 400,
              isActive: true,
            })
            .returning();
          vehicle = newVehicle;
        }

        if (!vehicle) {
          throw new Error("Failed to provision demo vehicle for driver");
        }

        await db.insert(driversTable).values({
          userId,
          branchId: robeBranch.id,
          assignedVehicleId: vehicle.id,
          licenseNumber: "DL-ROBE-2026-001",
          isActive: true,
        });
        console.log(
          `Associated driver profile & vehicle for ${account.username}`,
        );
      }
    }
  }

  console.log("Demo users seeded successfully!");
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  seedDemoUsers()
    .then(async () => {
      await closeDatabaseConnections();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error("Failed to seed demo users:", err);
      await closeDatabaseConnections();
      process.exit(1);
    });
}
