import { randomUUID } from "node:crypto";
import { ValidationError } from "../../../shared/errors/app-error.js";
import { BrandPrimitive } from "./product.types.js";

const SLUG_REGEX = /^[A-Z0-9_-]+$/;

export interface CreateBrandProps {
  id?: string;
  code: string;
  name: string;
  description?: string | null;
  isActive?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface UpdateBrandDetailsProps {
  name?: string;
  description?: string | null;
}

/**
 * Brand Domain Entity
 * Enforces intrinsic business invariants for beverage brands (e.g. Coca-Cola, Fanta, Sprite, Ambo)
 */
export class BrandEntity {
  private constructor(
    private readonly _id: string,
    private readonly _code: string,
    private _name: string,
    private _description: string | null,
    private _isActive: boolean,
    private readonly _createdAt: Date,
    private _updatedAt: Date,
  ) {}

  public static create(props: CreateBrandProps): BrandEntity {
    const id = props.id || randomUUID();
    const code = props.code?.trim();
    const name = props.name?.trim();
    const description =
      props.description !== undefined
        ? props.description?.trim() || null
        : null;
    const isActive = props.isActive !== undefined ? props.isActive : true;
    const now = new Date();

    BrandEntity.validateCode(code);
    BrandEntity.validateName(name);
    BrandEntity.validateDescription(description);

    return new BrandEntity(
      id,
      code,
      name,
      description,
      isActive,
      props.createdAt || now,
      props.updatedAt || now,
    );
  }

  public static reconstitute(primitive: BrandPrimitive): BrandEntity {
    return new BrandEntity(
      primitive.id,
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

  public updateDetails(props: UpdateBrandDetailsProps): void {
    if (props.name !== undefined) {
      const trimmed = props.name.trim();
      BrandEntity.validateName(trimmed);
      this._name = trimmed;
    }

    if (props.description !== undefined) {
      const trimmed = props.description ? props.description.trim() : null;
      BrandEntity.validateDescription(trimmed);
      this._description = trimmed;
    }

    this._updatedAt = new Date();
  }

  public toPrimitives(): BrandPrimitive {
    return {
      id: this._id,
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
      throw new ValidationError("Brand code is required");
    }
    if (code.length > 50) {
      throw new ValidationError("Brand code must not exceed 50 characters");
    }
    if (!SLUG_REGEX.test(code)) {
      throw new ValidationError(
        `Brand code '${code}' must be uppercase alphanumeric with dashes or underscores (e.g. COCA_COLA, FANTA)`,
      );
    }
  }

  private static validateName(name?: string): asserts name is string {
    if (!name || name.length === 0) {
      throw new ValidationError("Brand name is required");
    }
    if (name.length > 100) {
      throw new ValidationError("Brand name must not exceed 100 characters");
    }
  }

  private static validateDescription(description: string | null): void {
    if (description && description.length > 500) {
      throw new ValidationError(
        "Brand description must not exceed 500 characters",
      );
    }
  }
}
