import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Hand-written: everything the catalog and commerce tables need that
// `payload migrate:create`'s schema diff can't express (06 §1 "Constraints
// Payload doesn't generate"). Table and column names are exactly those
// created by 20261206_083853_catalog_commerce.
//
// - Status-like columns are `text` in Payload (CLAUDE.md "Statuses are text
//   with CHECK constraints"); the CHECKs that hold them to their allowed
//   values are here. The lists mirror `src/lib/catalog/types.ts` and
//   `src/lib/orders/types.ts`: a new value needs a new migration.
// - Composite and NULL-aware uniqueness (tags, price rules), one order per
//   cart, the order total's arithmetic, and the append-only order history.
//
// Every table touched is new in this release and empty when this runs, so
// no ADD CONSTRAINT here validates existing rows or holds a lock for long.

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  -- Bounds how long this migration will wait on a lock during deploy (06 §1
  -- "Migrations run on the unpooled URL with a lock_timeout"). Session-scoped:
  -- nothing to undo in down().
  SET lock_timeout = '5s';

  -- ---- tags (06 §3) ----
  ALTER TABLE "tags"
    ADD CONSTRAINT "tags_type_check"
      CHECK ("type" IN ('mood', 'room', 'style', 'color', 'subject')),
    -- A slug is unique within its type: "calm" may be a mood and nothing else needs to care.
    ADD CONSTRAINT "tags_type_slug_key" UNIQUE ("type", "slug");

  -- ---- artworks (06 §3) ----
  ALTER TABLE "artworks"
    ADD CONSTRAINT "artworks_orientation_check"
      CHECK ("orientation" IN ('portrait', 'landscape')),
    ADD CONSTRAINT "artworks_status_check"
      CHECK ("status" IN ('draft', 'published', 'archived')),
    -- Four digits, as they appear in every SKU.
    ADD CONSTRAINT "artworks_code_check"
      CHECK ("code" ~ '^[0-9]{4}$');

  -- ---- art_collections (06 §3) ----
  ALTER TABLE "art_collections"
    ADD CONSTRAINT "art_collections_status_check"
      CHECK ("status" IN ('draft', 'published', 'archived'));

  -- ---- price_rules (06 §4) ----
  ALTER TABLE "price_rules"
    -- One price per size + frame + mount, where "no frame" and "no mount"
    -- (NULL) count as values: two unframed A3 rules must collide.
    ADD CONSTRAINT "price_rules_size_frame_mount_key"
      UNIQUE NULLS NOT DISTINCT ("size_code", "frame_code", "mount_code"),
    ADD CONSTRAINT "price_rules_mount_needs_frame_check"
      CHECK ("mount_code" IS NULL OR "frame_code" IS NOT NULL),
    ADD CONSTRAINT "price_rules_base_price_positive_check"
      CHECK ("base_price_minor" > 0);

  -- ---- carts (06 §6) ----
  ALTER TABLE "carts"
    ADD CONSTRAINT "carts_status_check"
      CHECK ("status" IN ('active', 'converted')),
    ADD CONSTRAINT "carts_version_check"
      CHECK ("version" >= 1);

  -- ---- orders (06 §7) ----
  ALTER TABLE "orders"
    ADD CONSTRAINT "orders_status_check"
      CHECK ("status" IN ('pending', 'confirmed', 'in_production', 'ready_to_ship', 'shipped',
                          'delivered', 'completed', 'cancelled', 'returned')),
    ADD CONSTRAINT "orders_pending_step_check"
      CHECK ("pending_step" IS NULL OR "pending_step" IN ('awaiting_payment', 'awaiting_transfer',
                                                          'awaiting_verification', 'awaiting_confirmation')),
    -- A pending order always says what it is waiting for; no other status may.
    ADD CONSTRAINT "orders_pending_has_step_check"
      CHECK (("status" = 'pending') = ("pending_step" IS NOT NULL)),
    ADD CONSTRAINT "orders_payment_method_check"
      CHECK ("payment_method" IN ('unset', 'card', 'wallet', 'instapay', 'cod', 'instalments')),
    ADD CONSTRAINT "orders_payment_status_check"
      CHECK ("payment_status" IN ('unpaid', 'pending', 'paid', 'collected', 'partially_refunded',
                                  'refunded', 'failed', 'expired')),
    ADD CONSTRAINT "orders_store_mode_check"
      CHECK ("store_mode" IN ('preview', 'live')),
    ADD CONSTRAINT "orders_locale_check"
      CHECK ("locale" IN ('en', 'ar')),
    ADD CONSTRAINT "orders_total_check"
      CHECK ("total_minor" = "subtotal_minor" - "wall_discount_minor" - "promo_discount_minor"
                             + "shipping_minor" + "cod_fee_minor"),
    ADD CONSTRAINT "orders_amounts_non_negative_check"
      CHECK ("subtotal_minor" >= 0 AND "wall_discount_minor" >= 0 AND "promo_discount_minor" >= 0
             AND "shipping_minor" >= 0 AND "cod_fee_minor" >= 0 AND "tax_minor" >= 0
             AND "total_minor" >= 0);

  -- A cart converts into exactly one order. Partial, so orders whose cart
  -- was later purged (cart_id set to NULL) never collide.
  CREATE UNIQUE INDEX "orders_cart_id_unique_idx"
    ON "orders" ("cart_id")
    WHERE "cart_id" IS NOT NULL;

  -- ---- order_events (06 §7) ----
  ALTER TABLE "order_events"
    ADD CONSTRAINT "order_events_type_check"
      CHECK ("type" IN ('status', 'note'));

  -- 06 §17 "Order history": an order's events, oldest first.
  CREATE INDEX "order_events_order_id_created_at_idx"
    ON "order_events" ("order_id", "created_at");

  -- Append-only, enforced below Payload: not even server code with
  -- overrideAccess may rewrite or remove history.
  CREATE FUNCTION order_events_append_only() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
  BEGIN
    RAISE EXCEPTION 'order_events is append-only: % is not allowed', TG_OP
      USING ERRCODE = 'restrict_violation';
  END;
  $$;

  CREATE TRIGGER "order_events_append_only"
    BEFORE UPDATE OR DELETE ON "order_events"
    FOR EACH ROW
    EXECUTE FUNCTION order_events_append_only();

  -- ---- store_settings (global) ----
  ALTER TABLE "store_settings"
    ADD CONSTRAINT "store_settings_mode_check"
      CHECK ("mode" IN ('preview', 'live'));
  `)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "store_settings" DROP CONSTRAINT IF EXISTS "store_settings_mode_check";

  DROP TRIGGER IF EXISTS "order_events_append_only" ON "order_events";
  DROP FUNCTION IF EXISTS order_events_append_only();
  DROP INDEX IF EXISTS "order_events_order_id_created_at_idx";
  ALTER TABLE "order_events" DROP CONSTRAINT IF EXISTS "order_events_type_check";

  DROP INDEX IF EXISTS "orders_cart_id_unique_idx";
  ALTER TABLE "orders"
    DROP CONSTRAINT IF EXISTS "orders_amounts_non_negative_check",
    DROP CONSTRAINT IF EXISTS "orders_total_check",
    DROP CONSTRAINT IF EXISTS "orders_locale_check",
    DROP CONSTRAINT IF EXISTS "orders_store_mode_check",
    DROP CONSTRAINT IF EXISTS "orders_payment_status_check",
    DROP CONSTRAINT IF EXISTS "orders_payment_method_check",
    DROP CONSTRAINT IF EXISTS "orders_pending_has_step_check",
    DROP CONSTRAINT IF EXISTS "orders_pending_step_check",
    DROP CONSTRAINT IF EXISTS "orders_status_check";

  ALTER TABLE "carts"
    DROP CONSTRAINT IF EXISTS "carts_version_check",
    DROP CONSTRAINT IF EXISTS "carts_status_check";

  ALTER TABLE "price_rules"
    DROP CONSTRAINT IF EXISTS "price_rules_base_price_positive_check",
    DROP CONSTRAINT IF EXISTS "price_rules_mount_needs_frame_check",
    DROP CONSTRAINT IF EXISTS "price_rules_size_frame_mount_key";

  ALTER TABLE "art_collections" DROP CONSTRAINT IF EXISTS "art_collections_status_check";

  ALTER TABLE "artworks"
    DROP CONSTRAINT IF EXISTS "artworks_code_check",
    DROP CONSTRAINT IF EXISTS "artworks_status_check",
    DROP CONSTRAINT IF EXISTS "artworks_orientation_check";

  ALTER TABLE "tags"
    DROP CONSTRAINT IF EXISTS "tags_type_slug_key",
    DROP CONSTRAINT IF EXISTS "tags_type_check";
  `)
}
