export interface SavedPaymentAllocation {
  id: string;
  paymentId: string;
  saleId: string;
  saleNumber?: string;
  paymentNumber?: string;
  allocatedAmount: string;
  allocatedAt: Date;
}

export interface PaymentAllocationRepositoryPort {
  saveAllocations(
    allocations: Array<{
      paymentId: string;
      saleId: string;
      allocatedAmount: string;
    }>,
    client?: unknown,
  ): Promise<void>;

  findByPaymentId(
    paymentId: string,
    client?: unknown,
  ): Promise<SavedPaymentAllocation[]>;
  findBySaleId(
    saleId: string,
    client?: unknown,
  ): Promise<SavedPaymentAllocation[]>;
}
