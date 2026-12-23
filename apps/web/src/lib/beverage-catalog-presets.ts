/**
 * Authoritative Coca-Cola & Ambo Mineral Water Distribution Catalog Presets
 * Mustefa Usman Official Coca-Cola Distributor (OCCD) - Bale Robe & Ginir Depots
 */

export interface PresetCategory {
  code: string;
  name: string;
  description: string;
}

export interface PresetBrand {
  code: string;
  name: string;
  description: string;
}

export interface PresetVariant {
  skuSuffix: string;
  name: string;
  packagingType: "RGB" | "PET" | "CAN";
  sizeVolume: string;
  unitsPerCrate: number;
  unitPrice: string; // Base unit retail (ETB)
  wholesaleCratePrice: string; // Whole crate wholesale price (ETB)
  supplierProductCode?: string;
  containerVolumeMl?: number;
  isReturnable?: boolean;
  crateDepositPrice?: string;
  bottleDepositPrice?: string;
  description?: string;
}

export interface PresetProduct {
  code: string;
  name: string;
  categoryCode: string;
  brandCode: string;
  baseUnit: "BOTTLE" | "CAN";
  description: string;
  variants: PresetVariant[];
}

export const CANONICAL_CATEGORIES: PresetCategory[] = [
  {
    code: "CSD",
    name: "Carbonated Soft Drinks (CSD)",
    description: "Coca-Cola, Fanta, Sprite and sparkling flavored soft drinks",
  },
  {
    code: "MINERAL_WATER",
    name: "Mineral Water & Sparkling",
    description:
      "Natural sparkling mineral water from Ambo springs and still table water",
  },
  {
    code: "ENERGY_JUICE",
    name: "Energy Drinks & Juices",
    description: "Predator Energy and Minute Maid fruit beverage lines",
  },
];

