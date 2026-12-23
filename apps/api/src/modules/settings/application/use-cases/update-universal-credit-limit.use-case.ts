import {
  SystemSettingsRepositoryPort,
  UniversalCreditLimitResult,
} from "../ports/system-settings-repository.port.js";
import { UpdateUniversalCreditLimitSchema } from "@occd/contracts";
import { ValidationError } from "../../../../shared/errors/app-error.js";

export class UpdateUniversalCreditLimitUseCase {
  constructor(private readonly settingsRepo: SystemSettingsRepositoryPort) {}

  async execute(
    input: { universalCreditLimit: string },
    updatedByUserId?: string,
  ): Promise<UniversalCreditLimitResult> {
    const parsed = UpdateUniversalCreditLimitSchema.safeParse(input);
    if (!parsed.success) {
      const issue =
        parsed.error.issues[0]?.message || "Invalid credit limit amount";
      throw new ValidationError(issue);
    }

    const num = parseFloat(parsed.data.universalCreditLimit);
    if (isNaN(num) || num < 0) {
      throw new ValidationError(
        "Universal credit limit must be a valid non-negative number.",
      );
    }

    return await this.settingsRepo.updateUniversalCreditLimit(
      parsed.data.universalCreditLimit,
      updatedByUserId,
    );
  }
}
