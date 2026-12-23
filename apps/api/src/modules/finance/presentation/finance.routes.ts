import { Router } from "express";
import { db } from "../../../infrastructure/database/client.js";
import { authMiddleware } from "../../auth/presentation/auth.routes.js";
import { SYSTEM_ROLES } from "@occd/config";
import {
  DrizzleAccountRepository,
  DrizzleJournalRepository,
  DrizzleFiscalCalendarRepository,
  DrizzleFinancialAccountRepository,
  DrizzleExpenseRepository,
  DrizzleFinancialTransferRepository,
  DrizzleBankReconciliationRepository,
} from "../infrastructure/index.js";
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
  SubmitReconciliationUseCase,
  ListReconciliationsUseCase,
  GetReconciliationUseCase,
} from "../application/use-cases/index.js";
import { FinanceController } from "./finance.controller.js";

// ============================================================
// Composition Root for Finance & Accounting Module
// ============================================================

export const accountRepo = new DrizzleAccountRepository(db);
export const journalRepo = new DrizzleJournalRepository(db);
export const fiscalCalendarRepo = new DrizzleFiscalCalendarRepository(db);
export const financialAccountRepo = new DrizzleFinancialAccountRepository(db);
export const expenseRepo = new DrizzleExpenseRepository(db);
export const transferRepo = new DrizzleFinancialTransferRepository(db);
export const reconciliationRepo = new DrizzleBankReconciliationRepository(db);

export const createAccountUseCase = new CreateAccountUseCase(accountRepo);
export const listAccountsUseCase = new ListAccountsUseCase(accountRepo);

export const postJournalEntryUseCase = new PostJournalEntryUseCase(
  db,
  journalRepo,
  accountRepo,
);
export const reverseJournalEntryUseCase = new ReverseJournalEntryUseCase(
  db,
  journalRepo,
  accountRepo,
  postJournalEntryUseCase,
);
export const getTrialBalanceUseCase = new GetTrialBalanceUseCase(db);

export const createFiscalYearUseCase = new CreateFiscalYearUseCase(
  fiscalCalendarRepo,
);
export const listFiscalYearsUseCase = new ListFiscalYearsUseCase(
  fiscalCalendarRepo,
);
export const getFiscalYearUseCase = new GetFiscalYearUseCase(
  fiscalCalendarRepo,
);
export const closeAccountingPeriodUseCase = new CloseAccountingPeriodUseCase(
  fiscalCalendarRepo,
);
export const lockAccountingPeriodUseCase = new LockAccountingPeriodUseCase(
  fiscalCalendarRepo,
);
export const reopenAccountingPeriodUseCase = new ReopenAccountingPeriodUseCase(
  fiscalCalendarRepo,
);

export const createFinancialAccountUseCase = new CreateFinancialAccountUseCase(
  financialAccountRepo,
  accountRepo,
);
export const listFinancialAccountsUseCase = new ListFinancialAccountsUseCase(
  financialAccountRepo,
);
export const getFinancialAccountUseCase = new GetFinancialAccountUseCase(
  financialAccountRepo,
);
export const listFinancialAccountTransactionsUseCase =
  new ListFinancialAccountTransactionsUseCase(financialAccountRepo);

export const createExpenseUseCase = new CreateExpenseUseCase(
  db,
  expenseRepo,
  accountRepo,
  financialAccountRepo,
);
export const approveExpenseUseCase = new ApproveExpenseUseCase(
  db,
  expenseRepo,
  financialAccountRepo,
  postJournalEntryUseCase,
);
export const rejectExpenseUseCase = new RejectExpenseUseCase(db, expenseRepo);
export const listExpensesUseCase = new ListExpensesUseCase(expenseRepo);
export const getExpenseUseCase = new GetExpenseUseCase(expenseRepo);

export const transferFundsUseCase = new TransferFundsUseCase(
  db,
  transferRepo,
  financialAccountRepo,
  postJournalEntryUseCase,
);
export const listTransfersUseCase = new ListTransfersUseCase(transferRepo);

export const submitReconciliationUseCase = new SubmitReconciliationUseCase(
  db,
  reconciliationRepo,
  financialAccountRepo,
);
export const listReconciliationsUseCase = new ListReconciliationsUseCase(
  reconciliationRepo,
);
export const getReconciliationUseCase = new GetReconciliationUseCase(
  reconciliationRepo,
);

