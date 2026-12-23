import { Customer } from "../../domain/customer.entity.js";

export interface CustomerReadPort {
  getCustomerById(id: string, client?: unknown): Promise<Customer | null>;
  getCustomerCreditSummary(
    customerId: string,
    client?: unknown,
  ): Promise<{
    creditLimit: number;
    currentBalance: number;
    availableCredit: number;
  } | null>;
}