export const CANONICAL_BRANDS: PresetBrand[] = [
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

/**
 * Standard Beverage Packaging & Volume Presets
 * Real-life specs for Ethiopian beverage wholesale & distribution:
 * - Returnable Glass Bottles (RGB): 24 bottles per physical crate (300ml, 330ml, 500ml)
 * - PET Plastic Bottles: 24, 12, or 6 bottles per shrink-wrapped bundle
 */
export const STANDARD_VARIANT_PRESETS: {
  id: string;
  label: string;
  packagingType: "RGB" | "PET" | "CAN";
  sizeVolume: string;
  unitsPerCrate: number;
  unitPrice: string;
  cratePrice: string;
  skuCode: string;
  supplierProductCode?: string;
  containerVolumeMl?: number;
  isReturnable: boolean;
  crateDepositPrice: string;
  bottleDepositPrice: string;
}[] = [
  {
    id: "RGB_300",
    label: "🔴 300ml RGB Glass Bottle (24 btl / Crate) — EABSC Code 1030",
    packagingType: "RGB",
    sizeVolume: "300ml",
    unitsPerCrate: 24,
    unitPrice: "45.00",
    cratePrice: "1,080.00",
    skuCode: "RGB-300",
    supplierProductCode: "1030",
    containerVolumeMl: 300,
    isReturnable: true,
    crateDepositPrice: "300.00",
    bottleDepositPrice: "10.00",
  },
  {
    id: "RGB_330",
    label: "🔴 330ml RGB Glass Bottle (24 btl / Crate) — EABSC Code 1031",
    packagingType: "RGB",
    sizeVolume: "330ml",
    unitsPerCrate: 24,
    unitPrice: "50.00",
    cratePrice: "1,200.00",
    skuCode: "RGB-330",
    supplierProductCode: "1031",
    containerVolumeMl: 330,
    isReturnable: true,
    crateDepositPrice: "300.00",
    bottleDepositPrice: "10.00",
  },
  {
    id: "RGB_500_AMBO",
    label: "💧 500ml RGB Glass Bottle - Ambo Wuha (24 btl / Crate) — Code 1200",
    packagingType: "RGB",
    sizeVolume: "500ml",
    unitsPerCrate: 24,
    unitPrice: "50.00",
    cratePrice: "1,200.00",
    skuCode: "RGB-500",
    supplierProductCode: "1200",
    containerVolumeMl: 500,
    isReturnable: true,
    crateDepositPrice: "300.00",
    bottleDepositPrice: "10.00",
  },
  {
    id: "PET_500",
    label: "🔵 500ml PET Plastic Bottle (24-pack Shrink Wrap)",
    packagingType: "PET",
    sizeVolume: "500ml",
    unitsPerCrate: 24,
    unitPrice: "60.00",
    cratePrice: "1,440.00",
    skuCode: "PET-500",
    supplierProductCode: "1050",
    containerVolumeMl: 500,
    isReturnable: false,
    crateDepositPrice: "0.00",
    bottleDepositPrice: "0.00",
  },
  {
    id: "PET_1000",
    label: "🔵 1.0 Liter PET Plastic Bottle (12-pack Shrink Wrap)",
    packagingType: "PET",
    sizeVolume: "1000ml",
    unitsPerCrate: 12,
    unitPrice: "90.00",
    cratePrice: "1,080.00",
    skuCode: "PET-1L",
    supplierProductCode: "1052",
    containerVolumeMl: 1000,
    isReturnable: false,
    crateDepositPrice: "0.00",
    bottleDepositPrice: "0.00",
  },
  {
    id: "PET_1500",
    label: "🔵 1.5 Liter PET Plastic Bottle (6-pack Shrink Wrap)",
    packagingType: "PET",
    sizeVolume: "1500ml",
    unitsPerCrate: 6,
    unitPrice: "140.00",
    cratePrice: "840.00",
    skuCode: "PET-1.5L",
    supplierProductCode: "1054",
    containerVolumeMl: 1500,
    isReturnable: false,
    crateDepositPrice: "0.00",
    bottleDepositPrice: "0.00",
  },
  {
    id: "PET_2000",
    label: "🔵 2.0 Liter PET Plastic Bottle (6-pack Shrink Wrap)",
    packagingType: "PET",
    sizeVolume: "2000ml",
    unitsPerCrate: 6,
    unitPrice: "160.00",
    cratePrice: "960.00",
    skuCode: "PET-2L",
    supplierProductCode: "1056",
    containerVolumeMl: 2000,
    isReturnable: false,
    crateDepositPrice: "0.00",
    bottleDepositPrice: "0.00",
  },
  {
    id: "PET_2250",
    label: "🔵 2.25 Liter PET Plastic Family Size (6-pack Wrap)",
    packagingType: "PET",
    sizeVolume: "2250ml",
    unitsPerCrate: 6,
    unitPrice: "180.00",
    cratePrice: "1,080.00",
    skuCode: "PET-2.25L",
    supplierProductCode: "1058",
    containerVolumeMl: 2250,
    isReturnable: false,
    crateDepositPrice: "0.00",
    bottleDepositPrice: "0.00",
  },
  {
    id: "CAN_330",
    label: "🟡 330ml Aluminum Can (24-Tray)",
    packagingType: "CAN",
    sizeVolume: "330ml",
    unitsPerCrate: 24,
    unitPrice: "70.00",
    cratePrice: "1,680.00",
    skuCode: "CAN-330",
    supplierProductCode: "1070",
    containerVolumeMl: 330,
    isReturnable: false,
    crateDepositPrice: "0.00",
    bottleDepositPrice: "0.00",
  },
];

/**
 * Standard Coca-Cola & Ambo Products Master Catalog
 */
export const CANONICAL_PRODUCTS: PresetProduct[] = [
  {
    code: "COCA_ORIG",
    name: "Coca-Cola Original Taste",
    categoryCode: "CSD",
    brandCode: "COCA_COLA",
    baseUnit: "BOTTLE",
    description: "Iconic sparkling cola beverage by East Africa Bottling S.C.",
    variants: [
      {
        skuSuffix: "RGB-300",
        name: "300ml Returnable Glass Bottle (24-Crate)",
        packagingType: "RGB",
        sizeVolume: "300ml",
        unitsPerCrate: 24,
        unitPrice: "45.00",
        wholesaleCratePrice: "1080.00",
      },
      {
        skuSuffix: "RGB-330",
        name: "330ml Returnable Glass Bottle (24-Crate)",
        packagingType: "RGB",
        sizeVolume: "330ml",
        unitsPerCrate: 24,
        unitPrice: "50.00",
        wholesaleCratePrice: "1200.00",
      },
      {
        skuSuffix: "PET-500",
        name: "500ml PET Plastic (24-Pack)",
        packagingType: "PET",
        sizeVolume: "500ml",
        unitsPerCrate: 24,
        unitPrice: "60.00",
        wholesaleCratePrice: "1440.00",
      },
      {
        skuSuffix: "PET-1.5L",
        name: "1.5 Liter PET Plastic (6-Pack)",
        packagingType: "PET",
        sizeVolume: "1500ml",
        unitsPerCrate: 6,
        unitPrice: "140.00",
        wholesaleCratePrice: "840.00",
      },
      {
        skuSuffix: "PET-2L",
        name: "2.0 Liter PET Plastic (6-Pack)",
        packagingType: "PET",
        sizeVolume: "2000ml",
        unitsPerCrate: 6,
        unitPrice: "160.00",
        wholesaleCratePrice: "960.00",
      },
    ],
  },
  {
    code: "FANTA_ORANGE",
    name: "Fanta Orange",
    categoryCode: "CSD",
    brandCode: "COCA_COLA",
    baseUnit: "BOTTLE",
    description: "Vibrant fruit-flavored sparkling orange beverage",
    variants: [
      {
        skuSuffix: "RGB-300",
        name: "300ml Returnable Glass Bottle (24-Crate)",
        packagingType: "RGB",
        sizeVolume: "300ml",
        unitsPerCrate: 24,
        unitPrice: "45.00",
        wholesaleCratePrice: "1080.00",
      },
      {
        skuSuffix: "PET-500",
        name: "500ml PET Plastic (24-Pack)",
        packagingType: "PET",
        sizeVolume: "500ml",
        unitsPerCrate: 24,
        unitPrice: "60.00",
        wholesaleCratePrice: "1440.00",
      },
      {
        skuSuffix: "PET-1.5L",
        name: "1.5 Liter PET Plastic (6-Pack)",
        packagingType: "PET",
        sizeVolume: "1500ml",
        unitsPerCrate: 6,
        unitPrice: "140.00",
        wholesaleCratePrice: "840.00",
      },
      {
        skuSuffix: "PET-2L",
        name: "2.0 Liter PET Plastic (6-Pack)",
        packagingType: "PET",
        sizeVolume: "2000ml",
        unitsPerCrate: 6,
        unitPrice: "160.00",
        wholesaleCratePrice: "960.00",
      },
    ],
  },
  {
    code: "SPRITE",
    name: "Sprite Lemon-Lime",
    categoryCode: "CSD",
    brandCode: "COCA_COLA",
    baseUnit: "BOTTLE",
    description: "Crisp, clean and refreshing lemon-lime sparkling beverage",
    variants: [
      {
        skuSuffix: "RGB-300",
        name: "300ml Returnable Glass Bottle (24-Crate)",
        packagingType: "RGB",
        sizeVolume: "300ml",
        unitsPerCrate: 24,
        unitPrice: "45.00",
        wholesaleCratePrice: "1080.00",
      },
      {
        skuSuffix: "PET-500",
        name: "500ml PET Plastic (24-Pack)",
        packagingType: "PET",
        sizeVolume: "500ml",
        unitsPerCrate: 24,
        unitPrice: "60.00",
        wholesaleCratePrice: "1440.00",
      },
      {
        skuSuffix: "PET-1.5L",
        name: "1.5 Liter PET Plastic (6-Pack)",
        packagingType: "PET",
        sizeVolume: "1500ml",
        unitsPerCrate: 6,
        unitPrice: "140.00",
        wholesaleCratePrice: "840.00",
      },
      {
        skuSuffix: "PET-2L",
        name: "2.0 Liter PET Plastic (6-Pack)",
        packagingType: "PET",
        sizeVolume: "2000ml",
        unitsPerCrate: 6,
        unitPrice: "160.00",
        wholesaleCratePrice: "960.00",
      },
    ],
  },
  {
    code: "AMBO_NATURAL",
    name: "Ambo Wuha (Natural Sparkling Mineral Water)",
    categoryCode: "MINERAL_WATER",
    brandCode: "AMBO",
    baseUnit: "BOTTLE",
    description:
      "Naturally carbonated mineral water sourced from Ethiopian volcanic springs in Ambo",
    variants: [
      {
        skuSuffix: "RGB-500",
        name: "500ml Returnable Glass Bottle (24-Crate)",
        packagingType: "RGB",
        sizeVolume: "500ml",
        unitsPerCrate: 24,
        unitPrice: "50.00",
        wholesaleCratePrice: "1200.00",
      },
      {
        skuSuffix: "PET-1L",
        name: "1.0 Liter PET Plastic (12-Pack)",
        packagingType: "PET",
        sizeVolume: "1000ml",
        unitsPerCrate: 12,
        unitPrice: "90.00",
        wholesaleCratePrice: "1080.00",
      },
      {
        skuSuffix: "PET-2L",
        name: "2.0 Liter PET Plastic (6-Pack)",
        packagingType: "PET",
        sizeVolume: "2000ml",
        unitsPerCrate: 6,
        unitPrice: "150.00",
        wholesaleCratePrice: "900.00",
      },
    ],
  },
  {
    code: "AMBO_LEMON",
    name: "Ambo Lemon Flavored Sparkling Water",
    categoryCode: "MINERAL_WATER",
    brandCode: "AMBO",
    baseUnit: "BOTTLE",
    description:
      "Natural sparkling mineral water infused with natural lemon zest",
    variants: [
      {
        skuSuffix: "RGB-500",
        name: "500ml Returnable Glass Bottle (24-Crate)",
        packagingType: "RGB",
        sizeVolume: "500ml",
        unitsPerCrate: 24,
        unitPrice: "55.00",
        wholesaleCratePrice: "1320.00",
      },
      {
        skuSuffix: "PET-500",
        name: "500ml PET Plastic (24-Pack)",
        packagingType: "PET",
        sizeVolume: "500ml",
        unitsPerCrate: 24,
        unitPrice: "65.00",
        wholesaleCratePrice: "1560.00",
      },
    ],
  },
];

/**
 * Standard Delivery Fleet Vehicle Presets
 */
export const STANDARD_VEHICLE_PRESETS = [
  {
    model: "Isuzu NPR 400 (400 Crates)",
    capacityCrates: 400,
    codePrefix: "NPR",
    description: "Standard regional distribution truck for town routes",
  },
  {
    model: "Isuzu FSR Turbo (600 Crates)",
    capacityCrates: 600,
    codePrefix: "FSR",
    description: "Medium heavy duty truck for inter-branch and rural routes",
  },
  {
    model: "Isuzu Forward (800 Crates)",
    capacityCrates: 800,
    codePrefix: "FWD",
    description: "High-capacity delivery truck for large wholesale deliveries",
  },
  {
    model: "Mitsubishi Canter (300 Crates)",
    capacityCrates: 300,
    codePrefix: "CANTER",
    description: "Agile delivery truck for narrow urban kiosk streets",
  },
];

/**
 * Standard Primary Beverage Bottling Suppliers
 */
export const STANDARD_BEVERAGE_SUPPLIERS = [
  "East Africa Bottling S.C. - EABSC Addis Ababa Plant",
  "East Africa Bottling S.C. - EABSC Dire Dawa Plant",
  "Ambo Mineral Water S.C. - Ambo Plant",
];

import { fetchApi } from "@/lib/api-client";
import { CategoryDto, BrandDto, ProductDetailDto } from "@occd/contracts";

/**
 * Automatically seeds or reconciles the official Coca-Cola and Ambo master catalog in the DB
 */
export async function seedOfficialBeverageCatalog(
  accessToken: string,
): Promise<{
  categoriesCreated: number;
  brandsCreated: number;
  productsCreated: number;
  variantsCreated: number;
}> {
  // 1. Fetch current categories and brands
  const [existingCats, existingBrands, existingProdsRes] = await Promise.all([
    fetchApi<CategoryDto[]>("/categories", {}, accessToken).catch(() => []),
    fetchApi<BrandDto[]>("/brands", {}, accessToken).catch(() => []),
    fetchApi<{ items: ProductDetailDto[] }>(
      "/products?limit=100",
      {},
      accessToken,
    ).catch(() => ({ items: [] })),
  ]);

  const catMap = new Map<string, string>();
  for (const c of existingCats || []) {
    catMap.set(c.code.toUpperCase(), c.id);
  }

  const brandMap = new Map<string, string>();
  for (const b of existingBrands || []) {
    brandMap.set(b.code.toUpperCase(), b.id);
  }

  let categoriesCreated = 0;
  let brandsCreated = 0;
  let productsCreated = 0;
  let variantsCreated = 0;

  // 2. Create missing categories
  for (const cat of CANONICAL_CATEGORIES) {
    if (!catMap.has(cat.code.toUpperCase())) {
      try {
        const created = await fetchApi<CategoryDto>(
          "/categories",
          {
            method: "POST",
            body: JSON.stringify({
              code: cat.code,
              name: cat.name,
              description: cat.description,
            }),
          },
          accessToken,
        );
        catMap.set(cat.code.toUpperCase(), created.id);
        categoriesCreated++;
      } catch (err) {
        console.warn(`Category ${cat.code} creation skipped:`, err);
      }
    }
  }

  // 3. Create missing brands
  for (const br of CANONICAL_BRANDS) {
    if (!brandMap.has(br.code.toUpperCase())) {
      try {
        const created = await fetchApi<BrandDto>(
          "/brands",
          {
            method: "POST",
            body: JSON.stringify({
              code: br.code,
              name: br.name,
              description: br.description,
            }),
          },
          accessToken,
        );
        brandMap.set(br.code.toUpperCase(), created.id);
        brandsCreated++;
      } catch (err) {
        console.warn(`Brand ${br.code} creation skipped:`, err);
      }
    }
  }

  // 4. Create missing products and their variants
  const prodMap = new Map<string, ProductDetailDto>();
  for (const p of existingProdsRes?.items || []) {
    prodMap.set(p.code.toUpperCase(), p);
  }

  for (const prod of CANONICAL_PRODUCTS) {
    const categoryId = catMap.get(prod.categoryCode.toUpperCase());
    const brandId = brandMap.get(prod.brandCode.toUpperCase());

    if (!categoryId || !brandId) {
      console.warn(`Cannot create ${prod.code}: missing category or brand`);
      continue;
    }

    const existing = prodMap.get(prod.code.toUpperCase());
    if (!existing) {
      try {
        const variantsPayload = prod.variants.map((v) => {
          const prefix = prod.code.split("_")[0];
          const isRGB = v.packagingType === "RGB";
          return {
            sku: `${prefix}-${v.skuSuffix}`,
            name: v.name,
            packagingType: v.packagingType,
            sizeVolume: v.sizeVolume,
            unitsPerCrate: v.unitsPerCrate,
            unitPrice: v.unitPrice,
            supplierProductCode: v.supplierProductCode,
            containerVolumeMl: v.containerVolumeMl,
            isReturnable: v.isReturnable ?? isRGB,
            crateDepositPrice:
              v.crateDepositPrice ?? (isRGB ? "300.00" : "0.00"),
            bottleDepositPrice:
              v.bottleDepositPrice ?? (isRGB ? "10.00" : "0.00"),
          };
        });

        await fetchApi(
          "/products",
          {
            method: "POST",
            body: JSON.stringify({
              code: prod.code,
              name: prod.name,
              description: prod.description,
              categoryId,
              brandId,
              variants: variantsPayload,
            }),
          },
          accessToken,
        );
        productsCreated++;
        variantsCreated += variantsPayload.length;
      } catch (err) {
        console.warn(`Product ${prod.code} creation skipped:`, err);
      }
    } else {
      // Check for missing variants on existing product
      const existingSkus = new Set(
        (existing.variants || []).map((v) => v.sku.toUpperCase()),
      );
      for (const v of prod.variants) {
        const prefix = prod.code.split("_")[0];
        const sku = `${prefix}-${v.skuSuffix}`.toUpperCase();
        if (!existingSkus.has(sku)) {
          try {
            const isRGB = v.packagingType === "RGB";
            await fetchApi(
              `/products/${existing.id}/variants`,
              {
                method: "POST",
                body: JSON.stringify({
                  sku,
                  name: v.name,
                  packagingType: v.packagingType,
                  sizeVolume: v.sizeVolume,
                  unitsPerCrate: v.unitsPerCrate,
                  unitPrice: v.unitPrice,
                  supplierProductCode: v.supplierProductCode,
                  containerVolumeMl: v.containerVolumeMl,
                  isReturnable: v.isReturnable ?? isRGB,
                  crateDepositPrice:
                    v.crateDepositPrice ?? (isRGB ? "300.00" : "0.00"),
                  bottleDepositPrice:
                    v.bottleDepositPrice ?? (isRGB ? "10.00" : "0.00"),
                }),
              },
              accessToken,
            );
            variantsCreated++;
          } catch (err) {
            console.warn(`Variant ${sku} creation skipped:`, err);
          }
        }
      }
    }
  }

  return { categoriesCreated, brandsCreated, productsCreated, variantsCreated };
}
