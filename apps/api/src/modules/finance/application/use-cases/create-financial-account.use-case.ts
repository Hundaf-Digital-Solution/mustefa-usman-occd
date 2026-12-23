import { FinancialAccount } from "../../domain/financial-account.entity.js";
import { type FinancialAccountRepositoryPort } from "../ports/financial-account.repository.port.js";
import { type AccountRepositoryPort } from "../ports/account.repository.port.js";
import {
  type CreateFinancialAccountInput,
  type FinancialAccountDto,
} from "@occd/contracts";
import {
  BusinessRuleError,
  ConflictError,
  NotFoundError,
} from "../../../../shared/errors/app-error.js";

export class CreateFinancialAccountUseCase {
  constructor(
    private readonly finAccountRepo: FinancialAccountRepositoryPort,
    private readonly glAccountRepo: AccountRepositoryPort,
  ) {}

  async execute(
    input: CreateFinancialAccountInput,
    client?: unknown,
  ): Promise<FinancialAccountDto> {
    // 1. Verify GL Account exists and belongs to ASSET category
    const glAccount = await this.glAccountRepo.findById(
      input.glAccountId,
      client,
    );
    if (!glAccount) {
      throw new NotFoundError(
        `Linked GL account with ID ${input.glAccountId} not found.`,
      );
    }

    if (glAccount.category !== "ASSET") {
      throw new BusinessRuleError(
        `Financial accounts must be linked to an ASSET GL account. Account "${glAccount.code} - ${glAccount.name}" is ${glAccount.category}.`,
      );
    }

    // 2. If Cash Drawer with branch, verify unique active cash drawer per branch
    if (input.accountType === "CASH_DRAWER" && input.branchId) {
      const existingDrawer = await this.finAccountRepo.findBranchCashDrawer(
        input.branchId,
        client,
      );
      if (existingDrawer) {
        throw new ConflictError(
          `Branch already has an active cash drawer ("${existingDrawer.name}"). Only one active cash drawer allowed per branch.`,
        );
      }
    }

    // 3. Create Entity
    const account = FinancialAccount.create({
      branchId: input.branchId ?? null,
      accountType: input.accountType,
      name: input.name,
      institutionName: input.institutionName,
      accountIdentifier: input.accountIdentifier,
      glAccountId: input.glAccountId,
      currentBalance: "0.00",
      isActive: true,
    });

    const saved = await this.finAccountRepo.save(account, client);

    return {
      id: saved.id,
      branchId: saved.branchId,
      branchName: saved.branchName,
      accountType: saved.accountType,
      name: saved.name,
      institutionName: saved.institutionName,
      accountIdentifier: saved.accountIdentifier,
      glAccountId: saved.glAccountId,
      glAccountCode: glAccount.code,
      glAccountName: glAccount.name,
      currentBalance: saved.currentBalance,
      currency: "ETB",
      isCentral: !saved.branchId,
      isActive: saved.isActive,
      createdAt: saved.createdAt.toISOString(),
    };
  }
}
