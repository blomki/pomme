CREATE TABLE "amap_product" (
	"id" uuid PRIMARY KEY NOT NULL,
	"amap_id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"price_cents" integer,
	"removed_from" date,
	"archived_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "amap_product_unique" UNIQUE("amap_id","product_id"),
	CONSTRAINT "amap_product_price_positive" CHECK ("amap_product"."price_cents" is null or "amap_product"."price_cents" > 0),
	CONSTRAINT "amap_product_removed_first_day" CHECK ("amap_product"."removed_from" is null or extract(day from "amap_product"."removed_from") = 1)
);
--> statement-breakpoint
ALTER TABLE "amap_product" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "amap_product" ADD CONSTRAINT "amap_product_amap_id_amap_id_fk" FOREIGN KEY ("amap_id") REFERENCES "public"."amap"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "amap_product" ADD CONSTRAINT "amap_product_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "amap_product" ADD CONSTRAINT "amap_product_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "amap_product_product_idx" ON "amap_product" USING btree ("product_id");--> statement-breakpoint
CREATE POLICY "amap_product_select" ON "amap_product" AS PERMISSIVE FOR SELECT TO public USING ("amap_product"."amap_id" = nullif(current_setting('app.amap_id', true), '')::uuid and true);--> statement-breakpoint
CREATE POLICY "amap_product_insert" ON "amap_product" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("amap_product"."amap_id" = nullif(current_setting('app.amap_id', true), '')::uuid and ((exists (
  select 1 from referent_assignment
  join amap_producer on amap_producer.id = referent_assignment.amap_producer_id
  where amap_producer.producer_id = (select product.producer_id from product where product.id = "amap_product"."product_id")
    and referent_assignment.user_id = nullif(current_setting('app.user_id', true), '')::uuid
) or exists (
  select 1 from producer_user
  where producer_user.producer_id = (select product.producer_id from product where product.id = "amap_product"."product_id") and producer_user.user_id = nullif(current_setting('app.user_id', true), '')::uuid
)) or exists (
  select 1 from amap_role where amap_role.user_id = nullif(current_setting('app.user_id', true), '')::uuid and amap_role.role = 'admin'
)));--> statement-breakpoint
CREATE POLICY "amap_product_update" ON "amap_product" AS PERMISSIVE FOR UPDATE TO public USING ("amap_product"."amap_id" = nullif(current_setting('app.amap_id', true), '')::uuid and (exists (
  select 1 from referent_assignment
  join amap_producer on amap_producer.id = referent_assignment.amap_producer_id
  where amap_producer.producer_id = (select product.producer_id from product where product.id = "amap_product"."product_id")
    and referent_assignment.user_id = nullif(current_setting('app.user_id', true), '')::uuid
) or exists (
  select 1 from producer_user
  where producer_user.producer_id = (select product.producer_id from product where product.id = "amap_product"."product_id") and producer_user.user_id = nullif(current_setting('app.user_id', true), '')::uuid
))) WITH CHECK ("amap_product"."amap_id" = nullif(current_setting('app.amap_id', true), '')::uuid and (exists (
  select 1 from referent_assignment
  join amap_producer on amap_producer.id = referent_assignment.amap_producer_id
  where amap_producer.producer_id = (select product.producer_id from product where product.id = "amap_product"."product_id")
    and referent_assignment.user_id = nullif(current_setting('app.user_id', true), '')::uuid
) or exists (
  select 1 from producer_user
  where producer_user.producer_id = (select product.producer_id from product where product.id = "amap_product"."product_id") and producer_user.user_id = nullif(current_setting('app.user_id', true), '')::uuid
)));