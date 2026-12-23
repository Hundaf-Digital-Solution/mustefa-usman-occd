import { RECONCILIATION_STATUS, type ReconciliationStatus } from "@occd/config";
import { Money } from "@occd/contracts";
import { BusinessRuleError } from "../../../shared/errors/app-error.js";

export interface BankReconciliationProps {
  id: string;
  financialAccountId: string;
  periodId: string;
  statementDate: string;
  statementEndingBalance: string;
  glEndingBalance: string;
  difference: string;
  status: ReconciliationStatus;
  reconciledByUserId?: string | null;
  completedAt?: Date | null;
  createdAt?: Date;
}

export interface CreateBankReconciliationInput {
  financialAccountId: string;
  periodId: string;
  statementDate: string;
  statementEndingBalance: string;
  glEndingBalance: string;
  reconciledByUserId?: string | null;
}

export class BankReconciliation {
  private constructor(private readonly props: BankReconciliationProps) {}

  static create(input: CreateBankReconciliationInput): BankReconciliation {
    const stmtBalance = Money.fromDecimal(input.statementEndingBalance);
    const glBalance = Money.fromDecimal(input.glEndingBalance);
    const difference = stmtBalance.subtract(glBalance);

    const isBalanced = difference.isZero();
    const now = new Date();

    return new BankReconciliation({
      id: crypto.randomUUID(),
      financialAccountId: input.financialAccountId,
      periodId: input.periodId,
      statementDate: input.statementDate,
      statementEndingBalance: stmtBalance.toFixed(2),
      glEndingBalance: glBalance.toFixed(2),
      difference: difference.toFixed(2),
      status: isBalanced
        ? RECONCILIATION_STATUS.RECONCILED
        : RECONCILIATION_STATUS.IN_PROGRESS,
      reconciledByUserId: isBalanced
        ? (input.reconciledByUserId ?? null)
        : null,
      completedAt: isBalanced ? now : null,
      createdAt: now,
    });
  }

  static reconstitute(props: BankReconciliationProps): BankReconciliation {
    return new BankReconciliation(props);
  }

  markReconciled(userId: string): void {
    const diff = Money.fromDecimal(this.props.difference);
    if (!diff.isZero()) {
      throw new BusinessRuleError(
        `Cannot mark reconciliation as completed with nonzero difference (${diff.toFixed(2)} ETB). Statement and GL balances must match exactly.`,
      );
    }
    this.props.status = RECONCILIATION_STATUS.RECONCILED;
    this.props.reconciledByUserId = userId;
    this.props.completedAt = new Date();
  }

  get id(): string {
    return this.props.id;
  }

  get financialAccountId(): string {
    return this.props.financialAccountId;
  }

  get periodId(): string {
    return this.props.periodId;
  }

  get statementDate(): string {
    return this.props.statementDate;
  }

  get statementEndingBalance(): string {
    return this.props.statementEndingBalance;
  }

  get glEndingBalance(): string {
    return this.props.glEndingBalance;
  }

  get difference(): string {
    return this.props.difference;
  }

  get status(): ReconciliationStatus {
    return this.props.status;
  }

  get reconciledByUserId(): string | null | undefined {
    return this.props.reconciledByUserId;
  }

  get completedAt(): Date | null | undefined {
    return this.props.completedAt;
  }

  get createdAt(): Date {
    return this.props.createdAt ?? new Date();
  }
}
