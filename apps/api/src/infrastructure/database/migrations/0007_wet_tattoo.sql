ALTER TABLE "product_variants" ADD COLUMN "supplier_product_code" varchar(50);--> statement-breakpoint
ALTER TABLE "product_variants" ADD COLUMN "container_volume_ml" integer;--> statement-breakpoint
ALTER TABLE "product_variants" ADD COLUMN "is_returnable" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "product_variants" ADD COLUMN "crate_deposit_price" numeric(12, 2) DEFAULT '0.00' NOT NULL;--> statement-breakpoint
ALTER TABLE "product_variants" ADD COLUMN "bottle_deposit_price" numeric(12, 2) DEFAULT '0.00' NOT NULL;--> statement-breakpoint
CREATE INDEX "product_variants_supplier_code_idx" ON "product_variants" USING btree ("supplier_product_code");