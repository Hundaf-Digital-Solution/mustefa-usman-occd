CREATE TABLE "accounting_periods" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fiscal_year_id" uuid NOT NULL,
	"period_number" integer NOT NULL,
	"name" varchar(50) NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"status" varchar(20) DEFAULT 'OPEN' NOT NULL,
	"closed_at" timestamp with time zone,
	"closed_by_user_id" uuid
);
--> statement-breakpoint
CREATE TABLE "fiscal_years" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(50) NOT NULL,
	"calendar_type" varchar(30) NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"status" varchar(20) DEFAULT 'OPEN' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone,
	"closed_by_user_id" uuid,
	CONSTRAINT "fiscal_years_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "chart_of_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(10) NOT NULL,
	"name" varchar(150) NOT NULL,
	"category" varchar(20) NOT NULL,
	"normal_balance" varchar(10) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chart_of_accounts_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "journal_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entry_number" varchar(50) NOT NULL,
	"branch_id" uuid,
	"period_id" uuid NOT NULL,
	"entry_date" date NOT NULL,
	"status" varchar(20) DEFAULT 'POSTED' NOT NULL,
	"source_module" varchar(30) NOT NULL,
	"source_reference" varchar(100) NOT NULL,
	"narration" text NOT NULL,
	"created_by_user_id" uuid NOT NULL,
	"reversed_by_entry_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "journal_entries_entry_number_unique" UNIQUE("entry_number")
);
--> statement-breakpoint
CREATE TABLE "journal_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"journal_entry_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"line_number" integer NOT NULL,
	"debit_amount" numeric(12, 2) DEFAULT '0.00' NOT NULL,
	"credit_amount" numeric(12, 2) DEFAULT '0.00' NOT NULL,
	"branch_id" uuid,
	"customer_id" uuid,
	"memo" varchar(255),
	CONSTRAINT "chk_journal_line_non_negative" CHECK (debit_amount >= 0 AND credit_amount >= 0),
	CONSTRAINT "chk_journal_line_debit_xor_credit" CHECK ((debit_amount > 0 AND credit_amount = 0) OR (credit_amount > 0 AND debit_amount = 0))
);
--> statement-breakpoint
CREATE TABLE "financial_account_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"financial_account_id" uuid NOT NULL,
	"journal_entry_id" uuid NOT NULL,
	"transaction_type" varchar(30) NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"running_balance" numeric(12, 2) NOT NULL,
	"source_reference" varchar(100) NOT NULL,
	"reconciled" boolean DEFAULT false NOT NULL,
	"reconciliation_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "financial_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"branch_id" uuid,
	"account_type" varchar(30) NOT NULL,
	"name" varchar(100) NOT NULL,
	"institution_name" varchar(100),
	"account_identifier" varchar(100),
	"gl_account_id" uuid NOT NULL,
	"current_balance" numeric(12, 2) DEFAULT '0.00' NOT NULL,
	"currency" varchar(3) DEFAULT 'ETB' NOT NULL,
	"is_central" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payment_allocations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"payment_id" uuid NOT NULL,
	"sale_id" uuid NOT NULL,
	"allocated_amount" numeric(12, 2) NOT NULL,
	"allocated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_allocation_amount_positive" CHECK (allocated_amount > 0)
);
--> statement-breakpoint
CREATE TABLE "expenses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"expense_number" varchar(50) NOT NULL,
	"branch_id" uuid NOT NULL,
	"category_account_id" uuid NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"financial_account_id" uuid NOT NULL,
	"payee" varchar(150) NOT NULL,
	"description" text NOT NULL,
	"receipt_reference" varchar(100),
	"status" varchar(20) DEFAULT 'PENDING' NOT NULL,
	"created_by_user_id" uuid NOT NULL,
	"approved_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "expenses_expense_number_unique" UNIQUE("expense_number")
);
--> statement-breakpoint
CREATE TABLE "financial_transfers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"transfer_number" varchar(50) NOT NULL,
	"source_account_id" uuid NOT NULL,
	"destination_account_id" uuid NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"transfer_date" date NOT NULL,
	"reference_number" varchar(100),
	"journal_entry_id" uuid,
	"status" varchar(20) DEFAULT 'COMPLETED' NOT NULL,
	"performed_by_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "financial_transfers_transfer_number_unique" UNIQUE("transfer_number")
);
--> statement-breakpoint
CREATE TABLE "bank_reconciliations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"financial_account_id" uuid NOT NULL,
	"period_id" uuid NOT NULL,
	"statement_date" date NOT NULL,
	"statement_ending_balance" numeric(12, 2) NOT NULL,
	"gl_ending_balance" numeric(12, 2) NOT NULL,
	"difference" numeric(12, 2) NOT NULL,
	"status" varchar(20) DEFAULT 'IN_PROGRESS' NOT NULL,
	"reconciled_by_user_id" uuid,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "accounting_periods" ADD CONSTRAINT "accounting_periods_fiscal_year_id_fiscal_years_id_fk" FOREIGN KEY ("fiscal_year_id") REFERENCES "public"."fiscal_years"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounting_periods" ADD CONSTRAINT "accounting_periods_closed_by_user_id_users_id_fk" FOREIGN KEY ("closed_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fiscal_years" ADD CONSTRAINT "fiscal_years_closed_by_user_id_users_id_fk" FOREIGN KEY ("closed_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_period_id_accounting_periods_id_fk" FOREIGN KEY ("period_id") REFERENCES "public"."accounting_periods"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_journal_entry_id_journal_entries_id_fk" FOREIGN KEY ("journal_entry_id") REFERENCES "public"."journal_entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_account_id_chart_of_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."chart_of_accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_account_transactions" ADD CONSTRAINT "financial_account_transactions_financial_account_id_financial_accounts_id_fk" FOREIGN KEY ("financial_account_id") REFERENCES "public"."financial_accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_account_transactions" ADD CONSTRAINT "financial_account_transactions_journal_entry_id_journal_entries_id_fk" FOREIGN KEY ("journal_entry_id") REFERENCES "public"."journal_entries"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_accounts" ADD CONSTRAINT "financial_accounts_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_accounts" ADD CONSTRAINT "financial_accounts_gl_account_id_chart_of_accounts_id_fk" FOREIGN KEY ("gl_account_id") REFERENCES "public"."chart_of_accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_sale_id_sales_id_fk" FOREIGN KEY ("sale_id") REFERENCES "public"."sales"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_category_account_id_chart_of_accounts_id_fk" FOREIGN KEY ("category_account_id") REFERENCES "public"."chart_of_accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_financial_account_id_financial_accounts_id_fk" FOREIGN KEY ("financial_account_id") REFERENCES "public"."financial_accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_approved_by_user_id_users_id_fk" FOREIGN KEY ("approved_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_transfers" ADD CONSTRAINT "financial_transfers_source_account_id_financial_accounts_id_fk" FOREIGN KEY ("source_account_id") REFERENCES "public"."financial_accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_transfers" ADD CONSTRAINT "financial_transfers_destination_account_id_financial_accounts_id_fk" FOREIGN KEY ("destination_account_id") REFERENCES "public"."financial_accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_transfers" ADD CONSTRAINT "financial_transfers_journal_entry_id_journal_entries_id_fk" FOREIGN KEY ("journal_entry_id") REFERENCES "public"."journal_entries"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_transfers" ADD CONSTRAINT "financial_transfers_performed_by_user_id_users_id_fk" FOREIGN KEY ("performed_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_reconciliations" ADD CONSTRAINT "bank_reconciliations_financial_account_id_financial_accounts_id_fk" FOREIGN KEY ("financial_account_id") REFERENCES "public"."financial_accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_reconciliations" ADD CONSTRAINT "bank_reconciliations_period_id_accounting_periods_id_fk" FOREIGN KEY ("period_id") REFERENCES "public"."accounting_periods"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_reconciliations" ADD CONSTRAINT "bank_reconciliations_reconciled_by_user_id_users_id_fk" FOREIGN KEY ("reconciled_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "idx_accounting_periods_year_num" ON "accounting_periods" USING btree ("fiscal_year_id","period_number");--> statement-breakpoint
CREATE INDEX "idx_accounting_periods_dates" ON "accounting_periods" USING btree ("start_date","end_date");--> statement-breakpoint
CREATE INDEX "idx_accounting_periods_status" ON "accounting_periods" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_fiscal_years_status" ON "fiscal_years" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_fiscal_years_dates" ON "fiscal_years" USING btree ("start_date","end_date");--> statement-breakpoint
CREATE INDEX "idx_coa_category" ON "chart_of_accounts" USING btree ("category");--> statement-breakpoint
CREATE INDEX "idx_coa_code" ON "chart_of_accounts" USING btree ("code");--> statement-breakpoint
CREATE INDEX "idx_coa_is_active" ON "chart_of_accounts" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "idx_journal_entries_branch" ON "journal_entries" USING btree ("branch_id");--> statement-breakpoint
CREATE INDEX "idx_journal_entries_period" ON "journal_entries" USING btree ("period_id");--> statement-breakpoint
CREATE INDEX "idx_journal_entries_date" ON "journal_entries" USING btree ("entry_date");--> statement-breakpoint
CREATE INDEX "idx_journal_entries_source" ON "journal_entries" USING btree ("source_module","source_reference");--> statement-breakpoint
CREATE INDEX "idx_journal_entries_status" ON "journal_entries" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_journal_lines_entry" ON "journal_lines" USING btree ("journal_entry_id");--> statement-breakpoint
CREATE INDEX "idx_journal_lines_account" ON "journal_lines" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "idx_journal_lines_customer" ON "journal_lines" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "idx_journal_lines_branch" ON "journal_lines" USING btree ("branch_id");--> statement-breakpoint
CREATE INDEX "idx_fin_tx_account" ON "financial_account_transactions" USING btree ("financial_account_id");--> statement-breakpoint
CREATE INDEX "idx_fin_tx_journal" ON "financial_account_transactions" USING btree ("journal_entry_id");--> statement-breakpoint
CREATE INDEX "idx_fin_tx_created_at" ON "financial_account_transactions" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "idx_fin_tx_reconciled" ON "financial_account_transactions" USING btree ("reconciled");--> statement-breakpoint
CREATE INDEX "idx_fin_accounts_branch" ON "financial_accounts" USING btree ("branch_id");--> statement-breakpoint
CREATE INDEX "idx_fin_accounts_type" ON "financial_accounts" USING btree ("account_type");--> statement-breakpoint
CREATE INDEX "idx_fin_accounts_gl" ON "financial_accounts" USING btree ("gl_account_id");--> statement-breakpoint
CREATE INDEX "idx_fin_accounts_active" ON "financial_accounts" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "idx_allocations_payment" ON "payment_allocations" USING btree ("payment_id");--> statement-breakpoint
CREATE INDEX "idx_allocations_sale" ON "payment_allocations" USING btree ("sale_id");--> statement-breakpoint
CREATE INDEX "idx_allocations_created_at" ON "payment_allocations" USING btree ("allocated_at");--> statement-breakpoint
CREATE INDEX "idx_expenses_branch" ON "expenses" USING btree ("branch_id");--> statement-breakpoint
CREATE INDEX "idx_expenses_status" ON "expenses" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_expenses_category" ON "expenses" USING btree ("category_account_id");--> statement-breakpoint
CREATE INDEX "idx_expenses_fin_account" ON "expenses" USING btree ("financial_account_id");--> statement-breakpoint
CREATE INDEX "idx_expenses_created_at" ON "expenses" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "idx_transfers_source" ON "financial_transfers" USING btree ("source_account_id");--> statement-breakpoint
CREATE INDEX "idx_transfers_destination" ON "financial_transfers" USING btree ("destination_account_id");--> statement-breakpoint
CREATE INDEX "idx_transfers_status" ON "financial_transfers" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_transfers_date" ON "financial_transfers" USING btree ("transfer_date");--> statement-breakpoint
CREATE INDEX "idx_reconciliations_account" ON "bank_reconciliations" USING btree ("financial_account_id");--> statement-breakpoint
CREATE INDEX "idx_reconciliations_period" ON "bank_reconciliations" USING btree ("period_id");--> statement-breakpoint
CREATE INDEX "idx_reconciliations_status" ON "bank_reconciliations" USING btree ("status");