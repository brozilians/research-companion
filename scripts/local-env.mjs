// Writes .env.local for the local test database. Run after "npm run db:start".
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";

const s = JSON.parse(execFileSync("npx", ["supabase", "status", "-o", "json"], { stdio: ["ignore", "pipe", "ignore"] }));
writeFileSync(
  ".env.local",
  `NEXT_PUBLIC_SUPABASE_URL=${s.API_URL}
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${s.PUBLISHABLE_KEY}
NEXT_PUBLIC_SITE_URL=http://localhost:3000
CLAUDE_TASK_SECRET=${randomBytes(32).toString("base64")}
`,
);
// Only the tests read this file. The app itself never uses the secret key.
writeFileSync(".env.test.local", `TEST_SUPABASE_SECRET_KEY=${s.SECRET_KEY}\nTEST_DB_URL=${s.DB_URL}\nTEST_MAIL_URL=${s.MAILPIT_URL}\n`);
console.log("Wrote .env.local and .env.test.local");
