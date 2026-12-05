import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Hand-written: pg_trgm, the order-number sequence, the audit-logs composite
// index and the lock_timeout guard that `payload migrate:create`'s
// schema-diff can't produce on its own (06 §1 "Constraints Payload doesn't
// generate"; 06 §17; F-04).

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  -- Bounds how long this migration will wait on a lock during deploy, so a
  -- long-held lock elsewhere can't hang it indefinitely (06 §1 "Migrations
  -- run on the unpooled URL with a lock_timeout"). Session-scoped: nothing
  -- to undo in down().
  SET lock_timeout = '5s';

  -- Ahead of CAT-02's search-text GIN index (06 §17 "Search → GIN pg_trgm (search_text)").
  CREATE EXTENSION IF NOT EXISTS pg_trgm;

  -- Ahead of the orders table (06 §1 "Public identifiers... order numbers
  -- (#100245)"). CHK/ORD pulls the next value from this when orders lands.
  CREATE SEQUENCE IF NOT EXISTS order_number_seq START WITH 100001 INCREMENT BY 1;

  -- 06 §17 "Audit by record". Payload's own generated indexes on audit_logs
  -- cover entity_type and entity_id separately (see the baseline migration)
  -- — this is the exact composite, descending-on-created_at index the query
  -- actually needs.
  CREATE INDEX IF NOT EXISTS audit_logs_entity_type_entity_id_created_at_idx
    ON audit_logs (entity_type, entity_id, created_at DESC);
  `)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  DROP INDEX IF EXISTS audit_logs_entity_type_entity_id_created_at_idx;
  DROP SEQUENCE IF EXISTS order_number_seq;
  DROP EXTENSION IF EXISTS pg_trgm;
  `)
}
