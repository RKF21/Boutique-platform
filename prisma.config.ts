import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations"
  },
  datasource: {
    // CLI-only (db push / db execute / studio). Session pooler, never the 6543 URL.
    // Empty fallback keeps `prisma generate` (postinstall) working on CI without secrets.
    url: process.env.DIRECT_URL ?? "",
  },
});