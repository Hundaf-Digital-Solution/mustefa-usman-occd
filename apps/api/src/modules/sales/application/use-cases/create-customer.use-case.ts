import { CreateCustomerInput, CustomerDto } from "@occd/contracts";
import { CustomerRepositoryPort } from "../ports/customer-repository.port.js";
import { BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import { SystemSettingsRepositoryPort } from "../../../settings/application/ports/system-settings-repository.port.js";
import { Customer } from "../../domain/customer.entity.js";
import {
  NotFoundError,
  ConflictError,
} from "../../../../shared/errors/app-error.js";

export class CreateCustomerUseCase {
  constructor(
    private readonly customerRepo: CustomerRepositoryPort,
    private readonly branchReadPort: BranchReadPort,
    private readonly settingsRepo?: SystemSettingsRepositoryPort,
  ) {}

  async execute(input: CreateCustomerInput): Promise<CustomerDto> {
    // Verify branch exists
    const branch = await this.branchReadPort.getBranchById(input.branchId);
    if (!branch) {
      throw new NotFoundError(`Branch with ID '${input.branchId}' not found.`);
    }

    // Check duplicate phone in branch
    const existing = await this.customerRepo.findByPhone(
      input.phone,
      input.branchId,
    );
    if (existing) {
      throw new ConflictError(
        `A customer with phone number '${input.phone}' already exists in this branch.`,
      );
    }

    // Resolve universal credit limit
    let assignedCreditLimit = input.creditLimit ?? "25000.00";
    if (this.settingsRepo) {
      try {
        const setting = await this.settingsRepo.getUniversalCreditLimit();
        assignedCreditLimit = setting.universalCreditLimit;
      } catch {
        // Fallback to input or default
      }
    }

    const customer = Customer.create({
      branchId: input.branchId,
      name: input.name,
      businessName: input.businessName ?? null,
      phone: input.phone,
      alternatePhone: input.alternatePhone ?? null,
      address: input.address ?? null,
      creditLimit: assignedCreditLimit,
      isActive: input.isActive ?? true,
    });

    await this.customerRepo.save(customer);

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
      branchName: branch.name,
      branchCode: branch.code,
      createdAt: customer.createdAt.toISOString(),
      updatedAt: customer.updatedAt.toISOString(),
    };
  }
}
