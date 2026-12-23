import { Response, NextFunction } from "express";
import { AppRequest } from "../../../shared/types/index.js";
import {
  CreateAccountInputSchema,
  ListAccountsQuerySchema,
  CreateJournalEntryInputSchema,
  ListJournalsQuerySchema,
  ReverseJournalInputSchema,
  CreateFiscalYearInputSchema,
  CreateFinancialAccountInputSchema,
  ListFinancialAccountsQuerySchema,
  CreateExpenseInputSchema,
  ApproveExpenseInputSchema,
  ListExpensesQuerySchema,
  CreateTransferInputSchema,
  SubmitReconciliationInputSchema,
  ApiResponse,
} from "@occd/contracts";
import {
  CreateAccountUseCase,
  ListAccountsUseCase,
  PostJournalEntryUseCase,
  ReverseJournalEntryUseCase,
  GetTrialBalanceUseCase,
  CreateFiscalYearUseCase,
  ListFiscalYearsUseCase,
  GetFiscalYearUseCase,
  CloseAccountingPeriodUseCase,
  LockAccountingPeriodUseCase,
  ReopenAccountingPeriodUseCase,
  CreateFinancialAccountUseCase,
  ListFinancialAccountsUseCase,
  GetFinancialAccountUseCase,
  ListFinancialAccountTransactionsUseCase,
  CreateExpenseUseCase,
  ApproveExpenseUseCase,
  RejectExpenseUseCase,
  ListExpensesUseCase,
  GetExpenseUseCase,
  TransferFundsUseCase,
  ListTransfersUseCase,
} from "../application/use-cases/index.js";
import { SubmitReconciliationUseCase } from "../application/use-cases/submit-reconciliation.use-case.js";
import { ListReconciliationsUseCase } from "../application/use-cases/list-reconciliations.use-case.js";
import { GetReconciliationUseCase } from "../application/use-cases/get-reconciliation.use-case.js";
import { type AccountRepositoryPort } from "../application/ports/account.repository.port.js";
import { type JournalRepositoryPort } from "../application/ports/journal.repository.port.js";
import {
  ValidationError,
  NotFoundError,
  AuthorizationError,
} from "../../../shared/errors/app-error.js";
import { SYSTEM_ROLES } from "@occd/config";

export class FinanceController {
  constructor(
    private readonly accountRepo: AccountRepositoryPort,
    private readonly createAccountUseCase: CreateAccountUseCase,
    private readonly listAccountsUseCase: ListAccountsUseCase,
    private readonly journalRepo: JournalRepositoryPort,
    private readonly postJournalEntryUseCase: PostJournalEntryUseCase,
    private readonly reverseJournalEntryUseCase: ReverseJournalEntryUseCase,
    private readonly getTrialBalanceUseCase: GetTrialBalanceUseCase,
    private readonly createFiscalYearUseCase: CreateFiscalYearUseCase,
    private readonly listFiscalYearsUseCase: ListFiscalYearsUseCase,
    private readonly getFiscalYearUseCase: GetFiscalYearUseCase,
    private readonly closeAccountingPeriodUseCase: CloseAccountingPeriodUseCase,
    private readonly lockAccountingPeriodUseCase: LockAccountingPeriodUseCase,
    private readonly reopenAccountingPeriodUseCase: ReopenAccountingPeriodUseCase,
    private readonly createFinancialAccountUseCase: CreateFinancialAccountUseCase,
    private readonly listFinancialAccountsUseCase: ListFinancialAccountsUseCase,
    private readonly getFinancialAccountUseCase: GetFinancialAccountUseCase,
    private readonly listFinancialAccountTransactionsUseCase: ListFinancialAccountTransactionsUseCase,
    private readonly createExpenseUseCase: CreateExpenseUseCase,
    private readonly approveExpenseUseCase: ApproveExpenseUseCase,
    private readonly rejectExpenseUseCase: RejectExpenseUseCase,
    private readonly listExpensesUseCase: ListExpensesUseCase,
    private readonly getExpenseUseCase: GetExpenseUseCase,
    private readonly transferFundsUseCase: TransferFundsUseCase,
    private readonly listTransfersUseCase: ListTransfersUseCase,
    private readonly submitReconciliationUseCase: SubmitReconciliationUseCase,
    private readonly listReconciliationsUseCase: ListReconciliationsUseCase,
    private readonly getReconciliationUseCase: GetReconciliationUseCase,
  ) {}

