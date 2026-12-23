export interface UniversalCreditLimitResult {
  universalCreditLimit: string;
  updatedAt: string;
  updatedBy?: string | null;
}

export interface SystemSettingsRepositoryPort {
  getUniversalCreditLimit(): Promise<UniversalCreditLimitResult>;
  updateUniversalCreditLimit(
    amount: string,
    updatedByUserId?: string,
  ): Promise<UniversalCreditLimitResult>;
}
