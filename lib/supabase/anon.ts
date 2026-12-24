import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { DB_SCHEMA, supabaseEnv } from "./env";

/** Cliente sin sesión ni cookies, para rutas de API: solo puede lo que puede un visitante anónimo. */
export function createAnonClient() {
  const { url, key } = supabaseEnv();
  return createClient<Database, "public">(url, key, {
    db: { schema: DB_SCHEMA as "public" },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
