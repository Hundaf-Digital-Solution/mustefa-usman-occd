import { pathToFileURL } from "node:url";
import { db, closeDatabaseConnections } from "./client.js";
import {
  productCategoriesTable,
  brandsTable,
  productsTable,
  productVariantsTable,
  customersTable,
  vehiclesTable,
  inventoryWarehouseBalancesTable,
  inventoryMovementsTable,
} from "./schema/index.js";
import { STOCK_MOVEMENT_TYPES } from "@occd/config";

export async function seedOfficialBeverageData() {
  console.log(
    "🌱 Starting Official Beverage Catalog, Fleet & Customer Seeding...",
  );

  // 1. Get branches
  const robeBranch = await db.query.branchesTable.findFirst({
    where: (b, { eq }) => eq(b.code, "BALE_ROBE"),
  });
  const ginirBranch = await db.query.branchesTable.findFirst({
    where: (b, { eq }) => eq(b.code, "GINIR"),
  });

  if (!robeBranch || !ginirBranch) {
    throw new Error(
      "Base branches (BALE_ROBE, GINIR) not found. Run db:seed first!",
    );
  }

  // 2. Categories
  const categoriesData = [
    {
      code: "CSD",
      name: "Carbonated Soft Drinks (CSD)",
      description:
        "Coca-Cola, Fanta, Sprite and sparkling flavored soft drinks",
    },
    {
      code: "MINERAL_WATER",
      name: "Mineral Water & Sparkling",
      description:
        "Ambo Mineral Water natural sparkling spring water & table water",
    },
    {
      code: "ENERGY_JUICE",
      name: "Energy Drinks & Juices",
      description: "Predator Energy and Minute Maid fruit juices",
    },
  ];

  const categoryMap = new Map<string, string>();
  for (const cat of categoriesData) {
    let row = await db.query.productCategoriesTable.findFirst({
      where: (c, { eq }) => eq(c.code, cat.code),
    });
    if (!row) {
      const [inserted] = await db
        .insert(productCategoriesTable)
        .values({
          code: cat.code,
          name: cat.name,
          description: cat.description,
          isActive: true,
        })
        .returning();
      row = inserted;
      console.log(`+ Inserted Category: ${cat.name}`);
    }
    if (row) {
      categoryMap.set(cat.code, row.id);
    }
  }

  // 3. Brands
  const brandsData = [
    {
      code: "COCA_COLA",
      name: "The Coca-Cola Company",
      description: "East Africa Bottling S.C. (EABSC) Licensed Bottler",
    },
    {
      code: "AMBO",
      name: "Ambo Mineral Water",
      description: "Ambo Mineral Water S.C. natural sparkling beverage line",
    },
  ];

  const brandMap = new Map<string, string>();
  for (const br of brandsData) {
    let row = await db.query.brandsTable.findFirst({
      where: (b, { eq }) => eq(b.code, br.code),
    });
    if (!row) {
      const [inserted] = await db
        .insert(brandsTable)
        .values({
          code: br.code,
          name: br.name,
          description: br.description,
          isActive: true,
        })
        .returning();
      row = inserted;
      console.log(`+ Inserted Brand: ${br.name}`);
    }
    if (row) {
      brandMap.set(br.code, row.id);
    }
  }

  // 4. Products and Variants
  const productsData = [
    {
      code: "COCA_COLA",
      name: "Coca-Cola Original Taste",
      categoryCode: "CSD",
      brandCode: "COCA_COLA",
      description:
        "The world's favorite sparkling beverage with classic refreshing cola flavor",
      variants: [
        {
          sku: "CC-RGB-300",
          name: "Coca-Cola 300ml RGB Glass Bottle",
          sizeVolume: "300ml",
          packagingType: "RGB",
          unitsPerCrate: 24,
          unitPrice: "45.00",
        },
        {
          sku: "CC-RGB-330",
          name: "Coca-Cola 330ml RGB Glass Bottle",
          sizeVolume: "330ml",
          packagingType: "RGB",
          unitsPerCrate: 24,
          unitPrice: "50.00",
        },
        {
          sku: "CC-PET-500",
          name: "Coca-Cola 500ml PET Plastic",
          sizeVolume: "500ml",
          packagingType: "PET",
          unitsPerCrate: 24,
          unitPrice: "60.00",
        },
        {
          sku: "CC-PET-1000",
          name: "Coca-Cola 1.0L PET Plastic",
          sizeVolume: "1000ml",
          packagingType: "PET",
          unitsPerCrate: 12,
          unitPrice: "90.00",
        },
        {
          sku: "CC-PET-1500",
          name: "Coca-Cola 1.5L PET Plastic",
          sizeVolume: "1500ml",
          packagingType: "PET",
          unitsPerCrate: 6,
          unitPrice: "140.00",
        },
        {
          sku: "CC-PET-2000",
          name: "Coca-Cola 2.0L PET Plastic",
          sizeVolume: "2000ml",
          packagingType: "PET",
          unitsPerCrate: 6,
          unitPrice: "160.00",
        },
        {
          sku: "CC-PET-2250",
          name: "Coca-Cola 2.25L Mega PET Plastic",
          sizeVolume: "2250ml",
          packagingType: "PET",
          unitsPerCrate: 6,
          unitPrice: "180.00",
        },
      ],
    },
    {
      code: "FANTA_ORANGE",
      name: "Fanta Orange Sparkling Flavored Drink",
      categoryCode: "CSD",
      brandCode: "COCA_COLA",
      description: "Bright, bubbly and intensely refreshing orange soda",
      variants: [
        {
          sku: "FANTA-RGB-300",
          name: "Fanta Orange 300ml RGB Glass Bottle",
          sizeVolume: "300ml",
          packagingType: "RGB",
          unitsPerCrate: 24,
          unitPrice: "45.00",
        },
        {
          sku: "FANTA-RGB-330",
          name: "Fanta Orange 330ml RGB Glass Bottle",
          sizeVolume: "330ml",
          packagingType: "RGB",
          unitsPerCrate: 24,
          unitPrice: "50.00",
        },
        {
          sku: "FANTA-PET-500",
          name: "Fanta Orange 500ml PET Plastic",
          sizeVolume: "500ml",
          packagingType: "PET",
          unitsPerCrate: 24,
          unitPrice: "60.00",
        },
        {
          sku: "FANTA-PET-1500",
          name: "Fanta Orange 1.5L PET Plastic",
          sizeVolume: "1500ml",
          packagingType: "PET",
          unitsPerCrate: 6,
          unitPrice: "140.00",
        },
        {
          sku: "FANTA-PET-2000",
          name: "Fanta Orange 2.0L PET Plastic",
          sizeVolume: "2000ml",
          packagingType: "PET",
          unitsPerCrate: 6,
          unitPrice: "160.00",
        },
      ],
    },
    {
      code: "SPRITE",
      name: "Sprite Lemon-Lime Sparkling Drink",
      categoryCode: "CSD",
      brandCode: "COCA_COLA",
      description: "Crisp, clean taste of lemon-lime with 100% natural flavors",
      variants: [
        {
          sku: "SPRITE-RGB-300",
          name: "Sprite 300ml RGB Glass Bottle",
          sizeVolume: "300ml",
          packagingType: "RGB",
          unitsPerCrate: 24,
          unitPrice: "45.00",
        },
        {
          sku: "SPRITE-RGB-330",
          name: "Sprite 330ml RGB Glass Bottle",
          sizeVolume: "330ml",
          packagingType: "RGB",
          unitsPerCrate: 24,
          unitPrice: "50.00",
        },
        {
          sku: "SPRITE-PET-500",
          name: "Sprite 500ml PET Plastic",
          sizeVolume: "500ml",
          packagingType: "PET",
          unitsPerCrate: 24,
          unitPrice: "60.00",
        },
        {
          sku: "SPRITE-PET-1500",
          name: "Sprite 1.5L PET Plastic",
          sizeVolume: "1500ml",
          packagingType: "PET",
          unitsPerCrate: 6,
          unitPrice: "140.00",
        },
        {
          sku: "SPRITE-PET-2000",
          name: "Sprite 2.0L PET Plastic",
          sizeVolume: "2000ml",
          packagingType: "PET",
          unitsPerCrate: 6,
          unitPrice: "160.00",
        },
      ],
    },
    {
      code: "AMBO_WUHA",
      name: "Ambo Mineral Water (Ambo Wuha)",
      categoryCode: "MINERAL_WATER",
      brandCode: "AMBO",
      description:
        "Ethiopia's legendary natural sparkling mineral water bottled at the thermal volcanic springs of Ambo",
      variants: [
        {
          sku: "AMBO-RGB-500",
          name: "Ambo Sparkling Water 500ml RGB Glass",
          sizeVolume: "500ml",
          packagingType: "RGB",
          unitsPerCrate: 24,
          unitPrice: "50.00",
        },
        {
          sku: "AMBO-RGB-330",
          name: "Ambo Sparkling Water 330ml RGB Glass",
          sizeVolume: "330ml",
          packagingType: "RGB",
          unitsPerCrate: 24,
          unitPrice: "45.00",
        },
        {
          sku: "AMBO-PET-500",
          name: "Ambo Mineral Water 500ml PET",
          sizeVolume: "500ml",
          packagingType: "PET",
          unitsPerCrate: 24,
          unitPrice: "45.00",
        },
        {
          sku: "AMBO-PET-1000",
          name: "Ambo Mineral Water 1.0L PET",
          sizeVolume: "1000ml",
          packagingType: "PET",
          unitsPerCrate: 12,
          unitPrice: "70.00",
        },
        {
          sku: "AMBO-PET-2000",
          name: "Ambo Mineral Water 2.0L PET",
          sizeVolume: "2000ml",
          packagingType: "PET",
          unitsPerCrate: 6,
          unitPrice: "110.00",
        },
      ],
    },
    {
      code: "PREDATOR_ENERGY",
      name: "Predator Energy Drink",
      categoryCode: "ENERGY_JUICE",
      brandCode: "COCA_COLA",
      description:
        "Affordable energy drink packed with caffeine, taurine, and B-vitamins",
      variants: [
        {
          sku: "PRED-CAN-250",
          name: "Predator Energy 250ml Can",
          sizeVolume: "250ml",
          packagingType: "CAN",
          unitsPerCrate: 24,
          unitPrice: "85.00",
        },
        {
          sku: "PRED-PET-400",
          name: "Predator Energy 400ml PET",
          sizeVolume: "400ml",
          packagingType: "PET",
          unitsPerCrate: 12,
          unitPrice: "100.00",
        },
      ],
    },
  ];

  const seededVariantList: {
    id: string;
    sku: string;
    unitsPerCrate: number;
  }[] = [];

  for (const prod of productsData) {
    const categoryId = categoryMap.get(prod.categoryCode)!;
    const brandId = brandMap.get(prod.brandCode)!;

    let product = await db.query.productsTable.findFirst({
      where: (p, { eq }) => eq(p.code, prod.code),
    });

    if (!product) {
      const [inserted] = await db
        .insert(productsTable)
        .values({
          code: prod.code,
          name: prod.name,
          description: prod.description,
          categoryId,
          brandId,
          isActive: true,
        })
        .returning();
      product = inserted;
      console.log(`+ Inserted Product: ${prod.name}`);
    }
    if (!product) continue;

    for (const v of prod.variants) {
      let variant = await db.query.productVariantsTable.findFirst({
        where: (vr, { eq }) => eq(vr.sku, v.sku),
      });

      if (!variant) {
        const isRGB = v.packagingType === "RGB";
        const [insertedVariant] = await db
          .insert(productVariantsTable)
          .values({
            productId: product.id,
            sku: v.sku,
            name: v.name,
            sizeVolume: v.sizeVolume,
            packagingType: v.packagingType,
            unitsPerCrate: v.unitsPerCrate,
            unitPrice: v.unitPrice,
            supplierProductCode: v.sku.includes("RGB-300")
              ? "1030"
              : v.sku.includes("RGB-330")
                ? "1031"
                : null,
            containerVolumeMl: parseInt(v.sizeVolume) || 300,
            isReturnable: isRGB,
            crateDepositPrice: isRGB ? "300.00" : "0.00",
            bottleDepositPrice: isRGB ? "10.00" : "0.00",
            isActive: true,
          })
          .returning();
        variant = insertedVariant;
        console.log(`  + Inserted Variant: ${v.sku} (${v.name})`);
      }
      if (variant) {
        seededVariantList.push({
          id: variant.id,
          sku: variant.sku,
          unitsPerCrate: variant.unitsPerCrate,
        });
      }
    }
  }

  // 5. Seed Realistic Customers for Bale Robe and Ginir
  const customersData = [
    // Bale Robe Customers
    {
      branchId: robeBranch.id,
      name: "Haji Mohammed Abdi",
      businessName: "Robe Central Grocery & Mini Market",
      phone: "+251911223344",
      address: "Bale Robe - Kebele 01 (Central Market)",
      creditLimit: "50000.00",
    },
    {
      branchId: robeBranch.id,
      name: "Tadesse Bekele",
      businessName: "Bekele & Sons Kiosk (Suq)",
      phone: "+251911334455",
      address: "Bale Robe - Kebele 02 (Near Bus Station)",
      creditLimit: "10000.00",
    },
    {
      branchId: robeBranch.id,
      name: "W/ro Almaz Tefera",
      businessName: "Ras Hotel, Cafe & Restaurant",
      phone: "+251911445566",
      address: "Bale Robe - Main Commercial Road",
      creditLimit: "100000.00",
    },
    // Ginir Customers
    {
      branchId: ginirBranch.id,
      name: "Sheik Ahmed Nur",
      businessName: "Ginir Sunshine Supermarket",
      phone: "+251911556677",
      address: "Ginir - Kebele 01 (Commercial Avenue)",
      creditLimit: "50000.00",
    },
    {
      branchId: ginirBranch.id,
      name: "Solomon Desta",
      businessName: "Farmers Choice Cafe & Lounge",
      phone: "+251911667788",
      address: "Ginir - Station Road",
      creditLimit: "25000.00",
    },
    {
      branchId: ginirBranch.id,
      name: "Ustaz Mustefa Jemal",
      businessName: "East Bale Sub-Distributor Depot",
      phone: "+251911778899",
      address: "Ginir - Outer Ring Wholesale District",
      creditLimit: "200000.00",
    },
  ];

  for (const c of customersData) {
    const existing = await db.query.customersTable.findFirst({
      where: (cust, { eq, and }) =>
        and(eq(cust.branchId, c.branchId), eq(cust.phone, c.phone)),
    });
    if (!existing) {
      await db.insert(customersTable).values({
        branchId: c.branchId,
        name: c.name,
        businessName: c.businessName,
        phone: c.phone,
        address: c.address,
        creditLimit: c.creditLimit,
        currentCreditBalance: "0.00",
        advanceBalance: "0.00",
        isActive: true,
      });
      console.log(`+ Inserted Customer: ${c.businessName} (${c.name})`);
    }
  }

  // 6. Fleet Vehicles
  const fleetData = [
    {
      branchId: robeBranch.id,
      code: "TRK-02",
      plateNumber: "ET-3-BALE-2002",
      model: "Isuzu FSR 600",
      capacityCrates: 600,
    },
    {
      branchId: ginirBranch.id,
      code: "TRK-03",
      plateNumber: "ET-3-GINIR-3001",
      model: "Isuzu Forward 800",
      capacityCrates: 800,
    },
    {
      branchId: ginirBranch.id,
      code: "TRK-04",
      plateNumber: "ET-3-GINIR-3002",
      model: "Mitsubishi Canter 300",
      capacityCrates: 300,
    },
  ];

  for (const f of fleetData) {
    const existing = await db.query.vehiclesTable.findFirst({
      where: (v, { eq }) => eq(v.plateNumber, f.plateNumber),
    });
    if (!existing) {
      await db.insert(vehiclesTable).values({
        branchId: f.branchId,
        code: f.code,
        plateNumber: f.plateNumber,
        model: f.model,
        capacityCrates: f.capacityCrates,
        isActive: true,
      });
      console.log(
        `+ Inserted Vehicle: ${f.code} (${f.model}) - ${f.capacityCrates} Crates`,
      );
    }
  }

  // 7. Seed Initial Warehouse Inventory Stock Balances (Bale Robe & Ginir)
  // Give both branches healthy starting crates for top SKUs so users can immediately test sales, loading, transfers!
  const starterStockVariants = [
    { sku: "CC-RGB-300", robeCrates: 300, ginirCrates: 150 },
    { sku: "CC-RGB-330", robeCrates: 200, ginirCrates: 100 },
    { sku: "CC-PET-500", robeCrates: 250, ginirCrates: 120 },
    { sku: "CC-PET-2000", robeCrates: 150, ginirCrates: 80 },
    { sku: "FANTA-RGB-300", robeCrates: 200, ginirCrates: 100 },
    { sku: "FANTA-PET-500", robeCrates: 150, ginirCrates: 80 },
    { sku: "SPRITE-RGB-300", robeCrates: 200, ginirCrates: 100 },
    { sku: "SPRITE-PET-500", robeCrates: 150, ginirCrates: 80 },
    { sku: "AMBO-RGB-500", robeCrates: 250, ginirCrates: 150 },
    { sku: "AMBO-PET-1000", robeCrates: 180, ginirCrates: 90 },
    { sku: "PRED-CAN-250", robeCrates: 100, ginirCrates: 50 },
  ];

  for (const item of starterStockVariants) {
    const vMatch = seededVariantList.find((v) => v.sku === item.sku);
    if (!vMatch) continue;

    // Robe Branch stock
    const robeUnits = item.robeCrates * vMatch.unitsPerCrate;
    const existingRobeBal =
      await db.query.inventoryWarehouseBalancesTable.findFirst({
        where: (ib, { eq, and }) =>
          and(eq(ib.branchId, robeBranch.id), eq(ib.variantId, vMatch.id)),
      });
    if (!existingRobeBal) {
      await db.insert(inventoryWarehouseBalancesTable).values({
        branchId: robeBranch.id,
        variantId: vMatch.id,
        quantityOnHand: robeUnits,
        quantityReserved: 0,
      });
      await db.insert(inventoryMovementsTable).values({
        destinationBranchId: robeBranch.id,
        variantId: vMatch.id,
        movementType: STOCK_MOVEMENT_TYPES.OPENING_BALANCE,
        quantityDelta: robeUnits,
        notes: `Opening inventory balance for ${item.sku} at Bale Robe Depot`,
      });
      console.log(
        `  📦 Initialized Robe stock for ${item.sku}: ${item.robeCrates} crates`,
      );
    }

    // Ginir Branch stock
    const ginirUnits = item.ginirCrates * vMatch.unitsPerCrate;
    const existingGinirBal =
      await db.query.inventoryWarehouseBalancesTable.findFirst({
        where: (ib, { eq, and }) =>
          and(eq(ib.branchId, ginirBranch.id), eq(ib.variantId, vMatch.id)),
      });
    if (!existingGinirBal) {
      await db.insert(inventoryWarehouseBalancesTable).values({
        branchId: ginirBranch.id,
        variantId: vMatch.id,
        quantityOnHand: ginirUnits,
        quantityReserved: 0,
      });
      await db.insert(inventoryMovementsTable).values({
        destinationBranchId: ginirBranch.id,
        variantId: vMatch.id,
        movementType: STOCK_MOVEMENT_TYPES.OPENING_BALANCE,
        quantityDelta: ginirUnits,
        notes: `Opening inventory balance for ${item.sku} at Ginir Depot`,
      });
      console.log(
        `  📦 Initialized Ginir stock for ${item.sku}: ${item.ginirCrates} crates`,
      );
    }
  }

  console.log(
    "✅ Official Beverage Catalog, Fleet & Customer Seeding Complete!",
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  seedOfficialBeverageData()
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
