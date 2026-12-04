import path from "node:path";
import { fileURLToPath } from "node:url";

import { postgresAdapter } from "@payloadcms/db-postgres";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { buildConfig } from "payload";
import sharp from "sharp";

import { Staff } from "./src/collections/Staff";
import { serverEnv } from "./src/lib/env";

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

export default buildConfig({
  secret: serverEnv.PAYLOAD_SECRET,
  db: postgresAdapter({
    pool: {
      connectionString: serverEnv.DATABASE_URL,
    },
  }),
  editor: lexicalEditor(),
  sharp,
  collections: [Staff],
  globals: [],
  typescript: {
    outputFile: path.resolve(dirname, "src/payload-types.ts"),
  },
  admin: {
    importMap: {
      baseDir: path.resolve(dirname, "src"),
    },
  },
});
