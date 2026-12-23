import { UpdateCustomerInput, CustomerDto } from "@occd/contracts";
import { CustomerRepositoryPort } from "../ports/customer-repository.port.js";
import { BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import {
  NotFoundError,
  ConflictError,
  AuthorizationError,
} from "../../../../shared/errors/app-error.js";

export class UpdateCustomerUseCase {
  constructor(
    private readonly customerRepo: CustomerRepositoryPort,
    private readonly branchReadPort: BranchReadPort,
  ) {}

  async execute(
    customerId: string,
    input: UpdateCustomerInput,
    operatorBranchId?: string,
    isSuperAdmin: boolean = false,
  ): Promise<CustomerDto> {
    const customer = await this.customerRepo.findById(customerId);
    if (!customer) {
      throw new NotFoundError(`Customer with ID '${customerId}' not found.`);
    }

    if (
      !isSuperAdmin &&
      operatorBranchId &&
      customer.branchId !== operatorBranchId
    ) {
      throw new AuthorizationError(
        "Cannot update customer belonging to a different branch.",
      );
    }

    if (input.phone && input.phone !== customer.phone) {
      const existing = await this.customerRepo.findByPhone(
        input.phone,
        customer.branchId,
      );
      if (existing && existing.id !== customer.id) {
        throw new ConflictError(
          `Another customer with phone '${input.phone}' already exists in this branch.`,
        );
      }
    }

    customer.updateDetails({
      name: input.name,
      businessName: input.businessName,
      phone: input.phone,
      alternatePhone: input.alternatePhone,
      address: input.address,
      creditLimit: input.creditLimit,
      isActive: input.isActive,
    });

    await this.customerRepo.save(customer);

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
