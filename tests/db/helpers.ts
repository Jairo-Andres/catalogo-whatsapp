import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import type { Client } from "pg";
import pg from "pg";

/**
 * Tres modos:
 *  - TEST_DB_MODE=pglite: Postgres embebido (WebAssembly), sin Docker ni servidor. Una sola conexión.
 *  - TEST_DB_MODE=shim (por defecto): Postgres simple (local o CI). Se recrea la base
 *    "catalogo_test" con supabase-shim.sql + migraciones. TEST_DATABASE_URL = servidor.
 *  - TEST_DB_MODE=supabase: Supabase local (`supabase start` + `supabase db reset`).
 *    TEST_DATABASE_URL = postgresql://postgres:postgres@127.0.0.1:54322/postgres
 */
const SERVER_URL = process.env.TEST_DATABASE_URL ?? "postgres://postgres:postgres@localhost:5432/postgres";
const DB_NAME = "catalogo_test";

function urlFor(db: string) {
  const u = new URL(SERVER_URL);
  u.pathname = `/${db}`;
  return u.toString();
}

/** Borra lo que creó un archivo de pruebas (perfiles, tiendas y lo demás caen en cascada). */
export async function cleanUp(db: Client | undefined) {
  if (!db) return;
  await db.query(`delete from auth.users where email like '%@example.test'`);
  await db.end();
}

/** Imitación de Supabase + migraciones, en orden. */
function schemaFiles(): string[] {
  const root = path.resolve(__dirname, "../..");
  const dir = path.join(root, "supabase/migrations");
  const migrations = readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  return [path.join(root, "tests/db/supabase-shim.sql"), ...migrations.map((f) => path.join(dir, f))];
}

export async function resetDatabase(): Promise<Client> {
  if (process.env.TEST_DB_MODE === "pglite") {
    const [{ PGlite }, { pgcrypto }] = await Promise.all([
      import("@electric-sql/pglite"),
      import("@electric-sql/pglite/contrib/pgcrypto"),
    ]);
    const lite = await PGlite.create({
      extensions: { pgcrypto },
      parsers: { 20: (v: string) => v },
    }); /* bigint como texto, igual que pg */
    for (const file of schemaFiles()) await lite.exec(readFileSync(file, "utf8"));
    // Misma forma que usa este archivo de pg.Client: query(sql, params) → { rows, rowCount } y end().
    return {
      query: async (text: string, params?: unknown[]) => {
        const r = await lite.query(text, params as never[]);
        return { rows: r.rows, rowCount: r.rows.length || (r.affectedRows ?? 0) };
      },
      end: () => lite.close(),
    } as unknown as Client;
  }
  if (process.env.TEST_DB_MODE === "supabase") {
    const db = new pg.Client({ connectionString: SERVER_URL });
    await db.connect();
    const { rows } = await db.query("select count(*)::int as n from public.stores");
    if (rows[0].n > 0) throw new Error("La base no está vacía: corre `npx supabase db reset` antes.");
    return db;
  }
  const admin = new pg.Client({ connectionString: SERVER_URL });
  await admin.connect();
  await admin.query(`drop database if exists ${DB_NAME} with (force)`);
  await admin.query(`create database ${DB_NAME}`);
  await admin.end();

  const db = new pg.Client({ connectionString: urlFor(DB_NAME) });
  await db.connect();
  for (const file of schemaFiles()) await db.query(readFileSync(file, "utf8"));
  return db;
}

export type Actor = { role: "anon" } | { role: "authenticated"; uid: string };

/**
 * Ejecuta fn como si fuera una petición de la Data API de Supabase con ese rol/JWT.
 * Todo corre en una transacción que se revierte al final, salvo commit = true.
 */
export async function as<T>(
  db: Client,
  actor: Actor,
  fn: () => Promise<T>,
  opts: { commit?: boolean } = {},
): Promise<T> {
  await db.query("begin");
  try {
    const claims = actor.role === "anon" ? { role: "anon" } : { role: "authenticated", sub: actor.uid };
    await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
    await db.query(`set local role ${actor.role}`);
    const out = await fn();
    await db.query(opts.commit ? "commit" : "rollback");
    return out;
  } catch (e) {
    await db.query("rollback");
    throw e;
  }
}

/** Igual que `as`, pero devuelve el error de Postgres (o null si no falló). */
export async function errorAs(db: Client, actor: Actor, sql: string, params: unknown[] = []) {
  try {
    await as(db, actor, () => db.query(sql, params));
    return null;
  } catch (e) {
    return e as Error & { code?: string };
  }
}
