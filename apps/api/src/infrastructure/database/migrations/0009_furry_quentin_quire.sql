CREATE TABLE "daily_stock_session_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"variant_id" uuid NOT NULL,
	"morning_loaded_units" integer DEFAULT 0 NOT NULL,
	"topup_units" integer DEFAULT 0 NOT NULL,
	"sold_units" integer DEFAULT 0 NOT NULL,
	"returned_saleable_units" integer DEFAULT 0 NOT NULL,
	"returned_damaged_units" integer DEFAULT 0 NOT NULL,
	"stock_discrepancy_units" integer DEFAULT 0 NOT NULL,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "daily_stock_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_number" varchar(50) NOT NULL,
	"session_date" varchar(10) NOT NULL,
	"branch_id" uuid NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"driver_id" uuid NOT NULL,
	"status" varchar(50) DEFAULT 'OPEN' NOT NULL,
	"opening_loading_document_id" uuid,
	"total_morning_loaded_crates" integer DEFAULT 0 NOT NULL,
	"total_morning_loaded_units" integer DEFAULT 0 NOT NULL,
	"total_topup_crates" integer DEFAULT 0 NOT NULL,
	"total_topup_units" integer DEFAULT 0 NOT NULL,
	"total_sold_crates" integer DEFAULT 0 NOT NULL,
	"total_sold_units" integer DEFAULT 0 NOT NULL,
	"total_sales_amount" integer DEFAULT 0 NOT NULL,
	"total_returned_saleable_crates" integer DEFAULT 0 NOT NULL,
	"total_returned_saleable_units" integer DEFAULT 0 NOT NULL,
	"total_returned_damaged_crates" integer DEFAULT 0 NOT NULL,
	"total_returned_damaged_units" integer DEFAULT 0 NOT NULL,
	"expected_empties_bottles" integer DEFAULT 0 NOT NULL,
	"returned_empties_bottles" integer DEFAULT 0 NOT NULL,
	"empties_discrepancy_bottles" integer DEFAULT 0 NOT NULL,
	"stock_discrepancy_units" integer DEFAULT 0 NOT NULL,
	"cash_collected" integer DEFAULT 0 NOT NULL,
	"bank_collected" integer DEFAULT 0 NOT NULL,
	"telebirr_collected" integer DEFAULT 0 NOT NULL,
	"notes" text,
	"opened_by_user_id" uuid NOT NULL,
	"closed_by_user_id" uuid,
	"opened_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_stock_sessions_session_number_unique" UNIQUE("session_number")
);
--> statement-breakpoint
CREATE TABLE "stock_allocation_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"request_id" uuid NOT NULL,
	"variant_id" uuid NOT NULL,
	"requested_crates" integer DEFAULT 0 NOT NULL,
	"requested_loose_units" integer DEFAULT 0 NOT NULL,
	"requested_total_units" integer DEFAULT 0 NOT NULL,
	"approved_total_units" integer
);
--> statement-breakpoint
CREATE TABLE "stock_allocation_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"request_number" varchar(50) NOT NULL,
	"session_id" uuid NOT NULL,
	"branch_id" uuid NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"driver_id" uuid NOT NULL,
	"status" varchar(50) DEFAULT 'REQUESTED' NOT NULL,
	"loading_document_id" uuid,
	"total_crates" integer DEFAULT 0 NOT NULL,
	"total_units" integer DEFAULT 0 NOT NULL,
	"requested_by_user_id" uuid NOT NULL,
	"reviewed_by_user_id" uuid,
	"reviewed_at" timestamp with time zone,
	"rejection_reason" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stock_allocation_requests_request_number_unique" UNIQUE("request_number")
);
--> statement-breakpoint
ALTER TABLE "daily_stock_session_items" ADD CONSTRAINT "daily_stock_session_items_session_id_daily_stock_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."daily_stock_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_stock_session_items" ADD CONSTRAINT "daily_stock_session_items_variant_id_product_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."product_variants"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_stock_sessions" ADD CONSTRAINT "daily_stock_sessions_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_stock_sessions" ADD CONSTRAINT "daily_stock_sessions_vehicle_id_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_stock_sessions" ADD CONSTRAINT "daily_stock_sessions_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "public"."drivers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_stock_sessions" ADD CONSTRAINT "daily_stock_sessions_opening_loading_document_id_vehicle_loading_documents_id_fk" FOREIGN KEY ("opening_loading_document_id") REFERENCES "public"."vehicle_loading_documents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_stock_sessions" ADD CONSTRAINT "daily_stock_sessions_opened_by_user_id_users_id_fk" FOREIGN KEY ("opened_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_stock_sessions" ADD CONSTRAINT "daily_stock_sessions_closed_by_user_id_users_id_fk" FOREIGN KEY ("closed_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_allocation_lines" ADD CONSTRAINT "stock_allocation_lines_request_id_stock_allocation_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."stock_allocation_requests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_allocation_lines" ADD CONSTRAINT "stock_allocation_lines_variant_id_product_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."product_variants"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_allocation_requests" ADD CONSTRAINT "stock_allocation_requests_session_id_daily_stock_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."daily_stock_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_allocation_requests" ADD CONSTRAINT "stock_allocation_requests_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_allocation_requests" ADD CONSTRAINT "stock_allocation_requests_vehicle_id_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_allocation_requests" ADD CONSTRAINT "stock_allocation_requests_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "public"."drivers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_allocation_requests" ADD CONSTRAINT "stock_allocation_requests_loading_document_id_vehicle_loading_documents_id_fk" FOREIGN KEY ("loading_document_id") REFERENCES "public"."vehicle_loading_documents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_allocation_requests" ADD CONSTRAINT "stock_allocation_requests_requested_by_user_id_users_id_fk" FOREIGN KEY ("requested_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_allocation_requests" ADD CONSTRAINT "stock_allocation_requests_reviewed_by_user_id_users_id_fk" FOREIGN KEY ("reviewed_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_daily_stock_session_items_session" ON "daily_stock_session_items" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX "idx_daily_stock_session_items_variant" ON "daily_stock_session_items" USING btree ("variant_id");--> statement-breakpoint
CREATE INDEX "idx_daily_stock_sessions_number" ON "daily_stock_sessions" USING btree ("session_number");--> statement-breakpoint
CREATE INDEX "idx_daily_stock_sessions_date" ON "daily_stock_sessions" USING btree ("session_date");--> statement-breakpoint
CREATE INDEX "idx_daily_stock_sessions_branch" ON "daily_stock_sessions" USING btree ("branch_id");--> statement-breakpoint
CREATE INDEX "idx_daily_stock_sessions_vehicle" ON "daily_stock_sessions" USING btree ("vehicle_id");--> statement-breakpoint
CREATE INDEX "idx_daily_stock_sessions_driver" ON "daily_stock_sessions" USING btree ("driver_id");--> statement-breakpoint
CREATE INDEX "idx_daily_stock_sessions_status" ON "daily_stock_sessions" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_daily_stock_sessions_opened_at" ON "daily_stock_sessions" USING btree ("opened_at");--> statement-breakpoint
CREATE INDEX "idx_stock_allocation_lines_request" ON "stock_allocation_lines" USING btree ("request_id");--> statement-breakpoint
CREATE INDEX "idx_stock_allocation_lines_variant" ON "stock_allocation_lines" USING btree ("variant_id");--> statement-breakpoint
CREATE INDEX "idx_stock_allocations_number" ON "stock_allocation_requests" USING btree ("request_number");--> statement-breakpoint
CREATE INDEX "idx_stock_allocations_session" ON "stock_allocation_requests" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX "idx_stock_allocations_branch" ON "stock_allocation_requests" USING btree ("branch_id");--> statement-breakpoint
CREATE INDEX "idx_stock_allocations_vehicle" ON "stock_allocation_requests" USING btree ("vehicle_id");--> statement-breakpoint
CREATE INDEX "idx_stock_allocations_driver" ON "stock_allocation_requests" USING btree ("driver_id");--> statement-breakpoint
CREATE INDEX "idx_stock_allocations_status" ON "stock_allocation_requests" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_stock_allocations_created_at" ON "stock_allocation_requests" USING btree ("created_at");