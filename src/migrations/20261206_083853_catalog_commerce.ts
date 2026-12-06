import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "tags" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"type" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"name_en" varchar NOT NULL,
  	"name_ar" varchar NOT NULL,
  	"order" numeric DEFAULT 0 NOT NULL,
  	"active" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "artworks" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title_en" varchar NOT NULL,
  	"title_ar" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"code" varchar NOT NULL,
  	"alt_en" varchar NOT NULL,
  	"alt_ar" varchar NOT NULL,
  	"description_en" varchar NOT NULL,
  	"description_ar" varchar NOT NULL,
  	"image_src" varchar NOT NULL,
  	"image_width" numeric NOT NULL,
  	"image_height" numeric NOT NULL,
  	"image_swatch_hex" varchar NOT NULL,
  	"orientation" varchar NOT NULL,
  	"available_sizes" jsonb NOT NULL,
  	"tier_code" varchar DEFAULT 'standard' NOT NULL,
  	"default_config_size" varchar NOT NULL,
  	"default_config_frame" varchar,
  	"default_config_mount" varchar,
  	"curator_rank" numeric DEFAULT 0 NOT NULL,
  	"status" varchar DEFAULT 'draft' NOT NULL,
  	"published_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "artworks_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"tags_id" integer
  );
  
  CREATE TABLE "art_collections" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title_en" varchar NOT NULL,
  	"title_ar" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"point_of_view_en" varchar NOT NULL,
  	"point_of_view_ar" varchar NOT NULL,
  	"featured" boolean DEFAULT false,
  	"order" numeric DEFAULT 0 NOT NULL,
  	"status" varchar DEFAULT 'draft' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "art_collections_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"artworks_id" integer
  );
  
  CREATE TABLE "print_sizes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"code" varchar NOT NULL,
  	"short_mm" numeric NOT NULL,
  	"long_mm" numeric NOT NULL,
  	"mounted_frame_size_code" varchar,
  	"sellable" boolean DEFAULT true,
  	"order" numeric DEFAULT 0 NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "frame_profiles" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"code" varchar NOT NULL,
  	"sku_code" varchar NOT NULL,
  	"name_en" varchar NOT NULL,
  	"name_ar" varchar NOT NULL,
  	"face_width_mm" numeric NOT NULL,
  	"rebate_mm" numeric NOT NULL,
  	"depth_mm" numeric NOT NULL,
  	"swatch_hex" varchar NOT NULL,
  	"active" boolean DEFAULT true,
  	"order" numeric DEFAULT 0 NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "mount_options" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"code" varchar NOT NULL,
  	"sku_code" varchar NOT NULL,
  	"name_en" varchar NOT NULL,
  	"name_ar" varchar NOT NULL,
  	"hex" varchar NOT NULL,
  	"overlap_mm" numeric NOT NULL,
  	"active" boolean DEFAULT true,
  	"order" numeric DEFAULT 0 NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "pricing_tiers" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"code" varchar NOT NULL,
  	"multiplier_bps" numeric NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "price_rules" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"size_code" varchar NOT NULL,
  	"frame_code" varchar,
  	"mount_code" varchar,
  	"base_price_minor" numeric NOT NULL,
  	"active" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "wall_bundle_rules" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"min_framed_pieces" numeric NOT NULL,
  	"discount_bps" numeric NOT NULL,
  	"active" boolean DEFAULT true,
  	"starts_at" timestamp(3) with time zone,
  	"ends_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "shipping_zones" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"code" varchar NOT NULL,
  	"name_en" varchar NOT NULL,
  	"name_ar" varchar NOT NULL,
  	"fee_minor" numeric NOT NULL,
  	"large_item_surcharge_minor" numeric NOT NULL,
  	"free_over_minor" numeric,
  	"transit_days_min" numeric NOT NULL,
  	"transit_days_max" numeric NOT NULL,
  	"cod_available" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "carts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"token_hash" varchar NOT NULL,
  	"status" varchar DEFAULT 'active' NOT NULL,
  	"version" numeric DEFAULT 1 NOT NULL,
  	"lines" jsonb,
  	"groups" jsonb,
  	"order_number" numeric,
  	"expires_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "orders" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"number" numeric NOT NULL,
  	"access_token_hash" varchar NOT NULL,
  	"idempotency_key" varchar NOT NULL,
  	"idempotency_request_hash" varchar NOT NULL,
  	"cart_id" integer,
  	"status" varchar NOT NULL,
  	"pending_step" varchar,
  	"payment_method" varchar NOT NULL,
  	"payment_status" varchar NOT NULL,
  	"store_mode" varchar NOT NULL,
  	"contact" jsonb NOT NULL,
  	"shipping_address" jsonb NOT NULL,
  	"locale" varchar NOT NULL,
  	"subtotal_minor" numeric NOT NULL,
  	"wall_discount_minor" numeric NOT NULL,
  	"promo_discount_minor" numeric NOT NULL,
  	"shipping_minor" numeric NOT NULL,
  	"shipping_pending" boolean DEFAULT false,
  	"cod_fee_minor" numeric NOT NULL,
  	"tax_minor" numeric NOT NULL,
  	"total_minor" numeric NOT NULL,
  	"currency" varchar DEFAULT 'EGP' NOT NULL,
  	"lines" jsonb NOT NULL,
  	"wall_groups" jsonb,
  	"customer_note" varchar,
  	"placed_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "order_events" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order_id" integer NOT NULL,
  	"type" varchar NOT NULL,
  	"from" varchar,
  	"to" varchar NOT NULL,
  	"actor" jsonb NOT NULL,
  	"reason" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "store_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"mode" varchar DEFAULT 'preview' NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "tags_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "artworks_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "art_collections_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "print_sizes_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "frame_profiles_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "mount_options_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "pricing_tiers_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "price_rules_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "wall_bundle_rules_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "shipping_zones_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "carts_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "orders_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "order_events_id" integer;
  ALTER TABLE "artworks_rels" ADD CONSTRAINT "artworks_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."artworks"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "artworks_rels" ADD CONSTRAINT "artworks_rels_tags_fk" FOREIGN KEY ("tags_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "art_collections_rels" ADD CONSTRAINT "art_collections_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."art_collections"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "art_collections_rels" ADD CONSTRAINT "art_collections_rels_artworks_fk" FOREIGN KEY ("artworks_id") REFERENCES "public"."artworks"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "orders" ADD CONSTRAINT "orders_cart_id_carts_id_fk" FOREIGN KEY ("cart_id") REFERENCES "public"."carts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "order_events" ADD CONSTRAINT "order_events_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "tags_slug_idx" ON "tags" USING btree ("slug");
  CREATE INDEX "tags_updated_at_idx" ON "tags" USING btree ("updated_at");
  CREATE INDEX "tags_created_at_idx" ON "tags" USING btree ("created_at");
  CREATE UNIQUE INDEX "artworks_slug_idx" ON "artworks" USING btree ("slug");
  CREATE UNIQUE INDEX "artworks_code_idx" ON "artworks" USING btree ("code");
  CREATE INDEX "artworks_curator_rank_idx" ON "artworks" USING btree ("curator_rank");
  CREATE INDEX "artworks_status_idx" ON "artworks" USING btree ("status");
  CREATE INDEX "artworks_updated_at_idx" ON "artworks" USING btree ("updated_at");
  CREATE INDEX "artworks_created_at_idx" ON "artworks" USING btree ("created_at");
  CREATE INDEX "artworks_rels_order_idx" ON "artworks_rels" USING btree ("order");
  CREATE INDEX "artworks_rels_parent_idx" ON "artworks_rels" USING btree ("parent_id");
  CREATE INDEX "artworks_rels_path_idx" ON "artworks_rels" USING btree ("path");
  CREATE INDEX "artworks_rels_tags_id_idx" ON "artworks_rels" USING btree ("tags_id");
  CREATE UNIQUE INDEX "art_collections_slug_idx" ON "art_collections" USING btree ("slug");
  CREATE INDEX "art_collections_updated_at_idx" ON "art_collections" USING btree ("updated_at");
  CREATE INDEX "art_collections_created_at_idx" ON "art_collections" USING btree ("created_at");
  CREATE INDEX "art_collections_rels_order_idx" ON "art_collections_rels" USING btree ("order");
  CREATE INDEX "art_collections_rels_parent_idx" ON "art_collections_rels" USING btree ("parent_id");
  CREATE INDEX "art_collections_rels_path_idx" ON "art_collections_rels" USING btree ("path");
  CREATE INDEX "art_collections_rels_artworks_id_idx" ON "art_collections_rels" USING btree ("artworks_id");
  CREATE UNIQUE INDEX "print_sizes_code_idx" ON "print_sizes" USING btree ("code");
  CREATE INDEX "print_sizes_updated_at_idx" ON "print_sizes" USING btree ("updated_at");
  CREATE INDEX "print_sizes_created_at_idx" ON "print_sizes" USING btree ("created_at");
  CREATE UNIQUE INDEX "frame_profiles_code_idx" ON "frame_profiles" USING btree ("code");
  CREATE UNIQUE INDEX "frame_profiles_sku_code_idx" ON "frame_profiles" USING btree ("sku_code");
  CREATE INDEX "frame_profiles_updated_at_idx" ON "frame_profiles" USING btree ("updated_at");
  CREATE INDEX "frame_profiles_created_at_idx" ON "frame_profiles" USING btree ("created_at");
  CREATE UNIQUE INDEX "mount_options_code_idx" ON "mount_options" USING btree ("code");
  CREATE UNIQUE INDEX "mount_options_sku_code_idx" ON "mount_options" USING btree ("sku_code");
  CREATE INDEX "mount_options_updated_at_idx" ON "mount_options" USING btree ("updated_at");
  CREATE INDEX "mount_options_created_at_idx" ON "mount_options" USING btree ("created_at");
  CREATE UNIQUE INDEX "pricing_tiers_code_idx" ON "pricing_tiers" USING btree ("code");
  CREATE INDEX "pricing_tiers_updated_at_idx" ON "pricing_tiers" USING btree ("updated_at");
  CREATE INDEX "pricing_tiers_created_at_idx" ON "pricing_tiers" USING btree ("created_at");
  CREATE INDEX "price_rules_updated_at_idx" ON "price_rules" USING btree ("updated_at");
  CREATE INDEX "price_rules_created_at_idx" ON "price_rules" USING btree ("created_at");
  CREATE INDEX "wall_bundle_rules_updated_at_idx" ON "wall_bundle_rules" USING btree ("updated_at");
  CREATE INDEX "wall_bundle_rules_created_at_idx" ON "wall_bundle_rules" USING btree ("created_at");
  CREATE UNIQUE INDEX "shipping_zones_code_idx" ON "shipping_zones" USING btree ("code");
  CREATE INDEX "shipping_zones_updated_at_idx" ON "shipping_zones" USING btree ("updated_at");
  CREATE INDEX "shipping_zones_created_at_idx" ON "shipping_zones" USING btree ("created_at");
  CREATE UNIQUE INDEX "carts_token_hash_idx" ON "carts" USING btree ("token_hash");
  CREATE INDEX "carts_updated_at_idx" ON "carts" USING btree ("updated_at");
  CREATE INDEX "carts_created_at_idx" ON "carts" USING btree ("created_at");
  CREATE UNIQUE INDEX "orders_number_idx" ON "orders" USING btree ("number");
  CREATE UNIQUE INDEX "orders_idempotency_key_idx" ON "orders" USING btree ("idempotency_key");
  CREATE INDEX "orders_cart_idx" ON "orders" USING btree ("cart_id");
  CREATE INDEX "orders_updated_at_idx" ON "orders" USING btree ("updated_at");
  CREATE INDEX "orders_created_at_idx" ON "orders" USING btree ("created_at");
  CREATE INDEX "order_events_order_idx" ON "order_events" USING btree ("order_id");
  CREATE INDEX "order_events_updated_at_idx" ON "order_events" USING btree ("updated_at");
  CREATE INDEX "order_events_created_at_idx" ON "order_events" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_tags_fk" FOREIGN KEY ("tags_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_artworks_fk" FOREIGN KEY ("artworks_id") REFERENCES "public"."artworks"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_art_collections_fk" FOREIGN KEY ("art_collections_id") REFERENCES "public"."art_collections"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_print_sizes_fk" FOREIGN KEY ("print_sizes_id") REFERENCES "public"."print_sizes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_frame_profiles_fk" FOREIGN KEY ("frame_profiles_id") REFERENCES "public"."frame_profiles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_mount_options_fk" FOREIGN KEY ("mount_options_id") REFERENCES "public"."mount_options"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_pricing_tiers_fk" FOREIGN KEY ("pricing_tiers_id") REFERENCES "public"."pricing_tiers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_price_rules_fk" FOREIGN KEY ("price_rules_id") REFERENCES "public"."price_rules"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_wall_bundle_rules_fk" FOREIGN KEY ("wall_bundle_rules_id") REFERENCES "public"."wall_bundle_rules"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_shipping_zones_fk" FOREIGN KEY ("shipping_zones_id") REFERENCES "public"."shipping_zones"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_carts_fk" FOREIGN KEY ("carts_id") REFERENCES "public"."carts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_orders_fk" FOREIGN KEY ("orders_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_order_events_fk" FOREIGN KEY ("order_events_id") REFERENCES "public"."order_events"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_tags_id_idx" ON "payload_locked_documents_rels" USING btree ("tags_id");
  CREATE INDEX "payload_locked_documents_rels_artworks_id_idx" ON "payload_locked_documents_rels" USING btree ("artworks_id");
  CREATE INDEX "payload_locked_documents_rels_art_collections_id_idx" ON "payload_locked_documents_rels" USING btree ("art_collections_id");
  CREATE INDEX "payload_locked_documents_rels_print_sizes_id_idx" ON "payload_locked_documents_rels" USING btree ("print_sizes_id");
  CREATE INDEX "payload_locked_documents_rels_frame_profiles_id_idx" ON "payload_locked_documents_rels" USING btree ("frame_profiles_id");
  CREATE INDEX "payload_locked_documents_rels_mount_options_id_idx" ON "payload_locked_documents_rels" USING btree ("mount_options_id");
  CREATE INDEX "payload_locked_documents_rels_pricing_tiers_id_idx" ON "payload_locked_documents_rels" USING btree ("pricing_tiers_id");
  CREATE INDEX "payload_locked_documents_rels_price_rules_id_idx" ON "payload_locked_documents_rels" USING btree ("price_rules_id");
  CREATE INDEX "payload_locked_documents_rels_wall_bundle_rules_id_idx" ON "payload_locked_documents_rels" USING btree ("wall_bundle_rules_id");
  CREATE INDEX "payload_locked_documents_rels_shipping_zones_id_idx" ON "payload_locked_documents_rels" USING btree ("shipping_zones_id");
  CREATE INDEX "payload_locked_documents_rels_carts_id_idx" ON "payload_locked_documents_rels" USING btree ("carts_id");
  CREATE INDEX "payload_locked_documents_rels_orders_id_idx" ON "payload_locked_documents_rels" USING btree ("orders_id");
  CREATE INDEX "payload_locked_documents_rels_order_events_id_idx" ON "payload_locked_documents_rels" USING btree ("order_events_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "tags" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "artworks" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "artworks_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "art_collections" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "art_collections_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "print_sizes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "frame_profiles" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "mount_options" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pricing_tiers" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "price_rules" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "wall_bundle_rules" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "shipping_zones" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "carts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "orders" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "order_events" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "store_settings" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "tags" CASCADE;
  DROP TABLE "artworks" CASCADE;
  DROP TABLE "artworks_rels" CASCADE;
  DROP TABLE "art_collections" CASCADE;
  DROP TABLE "art_collections_rels" CASCADE;
  DROP TABLE "print_sizes" CASCADE;
  DROP TABLE "frame_profiles" CASCADE;
  DROP TABLE "mount_options" CASCADE;
  DROP TABLE "pricing_tiers" CASCADE;
  DROP TABLE "price_rules" CASCADE;
  DROP TABLE "wall_bundle_rules" CASCADE;
  DROP TABLE "shipping_zones" CASCADE;
  DROP TABLE "carts" CASCADE;
  DROP TABLE "orders" CASCADE;
  DROP TABLE "order_events" CASCADE;
  DROP TABLE "store_settings" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_tags_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_artworks_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_art_collections_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_print_sizes_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_frame_profiles_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_mount_options_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_pricing_tiers_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_price_rules_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_wall_bundle_rules_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_shipping_zones_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_carts_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_orders_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_order_events_fk";
  
  DROP INDEX "payload_locked_documents_rels_tags_id_idx";
  DROP INDEX "payload_locked_documents_rels_artworks_id_idx";
  DROP INDEX "payload_locked_documents_rels_art_collections_id_idx";
  DROP INDEX "payload_locked_documents_rels_print_sizes_id_idx";
  DROP INDEX "payload_locked_documents_rels_frame_profiles_id_idx";
  DROP INDEX "payload_locked_documents_rels_mount_options_id_idx";
  DROP INDEX "payload_locked_documents_rels_pricing_tiers_id_idx";
  DROP INDEX "payload_locked_documents_rels_price_rules_id_idx";
  DROP INDEX "payload_locked_documents_rels_wall_bundle_rules_id_idx";
  DROP INDEX "payload_locked_documents_rels_shipping_zones_id_idx";
  DROP INDEX "payload_locked_documents_rels_carts_id_idx";
  DROP INDEX "payload_locked_documents_rels_orders_id_idx";
  DROP INDEX "payload_locked_documents_rels_order_events_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "tags_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "artworks_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "art_collections_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "print_sizes_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "frame_profiles_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "mount_options_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "pricing_tiers_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "price_rules_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "wall_bundle_rules_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "shipping_zones_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "carts_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "orders_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "order_events_id";`)
}
