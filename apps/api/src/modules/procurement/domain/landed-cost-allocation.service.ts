import { Money } from "@occd/contracts";

export interface LandedCostItemInput {
  variantId: string;
  quantity: number;
  unitCost: Money;
}

export interface AllocatedLandedCostItem {
  variantId: string;
  quantity: number;
  baseUnitCost: string;
  allocatedFreight: string;
  landedUnitCost: string;
  lineTotal: string;
}

export interface LandedCostAllocationResult {
  items: AllocatedLandedCostItem[];
  subtotalAmount: string;
  freightAmount: string;
  totalAmount: string;
}

/**
 * Domain Service for allocating freight and landed acquisition costs
 * using Hamilton's largest-remainder method via Money.allocate to guarantee zero penny-loss.
 */
export class LandedCostAllocationService {
  public static allocate(
    items: LandedCostItemInput[],
    totalFreight: Money,
    method: "QUANTITY" | "VALUE" = "QUANTITY",
  ): LandedCostAllocationResult {
    if (items.length === 0) {
      throw new Error("Cannot allocate landed cost across an empty item list");
    }

    if (totalFreight.isNegative()) {
      throw new Error("Freight amount cannot be negative");
    }

    let subtotal = Money.zero();
    for (const item of items) {
      if (item.quantity <= 0) {
        throw new Error(
          `Item ${item.variantId} has non-positive quantity: ${item.quantity}`,
        );
      }
      if (item.unitCost.isNegative()) {
        throw new Error(
          `Item ${item.variantId} has negative unit cost: ${item.unitCost.toFixed(2)}`,
        );
      }
      const lineSubtotal = item.unitCost.multiply(item.quantity);
      subtotal = subtotal.add(lineSubtotal);
    }

    let allocatedFreights: Money[];

    if (totalFreight.isZero()) {
      allocatedFreights = items.map(() => Money.zero());
    } else {
      const ratios =
        method === "QUANTITY"
          ? items.map((i) => i.quantity)
          : items.map((i) =>
              Number(i.unitCost.multiply(i.quantity).toMinorUnits()),
            );

      allocatedFreights = totalFreight.allocate(ratios);
    }

    // Verify exact sum invariant
    const sumAllocated = allocatedFreights.reduce(
      (acc, f) => acc.add(f),
      Money.zero(),
    );
    if (!sumAllocated.equals(totalFreight)) {
      throw new Error(
        `Landed cost allocation invariant violated: allocated sum ${sumAllocated.toFixed(2)} !== total ${totalFreight.toFixed(2)}`,
      );
    }

    const resultItems: AllocatedLandedCostItem[] = items.map((item, idx) => {
      const freight = allocatedFreights[idx]!;
      const baseSubtotal = item.unitCost.multiply(item.quantity);
      const lineTotal = baseSubtotal.add(freight);

      // Landed unit cost to 4 decimal places: (lineTotal in ETB / quantity)
      const lineTotalDecimal = Number(lineTotal.toMinorUnits()) / 100;
      const landedUnitCost = (lineTotalDecimal / item.quantity).toFixed(4);

      return {
        variantId: item.variantId,
        quantity: item.quantity,
        baseUnitCost: item.unitCost.toFixed(2),
        allocatedFreight: freight.toFixed(2),
        landedUnitCost,
        lineTotal: lineTotal.toFixed(2),
      };
    });

    const totalAmount = subtotal.add(totalFreight);

    return {
      items: resultItems,
      subtotalAmount: subtotal.toFixed(2),
      freightAmount: totalFreight.toFixed(2),
      totalAmount: totalAmount.toFixed(2),
    };
  }
}
