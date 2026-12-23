import {
  ListCustomersQueryInput,
  CustomerDto,
  PaginatedResponse,
} from "@occd/contracts";
import { CustomerRepositoryPort } from "../ports/customer-repository.port.js";
import { BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";

export class ListCustomersUseCase {
  constructor(
    private readonly customerRepo: CustomerRepositoryPort,
    private readonly branchReadPort: BranchReadPort,
  ) {}

  async execute(
    query: ListCustomersQueryInput,
  ): Promise<PaginatedResponse<CustomerDto>> {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));

    const isActive =
      query.isActive === "true" || query.isActive === true
        ? true
        : query.isActive === "false" || query.isActive === false
          ? false
          : undefined;

    const hasCreditBalance =
      query.hasCreditBalance === "true" || query.hasCreditBalance === true
        ? true
        : query.hasCreditBalance === "false" || query.hasCreditBalance === false
          ? false
          : undefined;

    const { customers, total } = await this.customerRepo.list({
      branchId: query.branchId,
      search: query.search,
      isActive,
      hasCreditBalance,
      page,
      limit,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });

    const branchIds = [...new Set(customers.map((c) => c.branchId))];
    const branchMap = new Map<string, { name: string; code: string }>();

    for (const bId of branchIds) {
      const b = await this.branchReadPort.getBranchById(bId);
      if (b) {
        branchMap.set(bId, { name: b.name, code: b.code });
      }
    }

    const items: CustomerDto[] = customers.map((c) => {
      const b = branchMap.get(c.branchId);
      return {
        id: c.id,
        branchId: c.branchId,
        name: c.name,
        businessName: c.businessName,
        phone: c.phone,
        alternatePhone: c.alternatePhone,
        address: c.address,
        creditLimit: c.creditLimit,
        currentCreditBalance: c.currentCreditBalance,
        advanceBalance: c.advanceBalance,
        isActive: c.isActive,
        branchName: b?.name,
        branchCode: b?.code,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
      };
    });

    const totalPages = Math.ceil(total / limit);

    return {
      items,
      total,
      page,
      limit,
      totalPages,
    };
  }
}
