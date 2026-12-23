import { EXPENSE_STATUS, type ExpenseStatus } from "@occd/config";
import { Money } from "@occd/contracts";
import { BusinessRuleError } from "../../../shared/errors/app-error.js";

export interface ExpenseProps {
  id: string;
  expenseNumber: string;
  branchId: string;
  categoryAccountId: string;
  amount: string;
  financialAccountId: string;
  payee: string;
  description: string;
  receiptReference?: string | null;
  status: ExpenseStatus;
  createdByUserId: string;
  approvedByUserId?: string | null;
  createdAt?: Date;
}

export interface CreateExpenseEntityInput {
  expenseNumber: string;
  branchId: string;
  categoryAccountId: string;
  amount: string;
  financialAccountId: string;
  payee: string;
  description: string;
  receiptReference?: string | null;
  createdByUserId: string;
}

export class Expense {
  private constructor(private readonly props: ExpenseProps) {}

  static create(input: CreateExpenseEntityInput): Expense {
    const moneyAmount = Money.fromDecimal(input.amount);
    if (!moneyAmount.isPositive()) {
      throw new BusinessRuleError(
        "Expense amount must be strictly greater than zero.",
      );
    }
    if (!input.payee || input.payee.trim().length === 0) {
      throw new BusinessRuleError("Expense payee is required.");
    }
    if (!input.description || input.description.trim().length === 0) {
      throw new BusinessRuleError("Expense description is required.");
    }

    return new Expense({
      id: crypto.randomUUID(),
      expenseNumber: input.expenseNumber,
      branchId: input.branchId,
      categoryAccountId: input.categoryAccountId,
      amount: moneyAmount.toFixed(2),
      financialAccountId: input.financialAccountId,
      payee: input.payee.trim(),
      description: input.description.trim(),
      receiptReference: input.receiptReference?.trim() || null,
      status: EXPENSE_STATUS.PENDING,
      createdByUserId: input.createdByUserId,
      approvedByUserId: null,
      createdAt: new Date(),
    });
  }

  static reconstitute(props: ExpenseProps): Expense {
    return new Expense(props);
  }

  approve(approvedByUserId: string): void {
    if (this.props.status !== EXPENSE_STATUS.PENDING) {
      throw new BusinessRuleError(
        `Cannot approve expense in "${this.props.status}" status. Only PENDING expenses can be approved.`,
      );
    }
    this.props.status = EXPENSE_STATUS.APPROVED;
    this.props.approvedByUserId = approvedByUserId;
  }

  reject(rejectedByUserId: string): void {
    if (this.props.status !== EXPENSE_STATUS.PENDING) {
      throw new BusinessRuleError(
        `Cannot reject expense in "${this.props.status}" status. Only PENDING expenses can be rejected.`,
      );
    }
    this.props.status = EXPENSE_STATUS.REJECTED;
    this.props.approvedByUserId = rejectedByUserId;
  }

  get id(): string {
    return this.props.id;
  }

  get expenseNumber(): string {
    return this.props.expenseNumber;
  }

  get branchId(): string {
    return this.props.branchId;
  }

  get categoryAccountId(): string {
    return this.props.categoryAccountId;
  }

  get amount(): string {
    return this.props.amount;
  }

  get financialAccountId(): string {
    return this.props.financialAccountId;
  }

  get payee(): string {
    return this.props.payee;
  }

  get description(): string {
    return this.props.description;
  }

  get receiptReference(): string | null | undefined {
    return this.props.receiptReference;
  }

  get status(): ExpenseStatus {
    return this.props.status;
  }

  get createdByUserId(): string {
    return this.props.createdByUserId;
  }

  get approvedByUserId(): string | null | undefined {
    return this.props.approvedByUserId;
  }

  get createdAt(): Date {
    return this.props.createdAt ?? new Date();
  }
}
