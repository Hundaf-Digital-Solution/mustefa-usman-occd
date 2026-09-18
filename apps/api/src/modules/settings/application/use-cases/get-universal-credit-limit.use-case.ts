import {
  SystemSettingsRepositoryPort,
  UniversalCreditLimitResult,
} from "../ports/system-settings-repository.port.js";

export class GetUniversalCreditLimitUseCase {
  constructor(private readonly settingsRepo: SystemSettingsRepositoryPort) {}

  async execute(): Promise<UniversalCreditLimitResult> {
    return await this.settingsRepo.getUniversalCreditLimit();
  }
}
