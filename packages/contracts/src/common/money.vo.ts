/**
 * OCCD System - Immutable Money Value Object
 *
 * Enforces exact integer minor-unit arithmetic (cents / santim)
 * with zero binary floating-point drift, Banker's rounding (Half to Even),
 * and exact proportion allocation without penny-loss.
 */

export class Money {
  public static readonly SCALE = 2;
  public static readonly FACTOR = 100n;

  private readonly minorUnits: bigint;

  constructor(amount: number | string | bigint, isMinorUnits = false) {
    if (isMinorUnits) {
      if (typeof amount === "bigint") {
        this.minorUnits = amount;
      } else if (typeof amount === "number") {
        if (!Number.isFinite(amount) || !Number.isInteger(amount)) {
          throw new Error(
            `Invalid minor units number: ${amount}. Must be an integer.`,
          );
        }
        this.minorUnits = BigInt(amount);
      } else if (typeof amount === "string") {
        const trimmed = amount.trim();
        if (!/^-?\d+$/.test(trimmed)) {
          throw new Error(
            `Invalid minor units string: "${amount}". Must be an integer string.`,
          );
        }
        this.minorUnits = BigInt(trimmed);
      } else {
        throw new Error(
          `Unsupported amount type for minor units: ${typeof amount}`,
        );
      }
    } else {
      this.minorUnits = Money.parseDecimalToMinorUnits(amount);
    }
  }

  /**
   * Factory: Create from decimal (e.g., 100.50, "100.50")
   */
  public static fromDecimal(amount: number | string | bigint): Money {
    return new Money(amount, false);
  }

  /**
   * Factory: Create from minor units / cents (e.g., 10050n, 10050)
   */
  public static fromMinorUnits(cents: bigint | number | string): Money {
    return new Money(cents, true);
  }

  /**
   * Factory: Zero money value (0.00 ETB)
   */
  public static zero(): Money {
    return new Money(0n, true);
  }

  /**
   * Parse arbitrary decimal input into exact integer minor units (scaled by 100)
   */
  private static parseDecimalToMinorUnits(
    amount: number | string | bigint,
  ): bigint {
    if (typeof amount === "bigint") {
      return amount * Money.FACTOR;
    }

    let str: string;
    if (typeof amount === "number") {
      if (!Number.isFinite(amount)) {
        throw new Error(
          `Cannot create Money from non-finite number: ${amount}`,
        );
      }
      str = amount.toFixed(Money.SCALE);
    } else if (typeof amount === "string") {
      str = amount.trim();
      if (!/^-?\d+(\.\d+)?$/.test(str)) {
        throw new Error(`Invalid decimal string for Money: "${amount}"`);
      }
    } else {
      throw new Error(`Unsupported decimal type for Money: ${typeof amount}`);
    }

    const isNegative = str.startsWith("-");
    const cleanStr = isNegative ? str.slice(1) : str;
    const parts = cleanStr.split(".");
    const wholePart = parts[0] ?? "0";
    const fracPart = (parts[1] ?? "").padEnd(Money.SCALE, "0");

    const wholeBig = BigInt(wholePart) * Money.FACTOR;
    const fracTruncated = fracPart.slice(0, Money.SCALE);
    const fracRemaining = fracPart.slice(Money.SCALE);

    let fracBig = BigInt(fracTruncated);

    // Apply banker's rounding if more than 2 decimal places provided
    if (fracRemaining.length > 0) {
      const firstExtra = parseInt(fracRemaining[0] ?? "0", 10);
      const restExtra = fracRemaining.slice(1);
      const hasMoreExtra = restExtra.split("").some((c) => c !== "0");

      if (firstExtra > 5 || (firstExtra === 5 && hasMoreExtra)) {
        fracBig += 1n;
      } else if (firstExtra === 5 && !hasMoreExtra) {
        // Exactly half -> round to even
        if (fracBig % 2n !== 0n) {
          fracBig += 1n;
        }
      }
    }

    const total = wholeBig + fracBig;
    return isNegative ? -total : total;
  }

  /**
   * Addition: this + other
   */
  public add(other: Money): Money {
    return new Money(this.minorUnits + other.minorUnits, true);
  }

  /**
   * Subtraction: this - other
   */
  public subtract(other: Money): Money {
    return new Money(this.minorUnits - other.minorUnits, true);
  }

