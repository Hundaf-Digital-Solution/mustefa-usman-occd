import { pathToFileURL } from "node:url";
import { queryClient, db, closeDatabaseConnections } from "./client.js";
import {
  branchesTable,
  chartOfAccountsTable,
  fiscalYearsTable,
  accountingPeriodsTable,
  financialAccountsTable,
  usersTable,
  driversTable,
  vehiclesTable,
  productCategoriesTable,
  brandsTable,
  productsTable,
  productVariantsTable,
  inventoryWarehouseBalancesTable,
  inventoryVehicleBalancesTable,
  inventoryMovementsTable,
  customersTable,
  systemSettingsTable,
} from "./schema/index.js";
import { SYSTEM_ROLES, VEHICLE_STATUS } from "@occd/config";
import { Argon2PasswordHasher } from "../../modules/auth/infrastructure/argon2-password-hasher.js";
import { STANDARD_ACCOUNTS } from "../../modules/finance/domain/standard-accounts.js";

/**
 * Clean Database Reset & Baseline Seeding Script
 *
 * 1. Truncates all transactional, inventory, catalog, and mock test tables.
 * 2. Seeds canonical operational branches (Bale Robe & Ginir).
 * 3. Seeds the official Chart of Accounts (STANDARD_ACCOUNTS).
 * 4. Seeds open Fiscal Year 2026 with 12 monthly accounting periods.
 * 5. Seeds clean operational Cash Drawers & Bank Accounts.
 * 6. Seeds official demo credentials for all 4 personas (Super Admin, Branch Admin, Driver, Finance).
 * 7. Seeds canonical soft drinks product catalog (Coca-Cola, Fanta, Sprite, Ambo, Predator).
 * 8. Seeds initial warehouse stock in Bale Robe and Ginir depots.
 * 9. Seeds delivery vehicles and local customer profiles.
 */
