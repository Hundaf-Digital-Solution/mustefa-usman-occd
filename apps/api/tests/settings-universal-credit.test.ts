import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { inArray } from "drizzle-orm";
import { createApp } from "../src/app/app.js";
import {
  db,
  checkDatabaseConnection,
} from "../src/infrastructure/database/client.js";
import { usersTable } from "../src/infrastructure/database/schema/users.schema.js";
import { branchesTable } from "../src/infrastructure/database/schema/branches.schema.js";
import { customersTable } from "../src/infrastructure/database/schema/customers.schema.js";
import { tokenService } from "../src/modules/auth/presentation/auth.routes.js";
import { SYSTEM_ROLES } from "@occd/config";
import { Customer } from "../src/modules/sales/domain/customer.entity.js";

describe("Universal Credit Limit & Frontline Customer Registration Suite", () => {
  const app = createApp();

  const cleanup = {
    userIds: [] as string[],
    branchIds: [] as string[],
    customerIds: [] as string[],
  };

  let superAdminToken: string;
  let branchAdminToken: string;
  let salesToken: string;
  let driverToken: string;

  let branchId: string;
  let superUserId: string;

  beforeAll(async () => {
    const isDbOnline = await checkDatabaseConnection();
    expect(isDbOnline).toBe(true);

    const ts = Date.now();

    // 1. Create a test Branch
    const [branch] = await db
      .insert(branchesTable)
      .values({
        code: `SET_${ts.toString().slice(-4)}`,
        name: "Settings Test Depot",
        region: "Oromia",
        zone: "Bale",
        address: "Test Depot Road",
        isActive: true,
      })
      .returning();
    branchId = branch!.id;
    cleanup.branchIds.push(branchId);

    // 2. Create Super Admin User
    const [superUser] = await db
      .insert(usersTable)
      .values({
        fullName: "Super Admin Settings",
        username: `super_set_${ts}`,
        email: `super_set_${ts}@occd.et`,
        role: SYSTEM_ROLES.SUPER_ADMIN,
        branchId: branchId,
        passwordHash: "$argon2id$dummy",
        isActive: true,
      })
      .returning();
    superUserId = superUser!.id;
    cleanup.userIds.push(superUserId);

    // 3. Create Branch Admin User
    const [adminUser] = await db
      .insert(usersTable)
      .values({
        fullName: "Branch Admin Settings",
        username: `admin_set_${ts}`,
        email: `admin_set_${ts}@occd.et`,
        role: SYSTEM_ROLES.BRANCH_ADMIN,
        branchId: branchId,
        passwordHash: "$argon2id$dummy",
        isActive: true,
      })
      .returning();
    cleanup.userIds.push(adminUser!.id);

    // 4. Create Sales Staff User
    const [salesUser] = await db
      .insert(usersTable)
      .values({
        fullName: "Sales User Settings",
        username: `sales_set_${ts}`,
        email: `sales_set_${ts}@occd.et`,
        role: SYSTEM_ROLES.SALES,
        branchId: branchId,
        passwordHash: "$argon2id$dummy",
        isActive: true,
      })
      .returning();
    cleanup.userIds.push(salesUser!.id);

    // 5. Create Driver Staff User
    const [driverUser] = await db
      .insert(usersTable)
      .values({
        fullName: "Driver User Settings",
        username: `driver_set_${ts}`,
        email: `driver_set_${ts}@occd.et`,
        role: SYSTEM_ROLES.DRIVER,
        branchId: branchId,
        passwordHash: "$argon2id$dummy",
        isActive: true,
      })
      .returning();
    cleanup.userIds.push(driverUser!.id);

    // Mint auth tokens
    superAdminToken = tokenService.signAccessToken({
      sub: superUser!.id,
      sid: randomUUID(),
    });
    branchAdminToken = tokenService.signAccessToken({
      sub: adminUser!.id,
      sid: randomUUID(),
    });
    salesToken = tokenService.signAccessToken({
      sub: salesUser!.id,
      sid: randomUUID(),
    });
    driverToken = tokenService.signAccessToken({
      sub: driverUser!.id,
      sid: randomUUID(),
    });
  });

  afterAll(async () => {
    // Clean up customers first to avoid FK constraint on branches
    if (cleanup.customerIds.length > 0) {
      await db
        .delete(customersTable)
        .where(inArray(customersTable.id, cleanup.customerIds));
    }
    if (cleanup.branchIds.length > 0) {
      await db
        .delete(customersTable)
        .where(inArray(customersTable.branchId, cleanup.branchIds));
      await db
        .delete(usersTable)
        .where(inArray(usersTable.branchId, cleanup.branchIds));
      await db
        .delete(branchesTable)
        .where(inArray(branchesTable.id, cleanup.branchIds));
    }
    if (cleanup.userIds.length > 0) {
      await db
        .delete(usersTable)
        .where(inArray(usersTable.id, cleanup.userIds));
    }
  });

  describe("1. Universal Credit Limit Policy Endpoint Security & Access Control", () => {
    it("GET /api/v1/settings/credit-limit should require authentication", async () => {
      const res = await request(app).get("/api/v1/settings/credit-limit");
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("GET /api/v1/settings/credit-limit should allow any authenticated staff (Sales, Driver, Admin)", async () => {
      const resDriver = await request(app)
        .get("/api/v1/settings/credit-limit")
        .set("Authorization", `Bearer ${driverToken}`);

      expect(resDriver.status).toBe(200);
      expect(resDriver.body.success).toBe(true);
      expect(resDriver.body.data).toHaveProperty("universalCreditLimit");
      expect(Number(resDriver.body.data.universalCreditLimit)).toBeGreaterThan(
        0,
      );

      const resSales = await request(app)
        .get("/api/v1/settings/credit-limit")
        .set("Authorization", `Bearer ${salesToken}`);

      expect(resSales.status).toBe(200);
      expect(resSales.body.success).toBe(true);
      expect(resSales.body.data.universalCreditLimit).toBe(
        resDriver.body.data.universalCreditLimit,
      );
    });

    it("PUT /api/v1/settings/credit-limit should forbid non-super-admins (Driver, Sales, Branch Admin)", async () => {
      // Driver attempt
      const resDriver = await request(app)
        .put("/api/v1/settings/credit-limit")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({ universalCreditLimit: "45000.00" });

      expect(resDriver.status).toBe(403);
      expect(resDriver.body.success).toBe(false);

      // Sales attempt
      const resSales = await request(app)
        .put("/api/v1/settings/credit-limit")
        .set("Authorization", `Bearer ${salesToken}`)
        .send({ universalCreditLimit: "45000.00" });

      expect(resSales.status).toBe(403);

      // Branch Admin attempt
      const resBranchAdmin = await request(app)
        .put("/api/v1/settings/credit-limit")
        .set("Authorization", `Bearer ${branchAdminToken}`)
        .send({ universalCreditLimit: "45000.00" });

      expect(resBranchAdmin.status).toBe(403);
    });

    it("PUT /api/v1/settings/credit-limit should allow Super Admin and cascade across customer accounts", async () => {
      const updatedLimit = "35000.00";

      const res = await request(app)
        .put("/api/v1/settings/credit-limit")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({ universalCreditLimit: updatedLimit });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.universalCreditLimit).toBe("35000.00");

      // Verify GET returns new limit
      const verifyRes = await request(app)
        .get("/api/v1/settings/credit-limit")
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body.data.universalCreditLimit).toBe("35000.00");
    });
  });

  describe("2. Frontline Customer Registration by Driver and Sales", () => {
    it("Driver should be able to register a customer on-the-fly with universal credit limit", async () => {
      const uniquePhone = `+251911${Date.now().toString().slice(-6)}`;
      const res = await request(app)
        .post("/api/v1/customers")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({
          branchId,
          name: "Route Retail Kiosk",
          businessName: "Kiosk - Suq 01",
          phone: uniquePhone,
          address: "Bale Robe Kebele 02",
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe("Route Retail Kiosk");
      expect(res.body.data.creditLimit).toBe("35000.00"); // Inherited active universal limit!
      cleanup.customerIds.push(res.body.data.id);
    });

    it("Sales staff should be able to register a walk-in counter customer with universal credit limit", async () => {
      const uniquePhone = `+251922${Date.now().toString().slice(-6)}`;
      const res = await request(app)
        .post("/api/v1/customers")
        .set("Authorization", `Bearer ${salesToken}`)
        .send({
          branchId,
          name: "Counter Walk-in Grocery",
          businessName: "Bale City Mart",
          phone: uniquePhone,
          address: "Bale Robe Central Market",
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe("Counter Walk-in Grocery");
      expect(res.body.data.creditLimit).toBe("35000.00");
      cleanup.customerIds.push(res.body.data.id);
    });

    it("Sales and Driver staff should be authorized to read customer list", async () => {
      const res = await request(app)
        .get("/api/v1/customers")
        .set("Authorization", `Bearer ${salesToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.items)).toBe(true);
    });
  });

  describe("3. Company Credit Policy Invariant Enforcement", () => {
    it("Customer domain entity correctly respects the universal credit ceiling", () => {
      const customer = Customer.create({
        branchId,
        name: "Test Credit Enforced Customer",
        phone: "+251933001122",
        creditLimit: "35000.00",
        isActive: true,
      });

      // Initially zero debt
      expect(customer.creditLimit).toBe("35000.00");
      expect(customer.currentCreditBalance).toBe("0.00");
      expect(customer.canExtendCredit(30000)).toBe(true);
      expect(customer.canExtendCredit(35000)).toBe(true);
      expect(customer.canExtendCredit(35000.01)).toBe(false);

      // Increase credit to 20000
      customer.increaseCredit(20000);
      expect(customer.currentCreditBalance).toBe("20000.00");
      expect(customer.canExtendCredit(15000)).toBe(true);
      expect(customer.canExtendCredit(15000.01)).toBe(false); // 20000 + 15000.01 > 35000
    });
  });
});
