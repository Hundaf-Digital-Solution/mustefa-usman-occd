import {
  type JournalEntryProps,
  type JournalLineProps,
} from "./finance.types.js";
import { type JournalStatus, type JournalSourceModule } from "@occd/config";
import { Money } from "@occd/contracts";
import { BusinessRuleError } from "../../../shared/errors/app-error.js";

export class JournalLine {
  private props: JournalLineProps;

  constructor(props: JournalLineProps) {
    this.props = { ...props };
    this.validate();
  }

  public static create(params: {
    id?: string;
    journalEntryId: string;
    accountId: string;
    accountCode?: string;
    accountName?: string;
    lineNumber: number;
    debitAmount: string;
    creditAmount: string;
    branchId?: string | null;
    customerId?: string | null;
    customerName?: string | null;
    memo?: string | null;
  }): JournalLine {
    return new JournalLine({
      id: params.id ?? crypto.randomUUID(),
      journalEntryId: params.journalEntryId,
      accountId: params.accountId,
      accountCode: params.accountCode,
      accountName: params.accountName,
      lineNumber: params.lineNumber,
      debitAmount: params.debitAmount,
      creditAmount: params.creditAmount,
      branchId: params.branchId ?? null,
      customerId: params.customerId ?? null,
      customerName: params.customerName ?? null,
      memo: params.memo?.trim() ?? null,
    });
  }

  private validate(): void {
    if (!this.props.id) {
      throw new Error("Journal line ID is required.");
    }
    if (!this.props.journalEntryId) {
      throw new Error("Parent journal entry ID is required.");
    }
    if (!this.props.accountId) {
      throw new Error("Account ID is required.");
    }

    const debit = Money.fromDecimal(this.props.debitAmount);
    const credit = Money.fromDecimal(this.props.creditAmount);

    if (debit.isNegative() || credit.isNegative()) {
      throw new BusinessRuleError(
        "Journal line debit and credit amounts must be non-negative.",
      );
    }

    if (debit.isZero() && credit.isZero()) {
      throw new BusinessRuleError(
        "Journal line must have either a non-zero debit or a non-zero credit.",
      );
    }

    if (debit.isPositive() && credit.isPositive()) {
      throw new BusinessRuleError(
        "Journal line cannot have both a positive debit and a positive credit.",
      );
    }
  }

  public get id(): string {
    return this.props.id;
  }

  public get journalEntryId(): string {
    return this.props.journalEntryId;
  }

  public get accountId(): string {
    return this.props.accountId;
  }

  public get accountCode(): string | undefined {
    return this.props.accountCode;
  }

  public get accountName(): string | undefined {
    return this.props.accountName;
  }

  public get lineNumber(): number {
    return this.props.lineNumber;
  }

  public get debitAmount(): string {
    return this.props.debitAmount;
  }

  public get creditAmount(): string {
    return this.props.creditAmount;
  }

  public get branchId(): string | null {
    return this.props.branchId ?? null;
  }

  public get customerId(): string | null {
    return this.props.customerId ?? null;
  }

  public get customerName(): string | null {
    return this.props.customerName ?? null;
  }

  public get memo(): string | null {
    return this.props.memo ?? null;
  }

  public toProps(): JournalLineProps {
    return { ...this.props };
  }
}

export class JournalEntry {
  private props: JournalEntryProps;
  private lines: JournalLine[] = [];

  constructor(props: JournalEntryProps, lines?: JournalLine[]) {
    this.props = { ...props };
    if (lines) {
      this.lines = [...lines];
    } else if (props.lines) {
      this.lines = props.lines.map((l) =>
        l instanceof JournalLine ? l : new JournalLine(l),
      );
    }
    this.validate();
  }