export async function resetDatabaseClean(): Promise<void> {
  console.log(
    "🧹 Starting Complete Database Purge (Clearing all mock test data)...",
  );

  // Truncate all tables with CASCADE
  const tablesToTruncate = [
    "daily_stock_session_items",
    "daily_stock_sessions",
    "stock_allocation_lines",
    "stock_allocation_requests",
    "sale_items",
    "sales",
    "payment_allocations",
    "payments",
    "customer_advance_applications",
    "customer_advances",
    "customers",
    "stock_transfer_items",
    "stock_transfers",
    "vehicle_return_lines",
    "vehicle_return_documents",
    "vehicle_loading_lines",
    "vehicle_loading_documents",
    "inventory_vehicle_balances",
    "drivers",
    "vehicles",
    "inventory_movements",
    "inventory_valuations",
    "inventory_warehouse_balances",
    "product_variants",
    "products",
    "brands",
    "product_categories",
    "goods_receipt_lines",
    "goods_receipts",
    "purchase_invoice_lines",
    "purchase_invoices",
    "purchase_order_lines",
    "purchase_orders",
    "supplier_payment_allocations",
    "supplier_payments",
    "supplier_advance_applications",
    "supplier_advances",
    "suppliers",
    "expenses",
    "bank_reconciliations",
    "financial_account_transactions",
    "financial_transfers",
    "journal_lines",
    "journal_entries",
    "financial_accounts",
    "chart_of_accounts",
    "accounting_periods",
    "fiscal_years",
    "idempotency_keys",
    "auth_sessions",
    "document_sequences",
    "users",
    "branches",
    "system_settings",
  ];

  await queryClient.unsafe(
    `TRUNCATE TABLE ${tablesToTruncate.join(", ")} RESTART IDENTITY CASCADE;`,
  );
  console.log("✅ All mock and test data truncated successfully.");

  // 1. Insert Canonical Operational Branches
  console.log("📍 Seeding Canonical Branches (Bale Robe & Ginir)...");
  const [robeBranch] = await db
    .insert(branchesTable)
    .values({
      code: "BALE_ROBE",
      name: "Bale Robe Regional Depot",
      region: "Oromia Regional State",
      zone: "Bale Zone",
      address: "Bale Robe Central Beverage Warehouse",
      isActive: true,
    })
    .returning();

  const [ginirBranch] = await db
    .insert(branchesTable)
    .values({
      code: "GINIR",
      name: "Ginir Branch",
      region: "Oromia Regional State",
      zone: "East Bale Zone",
      address: "Ginir Distribution Depot",
      isActive: true,
    })
    .returning();

  if (!robeBranch || !ginirBranch) {
    throw new Error("Failed to insert canonical branches.");
  }
  console.log(
    "✅ Canonical branches inserted:",
    robeBranch.name,
    "and",
    ginirBranch.name,
  );

  // 2. Insert Standard Chart of Accounts
  console.log("📊 Seeding Standard Chart of Accounts (COA)...");
  const coaMap = new Map<string, string>(); // code -> id

  for (const def of Object.values(STANDARD_ACCOUNTS)) {
    const [row] = await db
      .insert(chartOfAccountsTable)
      .values({
        code: def.code,
        name: def.name,
        category: def.category,
        normalBalance: def.normalBalance,
        description: def.description,
        isActive: true,
      })
      .returning();

    if (row) {
      coaMap.set(def.code, row.id);
    }
  }
  console.log(`✅ Seeded ${coaMap.size} standard chart of accounts.`);

  // 3. Insert Open Fiscal Year 2026 & Monthly Periods
  console.log("📅 Seeding Fiscal Year 2026 (Gregorian)...");
  const [fy2026] = await db
    .insert(fiscalYearsTable)
    .values({
      name: "FY 2026 (Gregorian)",
      calendarType: "GREGORIAN",
      startDate: "2026-01-01",
      endDate: "2026-12-31",
      status: "OPEN",
    })
    .returning();

  if (!fy2026) {
    throw new Error("Failed to insert Fiscal Year 2026.");
  }

  const monthNames = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  for (let i = 0; i < 12; i++) {
    const monthNum = i + 1;
    const pad = String(monthNum).padStart(2, "0");
    const lastDay = new Date(2026, monthNum, 0).getDate();

    await db.insert(accountingPeriodsTable).values({
      fiscalYearId: fy2026.id,
      periodNumber: monthNum,
      name: `Period ${monthNum} - ${monthNames[i]} 2026`,
      startDate: `2026-${pad}-01`,
      endDate: `2026-${pad}-${lastDay}`,
      status: "OPEN",
    });
  }
  console.log(
    "✅ Seeded Fiscal Year 2026 with 12 open monthly accounting periods.",
  );

  // 4. Pre-seed Operational Cash Drawers & Central Accounts
  console.log("💰 Seeding Cash Drawers & Operating Bank Accounts...");
  const cashGlId = coaMap.get("1010");
  const cbeGlId = coaMap.get("1020");
  const telebirrGlId = coaMap.get("1025");

  if (cashGlId) {
    await db.insert(financialAccountsTable).values([
      {
        branchId: robeBranch.id,
        accountType: "CASH_DRAWER",
        name: "Bale Robe Vault & Cash Drawer",
        glAccountId: cashGlId,
        currentBalance: "0.00",
        currency: "ETB",
        isCentral: false,
        isActive: true,
      },
      {
        branchId: ginirBranch.id,
        accountType: "CASH_DRAWER",
        name: "Ginir Depot Cash Drawer",
        glAccountId: cashGlId,
        currentBalance: "0.00",
        currency: "ETB",
        isCentral: false,
        isActive: true,
      },
    ]);
  }

  if (cbeGlId) {
    await db.insert(financialAccountsTable).values({
      branchId: null,
      accountType: "BANK_ACCOUNT",
      name: "Commercial Bank of Ethiopia (Main)",
      institutionName: "Commercial Bank of Ethiopia",
      accountIdentifier: "CBE-100019283746",
      glAccountId: cbeGlId,
      currentBalance: "0.00",
      currency: "ETB",
      isCentral: true,
      isActive: true,
    });
  }

  if (telebirrGlId) {
    await db.insert(financialAccountsTable).values({
      branchId: null,
      accountType: "DIGITAL_WALLET",
      name: "Telebirr Corporate Account",
      institutionName: "Ethio Telecom",
      accountIdentifier: "+251911000000",
      glAccountId: telebirrGlId,
      currentBalance: "0.00",
      currency: "ETB",
      isCentral: true,
      isActive: true,
    });
  }
  console.log(
    "✅ Seeded 2 Branch Cash Drawers, 1 CBE Bank Account, and 1 Telebirr Wallet.",
  );

  // 5. Seed Canonical User Accounts
  console.log("👤 Seeding Official Role Accounts with Argon2 Hashes...");
  const hasher = new Argon2PasswordHasher();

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
      fullName: "Abebe Kebede (Warehouse Sales)",
      username: "sales_abebe",
      email: "sales_abebe@occd.et",
      phone: "+251911000006",
      role: SYSTEM_ROLES.SALES,
      branchId: robeBranch.id,
      password: "SalesPass123!",
    },
    {
      fullName: "Tigist Haile (Accountant & Cashier)",
      username: "cashier_tigist",
      email: "cashier_tigist@occd.et",
      phone: "+251911000007",
      role: SYSTEM_ROLES.CASHIER,
      branchId: robeBranch.id,
      password: "CashierPass123!",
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
    const [user] = await db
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

    if (!user) {
      throw new Error(`Failed to insert user ${account.username}`);
    }

    // Link driver profile for Bekele (assignedVehicleId remains null so user can test assigning it!)
    if (account.role === SYSTEM_ROLES.DRIVER) {
      await db.insert(driversTable).values({
        userId: user.id,
        branchId: robeBranch.id,
        assignedVehicleId: null,
        licenseNumber: "DL-ROBE-2026-001",
        isActive: true,
      });
      console.log(
        `✅ Created driver profile for ${account.fullName} (unassigned, ready for manual vehicle assignment)`,
      );
    }

    console.log(
      `✅ Created ${account.role}: ${account.email} (Username: ${account.username})`,
    );
  }

  // 6. Seed Official Soft Drink Product Catalog
  console.log("🥤 Seeding Canonical Soft Drinks Product Catalog...");
  const [csdCategory] = await db
    .insert(productCategoriesTable)
    .values({
      code: "CSD",
      name: "Carbonated Soft Drinks",
      description: "Sparkling sodas and carbonated soft drinks",
      isActive: true,
    })
    .returning();

  const [mweCategory] = await db
    .insert(productCategoriesTable)
    .values({
      code: "MWE",
      name: "Mineral Water & Energy",
      description: "Natural mineral waters and functional energy drinks",
      isActive: true,
    })
    .returning();

  const [cocaBrand] = await db
    .insert(brandsTable)
    .values({
      code: "COCA_COLA",
      name: "The Coca-Cola Company",
      description: "World leading beverage manufacturer",
      isActive: true,
    })
    .returning();

  const [amboBrand] = await db
    .insert(brandsTable)
    .values({
      code: "AMBO",
      name: "Ambo Mineral Water",
      description: "Ethiopia's premier sparkling mineral water",
      isActive: true,
    })
    .returning();

  const [predatorBrand] = await db
    .insert(brandsTable)
    .values({
      code: "PREDATOR",
      name: "Predator Energy",
      description: "Affordable premium energy drink",
      isActive: true,
    })
    .returning();

  if (
    !csdCategory ||
    !mweCategory ||
    !cocaBrand ||
    !amboBrand ||
    !predatorBrand
  ) {
    throw new Error("Failed to seed product categories and brands");
  }

  // Products
  const [coca300Product] = await db
    .insert(productsTable)
    .values({
      categoryId: csdCategory.id,
      brandId: cocaBrand.id,
      code: "COCA_300_RGB",
      name: "Coca-Cola Original 300ml RGB",
      description: "Classic Coca-Cola in returnable glass bottle (RGB)",
      isActive: true,
    })
    .returning();

  const [fanta300Product] = await db
    .insert(productsTable)
    .values({
      categoryId: csdCategory.id,
      brandId: cocaBrand.id,
      code: "FANTA_300_RGB",
      name: "Fanta Orange 300ml RGB",
      description: "Vibrant orange flavored sparkling soda in returnable glass",
      isActive: true,
    })
    .returning();

  const [sprite300Product] = await db
    .insert(productsTable)
    .values({
      categoryId: csdCategory.id,
      brandId: cocaBrand.id,
      code: "SPRITE_300_RGB",
      name: "Sprite Lemon-Lime 300ml RGB",
      description: "Crisp, refreshing lemon-lime soda in returnable glass",
      isActive: true,
    })
    .returning();

  const [ambo330Product] = await db
    .insert(productsTable)
    .values({
      categoryId: mweCategory.id,
      brandId: amboBrand.id,
      code: "AMBO_330_RGB",
      name: "Ambo Sparkling Mineral Water 330ml RGB",
      description: "Naturally carbonated mineral water from Ambo springs",
      isActive: true,
    })
    .returning();

  const [predatorProduct] = await db
    .insert(productsTable)
    .values({
      categoryId: mweCategory.id,
      brandId: predatorBrand.id,
      code: "PRED_250_CAN",
      name: "Predator Energy Drink 250ml Can",
      description: "Carbonated energy drink in 250ml aluminum can",
      isActive: true,
    })
    .returning();

  const [coca500PetProduct] = await db
    .insert(productsTable)
    .values({
      categoryId: csdCategory.id,
      brandId: cocaBrand.id,
      code: "COCA_500_PET",
      name: "Coca-Cola 500ml PET Plastic",
      description: "Convenient plastic PET bottle",
      isActive: true,
    })
    .returning();

  if (
    !coca300Product ||
    !fanta300Product ||
    !sprite300Product ||
    !ambo330Product ||
    !predatorProduct ||
    !coca500PetProduct
  ) {
    throw new Error("Failed to seed canonical products");
  }

  // Product Variants
  const [coca300Var] = await db
    .insert(productVariantsTable)
    .values({
      productId: coca300Product.id,
      sku: "CC-300-RGB",
      name: "Coca-Cola 300ml Glass (24/crate)",
      sizeVolume: "300ml",
      packagingType: "RGB_BOTTLE",
      unitsPerCrate: 24,
      unitPrice: "35.00",
      isReturnable: true,
      crateDepositPrice: "350.00",
      bottleDepositPrice: "10.00",
      isActive: true,
    })
    .returning();

  const [fanta300Var] = await db
    .insert(productVariantsTable)
    .values({
      productId: fanta300Product.id,
      sku: "FA-300-RGB",
      name: "Fanta Orange 300ml Glass (24/crate)",
      sizeVolume: "300ml",
      packagingType: "RGB_BOTTLE",
      unitsPerCrate: 24,
      unitPrice: "35.00",
      isReturnable: true,
      crateDepositPrice: "350.00",
      bottleDepositPrice: "10.00",
      isActive: true,
    })
    .returning();

  const [sprite300Var] = await db
    .insert(productVariantsTable)
    .values({
      productId: sprite300Product.id,
      sku: "SP-300-RGB",
      name: "Sprite 300ml Glass (24/crate)",
      sizeVolume: "300ml",
      packagingType: "RGB_BOTTLE",
      unitsPerCrate: 24,
      unitPrice: "35.00",
      isReturnable: true,
      crateDepositPrice: "350.00",
      bottleDepositPrice: "10.00",
      isActive: true,
    })
    .returning();

  const [ambo330Var] = await db
    .insert(productVariantsTable)
    .values({
      productId: ambo330Product.id,
      sku: "AM-330-RGB",
      name: "Ambo Sparkling Water 330ml Glass (24/crate)",
      sizeVolume: "330ml",
      packagingType: "RGB_BOTTLE",
      unitsPerCrate: 24,
      unitPrice: "30.00",
      isReturnable: true,
      crateDepositPrice: "300.00",
      bottleDepositPrice: "10.00",
      isActive: true,
    })
    .returning();

  const [predatorVar] = await db
    .insert(productVariantsTable)
    .values({
      productId: predatorProduct.id,
      sku: "PR-250-CAN",
      name: "Predator Energy Drink 250ml Can (24/case)",
      sizeVolume: "250ml",
      packagingType: "CAN",
      unitsPerCrate: 24,
      unitPrice: "55.00",
      isReturnable: false,
      crateDepositPrice: "0.00",
      bottleDepositPrice: "0.00",
      isActive: true,
    })
    .returning();

  const [coca500Var] = await db
    .insert(productVariantsTable)
    .values({
      productId: coca500PetProduct.id,
      sku: "CC-500-PET",
      name: "Coca-Cola 500ml PET Plastic (12/pack)",
      sizeVolume: "500ml",
      packagingType: "PET",
      unitsPerCrate: 12,
      unitPrice: "50.00",
      isReturnable: false,
      crateDepositPrice: "0.00",
      bottleDepositPrice: "0.00",
      isActive: true,
    })
    .returning();

  if (
    !coca300Var ||
    !fanta300Var ||
    !sprite300Var ||
    !ambo330Var ||
    !predatorVar ||
    !coca500Var
  ) {
    throw new Error("Failed to seed product variants");
  }

  console.log(
    "✅ Seeded 6 Canonical Soft Drink Products & Packaging Variants.",
  );

  // 7. Seed Realistic Initial Warehouse Inventory Balances & Movements
  console.log(
    "📦 Seeding Initial Warehouse Inventory for Bale Robe & Ginir Depots...",
  );
  const superAdmin = await db.query.usersTable.findFirst({
    where: (u, { eq }) => eq(u.username, "superadmin"),
  });
  const adminId = superAdmin?.id;

  const robeInventory = [
    { variantId: coca300Var.id, crates: 1200, units: 28800 },
    { variantId: fanta300Var.id, crates: 800, units: 19200 },
    { variantId: sprite300Var.id, crates: 600, units: 14400 },
    { variantId: ambo330Var.id, crates: 500, units: 12000 },
    { variantId: predatorVar.id, crates: 400, units: 9600 },
    { variantId: coca500Var.id, crates: 300, units: 3600 },
  ];

  for (const item of robeInventory) {
    await db.insert(inventoryWarehouseBalancesTable).values({
      branchId: robeBranch.id,
      variantId: item.variantId,
      quantityOnHand: item.units,
      quantityReserved: 0,
    });

    if (adminId) {
      await db.insert(inventoryMovementsTable).values({
        movementType: "OPENING_BALANCE",
        sourceBranchId: null,
        destinationBranchId: robeBranch.id,
        variantId: item.variantId,
        quantityDelta: item.units,
        referenceType: "OPENING_BALANCE",
        referenceId: null,
        notes: `Opening inventory baseline for Bale Robe Regional Depot (${item.crates} crates)`,
        performedByUserId: adminId,
      });
    }
  }

  const ginirInventory = [
    { variantId: coca300Var.id, crates: 400, units: 9600 },
    { variantId: fanta300Var.id, crates: 300, units: 7200 },
    { variantId: sprite300Var.id, crates: 200, units: 4800 },
    { variantId: ambo330Var.id, crates: 150, units: 3600 },
  ];

  for (const item of ginirInventory) {
    await db.insert(inventoryWarehouseBalancesTable).values({
      branchId: ginirBranch.id,
      variantId: item.variantId,
      quantityOnHand: item.units,
      quantityReserved: 0,
    });

    if (adminId) {
      await db.insert(inventoryMovementsTable).values({
        movementType: "OPENING_BALANCE",
        sourceBranchId: null,
        destinationBranchId: ginirBranch.id,
        variantId: item.variantId,
        quantityDelta: item.units,
        referenceType: "OPENING_BALANCE",
        referenceId: null,
        notes: `Opening inventory baseline for Ginir Depot (${item.crates} crates)`,
        performedByUserId: adminId,
      });
    }
  }
  console.log(
    "✅ Seeded Initial Warehouse Balances: 3,800 crates in Bale Robe & 1,050 crates in Ginir.",
  );

  // 8. Seed Delivery Vehicles & Assign Driver Bekele
  console.log("🚚 Seeding Delivery Vehicles...");
  const [truck1] = await db
    .insert(vehiclesTable)
    .values({
      branchId: robeBranch.id,
      plateNumber: "ET-3-84721",
      code: "TRK-01",
      model: "Isuzu NPR (3.5 Ton Route Truck)",
      capacityCrates: 350,
      status: VEHICLE_STATUS.ACTIVE,
      isActive: true,
    })
    .returning();

  await db.insert(vehiclesTable).values({
    branchId: robeBranch.id,
    plateNumber: "ET-3-91823",
    code: "TRK-02",
    model: "Isuzu FSR (7.5 Ton Heavy Transport)",
    capacityCrates: 500,
    status: VEHICLE_STATUS.ACTIVE,
    isActive: true,
  });

  // Assign TRK-01 to Driver Bekele
  const bekeleUser = await db.query.usersTable.findFirst({
    where: (u, { eq }) => eq(u.username, "driver_bekele"),
  });
  if (bekeleUser && truck1) {
    const { eq } = await import("drizzle-orm");
    await db
      .update(driversTable)
      .set({ assignedVehicleId: truck1.id })
      .where(eq(driversTable.userId, bekeleUser.id));
    console.log(
      `✅ Assigned Vehicle TRK-01 (${truck1.plateNumber}) to Driver Bekele Tadesse.`,
    );

    // Seed initial loaded stock on TRK-01 (180 crates: 100 Coca-Cola, 50 Fanta, 30 Sprite)
    await db.insert(inventoryVehicleBalancesTable).values([
      {
        vehicleId: truck1.id,
        variantId: coca300Var.id,
        quantityOnHand: 100 * 24, // 2400 bottles = 100 crates
      },
      {
        vehicleId: truck1.id,
        variantId: fanta300Var.id,
        quantityOnHand: 50 * 24, // 1200 bottles = 50 crates
      },
      {
        vehicleId: truck1.id,
        variantId: sprite300Var.id,
        quantityOnHand: 30 * 24, // 720 bottles = 30 crates
      },
    ]);
    console.log(
      `✅ Loaded TRK-01 with initial 180 crates (Coca-Cola, Fanta, Sprite).`,
    );
  }

  // 9. Seed Canonical Local Customers in Bale Robe
  console.log("🏪 Seeding Canonical Route Customers...");
  await db.insert(customersTable).values([
    {
      branchId: robeBranch.id,
      name: "Haji Mohammed Abdi",
      businessName: "Robe Central Wholesale Mart",
      phone: "+251911223344",
      address: "Bale Robe Main Market Road, Shop #14",
      creditLimit: "25000.00",
      currentCreditBalance: "0.00",
      advanceBalance: "0.00",
      isActive: true,
    },
    {
      branchId: robeBranch.id,
      name: "Ato Dereje Mengistu",
      businessName: "Goba Highway Hotel & Restaurant",
      phone: "+251922334455",
      address: "Goba-Robe Junction Highway",
      creditLimit: "25000.00",
      currentCreditBalance: "0.00",
      advanceBalance: "0.00",
      isActive: true,
    },
    {
      branchId: robeBranch.id,
      name: "W/ro Aster Worku",
      businessName: "Sunrise Kiosk & Grocery",
      phone: "+251933445566",
      address: "Bale Robe Stadium Area, Kiosk #05",
      creditLimit: "25000.00",
      currentCreditBalance: "0.00",
      advanceBalance: "0.00",
      isActive: true,
    },
  ]);
  console.log(
    "✅ Seeded 3 Authentic Retail & Wholesale Customers in Bale Robe (Universal Credit: 25,000 ETB).",
  );

  // 10. Seed Universal Credit Limit System Setting
  console.log("⚙️ Seeding Universal Credit Limit System Setting...");
  await db.insert(systemSettingsTable).values({
    key: "UNIVERSAL_CREDIT_LIMIT",
    value: "25000.00",
    description:
      "Strict flat credit ceiling in ETB applied to all customer profiles across all branches",
    updatedByUserId: adminId || null,
  });
  console.log("✅ Seeded Universal Credit Limit Setting: 25,000.00 ETB.");

  console.log(
    "\n🎉 Database successfully purged and initialized with clean, realistic operational data!",
  );
  console.log("   • Depots: 2 (Bale Robe Regional Depot & Ginir Branch)");
  console.log("   • Products: 6 Canonical Beverage SKUs");
  console.log(
    "   • Stock on Hand: 3,800 crates (Bale Robe) + 1,050 crates (Ginir)",
  );
  console.log(
    "   • Delivery Vehicles: 2 Isuzu Fleet Trucks (TRK-01 assigned to Bekele)",
  );
  console.log("   • Customers: 3 Verified Regional Retailers");
  console.log(
    "   • Persona Logins: SuperAdmin123!, RobeAdmin123!, DriverPass123!, FinancePass123!\n",
  );
}

// Execute standalone if called directly
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  resetDatabaseClean()
    .then(async () => {
      await closeDatabaseConnections();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error("❌ Reset failed:", err);
      await closeDatabaseConnections();
      process.exit(1);
    });
}
