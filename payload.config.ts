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
    // Never auto-push a dev schema (F-04's migration-first workflow, made
    // permanent after the 2026-12-05 production deploy failure — ADR 0008
    // addendum). In dev mode the adapter pushes the schema and records a
    // `batch = -1` row in `payload_migrations`; the next non-interactive
    // `payload migrate` then stops on an interactive "run Payload in dev
    // mode… proceed?" prompt that has no bypass flag in 3.94.2, which is
    // what failed the Vercel build with exit 13. With `push: false` the
    // schema only ever changes through committed migrations
    // (`pnpm payload migrate:create <name>`), locally and in production.
    push: false,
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
