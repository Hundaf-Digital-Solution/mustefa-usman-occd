import { type FinancialTxType } from "@occd/config";
import { type FinancialAccountTransactionProps } from "./finance.types.js";
import { BusinessRuleError } from "../../../shared/errors/app-error.js";

export class FinancialAccountTransaction {
  private props: FinancialAccountTransactionProps;

  constructor(props: FinancialAccountTransactionProps) {
    this.props = { ...props };
    this.validate();
  }

  public static create(params: {
    id?: string;
    financialAccountId: string;
    journalEntryId: string;
    transactionType: FinancialTxType;
    amount: string;
    runningBalance: string;
    sourceReference: string;
    reconciled?: boolean;
    reconciliationId?: string | null;
  }): FinancialAccountTransaction {
    const id = params.id ?? crypto.randomUUID();
    const now = new Date();

    return new FinancialAccountTransaction({
      id,
      financialAccountId: params.financialAccountId,
      journalEntryId: params.journalEntryId,
      transactionType: params.transactionType,
      amount: params.amount,
      runningBalance: params.runningBalance,
      sourceReference: params.sourceReference.trim(),
      reconciled: params.reconciled ?? false,
      reconciliationId: params.reconciliationId ?? null,
      createdAt: now,
    });
  }

  private validate(): void {
    if (!this.props.id) {
      throw new BusinessRuleError("Transaction ID is required.");
    }
    if (!this.props.financialAccountId) {
      throw new BusinessRuleError("Financial account ID is required.");
    }
    if (!this.props.journalEntryId) {
      throw new BusinessRuleError("Linked journal entry ID is required.");
    }
    if (!this.props.amount || Number(this.props.amount) <= 0) {
      throw new BusinessRuleError(
        "Transaction amount must be strictly greater than zero.",
      );
    }
  }

  public get id(): string {
    return this.props.id;
  }

  public get financialAccountId(): string {
    return this.props.financialAccountId;
  }

  public get journalEntryId(): string {
    return this.props.journalEntryId;
  }

  public get transactionType(): FinancialTxType {
    return this.props.transactionType;
  }

  public get amount(): string {
    return this.props.amount;
  }

  public get runningBalance(): string {
    return this.props.runningBalance;
  }

  public get sourceReference(): string {
    return this.props.sourceReference;
  }

  public get reconciled(): boolean {
    return this.props.reconciled;
  }

  public get reconciliationId(): string | null {
    return this.props.reconciliationId ?? null;
  }

  public get createdAt(): Date {
    return this.props.createdAt ?? new Date();
  }

  public markReconciled(reconciliationId: string): void {
    this.props.reconciled = true;
    this.props.reconciliationId = reconciliationId;
  }

  public toProps(): FinancialAccountTransactionProps {
    return { ...this.props };
  }
}
