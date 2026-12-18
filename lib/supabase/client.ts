import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/database.types";
import { DB_SCHEMA, supabaseEnv } from "./env";

/** Cliente del navegador (sesión en cookies, compartida con el servidor). */
export function createClient() {
  const { url, key } = supabaseEnv();
  // Los tipos generados describen "public"; en producción las mismas tablas están en DB_SCHEMA.
  return createBrowserClient<Database, "public">(url, key, { db: { schema: DB_SCHEMA as "public" } });
}