export const financeController = new FinanceController(
  accountRepo,
  createAccountUseCase,
  listAccountsUseCase,
  journalRepo,
  postJournalEntryUseCase,
  reverseJournalEntryUseCase,
  getTrialBalanceUseCase,
  createFiscalYearUseCase,
  listFiscalYearsUseCase,
  getFiscalYearUseCase,
  closeAccountingPeriodUseCase,
  lockAccountingPeriodUseCase,
  reopenAccountingPeriodUseCase,
  createFinancialAccountUseCase,
  listFinancialAccountsUseCase,
  getFinancialAccountUseCase,
  listFinancialAccountTransactionsUseCase,
  createExpenseUseCase,
  approveExpenseUseCase,
  rejectExpenseUseCase,
  listExpensesUseCase,
  getExpenseUseCase,
  transferFundsUseCase,
  listTransfersUseCase,
  submitReconciliationUseCase,
  listReconciliationsUseCase,
  getReconciliationUseCase,
);

// ============================================================
// Finance Router (/api/v1/finance)
// ============================================================
const router: Router = Router();

// 1. Chart of Accounts
router.post(
  "/accounts",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN, SYSTEM_ROLES.FINANCE),
  financeController.createAccount,
);
router.get(
  "/accounts",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
    SYSTEM_ROLES.CASHIER,
  ),
  financeController.listAccounts,
);
router.get(
  "/accounts/:id",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
    SYSTEM_ROLES.CASHIER,
  ),
  financeController.getAccountById,
);

// 2. Journals & General Ledger
router.post(
  "/journals",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN, SYSTEM_ROLES.FINANCE),
  financeController.postJournal,
);
router.get(
  "/journals",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
    SYSTEM_ROLES.CASHIER,
  ),
  financeController.listJournals,
);
router.get(
  "/journals/:id",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
    SYSTEM_ROLES.CASHIER,
  ),
  financeController.getJournalById,
);
router.post(
  "/journals/:id/reverse",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN, SYSTEM_ROLES.FINANCE),
  financeController.reverseJournal,
);

// 3. Fiscal Calendar & Periods
router.post(
  "/fiscal-years",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN, SYSTEM_ROLES.FINANCE),
  financeController.createFiscalYear,
);
router.get(
  "/fiscal-years",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
    SYSTEM_ROLES.CASHIER,
  ),
  financeController.listFiscalYears,
);
router.get(
  "/fiscal-years/:id",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
    SYSTEM_ROLES.CASHIER,
  ),
  financeController.getFiscalYearById,
);
router.post(
  "/periods/:id/close",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN, SYSTEM_ROLES.FINANCE),
  financeController.closePeriod,
);
router.post(
  "/periods/:id/lock",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN, SYSTEM_ROLES.FINANCE),
  financeController.lockPeriod,
);
router.post(
  "/periods/:id/reopen",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN, SYSTEM_ROLES.FINANCE),
  financeController.reopenPeriod,
);

// 4. Financial Accounts
router.post(
  "/financial-accounts",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN, SYSTEM_ROLES.FINANCE),
  financeController.createFinancialAccount,
);
router.get(
  "/financial-accounts",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
    SYSTEM_ROLES.CASHIER,
  ),
  financeController.listFinancialAccounts,
);
router.get(
  "/financial-accounts/:id",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
    SYSTEM_ROLES.CASHIER,
  ),
  financeController.getFinancialAccountById,
);
router.get(
  "/financial-accounts/:id/transactions",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
    SYSTEM_ROLES.CASHIER,
  ),
  financeController.listTransactions,
);

// 5. Operating Expenses
router.post(
  "/expenses",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
    SYSTEM_ROLES.CASHIER,
  ),
  financeController.createExpense,
);
router.get(
  "/expenses",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
    SYSTEM_ROLES.CASHIER,
  ),
  financeController.listExpenses,
);
router.get(
  "/expenses/:id",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
    SYSTEM_ROLES.CASHIER,
  ),
  financeController.getExpenseById,
);
router.post(
  "/expenses/:id/approve",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
  ),
  financeController.approveExpense,
);
router.post(
  "/expenses/:id/reject",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
  ),
  financeController.rejectExpense,
);

// 6. Financial Transfers
router.post(
  "/transfers",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
    SYSTEM_ROLES.CASHIER,
  ),
  financeController.createTransfer,
);
router.get(
  "/transfers",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
    SYSTEM_ROLES.CASHIER,
  ),
  financeController.listTransfers,
);

// 7. Bank Reconciliation
router.post(
  "/reconciliations",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(SYSTEM_ROLES.SUPER_ADMIN, SYSTEM_ROLES.FINANCE),
  financeController.submitReconciliation,
);
router.get(
  "/reconciliations",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
    SYSTEM_ROLES.CASHIER,
  ),
  financeController.listReconciliations,
);
router.get(
  "/reconciliations/:id",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
    SYSTEM_ROLES.CASHIER,
  ),
  financeController.getReconciliationById,
);

// 8. Financial Reports
router.get(
  "/reports/trial-balance",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
    SYSTEM_ROLES.FINANCE,
    SYSTEM_ROLES.CASHIER,
  ),
  financeController.getTrialBalance,
);

export const financeRoutes: Router = router;
