import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

/** Settings for the local test database, written by "npm run env:local". */
const env: Record<string, string> = {};
for (const file of [".env.local", ".env.test.local"]) {
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const at = line.indexOf("=");
    if (at > 0 && !line.startsWith("#")) env[line.slice(0, at)] = line.slice(at + 1);
  }
}
export const url = env.NEXT_PUBLIC_SUPABASE_URL;
export const publicKey = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const dbUrl = env.TEST_DB_URL;
export const mailUrl = env.TEST_MAIL_URL;
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(url)) throw new Error("The tests only run against a local database.");

const options = { auth: { persistSession: false, autoRefreshToken: false } };
export const admin = createClient<Database>(url, env.TEST_SUPABASE_SECRET_KEY, options);
export const anonymous = () => createClient<Database>(url, publicKey, options);

export type TestUser = { id: string; email: string; password: string; client: SupabaseClient<Database>; token: string };

/** Creates a confirmed user and signs in as them, the same way the site does. */
export async function newUser(label: string): Promise<TestUser> {
  const email = `${label}-${randomUUID().slice(0, 8)}@example.com`;
  const password = randomUUID();
  const made = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (made.error) throw made.error;
  const client = anonymous();
  const signed = await client.auth.signInWithPassword({ email, password });
  if (signed.error) throw signed.error;
  return { id: made.data.user.id, email, password, client, token: signed.data.session.access_token };
}

export const removeUser = async (user?: TestUser) => {
  if (!user) return;
  // The same way the owner removes someone in the Supabase dashboard. Already gone is fine.
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error && error.status !== 404) throw error;
};
