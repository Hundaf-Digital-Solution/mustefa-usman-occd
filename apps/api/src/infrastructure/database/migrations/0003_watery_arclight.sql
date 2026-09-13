CREATE TABLE "document_sequences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"branch_code" varchar(20) NOT NULL,
	"document_type" varchar(50) NOT NULL,
	"current_value" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "idempotency_keys" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"operation_type" varchar(50) NOT NULL,
	"idempotency_key" varchar(128) NOT NULL,
	"user_id" uuid NOT NULL,
	"branch_id" uuid,
	"request_hash" varchar(64) NOT NULL,
	"status" varchar(30) NOT NULL,
	"response_code" integer,
	"response_data" text,
	"resource_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "idempotency_keys" ADD CONSTRAINT "idempotency_keys_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "idempotency_keys" ADD CONSTRAINT "idempotency_keys_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "idx_doc_seq_branch_type" ON "document_sequences" USING btree ("branch_code","document_type");--> statement-breakpoint
CREATE UNIQUE INDEX "idempotency_op_key_idx" ON "idempotency_keys" USING btree ("operation_type","idempotency_key");--> statement-breakpoint
CREATE INDEX "idempotency_user_idx" ON "idempotency_keys" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idempotency_created_at_idx" ON "idempotency_keys" USING btree ("created_at");