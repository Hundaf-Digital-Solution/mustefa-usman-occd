import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { createApp } from "../src/app/app.js";
import { v1Router } from "../src/app/routes.js";
import {
  db,
  closeDatabaseConnections,
  checkDatabaseConnection,
} from "../src/infrastructure/database/client.js";
import {
  branchesTable,
  usersTable,
  authSessionsTable,
} from "../src/infrastructure/database/schema/index.js";
import { inArray } from "drizzle-orm";
import { SYSTEM_ROLES } from "@occd/config";
import { Argon2PasswordHasher } from "../src/modules/auth/infrastructure/argon2-password-hasher.js";
import { authMiddleware } from "../src/modules/auth/presentation/auth.routes.js";
import { AppRequest } from "../src/shared/types/index.js";

describe("Milestone 2: Authentication, Password Hashing & RBAC Security Suite", () => {
  const app = createApp();
  const passwordHasher = new Argon2PasswordHasher();

  // IDs to clean up after test suite finishes
  const createdBranchIds: string[] = [];
  const createdUserIds: string[] = [];

  let testBranchRobeId: string;
  let testBranchGinirId: string;

  let superAdminId: string;
  let branchAdminRobeId: string;
  let driverRobeId: string;
  let financeOfficerId: string;
  let inactiveUserId: string;

  const passwords = {
    superAdmin: "SuperSecurePass123!",
    branchAdmin: "BranchRobeAdmin2026!",
    driver: "DriverDeliveryPass88!",
    finance: "FinanceAccountsPass99!",
    inactive: "InactiveUserPass000!",
  };

  // Mount test-specific RBAC and Branch-scoped routes to verify authorization guards
  beforeAll(async () => {
    const isOnline = await checkDatabaseConnection();
    expect(isOnline).toBe(true);

    // 1. Setup two test branches
    const [robeBranch] = await db
      .insert(branchesTable)
      .values({
        code: `TEST_AUTH_ROBE_${Date.now()}`,
        name: "Test Robe Branch",
        region: "Oromia",
        isActive: true,
      })
      .returning();
    testBranchRobeId = robeBranch!.id;
    createdBranchIds.push(testBranchRobeId);

    const [ginirBranch] = await db
      .insert(branchesTable)
      .values({
        code: `TEST_AUTH_GINIR_${Date.now()}`,
        name: "Test Ginir Branch",
        region: "Oromia",
        isActive: true,
      })
      .returning();
    testBranchGinirId = ginirBranch!.id;
    createdBranchIds.push(testBranchGinirId);

    // 2. Setup Super Admin User
    const [superUser] = await db
      .insert(usersTable)
      .values({
        branchId: null, // Super Admin is cross-branch
        fullName: "System Super Administrator",
        username: `superadmin_${Date.now()}`,
        email: `super_${Date.now()}@occd.et`,
        role: SYSTEM_ROLES.SUPER_ADMIN,
        passwordHash: await passwordHasher.hash(passwords.superAdmin),
        isActive: true,
      })
      .returning();
    superAdminId = superUser!.id;
    createdUserIds.push(superAdminId);

    // 3. Setup Branch Admin User (Assigned to Robe)
    const [branchUser] = await db
      .insert(usersTable)
      .values({
        branchId: testBranchRobeId,
        fullName: "Robe Branch Administrator",
        username: `robeadmin_${Date.now()}`,
        email: `robeadmin_${Date.now()}@occd.et`,
        role: SYSTEM_ROLES.BRANCH_ADMIN,
        passwordHash: await passwordHasher.hash(passwords.branchAdmin),
        isActive: true,
      })
      .returning();
    branchAdminRobeId = branchUser!.id;
    createdUserIds.push(branchAdminRobeId);

    // 4. Setup Driver User (Assigned to Robe)
    const [driverUser] = await db
      .insert(usersTable)
      .values({
        branchId: testBranchRobeId,
        fullName: "Robe Route Driver",
        username: `driver_${Date.now()}`,
        email: `driver_${Date.now()}@occd.et`,
        role: SYSTEM_ROLES.DRIVER,
        passwordHash: await passwordHasher.hash(passwords.driver),
        isActive: true,
      })
      .returning();
    driverRobeId = driverUser!.id;
    createdUserIds.push(driverRobeId);

    // 5. Setup Finance User
    const [financeUser] = await db
      .insert(usersTable)
      .values({
        branchId: testBranchRobeId,
        fullName: "Central Finance Accountant",
        username: `finance_${Date.now()}`,
        email: `finance_${Date.now()}@occd.et`,
        role: SYSTEM_ROLES.FINANCE,
        passwordHash: await passwordHasher.hash(passwords.finance),
        isActive: true,
      })
      .returning();
    financeOfficerId = financeUser!.id;
    createdUserIds.push(financeOfficerId);

    // 6. Setup Inactive User
    const [inactiveUser] = await db
      .insert(usersTable)
      .values({
        branchId: testBranchRobeId,
        fullName: "Terminated Staff",
        username: `inactive_${Date.now()}`,
        email: `inactive_${Date.now()}@occd.et`,
        role: SYSTEM_ROLES.BRANCH_ADMIN,
        passwordHash: await passwordHasher.hash(passwords.inactive),
        isActive: false, // Inactive
      })
      .returning();
    inactiveUserId = inactiveUser!.id;
    createdUserIds.push(inactiveUserId);

    // Mount dedicated test routes on v1Router so they are evaluated before notFoundHandler
    v1Router.get(
      "/test/super-only",
      authMiddleware.requireAuth,
      authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN),
      (_req, res) => {
        res.json({ success: true, message: "Super admin access granted" });
      },
    );

    v1Router.get(
      "/test/branch-admin-only",
      authMiddleware.requireAuth,
      authMiddleware.requireRole(SYSTEM_ROLES.BRANCH_ADMIN),
      (_req, res) => {
        res.json({ success: true, message: "Branch admin access granted" });
      },
    );

    v1Router.get(
      "/test/driver-only",
      authMiddleware.requireAuth,
      authMiddleware.requireRole(SYSTEM_ROLES.DRIVER),
      (_req, res) => {
        res.json({ success: true, message: "Driver access granted" });
      },
    );

    v1Router.get(
      "/test/finance-only",
      authMiddleware.requireAuth,
      authMiddleware.requireRole(SYSTEM_ROLES.FINANCE),
      (_req, res) => {
        res.json({ success: true, message: "Finance access granted" });
      },
    );

    v1Router.get(
      "/test/branches/:branchId/operations",
      authMiddleware.requireAuth,
      authMiddleware.requireBranchAccess(
        (req: AppRequest) => req.params.branchId as string,
      ),
      (req, res) => {
        res.json({ success: true, branchId: req.params.branchId });
      },
    );
  });

  afterAll(async () => {
    // Teardown created sessions, users, and branches
    if (createdUserIds.length > 0) {
      await db
        .delete(authSessionsTable)
        .where(inArray(authSessionsTable.userId, createdUserIds));
      await db.delete(usersTable).where(inArray(usersTable.id, createdUserIds));
    }
    if (createdBranchIds.length > 0) {
      await db
        .delete(branchesTable)
        .where(inArray(branchesTable.id, createdBranchIds));
    }

    await closeDatabaseConnections();
  });

  // ==========================================
  // SPEC 1 & 2: PASSWORD HASHING
  // ==========================================
  it("1. Password hashing works using Argon2id", async () => {
    const raw = "MyP@ssw0rd2026!";
    const hash = await passwordHasher.hash(raw);

    expect(hash).toBeDefined();
    expect(hash.startsWith("$argon2id$")).toBe(true);

    const isValid = await passwordHasher.verify(raw, hash);
    expect(isValid).toBe(true);
  });

  it("2. Password hashes cannot be reversed through the application", async () => {
    const raw = "SecretPhrase123";
    const hash = await passwordHasher.hash(raw);

    // Hash is one-way and cannot match arbitrary strings
    const isFalseMatch = await passwordHasher.verify("SecretPhrase124", hash);
    expect(isFalseMatch).toBe(false);
    expect(hash).not.toContain(raw);
  });

  // ==========================================
  // SPEC 3, 4, 5: LOGIN AUTHENTICATION
  // ==========================================
  let superAdminToken: string;
  let superAdminRefreshToken: string;
  let branchAdminToken: string;
  let driverToken: string;
  let financeToken: string;

  it("3. Correct password authenticates successfully, issues minimal JWT, and sets HttpOnly cookie", async () => {
    const superUser = await db.query.usersTable.findFirst({
      where: (u, { eq }) => eq(u.id, superAdminId),
    });

    const res = await request(app).post("/api/v1/auth/login").send({
      identifier: superUser!.username,
      password: passwords.superAdmin,
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.tokenType).toBe("Bearer");
    expect(res.body.data.user.id).toBe(superAdminId);
    expect(res.body.data.user.role).toBe(SYSTEM_ROLES.SUPER_ADMIN);

    // Verify HttpOnly cookie per ADR 003
    const cookies = res.headers["set-cookie"];
    expect(cookies).toBeDefined();
    const cookieHeader = Array.isArray(cookies)
      ? cookies.join(";")
      : (cookies as string);
    expect(cookieHeader).toContain("occd_refresh_token=");
    expect(cookieHeader.toLowerCase()).toContain("httponly");
    expect(cookieHeader.toLowerCase()).toContain("samesite=lax");

    // Verify minimal JWT claims: only sub, sid, iat, exp (no role, no branchId)
    const jwtLib = (await import("jsonwebtoken")).default;
    const decoded = jwtLib.decode(res.body.data.accessToken) as Record<
      string,
      unknown
    >;
    expect(decoded.sub).toBe(superAdminId);
    expect(decoded.sid).toBeDefined();
    expect(decoded.role).toBeUndefined();
    expect(decoded.branchId).toBeUndefined();

    // Confirm refreshToken is NEVER returned in JSON body per Section 6 & 7
    expect(res.body.data.refreshToken).toBeUndefined();

    // Extract refresh token from HttpOnly cookie
    const tokenMatch = /occd_refresh_token=([^;]+)/.exec(cookieHeader);
    expect(tokenMatch).not.toBeNull();
    expect(tokenMatch![1]).toBeDefined();

    superAdminToken = res.body.data.accessToken;
    superAdminRefreshToken = tokenMatch![1]!;
  });

  it("4. Incorrect password fails authentication", async () => {
    const superUser = await db.query.usersTable.findFirst({
      where: (u, { eq }) => eq(u.id, superAdminId),
    });

    const res = await request(app).post("/api/v1/auth/login").send({
      identifier: superUser!.username,
      password: "CompletelyWrongPassword!",
    });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("AUTHENTICATION_ERROR");
  });

  it("5. Inactive user cannot log in", async () => {
    const inactiveUser = await db.query.usersTable.findFirst({
      where: (u, { eq }) => eq(u.id, inactiveUserId),
    });

    const res = await request(app).post("/api/v1/auth/login").send({
      identifier: inactiveUser!.username,
      password: passwords.inactive,
    });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.message).toContain("inactive");
  });

  // ==========================================
  // SPEC 6, 7, 8, 20: TOKEN VERIFICATION
  // ==========================================
  it("6. Valid access token authenticates on /api/v1/auth/me", async () => {
    const res = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${superAdminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.id).toBe(superAdminId);
    expect(res.body.data.user.username).toBeDefined();
  });

  it("7. Expired access token fails authentication", async () => {
    // Manually forge an expired token
    const jwtLib = (await import("jsonwebtoken")).default;
    const forgedExpired = jwtLib.sign(
      { sub: superAdminId, sid: "some-session-uuid" },
      process.env.JWT_SECRET ||
        "default_insecure_jwt_secret_must_be_32_characters_long_min",
      { expiresIn: -5 },
    );

    const res = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${forgedExpired}`);

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.message).toContain("expired");
  });

  it("8. Invalid token fails authentication", async () => {
    const res = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", "Bearer this-is-not-a-valid-jwt-token");

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it("20. Protected API endpoint rejects unauthenticated requests", async () => {
    const res = await request(app).get("/api/v1/auth/me");
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  // ==========================================
  // SPEC 9, 10, 11: REFRESH TOKEN & LOGOUT VIA COOKIES
  // ==========================================
  let rotatedRefreshToken: string;

  it("10. Refresh session works via HttpOnly cookie and rotates refresh token", async () => {
    const res = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", [`occd_refresh_token=${superAdminRefreshToken}`])
      .send({});

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.refreshToken).toBeUndefined(); // Never in JSON

    // Verify cookie was rotated
    const cookies = res.headers["set-cookie"];
    expect(cookies).toBeDefined();
    const cookieHeader = Array.isArray(cookies)
      ? cookies.join(";")
      : (cookies as string);
    expect(cookieHeader).toContain("occd_refresh_token=");

    // Extract rotated token for logout test
    const match = /occd_refresh_token=([^;]+)/.exec(cookieHeader);
    expect(match).not.toBeNull();
    expect(match![1]).toBeDefined();
    rotatedRefreshToken = match![1]!;
    expect(rotatedRefreshToken).not.toBe(superAdminRefreshToken);
  });

  it("9. Logout clears HttpOnly cookie and revokes session", async () => {
    const res = await request(app)
      .post("/api/v1/auth/logout")
      .set("Cookie", [`occd_refresh_token=${rotatedRefreshToken}`])
      .send({});

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    // Verify cookie was cleared
    const cookies = res.headers["set-cookie"];
    const cookieHeader = Array.isArray(cookies)
      ? cookies.join(";")
      : (cookies as string) || "";
    expect(cookieHeader.toLowerCase()).toMatch(/max-age=0|expires=/);
  });

  it("11. Revoked refresh session fails when attempted again", async () => {
    const res = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", [`occd_refresh_token=${rotatedRefreshToken}`])
      .send({});

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.message).toContain("revoked");
  });

  // ==========================================
  // SPEC 12, 13, 14, 15, 16: ROLE-BASED ACCESS CONTROL
  // ==========================================
  it("Login helper: obtain tokens for remaining test roles", async () => {
    const branchUser = await db.query.usersTable.findFirst({
      where: (u, { eq }) => eq(u.id, branchAdminRobeId),
    });
    const driverUser = await db.query.usersTable.findFirst({
      where: (u, { eq }) => eq(u.id, driverRobeId),
    });
    const financeUser = await db.query.usersTable.findFirst({
      where: (u, { eq }) => eq(u.id, financeOfficerId),
    });

    const bRes = await request(app)
      .post("/api/v1/auth/login")
      .send({
        identifier: branchUser!.username,
        password: passwords.branchAdmin,
      });
    branchAdminToken = bRes.body.data.accessToken;

    const dRes = await request(app)
      .post("/api/v1/auth/login")
      .send({ identifier: driverUser!.username, password: passwords.driver });
    driverToken = dRes.body.data.accessToken;

    const fRes = await request(app)
      .post("/api/v1/auth/login")
      .send({ identifier: financeUser!.username, password: passwords.finance });
    financeToken = fRes.body.data.accessToken;

    // Refresh superAdminToken
    const sRes = await request(app)
      .post("/api/v1/auth/login")
      .send({
        identifier: (await db.query.usersTable.findFirst({
          where: (u, { eq }) => eq(u.id, superAdminId),
        }))!.username,
        password: passwords.superAdmin,
      });
    superAdminToken = sRes.body.data.accessToken;
  });

  it("12. SUPER_ADMIN authorization works on super-only route", async () => {
    const res = await request(app)
      .get("/api/v1/test/super-only")
      .set("Authorization", `Bearer ${superAdminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it("13. BRANCH_ADMIN authorization works on branch-admin route", async () => {
    const res = await request(app)
      .get("/api/v1/test/branch-admin-only")
      .set("Authorization", `Bearer ${branchAdminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it("14. DRIVER authorization works on driver-only route", async () => {
    const res = await request(app)
      .get("/api/v1/test/driver-only")
      .set("Authorization", `Bearer ${driverToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it("15. ACCOUNTANT authorization works on finance-only route", async () => {
    const res = await request(app)
      .get("/api/v1/test/finance-only")
      .set("Authorization", `Bearer ${financeToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it("16. Unauthorized role receives appropriate denial (403 Forbidden)", async () => {
    // Driver attempting to access super-admin endpoint
    const res1 = await request(app)
      .get("/api/v1/test/super-only")
      .set("Authorization", `Bearer ${driverToken}`);

    expect(res1.status).toBe(403);
    expect(res1.body.success).toBe(false);
    expect(res1.body.error.code).toBe("AUTHORIZATION_ERROR");

    // Branch Admin attempting to access finance endpoint
    const res2 = await request(app)
      .get("/api/v1/test/finance-only")
      .set("Authorization", `Bearer ${branchAdminToken}`);

    expect(res2.status).toBe(403);
    expect(res2.body.success).toBe(false);
  });

  // ==========================================
  // SPEC 17: BRANCH SCOPING & MULTI-TENANT ISOLATION
  // ==========================================
  it("17. Branch scoping cannot be bypassed: Branch Admin cannot access another branch", async () => {
    // Robe Branch Admin accessing Robe branch data -> Allowed (200)
    const allowedRes = await request(app)
      .get(`/api/v1/test/branches/${testBranchRobeId}/operations`)
      .set("Authorization", `Bearer ${branchAdminToken}`);

    expect(allowedRes.status).toBe(200);
    expect(allowedRes.body.branchId).toBe(testBranchRobeId);

    // Robe Branch Admin attempting to access Ginir branch data -> Denied (403)
    const forbiddenRes = await request(app)
      .get(`/api/v1/test/branches/${testBranchGinirId}/operations`)
      .set("Authorization", `Bearer ${branchAdminToken}`);

    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.body.error.message).toContain(
      "not authorized to access operational data for this branch",
    );

    // Super Admin accessing Ginir branch data -> Allowed (200, Super Admin has global scope)
    const superAccessRes = await request(app)
      .get(`/api/v1/test/branches/${testBranchGinirId}/operations`)
      .set("Authorization", `Bearer ${superAdminToken}`);

    expect(superAccessRes.status).toBe(200);
  });

  // ==========================================
  // SPEC 18: NO PASSWORD HASH EXPOSURE
  // ==========================================
  it("18. Authenticated user response never exposes password_hash", async () => {
    const meRes = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${superAdminToken}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.passwordHash).toBeUndefined();
    expect(meRes.body.data.user.password_hash).toBeUndefined();
    expect(JSON.stringify(meRes.body)).not.toContain("$argon2id$");
  });

  // ==========================================
  // SPEC 19: NO USERNAME ENUMERATION / LEAKAGE
  // ==========================================
  it("19. Authentication errors do not leak whether a username exists", async () => {
    // Non-existent username
    const resNonExistent = await request(app).post("/api/v1/auth/login").send({
      identifier: "totally_unknown_user_never_existed_999",
      password: "SomePassword123!",
    });

    // Existing username with wrong password
    const superUser = await db.query.usersTable.findFirst({
      where: (u, { eq }) => eq(u.id, superAdminId),
    });
    const resExisting = await request(app).post("/api/v1/auth/login").send({
      identifier: superUser!.username,
      password: "WrongPassword999!",
    });

    expect(resNonExistent.status).toBe(401);
    expect(resExisting.status).toBe(401);

    // Both must yield identical generic failure messages
    expect(resNonExistent.body.error.message).toBe(
      resExisting.body.error.message,
    );
    expect(resNonExistent.body.error.code).toBe(resExisting.body.error.code);
  });

  // ==========================================
  // SPEC 21: AUTHORITATIVE ACCOUNT DEACTIVATION
  // ==========================================
  it("21. User deactivation immediately revokes API access on requireAuth", async () => {
    // 1. Generate active token for branch admin
    const branchUser = await db.query.usersTable.findFirst({
      where: (u, { eq }) => eq(u.id, branchAdminRobeId),
    });
    const bRes = await request(app).post("/api/v1/auth/login").send({
      identifier: branchUser!.username,
      password: passwords.branchAdmin,
    });
    const activeToken = bRes.body.data.accessToken;

    // 2. Verify access succeeds while active
    const checkActive = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${activeToken}`);
    expect(checkActive.status).toBe(200);

    // 3. Deactivate user in persistent database
    await db
      .update(usersTable)
      .set({ isActive: false })
      .where(inArray(usersTable.id, [branchAdminRobeId]));

    // 4. Verify request with same valid token is rejected with 401
    const checkInactive = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${activeToken}`);
    expect(checkInactive.status).toBe(401);
    expect(checkInactive.body.error.message).toContain("inactive");

    // 5. Restore active status
    await db
      .update(usersTable)
      .set({ isActive: true })
      .where(inArray(usersTable.id, [branchAdminRobeId]));
  });

  // ==========================================
  // SPEC 22: CSRF PROTECTION FOR COOKIE ENDPOINTS
  // ==========================================
  it("22. CSRF Origin defense rejects untrusted external origins on cookie endpoints", async () => {
    const res = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", [`occd_refresh_token=${superAdminRefreshToken}`])
      .set("Origin", "https://unauthorized-malicious-site.com")
      .send({});

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.message).toContain("CSRF");
  });
});
