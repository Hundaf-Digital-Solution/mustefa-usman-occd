import { Account } from "../../domain/account.entity.js";
import { type AccountRepositoryPort } from "../ports/account.repository.port.js";
import { type CreateAccountInput, type AccountDto } from "@occd/contracts";
import { ConflictError } from "../../../../shared/errors/app-error.js";

export class CreateAccountUseCase {
  constructor(private readonly accountRepo: AccountRepositoryPort) {}

  async execute(
    input: CreateAccountInput,
    client?: unknown,
  ): Promise<AccountDto> {
    const existing = await this.accountRepo.findByCode(input.code, client);
    if (existing) {
      throw new ConflictError(
        `Account with code "${input.code}" already exists.`,
      );
    }

    const account = Account.create({
      code: input.code,
      name: input.name,
      category: input.category,
      normalBalance: input.normalBalance,
      isActive: input.isActive ?? true,
      description: input.description,
    });

    const saved = await this.accountRepo.save(account, client);

    return {
      id: saved.id,
      code: saved.code,
      name: saved.name,
      category: saved.category,
      normalBalance: saved.normalBalance,
      isActive: saved.isActive,
      description: saved.description,
      currentBalance: saved.currentBalance,
    };
  }
}