  private getUserInfo(req: AppRequest) {
    const resolved = req.user?.resolved;
    const fallback = req.user as
      | {
          role?: string;
          branchId?: string | null;
          id?: string;
          userId?: string;
        }
      | undefined;
    return {
      id: resolved?.id || req.user?.userId || fallback?.id || "",
      role: resolved?.role || fallback?.role,
      branchId: resolved?.branchId || fallback?.branchId,
    };
  }

  private getParamId(req: AppRequest, name: string = "id"): string {
    const raw = req.params[name];
    const val = Array.isArray(raw) ? raw[0] : raw;
    if (!val) throw new ValidationError(`${name} parameter is required.`);
    return val;
  }

  // ==========================================
  // Chart of Accounts Handlers
  // ==========================================

  createAccount = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const input = CreateAccountInputSchema.parse(req.body);
      const result = await this.createAccountUseCase.execute(input);
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(201).json(response);
    } catch (err) {
      next(err);
    }
  };

  listAccounts = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query = ListAccountsQuerySchema.parse(req.query);
      const result = await this.listAccountsUseCase.execute(query);
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  getAccountById = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const id = this.getParamId(req);
      const account = await this.accountRepo.findById(id);
      if (!account) {
        throw new NotFoundError(`Account with ID ${id} not found.`);
      }
      const response: ApiResponse<typeof account> = {
        success: true,
        data: account,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  // ==========================================
  // Journal Entry & General Ledger Handlers
  // ==========================================

  postJournal = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = this.getUserInfo(req);
      const input = CreateJournalEntryInputSchema.parse(req.body);
      const result = await this.postJournalEntryUseCase.execute(input, user.id);
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(201).json(response);
    } catch (err) {
      next(err);
    }
  };

  listJournals = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = this.getUserInfo(req);
      const query = ListJournalsQuerySchema.parse(req.query);

      if (
        user.role === SYSTEM_ROLES.BRANCH_ADMIN ||
        user.role === SYSTEM_ROLES.CASHIER
      ) {
        if (!user.branchId) {
          throw new AuthorizationError(
            "Branch user must be assigned to a branch.",
          );
        }
        if (query.branchId && query.branchId !== user.branchId) {
          throw new AuthorizationError(
            "Cannot list journals for another branch.",
          );
        }
        query.branchId = user.branchId;
      }

      const { entries, total } = await this.journalRepo.list(query);
      const response = {
        success: true,
        data: {
          items: entries.map((e) => ({
            id: e.id,
            entryNumber: e.entryNumber,
            branchId: e.branchId,
            periodId: e.periodId,
            entryDate: e.entryDate.toISOString().slice(0, 10),
            status: e.status,
            sourceModule: e.sourceModule,
            sourceReference: e.sourceReference,
            narration: e.narration,
            createdByUserId: e.createdByUserId,
            reversedByEntryId: e.reversedByEntryId,
            createdAt: e.createdAt.toISOString(),
            totalDebit: e.totalDebit.toFixed(2),
            totalCredit: e.totalCredit.toFixed(2),
            lines: e.getLines.map((l) => ({
              id: l.id,
              journalEntryId: e.id,
              accountId: l.accountId,
              accountCode: l.accountCode ?? "",
              accountName: l.accountName ?? "",
              lineNumber: l.lineNumber,
              debitAmount: l.debitAmount,
              creditAmount: l.creditAmount,
              branchId: l.branchId,
              customerId: l.customerId,
              memo: l.memo,
            })),
          })),
          pagination: {
            page: query.page ?? 1,
            limit: query.limit ?? 20,
            total,
            totalPages: Math.ceil(total / (query.limit ?? 20)),
          },
        },
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  getJournalById = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = this.getUserInfo(req);
      const id = this.getParamId(req);
      const journal = await this.journalRepo.findById(id);
      if (!journal) {
        throw new NotFoundError(`Journal entry with ID ${id} not found.`);
      }
      if (
        user.role === SYSTEM_ROLES.BRANCH_ADMIN ||
        user.role === SYSTEM_ROLES.CASHIER
      ) {
        if (journal.branchId && journal.branchId !== user.branchId) {
          throw new AuthorizationError(
            "Cannot view journal entry belonging to another branch.",
          );
        }
      }
      const response: ApiResponse<typeof journal> = {
        success: true,
        data: journal,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  reverseJournal = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = this.getUserInfo(req);
      const id = this.getParamId(req);
      const input = ReverseJournalInputSchema.parse(req.body);
      const result = await this.reverseJournalEntryUseCase.execute(
        id,
        input,
        user.id,
      );
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  // ==========================================
  // Fiscal Calendar Handlers
  // ==========================================

  createFiscalYear = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const input = CreateFiscalYearInputSchema.parse(req.body);
      const result = await this.createFiscalYearUseCase.execute(input);
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(201).json(response);
    } catch (err) {
      next(err);
    }
  };

  listFiscalYears = async (
    _req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this.listFiscalYearsUseCase.execute();
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  getFiscalYearById = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const id = this.getParamId(req);
      const result = await this.getFiscalYearUseCase.execute(id);
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  closePeriod = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = this.getUserInfo(req);
      const id = this.getParamId(req);
      const result = await this.closeAccountingPeriodUseCase.execute(
        id,
        user.id,
      );
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  lockPeriod = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = this.getUserInfo(req);
      const id = this.getParamId(req);
      const result = await this.lockAccountingPeriodUseCase.execute(
        id,
        user.id,
      );
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  reopenPeriod = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const id = this.getParamId(req);
      const result = await this.reopenAccountingPeriodUseCase.execute(id);
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  // ==========================================
  // Financial Accounts Handlers
  // ==========================================

  createFinancialAccount = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const input = CreateFinancialAccountInputSchema.parse(req.body);
      const result = await this.createFinancialAccountUseCase.execute(input);
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(201).json(response);
    } catch (err) {
      next(err);
    }
  };

  listFinancialAccounts = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = this.getUserInfo(req);
      const query = ListFinancialAccountsQuerySchema.parse(req.query);

      if (
        user.role === SYSTEM_ROLES.BRANCH_ADMIN ||
        user.role === SYSTEM_ROLES.CASHIER
      ) {
        if (!user.branchId) {
          throw new AuthorizationError(
            "Branch user must be assigned to a branch.",
          );
        }
        if (query.branchId && query.branchId !== user.branchId) {
          throw new AuthorizationError(
            "Cannot list financial accounts for another branch.",
          );
        }
        query.branchId = user.branchId;
      }

      const result = await this.listFinancialAccountsUseCase.execute(query);
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  getFinancialAccountById = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = this.getUserInfo(req);
      const id = this.getParamId(req);
      const result = await this.getFinancialAccountUseCase.execute(id);

      if (
        user.role === SYSTEM_ROLES.BRANCH_ADMIN ||
        user.role === SYSTEM_ROLES.CASHIER
      ) {
        if (result.branchId && result.branchId !== user.branchId) {
          throw new AuthorizationError(
            "Cannot access financial account belonging to another branch.",
          );
        }
      }

      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  listTransactions = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const id = this.getParamId(req);
      const limit = Number(req.query.limit) || 20;
      const page = Number(req.query.page) || 1;
      const result = await this.listFinancialAccountTransactionsUseCase.execute(
        id,
        { limit, page },
      );
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  // ==========================================
  // Operating Expenses Handlers
  // ==========================================

  createExpense = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = this.getUserInfo(req);
      const input = CreateExpenseInputSchema.parse(req.body);

      if (
        user.role === SYSTEM_ROLES.BRANCH_ADMIN ||
        user.role === SYSTEM_ROLES.CASHIER
      ) {
        if (!user.branchId) {
          throw new AuthorizationError(
            "Branch user must be assigned to a branch.",
          );
        }
        if (input.branchId && input.branchId !== user.branchId) {
          throw new AuthorizationError(
            "Cannot create expense for another branch.",
          );
        }
        input.branchId = user.branchId;
      }

      const result = await this.createExpenseUseCase.execute(
        input,
        user.id,
        undefined,
        {
          role: user.role,
          branchId: user.branchId ?? undefined,
        },
      );
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(201).json(response);
    } catch (err) {
      next(err);
    }
  };

  approveExpense = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = this.getUserInfo(req);
      const id = this.getParamId(req);
      const input = req.body
        ? ApproveExpenseInputSchema.parse(req.body)
        : undefined;
      const result = await this.approveExpenseUseCase.execute(
        id,
        user.id,
        input,
        undefined,
        {
          role: user.role,
          branchId: user.branchId ?? undefined,
        },
      );
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  rejectExpense = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = this.getUserInfo(req);
      const id = this.getParamId(req);
      const result = await this.rejectExpenseUseCase.execute(
        id,
        user.id,
        undefined,
        {
          role: user.role,
          branchId: user.branchId ?? undefined,
        },
      );
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  listExpenses = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = this.getUserInfo(req);
      const query = ListExpensesQuerySchema.parse(req.query);

      if (
        user.role === SYSTEM_ROLES.BRANCH_ADMIN ||
        user.role === SYSTEM_ROLES.CASHIER
      ) {
        if (!user.branchId) {
          throw new AuthorizationError(
            "Branch user must be assigned to a branch.",
          );
        }
        if (query.branchId && query.branchId !== user.branchId) {
          throw new AuthorizationError(
            "Cannot list expenses for another branch.",
          );
        }
        query.branchId = user.branchId;
      }

      const { expenses, total } = await this.listExpensesUseCase.execute(query);
      const limit = query.limit ?? 20;
      const page = query.page ?? 1;
      const response = {
        success: true,
        data: {
          items: expenses,
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
          },
        },
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  getExpenseById = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = this.getUserInfo(req);
      const id = this.getParamId(req);
      const result = await this.getExpenseUseCase.execute(id);

      if (
        user.role === SYSTEM_ROLES.BRANCH_ADMIN ||
        user.role === SYSTEM_ROLES.CASHIER
      ) {
        if (result.branchId !== user.branchId) {
          throw new AuthorizationError(
            "Cannot access expense belonging to another branch.",
          );
        }
      }

      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  // ==========================================
  // Financial Transfers Handlers
  // ==========================================

  createTransfer = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = this.getUserInfo(req);
      const input = CreateTransferInputSchema.parse(req.body);
      const result = await this.transferFundsUseCase.execute(
        input,
        user.id,
        undefined,
        {
          role: user.role,
          branchId: user.branchId ?? undefined,
        },
      );
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(201).json(response);
    } catch (err) {
      next(err);
    }
  };

  listTransfers = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const limit = Number(req.query.limit) || 20;
      const offset = Number(req.query.offset) || 0;
      const { transfers, total } = await this.listTransfersUseCase.execute({
        limit,
        offset,
      });
      const response = {
        success: true,
        data: {
          items: transfers,
          pagination: {
            page: Math.floor(offset / limit) + 1,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
          },
        },
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  // ==========================================
  // Bank Reconciliation Handlers
  // ==========================================

  submitReconciliation = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = this.getUserInfo(req);
      const input = SubmitReconciliationInputSchema.parse(req.body);
      const result = await this.submitReconciliationUseCase.execute(
        input,
        user.id,
      );
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(201).json(response);
    } catch (err) {
      next(err);
    }
  };

  listReconciliations = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const finId = req.query.financialAccountId as string | undefined;
      const result = await this.listReconciliationsUseCase.execute(finId);
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  getReconciliationById = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const id = this.getParamId(req);
      const result = await this.getReconciliationUseCase.execute(id);
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  // ==========================================
  // Financial Reporting Handlers
  // ==========================================

  getTrialBalance = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = this.getUserInfo(req);
      const asOfDate =
        (req.query.asOfDate as string) || new Date().toISOString().slice(0, 10);
      let branchId = req.query.branchId as string | undefined;

      if (
        user.role === SYSTEM_ROLES.BRANCH_ADMIN ||
        user.role === SYSTEM_ROLES.CASHIER
      ) {
        if (!user.branchId) {
          throw new AuthorizationError(
            "Branch user must be assigned to a branch.",
          );
        }
        if (branchId && branchId !== user.branchId) {
          throw new AuthorizationError(
            "Cannot request trial balance for another branch.",
          );
        }
        branchId = user.branchId;
      }

      const result = await this.getTrialBalanceUseCase.execute(
        { asOfDate, branchId },
        undefined,
        {
          role: user.role,
          branchId: user.branchId ?? undefined,
        },
      );
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };
}