  public static create(params: {
    id?: string;
    entryNumber: string;
    branchId?: string | null;
    periodId: string;
    entryDate: Date;
    status?: JournalStatus;
    sourceModule: JournalSourceModule;
    sourceReference: string;
    narration: string;
    createdByUserId: string;
    lines: Array<{
      id?: string;
      accountId: string;
      accountCode?: string;
      accountName?: string;
      debitAmount: string;
      creditAmount: string;
      branchId?: string | null;
      customerId?: string | null;
      customerName?: string | null;
      memo?: string | null;
    }>;
  }): JournalEntry {
    const id = params.id ?? crypto.randomUUID();
    const now = new Date();

    const journalLines = params.lines.map((lineInput, index) =>
      JournalLine.create({
        id: lineInput.id,
        journalEntryId: id,
        accountId: lineInput.accountId,
        accountCode: lineInput.accountCode,
        accountName: lineInput.accountName,
        lineNumber: index + 1,
        debitAmount: lineInput.debitAmount,
        creditAmount: lineInput.creditAmount,
        branchId: lineInput.branchId ?? params.branchId ?? null,
        customerId: lineInput.customerId ?? null,
        customerName: lineInput.customerName ?? null,
        memo: lineInput.memo,
      }),
    );

    return new JournalEntry(
      {
        id,
        entryNumber: params.entryNumber,
        branchId: params.branchId ?? null,
        periodId: params.periodId,
        entryDate: params.entryDate,
        status: params.status ?? "POSTED",
        sourceModule: params.sourceModule,
        sourceReference: params.sourceReference,
        narration: params.narration.trim(),
        createdByUserId: params.createdByUserId,
        createdAt: now,
      },
      journalLines,
    );
  }

  private validate(): void {
    if (!this.props.id) {
      throw new Error("Journal entry ID is required.");
    }
    if (!this.props.entryNumber) {
      throw new Error("Journal entry number is required.");
    }
    if (!this.props.periodId) {
      throw new Error("Accounting period ID is required.");
    }
    if (!this.props.entryDate) {
      throw new Error("Entry date is required.");
    }
    if (!this.props.narration || this.props.narration.trim().length < 3) {
      throw new Error("Journal narration must be at least 3 characters.");
    }
    if (!this.props.createdByUserId) {
      throw new Error("Creator user ID is required.");
    }

    if (this.lines.length < 2) {
      throw new BusinessRuleError(
        "A journal entry must contain at least 2 lines.",
      );
    }

    // Mathematical Double-Entry Balancing Invariant
    const totalDebit = this.totalDebit;
    const totalCredit = this.totalCredit;

    if (!totalDebit.equals(totalCredit)) {
      throw new BusinessRuleError(
        `Journal entry ${this.props.entryNumber} is not balanced. Total debits (${totalDebit.toFixed(2)} ETB) must equal total credits (${totalCredit.toFixed(2)} ETB).`,
      );
    }
  }

  public get id(): string {
    return this.props.id;
  }

  public get entryNumber(): string {
    return this.props.entryNumber;
  }

  public get branchId(): string | null {
    return this.props.branchId ?? null;
  }

  public get branchName(): string | null {
    return this.props.branchName ?? null;
  }

  public get periodId(): string {
    return this.props.periodId;
  }

  public get entryDate(): Date {
    return this.props.entryDate;
  }

  public get status(): JournalStatus {
    return this.props.status;
  }

  public get sourceModule(): JournalSourceModule {
    return this.props.sourceModule;
  }

  public get sourceReference(): string {
    return this.props.sourceReference;
  }

  public get narration(): string {
    return this.props.narration;
  }

  public get createdByUserId(): string {
    return this.props.createdByUserId;
  }

  public get createdByName(): string | null {
    return this.props.createdByName ?? null;
  }

  public get reversedByEntryId(): string | null {
    return this.props.reversedByEntryId ?? null;
  }

  public get createdAt(): Date {
    return this.props.createdAt ?? new Date();
  }

  public get getLines(): JournalLine[] {
    return [...this.lines];
  }

  public get totalDebit(): Money {
    return this.lines.reduce(
      (acc, line) => acc.add(Money.fromDecimal(line.debitAmount)),
      Money.zero(),
    );
  }

  public get totalCredit(): Money {
    return this.lines.reduce(
      (acc, line) => acc.add(Money.fromDecimal(line.creditAmount)),
      Money.zero(),
    );
  }

  public get isBalanced(): boolean {
    return this.totalDebit.equals(this.totalCredit);
  }

  public markReversed(reversalEntryId: string): void {
    if (this.props.status !== "POSTED") {
      throw new BusinessRuleError(
        `Cannot reverse journal entry in status ${this.props.status}. Only POSTED entries can be reversed.`,
      );
    }
    if (this.props.reversedByEntryId) {
      throw new BusinessRuleError(
        `Journal entry ${this.props.entryNumber} has already been reversed by entry ${this.props.reversedByEntryId}.`,
      );
    }

    this.props.status = "REVERSED";
    this.props.reversedByEntryId = reversalEntryId;
  }

  public toProps(): JournalEntryProps {
    return {
      ...this.props,
      lines: this.lines.map((l) => l.toProps()),
    };
  }
}