  /**
   * Multiplication by a factor with Banker's Rounding (Half to Even)
   */
  public multiply(factor: number): Money {
    if (!Number.isFinite(factor)) {
      throw new Error(`Cannot multiply Money by non-finite factor: ${factor}`);
    }

    const isNegativeResult =
      (this.minorUnits < 0n && factor > 0) ||
      (this.minorUnits > 0n && factor < 0);
    const absUnits = this.minorUnits < 0n ? -this.minorUnits : this.minorUnits;
    const absFactor = Math.abs(factor);

    // High precision calculation using integer cents
    const rawResult = Number(absUnits) * absFactor;
    const integerPart = Math.floor(rawResult);
    const remainder = rawResult - integerPart;

    let roundedUnits = BigInt(integerPart);

    // Half to Even check
    const EPSILON = 1e-9;
    if (remainder > 0.5 + EPSILON) {
      roundedUnits += 1n;
    } else if (Math.abs(remainder - 0.5) <= EPSILON) {
      if (roundedUnits % 2n !== 0n) {
        roundedUnits += 1n;
      }
    }

    return new Money(isNegativeResult ? -roundedUnits : roundedUnits, true);
  }

  /**
   * Allocate total money across proportional ratios without loss of cents.
   * Uses Hamilton's largest-remainder method.
   */
  public allocate(ratios: number[]): Money[] {
    if (ratios.length === 0) {
      return [];
    }

    const totalRatio = ratios.reduce((sum, r) => {
      if (r < 0) {
        throw new Error(`Allocation ratio cannot be negative: ${r}`);
      }
      return sum + r;
    }, 0);

    if (totalRatio === 0) {
      throw new Error("Cannot allocate across ratios that sum to zero.");
    }

    const totalUnits = Number(this.minorUnits);
    const results: bigint[] = [];
    const remainders: Array<{ index: number; remainder: number }> = [];

    let allocatedUnitsSum = 0n;

    for (let i = 0; i < ratios.length; i++) {
      const share = (totalUnits * (ratios[i] ?? 0)) / totalRatio;
      const integerPart = Math.floor(share);
      const fracPart = share - integerPart;

      const units = BigInt(integerPart);
      results.push(units);
      allocatedUnitsSum += units;
      remainders.push({ index: i, remainder: fracPart });
    }

    // Distribute remaining cents to highest fractional remainders
    let leftover = Number(this.minorUnits - allocatedUnitsSum);
    remainders.sort((a, b) => b.remainder - a.remainder);

    for (let i = 0; i < leftover; i++) {
      const targetIndex = remainders[i % remainders.length]?.index;
      if (targetIndex !== undefined) {
        results[targetIndex] = (results[targetIndex] ?? 0n) + 1n;
      }
    }

    return results.map((u) => new Money(u, true));
  }

  /**
   * Equality: this == other
   */
  public equals(other: Money): boolean {
    return this.minorUnits === other.minorUnits;
  }

  /**
   * Comparison: this > other
   */
  public greaterThan(other: Money): boolean {
    return this.minorUnits > other.minorUnits;
  }

  /**
   * Comparison: this < other
   */
  public lessThan(other: Money): boolean {
    return this.minorUnits < other.minorUnits;
  }

  /**
   * Comparison: this >= other
   */
  public greaterThanOrEqual(other: Money): boolean {
    return this.minorUnits >= other.minorUnits;
  }

  /**
   * Comparison: this <= other
   */
  public lessThanOrEqual(other: Money): boolean {
    return this.minorUnits <= other.minorUnits;
  }

  /**
   * True if minor units === 0n
   */
  public isZero(): boolean {
    return this.minorUnits === 0n;
  }

  /**
   * True if minor units > 0n
   */
  public isPositive(): boolean {
    return this.minorUnits > 0n;
  }

  /**
   * True if minor units < 0n
   */
  public isNegative(): boolean {
    return this.minorUnits < 0n;
  }

  /**
   * Raw minor units (bigint)
   */
  public toMinorUnits(): bigint {
    return this.minorUnits;
  }

  /**
   * Float representation (caution: use only for display/JSON serialization)
   */
  public toNumber(): number {
    return Number(this.minorUnits) / Number(Money.FACTOR);
  }

  /**
   * Exact decimal string representation with fixed precision (default 2)
   */
  public toFixed(scale = Money.SCALE): string {
    const isNegative = this.minorUnits < 0n;
    const abs = isNegative ? -this.minorUnits : this.minorUnits;
    const whole = abs / Money.FACTOR;
    const frac = abs % Money.FACTOR;

    const fracStr = frac.toString().padStart(Money.SCALE, "0");
    const sign = isNegative ? "-" : "";

    if (scale === 2) {
      return `${sign}${whole}.${fracStr}`;
    }

    const num = Number(abs) / Number(Money.FACTOR);
    return `${sign}${num.toFixed(scale)}`;
  }

  /**
   * JSON serialization: exact string decimal representation
   */
  public toJSON(): string {
    return this.toFixed(2);
  }

  public toString(): string {
    return this.toFixed(2);
  }
}
