import path from "node:path";
import { fileURLToPath } from "node:url";

import { postgresAdapter } from "@payloadcms/db-postgres";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { buildConfig } from "payload";
import sharp from "sharp";

import { AuditLogs } from "./src/collections/AuditLogs";
import { Staff } from "./src/collections/Staff";
import { serverEnv } from "./src/lib/env";
import { jobsConfig } from "./src/lib/jobs/service";

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

// Payload's own CLI dispatches every `migrate*` subcommand by checking
// `script.startsWith('migrate')` (payload/dist/bin/index.js) — mirrored here
// so migrations run on the unpooled connection (F-04, 06 §1 "Migrations run
// on the unpooled URL"), while the running app keeps using the pooled one.
// There is no first-class "migration connection" option on the Postgres
// adapter (verified in @payloadcms/db-postgres's `Args` type), so this is
// the practical way to tell the two contexts apart without a wrapper script.
const isMigrationCommand = process.argv.slice(2).some((arg) => arg.toLowerCase().startsWith("migrate"));
const connectionString = isMigrationCommand ? serverEnv.DATABASE_URL_UNPOOLED : serverEnv.DATABASE_URL;

export default buildConfig({
  secret: serverEnv.PAYLOAD_SECRET,
  db: postgresAdapter({
    pool: {
      connectionString,
      // The app's database role (06 §1 bullet 2): `pg`'s `Pool`/`Client`
      // send both as Postgres startup parameters on every connection
      // (verified in `pg`'s `connection-parameters.js`/`client.js`), so this
      // applies session-side without needing the Neon role name. Units are
      // milliseconds (verified in `@types/pg`'s `ClientConfig`).
      idle_in_transaction_session_timeout: 10_000,
      statement_timeout: 5_000,
    },
    // Without this, `@payloadcms/db-postgres`'s `connect()` auto-pushes
    // schema straight to the database whenever `NODE_ENV !== 'production'`
    // (verified in `@payloadcms/db-postgres/dist/connect.js`) — i.e. every
    // local `pnpm dev` run, against whatever `DATABASE_URL` is in scope.
    // Migrations are the only sanctioned way to change schema (CLAUDE.md,
    // ADR 0009); this closes the loophole for good rather than relying on
    // nobody ever pointing a local dev server at the real database.
    push: false,
  }),
  editor: lexicalEditor(),
  sharp,
  collections: [Staff, AuditLogs],
  globals: [],
  // F-07: enables Payload's jobs queue (`payload-jobs` collection) and the
  // transactional outbox it implements — see `src/lib/jobs/service.ts` for
  // why `queue-self-check` is the only task registered so far.
  jobs: jobsConfig,
  typescript: {
    outputFile: path.resolve(dirname, "src/payload-types.ts"),
  },
  admin: {
    importMap: {
      baseDir: path.resolve(dirname, "src"),
    },
  },
});
