/**
 * URL base del proyecto de Supabase, sin "/" final ni espacios (la variable se pega a mano
 * en Vercel y supabase-js normaliza la suya, así que aquí se hace lo mismo).
 */
export function supabaseBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!raw) throw new Error("Falta NEXT_PUBLIC_SUPABASE_URL (ver .env.example).");
  return raw.replace(/\/+$/, "");
}

/**
 * Esquema de Postgres donde viven las tablas y funciones de la app. En producción comparte
 * proyecto de Supabase con otros proyectos del portafolio, así que usa su propio esquema
 * ("mitiendaw", expuesto en la Data API). El Supabase local de las pruebas usa "public".
 */
export const DB_SCHEMA = process.env.NEXT_PUBLIC_SUPABASE_SCHEMA?.trim() || "mitiendaw";

/** Variables públicas de Supabase. La publishable key (o anon key) es pública por diseño: la protege la RLS. */
export function supabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )?.trim();
  if (!url || !key) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (ver .env.example).",
    );
  }
  return { url: supabaseBaseUrl(), key };
}
