import { CustomerDto } from "@occd/contracts";
import { CustomerRepositoryPort } from "../ports/customer-repository.port.js";
import { BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import { NotFoundError } from "../../../../shared/errors/app-error.js";

export class GetCustomerUseCase {
  constructor(
    private readonly customerRepo: CustomerRepositoryPort,
    private readonly branchReadPort: BranchReadPort,
  ) {}

  async execute(customerId: string): Promise<CustomerDto> {
    const customer = await this.customerRepo.findById(customerId);
    if (!customer) {
      throw new NotFoundError(`Customer with ID '${customerId}' not found.`);
    }

    const branch = await this.branchReadPort.getBranchById(customer.branchId);

    return {
      id: customer.id,
      branchId: customer.branchId,
      name: customer.name,
      businessName: customer.businessName,
      phone: customer.phone,
      alternatePhone: customer.alternatePhone,
      address: customer.address,
      creditLimit: customer.creditLimit,
      currentCreditBalance: customer.currentCreditBalance,
      advanceBalance: customer.advanceBalance,
      isActive: customer.isActive,
      branchName: branch?.name,
      branchCode: branch?.code,
      createdAt: customer.createdAt.toISOString(),
      updatedAt: customer.updatedAt.toISOString(),
    };
  }
}
