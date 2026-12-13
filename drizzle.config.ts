/**
 * drizzle-kit config. OWNER: atelier-platform.
 * Generate a migration after a schema change:  npx drizzle-kit generate --name <what-changed>
 * Apply migrations:                            npm run db:migrate   (also applied automatically on first DB use)
 * The AI session's tables live in src/server/ai/schema.ts (owned by atelier-ai) and share these migrations.
 */
import { existsSync } from "node:fs";
import { defineConfig } from "drizzle-kit";

const schema = ["./src/server/db/schema.ts", "./src/server/ai/schema.ts"].filter((file) => existsSync(file));

export default defineConfig({
  dialect: "sqlite",
  schema,
  out: "./drizzle",
  strict: true,
  verbose: true,
});
