import { CustomerReadPort } from "../application/ports/customer-read.port.js";
import { CustomerRepositoryPort } from "../application/ports/customer-repository.port.js";
import { Customer } from "../domain/customer.entity.js";

export class DrizzleCustomerReadAdapter implements CustomerReadPort {
  constructor(private readonly customerRepo: CustomerRepositoryPort) {}

  async getCustomerById(
    id: string,
    client?: unknown,
  ): Promise<Customer | null> {
    return this.customerRepo.findById(id, client);
  }

  async getCustomerCreditSummary(
    customerId: string,
    client?: unknown,
  ): Promise<{
    creditLimit: number;
    currentBalance: number;
    availableCredit: number;
  } | null> {
    const customer = await this.customerRepo.findById(customerId, client);
    if (!customer) return null;

    const creditLimit = parseFloat(customer.creditLimit);
    const currentBalance = parseFloat(customer.currentCreditBalance);
    const availableCredit = Math.max(0, creditLimit - currentBalance);

    return {
      creditLimit,
      currentBalance,
      availableCredit,
    };
  }
}
