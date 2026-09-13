CREATE TABLE "vehicle_loading_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_number" varchar(50) NOT NULL,
	"branch_id" uuid NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"driver_id" uuid NOT NULL,
	"status" varchar(50) DEFAULT 'DRAFT' NOT NULL,
	"total_crates" integer DEFAULT 0 NOT NULL,
	"total_base_units" integer DEFAULT 0 NOT NULL,
	"loaded_by_user_id" uuid NOT NULL,
	"confirmed_by_user_id" uuid,
	"confirmed_at" timestamp with time zone,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vehicle_loading_documents_document_number_unique" UNIQUE("document_number")
);
--> statement-breakpoint
CREATE TABLE "vehicle_loading_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"loading_document_id" uuid NOT NULL,
	"variant_id" uuid NOT NULL,
	"crates" integer DEFAULT 0 NOT NULL,
	"loose_units" integer DEFAULT 0 NOT NULL,
	"total_units" integer NOT NULL,
	"batch_number" varchar(100),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vehicle_return_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_number" varchar(50) NOT NULL,
	"branch_id" uuid NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"driver_id" uuid NOT NULL,
	"status" varchar(50) DEFAULT 'CONFIRMED' NOT NULL,
	"total_saleable_units" integer DEFAULT 0 NOT NULL,
	"total_damaged_units" integer DEFAULT 0 NOT NULL,
	"received_by_user_id" uuid NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vehicle_return_documents_document_number_unique" UNIQUE("document_number")
);
--> statement-breakpoint
CREATE TABLE "vehicle_return_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"return_document_id" uuid NOT NULL,
	"variant_id" uuid NOT NULL,
	"return_type" varchar(50) NOT NULL,
	"crates" integer DEFAULT 0 NOT NULL,
	"loose_units" integer DEFAULT 0 NOT NULL,
	"total_units" integer NOT NULL,
	"batch_number" varchar(100),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "vehicles" ALTER COLUMN "capacity_crates" SET DEFAULT 100;--> statement-breakpoint
ALTER TABLE "vehicles" ALTER COLUMN "capacity_crates" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "code" varchar(50) NOT NULL;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "status" varchar(50) DEFAULT 'ACTIVE' NOT NULL;--> statement-breakpoint
ALTER TABLE "vehicle_loading_documents" ADD CONSTRAINT "vehicle_loading_documents_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle_loading_documents" ADD CONSTRAINT "vehicle_loading_documents_vehicle_id_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle_loading_documents" ADD CONSTRAINT "vehicle_loading_documents_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "public"."drivers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle_loading_documents" ADD CONSTRAINT "vehicle_loading_documents_loaded_by_user_id_users_id_fk" FOREIGN KEY ("loaded_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle_loading_documents" ADD CONSTRAINT "vehicle_loading_documents_confirmed_by_user_id_users_id_fk" FOREIGN KEY ("confirmed_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle_loading_lines" ADD CONSTRAINT "vehicle_loading_lines_loading_document_id_vehicle_loading_documents_id_fk" FOREIGN KEY ("loading_document_id") REFERENCES "public"."vehicle_loading_documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle_loading_lines" ADD CONSTRAINT "vehicle_loading_lines_variant_id_product_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."product_variants"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle_return_documents" ADD CONSTRAINT "vehicle_return_documents_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle_return_documents" ADD CONSTRAINT "vehicle_return_documents_vehicle_id_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle_return_documents" ADD CONSTRAINT "vehicle_return_documents_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "public"."drivers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle_return_documents" ADD CONSTRAINT "vehicle_return_documents_received_by_user_id_users_id_fk" FOREIGN KEY ("received_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle_return_lines" ADD CONSTRAINT "vehicle_return_lines_return_document_id_vehicle_return_documents_id_fk" FOREIGN KEY ("return_document_id") REFERENCES "public"."vehicle_return_documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle_return_lines" ADD CONSTRAINT "vehicle_return_lines_variant_id_product_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."product_variants"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_loading_doc_number" ON "vehicle_loading_documents" USING btree ("document_number");--> statement-breakpoint
CREATE INDEX "idx_loading_doc_branch" ON "vehicle_loading_documents" USING btree ("branch_id");--> statement-breakpoint
CREATE INDEX "idx_loading_doc_vehicle" ON "vehicle_loading_documents" USING btree ("vehicle_id");--> statement-breakpoint
CREATE INDEX "idx_loading_doc_driver" ON "vehicle_loading_documents" USING btree ("driver_id");--> statement-breakpoint
CREATE INDEX "idx_loading_doc_status" ON "vehicle_loading_documents" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_loading_doc_created_at" ON "vehicle_loading_documents" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "idx_loading_lines_doc" ON "vehicle_loading_lines" USING btree ("loading_document_id");--> statement-breakpoint
CREATE INDEX "idx_loading_lines_variant" ON "vehicle_loading_lines" USING btree ("variant_id");--> statement-breakpoint
CREATE INDEX "idx_return_doc_number" ON "vehicle_return_documents" USING btree ("document_number");--> statement-breakpoint
CREATE INDEX "idx_return_doc_branch" ON "vehicle_return_documents" USING btree ("branch_id");--> statement-breakpoint
CREATE INDEX "idx_return_doc_vehicle" ON "vehicle_return_documents" USING btree ("vehicle_id");--> statement-breakpoint
CREATE INDEX "idx_return_doc_driver" ON "vehicle_return_documents" USING btree ("driver_id");--> statement-breakpoint
CREATE INDEX "idx_return_doc_created_at" ON "vehicle_return_documents" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "idx_return_lines_doc" ON "vehicle_return_lines" USING btree ("return_document_id");--> statement-breakpoint
CREATE INDEX "idx_return_lines_variant" ON "vehicle_return_lines" USING btree ("variant_id");--> statement-breakpoint
CREATE INDEX "idx_return_lines_type" ON "vehicle_return_lines" USING btree ("return_type");--> statement-breakpoint
CREATE INDEX "vehicles_code_idx" ON "vehicles" USING btree ("code");--> statement-breakpoint
CREATE INDEX "vehicles_status_idx" ON "vehicles" USING btree ("status");--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_code_unique" UNIQUE("code");