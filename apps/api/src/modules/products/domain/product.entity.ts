import { randomUUID } from "node:crypto";
import { ValidationError } from "../../../shared/errors/app-error.js";
import { ProductPrimitive } from "./product.types.js";

const SLUG_REGEX = /^[A-Z0-9_-]+$/;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface CreateProductProps {
  id?: string;
  categoryId: string;
  brandId: string;
  code: string;
  name: string;
  description?: string | null;
  isActive?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface UpdateProductDetailsProps {
  name?: string;
  description?: string | null;
  categoryId?: string;
  brandId?: string;
}

/**
 * Product Domain Entity
 * Enforces intrinsic business invariants for core drink formulas (e.g. Coca-Cola Regular, Sprite Lemon-Lime)
 */
export class ProductEntity {
  private constructor(
    private readonly _id: string,
    private _categoryId: string,
    private _brandId: string,
    private readonly _code: string,
    private _name: string,
    private _description: string | null,
    private _isActive: boolean,
    private readonly _createdAt: Date,
    private _updatedAt: Date,
  ) {}

  public static create(props: CreateProductProps): ProductEntity {
    const id = props.id || randomUUID();
    const categoryId = props.categoryId?.trim();
    const brandId = props.brandId?.trim();
    const code = props.code?.trim();
    const name = props.name?.trim();
    const description =
      props.description !== undefined
        ? props.description?.trim() || null
        : null;
    const isActive = props.isActive !== undefined ? props.isActive : true;
    const now = new Date();

    ProductEntity.validateId(categoryId, "Category ID");
    ProductEntity.validateId(brandId, "Brand ID");
    ProductEntity.validateCode(code);
    ProductEntity.validateName(name);
    ProductEntity.validateDescription(description);

    return new ProductEntity(
      id,
      categoryId,
      brandId,
      code,
      name,
      description,
      isActive,
      props.createdAt || now,
      props.updatedAt || now,
    );
  }

  public static reconstitute(primitive: ProductPrimitive): ProductEntity {
    return new ProductEntity(
      primitive.id,
      primitive.categoryId,
      primitive.brandId,
      primitive.code,
      primitive.name,
      primitive.description,
      primitive.isActive,
      primitive.createdAt,
      primitive.updatedAt,
    );
  }

  // Getters
  public get id(): string {
    return this._id;
  }

  public get categoryId(): string {
    return this._categoryId;
  }

  public get brandId(): string {
    return this._brandId;
  }

  public get code(): string {
    return this._code;
  }

  public get name(): string {
    return this._name;
  }

  public get description(): string | null {
    return this._description;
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

  public updateDetails(props: UpdateProductDetailsProps): void {
    if (props.categoryId !== undefined) {
      const trimmed = props.categoryId.trim();
      ProductEntity.validateId(trimmed, "Category ID");
      this._categoryId = trimmed;
    }

    if (props.brandId !== undefined) {
      const trimmed = props.brandId.trim();
      ProductEntity.validateId(trimmed, "Brand ID");
      this._brandId = trimmed;
    }

    if (props.name !== undefined) {
      const trimmed = props.name.trim();
      ProductEntity.validateName(trimmed);
      this._name = trimmed;
    }

    if (props.description !== undefined) {
      const trimmed = props.description ? props.description.trim() : null;
      ProductEntity.validateDescription(trimmed);
      this._description = trimmed;
    }

    this._updatedAt = new Date();
  }

  public toPrimitives(): ProductPrimitive {
    return {
      id: this._id,
      categoryId: this._categoryId,
      brandId: this._brandId,
      code: this._code,
      name: this._name,
      description: this._description,
      isActive: this._isActive,
      createdAt: this._createdAt,
      updatedAt: this._updatedAt,
    };
  }

  // Invariant validation
  private static validateCode(code?: string): asserts code is string {
    if (!code || code.length === 0) {
      throw new ValidationError("Product code is required");
    }
    if (code.length > 50) {
      throw new ValidationError("Product code must not exceed 50 characters");
    }
    if (!SLUG_REGEX.test(code)) {
      throw new ValidationError(
        `Product code '${code}' must be uppercase alphanumeric with dashes or underscores (e.g. CC_REG, FANTA_ORG)`,
      );
    }
  }

  private static validateName(name?: string): asserts name is string {
    if (!name || name.length === 0) {
      throw new ValidationError("Product name is required");
    }
    if (name.length > 150) {
      throw new ValidationError("Product name must not exceed 150 characters");
    }
  }

  private static validateId(
    id?: string,
    fieldName: string = "ID",
  ): asserts id is string {
    if (!id || id.length === 0) {
      throw new ValidationError(`${fieldName} is required`);
    }
    if (!UUID_REGEX.test(id)) {
      throw new ValidationError(`${fieldName} must be a valid UUID`);
    }
  }

  private static validateDescription(description: string | null): void {
    if (description && description.length > 1000) {
      throw new ValidationError(
        "Product description must not exceed 1000 characters",
      );
    }
  }
}
