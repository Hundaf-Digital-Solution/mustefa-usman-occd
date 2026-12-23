import { TRANSFER_STATUS, type TransferStatus } from "@occd/config";
import { Money } from "@occd/contracts";
import { BusinessRuleError } from "../../../shared/errors/app-error.js";

export interface FinancialTransferProps {
  id: string;
  transferNumber: string;
  sourceAccountId: string;
  destinationAccountId: string;
  amount: string;
  transferDate: string;
  referenceNumber?: string | null;
  journalEntryId: string;
  status: TransferStatus;
  performedByUserId: string;
  createdAt?: Date;
}

export interface CreateFinancialTransferEntityInput {
  transferNumber: string;
  sourceAccountId: string;
  destinationAccountId: string;
  amount: string;
  transferDate: string;
  referenceNumber?: string | null;
  journalEntryId: string;
  performedByUserId: string;
}

export class FinancialTransfer {
  private constructor(private readonly props: FinancialTransferProps) {}

  static create(input: CreateFinancialTransferEntityInput): FinancialTransfer {
    if (input.sourceAccountId === input.destinationAccountId) {
      throw new BusinessRuleError(
        "Source and destination financial accounts must be distinct.",
      );
    }

    const moneyAmount = Money.fromDecimal(input.amount);
    if (!moneyAmount.isPositive()) {
      throw new BusinessRuleError(
        "Transfer amount must be strictly greater than zero.",
      );
    }

    return new FinancialTransfer({
      id: crypto.randomUUID(),
      transferNumber: input.transferNumber,
      sourceAccountId: input.sourceAccountId,
      destinationAccountId: input.destinationAccountId,
      amount: moneyAmount.toFixed(2),
      transferDate: input.transferDate,
      referenceNumber: input.referenceNumber?.trim() || null,
      journalEntryId: input.journalEntryId,
      status: TRANSFER_STATUS.COMPLETED,
      performedByUserId: input.performedByUserId,
      createdAt: new Date(),
    });
  }

  static reconstitute(props: FinancialTransferProps): FinancialTransfer {
    return new FinancialTransfer(props);
  }

  get id(): string {
    return this.props.id;
  }

  get transferNumber(): string {
    return this.props.transferNumber;
  }

  get sourceAccountId(): string {
    return this.props.sourceAccountId;
  }

  get destinationAccountId(): string {
    return this.props.destinationAccountId;
  }

  get amount(): string {
    return this.props.amount;
  }

  get transferDate(): string {
    return this.props.transferDate;
  }

  get referenceNumber(): string | null | undefined {
    return this.props.referenceNumber;
  }

  get journalEntryId(): string {
    return this.props.journalEntryId;
  }

  get status(): TransferStatus {
    return this.props.status;
  }

  get performedByUserId(): string {
    return this.props.performedByUserId;
  }

  get createdAt(): Date {
    return this.props.createdAt ?? new Date();
  }
}
