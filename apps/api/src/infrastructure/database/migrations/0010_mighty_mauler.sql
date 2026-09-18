CREATE TABLE "system_settings" (
	"key" varchar(50) PRIMARY KEY NOT NULL,
	"value" text NOT NULL,
	"description" text,
	"updated_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "system_settings" ADD CONSTRAINT "system_settings_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
INSERT INTO "system_settings" ("key", "value", "description", "created_at", "updated_at")
VALUES ('UNIVERSAL_CREDIT_LIMIT', '25000.00', 'Strict flat credit ceiling in ETB applied to all customer profiles across all branches', now(), now())
ON CONFLICT ("key") DO NOTHING;