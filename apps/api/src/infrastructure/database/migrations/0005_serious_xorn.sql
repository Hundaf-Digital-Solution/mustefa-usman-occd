CREATE TABLE "customer_advance_applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"advance_id" uuid NOT NULL,
	"sale_id" uuid NOT NULL,
	"applied_amount" numeric(12, 2) NOT NULL,
	"applied_by_user_id" uuid NOT NULL,
	"applied_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_advance_app_amount_positive" CHECK (applied_amount > 0)
);
--> statement-breakpoint
CREATE TABLE "customer_advances" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"customer_id" uuid NOT NULL,
	"payment_id" uuid NOT NULL,
	"initial_amount" numeric(12, 2) NOT NULL,
	"consumed_amount" numeric(12, 2) DEFAULT '0.00' NOT NULL,
	"remaining_amount" numeric(12, 2) NOT NULL,
	"status" varchar(20) DEFAULT 'ACTIVE' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_advance_initial_positive" CHECK (initial_amount > 0),
	CONSTRAINT "chk_advance_remaining_non_negative" CHECK (remaining_amount >= 0),
	CONSTRAINT "chk_advance_consumed_non_negative" CHECK (consumed_amount >= 0)
);
--> statement-breakpoint
ALTER TABLE "journal_lines" DROP CONSTRAINT "journal_lines_journal_entry_id_journal_entries_id_fk";
--> statement-breakpoint
ALTER TABLE "payment_allocations" DROP CONSTRAINT "payment_allocations_payment_id_payments_id_fk";
--> statement-breakpoint
ALTER TABLE "payment_allocations" DROP CONSTRAINT "payment_allocations_sale_id_sales_id_fk";
--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "advance_balance" numeric(12, 2) DEFAULT '0.00' NOT NULL;--> statement-breakpoint
ALTER TABLE "customer_advance_applications" ADD CONSTRAINT "customer_advance_applications_advance_id_customer_advances_id_fk" FOREIGN KEY ("advance_id") REFERENCES "public"."customer_advances"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_advance_applications" ADD CONSTRAINT "customer_advance_applications_sale_id_sales_id_fk" FOREIGN KEY ("sale_id") REFERENCES "public"."sales"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_advance_applications" ADD CONSTRAINT "customer_advance_applications_applied_by_user_id_users_id_fk" FOREIGN KEY ("applied_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_advances" ADD CONSTRAINT "customer_advances_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_advances" ADD CONSTRAINT "customer_advances_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_advance_apps_advance" ON "customer_advance_applications" USING btree ("advance_id");--> statement-breakpoint
CREATE INDEX "idx_advance_apps_sale" ON "customer_advance_applications" USING btree ("sale_id");--> statement-breakpoint
CREATE INDEX "idx_advance_apps_applied_at" ON "customer_advance_applications" USING btree ("applied_at");--> statement-breakpoint
CREATE INDEX "idx_customer_advances_customer" ON "customer_advances" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "idx_customer_advances_payment" ON "customer_advances" USING btree ("payment_id");--> statement-breakpoint
CREATE INDEX "idx_customer_advances_status" ON "customer_advances" USING btree ("status");--> statement-breakpoint
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_journal_entry_id_journal_entries_id_fk" FOREIGN KEY ("journal_entry_id") REFERENCES "public"."journal_entries"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_sale_id_sales_id_fk" FOREIGN KEY ("sale_id") REFERENCES "public"."sales"("id") ON DELETE cascade ON UPDATE no action;