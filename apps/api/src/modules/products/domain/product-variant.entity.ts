import { randomUUID } from "node:crypto";
import { ValidationError } from "../../../shared/errors/app-error.js";
import {
  ProductVariantPrimitive,
  VALID_PACKAGING_TYPES,
} from "./product.types.js";

const SLUG_REGEX = /^[A-Z0-9_-]+$/;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface CreateProductVariantProps {
  id?: string;
  productId: string;
  sku: string;
  name: string;
  sizeVolume: string;
  packagingType: string;
  unitsPerCrate?: number;
  unitPrice: string | number;
  supplierProductCode?: string | null;
  containerVolumeMl?: number | null;
  isReturnable?: boolean;
  crateDepositPrice?: string | number | null;
  bottleDepositPrice?: string | number | null;
  isActive?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface UpdateProductVariantDetailsProps {
  name?: string;
  sizeVolume?: string;
  packagingType?: string;
  unitsPerCrate?: number;
  unitPrice?: string | number;
  supplierProductCode?: string | null;
  containerVolumeMl?: number | null;
  isReturnable?: boolean;
  crateDepositPrice?: string | number | null;
  bottleDepositPrice?: string | number | null;
}

/**
 * Product Variant Domain Entity
 * Enforces intrinsic business invariants for tradeable SKUs (packaging size, crate conversion, pricing)
 */
export class ProductVariantEntity {
  private constructor(
    private readonly _id: string,
    private readonly _productId: string,
    private readonly _sku: string,
    private _name: string,
    private _sizeVolume: string,
    private _packagingType: string,
    private _unitsPerCrate: number,
    private _unitPrice: string,
    private _supplierProductCode: string | null,
    private _containerVolumeMl: number | null,
    private _isReturnable: boolean,
    private _crateDepositPrice: string,
    private _bottleDepositPrice: string,
    private _isActive: boolean,
    private readonly _createdAt: Date,
    private _updatedAt: Date,
  ) {}

  public static create(props: CreateProductVariantProps): ProductVariantEntity {
    const id = props.id || randomUUID();
    const productId = props.productId?.trim();
    const sku = props.sku?.trim();
    const name = props.name?.trim();
    const sizeVolume = props.sizeVolume?.trim();
    const packagingType = props.packagingType?.trim();
    const unitsPerCrate =
      props.unitsPerCrate !== undefined ? props.unitsPerCrate : 1;
    const normalizedPrice = ProductVariantEntity.normalizePrice(
      props.unitPrice,
    );
    const supplierProductCode = props.supplierProductCode?.trim() || null;
    const containerVolumeMl =
      props.containerVolumeMl !== undefined && props.containerVolumeMl !== null
        ? props.containerVolumeMl
        : null;
    const isReturnable =
      props.isReturnable !== undefined
        ? props.isReturnable
        : packagingType === "RGB";
    const crateDepositPrice = ProductVariantEntity.normalizeDepositPrice(
      props.crateDepositPrice,
    );
    const bottleDepositPrice = ProductVariantEntity.normalizeDepositPrice(
      props.bottleDepositPrice,
    );
    const isActive = props.isActive !== undefined ? props.isActive : true;
    const now = new Date();

    ProductVariantEntity.validateProductId(productId);
    ProductVariantEntity.validateSku(sku);
    ProductVariantEntity.validateName(name);
    ProductVariantEntity.validateSizeVolume(sizeVolume);
    ProductVariantEntity.validatePackagingType(packagingType);
    ProductVariantEntity.validateUnitsPerCrate(unitsPerCrate);
    if (containerVolumeMl !== null && containerVolumeMl <= 0) {
      throw new ValidationError("Container volume in ml must be positive");
    }

    return new ProductVariantEntity(
      id,
      productId,
      sku,
      name,
      sizeVolume,
      packagingType,
      unitsPerCrate,
      normalizedPrice,
      supplierProductCode,
      containerVolumeMl,
      isReturnable,
      crateDepositPrice,
      bottleDepositPrice,
      isActive,
      props.createdAt || now,
      props.updatedAt || now,
    );
  }

  public static reconstitute(
    primitive: ProductVariantPrimitive,
  ): ProductVariantEntity {
    return new ProductVariantEntity(
      primitive.id,
      primitive.productId,
      primitive.sku,
      primitive.name,
      primitive.sizeVolume,
      primitive.packagingType,
      primitive.unitsPerCrate,
      primitive.unitPrice,
      primitive.supplierProductCode ?? null,
      primitive.containerVolumeMl ?? null,
      primitive.isReturnable ?? true,
      primitive.crateDepositPrice ?? "0.00",
      primitive.bottleDepositPrice ?? "0.00",
      primitive.isActive,
      primitive.createdAt,
      primitive.updatedAt,
    );
  }

  // Getters
  public get id(): string {
    return this._id;
  }

  public get productId(): string {
    return this._productId;
  }

  public get sku(): string {
    return this._sku;
  }

  public get name(): string {
    return this._name;
  }

  public get sizeVolume(): string {
    return this._sizeVolume;
  }

  public get packagingType(): string {
    return this._packagingType;
  }

  public get unitsPerCrate(): number {
    return this._unitsPerCrate;
  }

  public get unitPrice(): string {
    return this._unitPrice;
  }

  public get unitPriceAsNumber(): number {
    return parseFloat(this._unitPrice);
  }

  public get supplierProductCode(): string | null {
    return this._supplierProductCode;
  }

  public get containerVolumeMl(): number | null {
    return this._containerVolumeMl;
  }

  public get isReturnable(): boolean {
    return this._isReturnable;
  }

  public get crateDepositPrice(): string {
    return this._crateDepositPrice;
  }

  public get bottleDepositPrice(): string {
    return this._bottleDepositPrice;
  }

  public get isActive(): boolean {
    return this._isActive;
  }

  public get createdAt(): Date {
    return this._createdAt;
  }

  public get updatedAt(): Date {
    return this._updatedAt;
  }

  // Business methods
  public deactivate(): void {
    this._isActive = false;
    this._updatedAt = new Date();
  }

  public activate(): void {
    this._isActive = true;
    this._updatedAt = new Date();
  }

  public updateDetails(props: UpdateProductVariantDetailsProps): void {
    if (props.name !== undefined) {
      const trimmed = props.name.trim();
      ProductVariantEntity.validateName(trimmed);
      this._name = trimmed;
    }

    if (props.sizeVolume !== undefined) {
      const trimmed = props.sizeVolume.trim();
      ProductVariantEntity.validateSizeVolume(trimmed);
      this._sizeVolume = trimmed;
    }

    if (props.packagingType !== undefined) {
      const trimmed = props.packagingType.trim();
      ProductVariantEntity.validatePackagingType(trimmed);
      this._packagingType = trimmed;
    }

    if (props.unitsPerCrate !== undefined) {
      ProductVariantEntity.validateUnitsPerCrate(props.unitsPerCrate);
      this._unitsPerCrate = props.unitsPerCrate;
    }

    if (props.unitPrice !== undefined) {
      this._unitPrice = ProductVariantEntity.normalizePrice(props.unitPrice);
    }

    if (props.supplierProductCode !== undefined) {
      this._supplierProductCode = props.supplierProductCode
        ? props.supplierProductCode.trim()
        : null;
    }

    if (props.containerVolumeMl !== undefined) {
      if (props.containerVolumeMl !== null && props.containerVolumeMl <= 0) {
        throw new ValidationError("Container volume in ml must be positive");
      }
      this._containerVolumeMl = props.containerVolumeMl;
    }

    if (props.isReturnable !== undefined) {
      this._isReturnable = props.isReturnable;
    }

    if (props.crateDepositPrice !== undefined) {
      this._crateDepositPrice = ProductVariantEntity.normalizeDepositPrice(
        props.crateDepositPrice,
      );
    }

    if (props.bottleDepositPrice !== undefined) {
      this._bottleDepositPrice = ProductVariantEntity.normalizeDepositPrice(
        props.bottleDepositPrice,
      );
    }

    this._updatedAt = new Date();
  }

  public toPrimitives(): ProductVariantPrimitive {
    return {
      id: this._id,
      productId: this._productId,
      sku: this._sku,
      name: this._name,
      sizeVolume: this._sizeVolume,
      packagingType: this._packagingType,
      unitsPerCrate: this._unitsPerCrate,
      unitPrice: this._unitPrice,
      supplierProductCode: this._supplierProductCode,
      containerVolumeMl: this._containerVolumeMl,
      isReturnable: this._isReturnable,
      crateDepositPrice: this._crateDepositPrice,
      bottleDepositPrice: this._bottleDepositPrice,
      isActive: this._isActive,
      createdAt: this._createdAt,
      updatedAt: this._updatedAt,
    };
  }

  // Invariant validation
  private static validateProductId(
    productId?: string,
  ): asserts productId is string {
    if (!productId || productId.length === 0) {
      throw new ValidationError("Product ID is required for variant");
    }
    if (!UUID_REGEX.test(productId)) {
      throw new ValidationError("Product ID must be a valid UUID");
    }
  }

  private static validateSku(sku?: string): asserts sku is string {
    if (!sku || sku.length === 0) {
      throw new ValidationError("Variant SKU is required");
    }
    if (sku.length > 64) {
      throw new ValidationError("Variant SKU must not exceed 64 characters");
    }
    if (!SLUG_REGEX.test(sku)) {
      throw new ValidationError(
        `Variant SKU '${sku}' must be uppercase alphanumeric with dashes or underscores (e.g. CC-RGB-350)`,
      );
    }
  }

  private static validateName(name?: string): asserts name is string {
    if (!name || name.length === 0) {
      throw new ValidationError("Variant name is required");
    }
    if (name.length > 150) {
      throw new ValidationError("Variant name must not exceed 150 characters");
    }
  }

  private static validateSizeVolume(
    sizeVolume?: string,
  ): asserts sizeVolume is string {
    if (!sizeVolume || sizeVolume.length === 0) {
      throw new ValidationError("Variant size volume is required");
    }
    if (sizeVolume.length > 50) {
      throw new ValidationError(
        "Variant size volume must not exceed 50 characters",
      );
    }
  }

  private static validatePackagingType(
    packagingType?: string,
  ): asserts packagingType is string {
    if (!packagingType || packagingType.length === 0) {
      throw new ValidationError("Variant packaging type is required");
    }
    if (!VALID_PACKAGING_TYPES.includes(packagingType)) {
      throw new ValidationError(
        `Invalid packaging type '${packagingType}'. Supported types: ${VALID_PACKAGING_TYPES.join(", ")}`,
      );
    }
  }

  private static validateUnitsPerCrate(
    unitsPerCrate?: number,
  ): asserts unitsPerCrate is number {
    if (unitsPerCrate === undefined || unitsPerCrate === null) {
      throw new ValidationError("Units per crate is required");
    }
    if (!Number.isInteger(unitsPerCrate)) {
      throw new ValidationError("Units per crate must be an integer");
    }
    if (unitsPerCrate < 1) {
      throw new ValidationError(
        "Units per crate must be greater than or equal to 1",
      );
    }
  }

  private static normalizePrice(price: string | number): string {
    const num = typeof price === "string" ? parseFloat(price) : price;

    if (isNaN(num)) {
      throw new ValidationError("Unit price must be a valid number");
    }
    if (num < 0) {
      throw new ValidationError("Unit price must not be negative");
    }

    return num.toFixed(2);
  }

  private static normalizeDepositPrice(price?: string | number | null): string {
    if (price === undefined || price === null || price === "") {
      return "0.00";
    }
    const num = typeof price === "string" ? parseFloat(price) : price;
    if (isNaN(num)) {
      throw new ValidationError("Deposit price must be a valid number");
    }
    if (num < 0) {
      throw new ValidationError("Deposit price must not be negative");
    }
    return num.toFixed(2);
  }
}
