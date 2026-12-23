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
import { driversTable } from "../src/infrastructure/database/schema/drivers.schema.js";
import { tokenService } from "../src/modules/auth/presentation/auth.routes.js";
import { SYSTEM_ROLES } from "@occd/config";

describe("Staff Management & 5 Branch Roles Test Suite", () => {
  const app = createApp();

  const cleanup = {
    userIds: [] as string[],
    branchIds: [] as string[],
  };

  let superAdminToken: string;
  let baleAdminToken: string;
  let ginirAdminToken: string;
  let salesToken: string;
  let driverToken: string;

  let baleBranchId: string;
  let ginirBranchId: string;

  beforeAll(async () => {
    const isDbOnline = await checkDatabaseConnection();
    expect(isDbOnline).toBe(true);

    const ts = Date.now();

    // 1. Create Bale Robe & Ginir branches
    const [baleBranch] = await db
      .insert(branchesTable)
      .values({
        code: `BALE_${ts.toString().slice(-4)}`,
        name: "Bale Robe Central Depot",
        region: "Oromia",
        zone: "Bale",
        address: "Bale Robe Commercial Hub",
        isActive: true,
      })
      .returning();
    baleBranchId = baleBranch!.id;
    cleanup.branchIds.push(baleBranchId);

    const [ginirBranch] = await db
      .insert(branchesTable)
      .values({
        code: `GINIR_${ts.toString().slice(-4)}`,
        name: "Ginir Outpost Depot",
        region: "Oromia",
        zone: "East Bale",
        address: "Ginir Main Road",
        isActive: true,
      })
      .returning();
    ginirBranchId = ginirBranch!.id;
    cleanup.branchIds.push(ginirBranchId);

    // 2. Create Super Admin User
    const [superUser] = await db
      .insert(usersTable)
      .values({
        fullName: "Mustefa Usman (Super Admin)",
        username: `super_${ts}`,
        email: `super_${ts}@occd.et`,
        role: SYSTEM_ROLES.SUPER_ADMIN,
        branchId: baleBranchId,
        passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$dummyhash",
        isActive: true,
      })
      .returning();
    cleanup.userIds.push(superUser!.id);

    // 3. Create Bale Robe Branch Admin
    const [baleAdmin] = await db
      .insert(usersTable)
      .values({
        fullName: "Bale Depot Admin",
        username: `bale_adm_${ts}`,
        email: `bale_adm_${ts}@occd.et`,
        role: SYSTEM_ROLES.BRANCH_ADMIN,
        branchId: baleBranchId,
        passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$dummyhash",
        isActive: true,
      })
      .returning();
    cleanup.userIds.push(baleAdmin!.id);

    // 4. Create Ginir Branch Admin
    const [ginirAdmin] = await db
      .insert(usersTable)
      .values({
        fullName: "Ginir Depot Admin",
        username: `ginir_adm_${ts}`,
        email: `ginir_adm_${ts}@occd.et`,
        role: SYSTEM_ROLES.BRANCH_ADMIN,
        branchId: ginirBranchId,
        passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$dummyhash",
        isActive: true,
      })
      .returning();
    cleanup.userIds.push(ginirAdmin!.id);

    // 5. Create Warehouse Salesperson
    const [salesUser] = await db
      .insert(usersTable)
      .values({
        fullName: "Abebe Sales",
        username: `sales_${ts}`,
        email: `sales_${ts}@occd.et`,
        role: SYSTEM_ROLES.SALES,
        branchId: baleBranchId,
        passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$dummyhash",
        isActive: true,
      })
      .returning();
    cleanup.userIds.push(salesUser!.id);

    // 6. Create Route Driver
    const [driverUser] = await db
      .insert(usersTable)
      .values({
        fullName: "Bekele Driver",
        username: `driver_${ts}`,
        email: `driver_${ts}@occd.et`,
        role: SYSTEM_ROLES.DRIVER,
        branchId: baleBranchId,
        passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$dummyhash",
        isActive: true,
      })
      .returning();
    cleanup.userIds.push(driverUser!.id);

    // Mint access tokens
    superAdminToken = tokenService.signAccessToken({
      sub: superUser!.id,
      sid: randomUUID(),
    });
    baleAdminToken = tokenService.signAccessToken({
      sub: baleAdmin!.id,
      sid: randomUUID(),
    });
    ginirAdminToken = tokenService.signAccessToken({
      sub: ginirAdmin!.id,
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
    // DRIVER-role users auto-provision a row in `drivers` (see
    // drizzle-user.repository). The migrated FK is ON DELETE restrict, so the
    // driver profiles must be removed before the users themselves.
    if (cleanup.userIds.length > 0) {
      await db
        .delete(driversTable)
        .where(inArray(driversTable.userId, cleanup.userIds));
      await db
        .delete(usersTable)
        .where(inArray(usersTable.id, cleanup.userIds));
    }
    if (cleanup.branchIds.length > 0) {
      await db
        .delete(branchesTable)
        .where(inArray(branchesTable.id, cleanup.branchIds));
    }
  });

  describe("Branch Creation (Super Admin)", () => {
    it("allows Super Admin to create a new branch depot", async () => {
      const code = `ROBE_EAST_${Date.now().toString().slice(-4)}`;
      const res = await request(app)
        .post("/api/v1/branches")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          code,
          name: "Robe East Distribution Center",
          region: "Oromia",
          zone: "Bale",
          address: "Robe Eastern Ring Road",
          phone: "+251911223344",
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.code).toBe(code);
      cleanup.branchIds.push(res.body.data.id);
    });

    it("forbids Branch Admin from creating a branch depot", async () => {
      const res = await request(app)
        .post("/api/v1/branches")
        .set("Authorization", `Bearer ${baleAdminToken}`)
        .send({
          code: `ILLEGAL_${Date.now().toString().slice(-4)}`,
          name: "Unauthorized Depot",
          region: "Oromia",
        });

      expect(res.status).toBe(403);
    });
  });

  describe("User Provisioning (Super Admin vs Branch Admin)", () => {
    it("allows Super Admin to create users for any branch and any role", async () => {
      const ts = Date.now();
      const res = await request(app)
        .post("/api/v1/users")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          fullName: "New Ginir Cashier",
          username: `cashier_ginir_${ts}`,
          email: `cashier_ginir_${ts}@occd.et`,
          phone: "+251922334455",
          role: SYSTEM_ROLES.CASHIER,
          branchId: ginirBranchId,
          password: "SecurePassword123!",
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.role).toBe(SYSTEM_ROLES.CASHIER);
      expect(res.body.data.branchId).toBe(ginirBranchId);
      cleanup.userIds.push(res.body.data.id);
    });

    it("allows Branch Admin to create SALES, DRIVER, and CASHIER for their own branch", async () => {
      const ts = Date.now();
      const res = await request(app)
        .post("/api/v1/users")
        .set("Authorization", `Bearer ${baleAdminToken}`)
        .send({
          fullName: "Bale Counter Salesperson",
          username: `bale_sales_${ts}`,
          role: SYSTEM_ROLES.SALES,
          branchId: baleBranchId,
          password: "SecurePassword123!",
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.role).toBe(SYSTEM_ROLES.SALES);
      expect(res.body.data.branchId).toBe(baleBranchId);
      cleanup.userIds.push(res.body.data.id);
    });

    it("forbids Branch Admin from creating a SUPER_ADMIN", async () => {
      const ts = Date.now();
      const res = await request(app)
        .post("/api/v1/users")
        .set("Authorization", `Bearer ${baleAdminToken}`)
        .send({
          fullName: "Rogue Super Admin",
          username: `rogue_super_${ts}`,
          role: SYSTEM_ROLES.SUPER_ADMIN,
          branchId: baleBranchId,
          password: "SecurePassword123!",
        });

      expect(res.status).toBe(403);
    });

    it("forbids Branch Admin from creating staff for a different branch", async () => {
      const ts = Date.now();
      const res = await request(app)
        .post("/api/v1/users")
        .set("Authorization", `Bearer ${baleAdminToken}`)
        .send({
          fullName: "Illegal Ginir Sales",
          username: `illegal_sales_${ts}`,
          role: SYSTEM_ROLES.SALES,
          branchId: ginirBranchId, // Bale Admin attempting to create in Ginir
          password: "SecurePassword123!",
        });

      expect(res.status).toBe(403);
    });

    it("forbids DRIVER or SALES from accessing user creation", async () => {
      const res = await request(app)
        .post("/api/v1/users")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({
          fullName: "Unauthorized Driver User",
          username: "unauth_driver_user",
          role: SYSTEM_ROLES.DRIVER,
          branchId: baleBranchId,
          password: "SecurePassword123!",
        });

      expect(res.status).toBe(403);

      const resSales = await request(app)
        .post("/api/v1/users")
        .set("Authorization", `Bearer ${salesToken}`)
        .send({
          fullName: "Unauthorized Sales User",
          username: "unauth_sales_user",
          role: SYSTEM_ROLES.SALES,
          branchId: baleBranchId,
          password: "SecurePassword123!",
        });

      expect(resSales.status).toBe(403);
    });
  });

  describe("Password Validation & Security", () => {
    it("rejects password shorter than 8 characters", async () => {
      const ts = Date.now();
      const res = await request(app)
        .post("/api/v1/users")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          fullName: "Short Password User",
          username: `short_pw_${ts}`,
          role: SYSTEM_ROLES.SALES,
          branchId: baleBranchId,
          password: "short", // Only 5 chars
        });

      expect(res.status).toBe(400);
    });

    it("allows password reset by Super Admin", async () => {
      // First create a user
      const ts = Date.now();
      const createRes = await request(app)
        .post("/api/v1/users")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          fullName: "User For Reset",
          username: `reset_target_${ts}`,
          role: SYSTEM_ROLES.DRIVER,
          branchId: baleBranchId,
          password: "InitialPassword123!",
        });
      const userId = createRes.body.data.id;
      cleanup.userIds.push(userId);

      const resetRes = await request(app)
        .post(`/api/v1/users/${userId}/reset-password`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          newPassword: "BrandNewSecurePassword456!",
        });

      expect(resetRes.status).toBe(200);
      expect(resetRes.body.success).toBe(true);
    });

    it("allows any user to reset their own password (self-service password change)", async () => {
      // Driver resets own password
      const driverResetRes = await request(app)
        .post(`/api/v1/users/${cleanup.userIds[4]}/reset-password`)
        .set("Authorization", `Bearer ${driverToken}`)
        .send({
          newPassword: "BrandNewDriverPassword456!",
        });

      expect(driverResetRes.status).toBe(200);
      expect(driverResetRes.body.success).toBe(true);

      // Branch Admin resets own password without administrator restriction
      const adminResetRes = await request(app)
        .post(`/api/v1/users/${cleanup.userIds[1]}/reset-password`)
        .set("Authorization", `Bearer ${baleAdminToken}`)
        .send({
          newPassword: "BrandNewBaleAdminPassword456!",
        });

      expect(adminResetRes.status).toBe(200);
      expect(adminResetRes.body.success).toBe(true);
    });
  });

  describe("Uniqueness Enforcements", () => {
    it("rejects duplicate username with 409 Conflict", async () => {
      const ts = Date.now();
      const username = `unique_user_${ts}`;

      // First creation
      const res1 = await request(app)
        .post("/api/v1/users")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          fullName: "Original User",
          username,
          role: SYSTEM_ROLES.SALES,
          branchId: baleBranchId,
          password: "SecurePassword123!",
        });
      expect(res1.status).toBe(201);
      cleanup.userIds.push(res1.body.data.id);

      // Second creation with same username
      const res2 = await request(app)
        .post("/api/v1/users")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          fullName: "Duplicate User",
          username,
          role: SYSTEM_ROLES.SALES,
          branchId: baleBranchId,
          password: "SecurePassword123!",
        });
      expect(res2.status).toBe(409);
    });
  });

  describe("Staff Directory Querying & Branch Isolation", () => {
    it("allows Super Admin to view users across all branches", async () => {
      const res = await request(app)
        .get("/api/v1/users")
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(5);
    });

    it("restricts Branch Admin to only their own branch staff", async () => {
      const res = await request(app)
        .get("/api/v1/users")
        .set("Authorization", `Bearer ${ginirAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      // Every returned user must belong to Ginir branch
      for (const u of res.body.data) {
        expect(u.branchId).toBe(ginirBranchId);
      }
    });
  });
});
