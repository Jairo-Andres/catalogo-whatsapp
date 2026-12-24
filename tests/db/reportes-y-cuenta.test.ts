import { createHash } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Client } from "pg";
import { as, cleanUp, errorAs, resetDatabase, type Actor } from "./helpers";

/** Reportar una tienda sin cuenta y eliminar la propia cuenta sin tocar nada ajeno. */
let db: Client;
const uid = (n: string) => `00000000-0000-4000-8000-0000000000${n}`;
const LEAVES = uid("a5");
const STAYS = uid("b5");
const BOSS = uid("c5");
const SHARED = uid("d5");
const ANON: Actor = { role: "anon" };
const user = (id: string): Actor => ({ role: "authenticated", uid: id });
const WORKER = "secreto-de-reportes-de-32-caracteres-o-mas";
const REPORT = `select public.report_store($1, $2, $3, $4)`;
let leaving = "";
let staying = "";
let pending = "";
let ownProduct = "";
let otherProduct = "";

const report = (store: string, reason = "Engaño o estafa", details: string | null = null, product?: string) =>
  as(db, ANON, () => db.query(REPORT, [store, product ?? null, reason, details]), { commit: true });
const count = async (sql: string, params: unknown[] = []) =>
  (await db.query(`select count(*)::int as n from ${sql}`, params)).rows[0].n as number;

/** Llama a delete_my_account con la sesión que daría Supabase: `amr` dice cómo y cuándo se entró. */
async function deleteAccount(id: string, amr?: { method: string; timestamp: number }[]) {
  await db.query("begin");
  try {
    await db.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify({ role: "authenticated", sub: id, amr }),
    ]);
    await db.query("set local role authenticated");
    await db.query("select public.delete_my_account()");
    await db.query("commit");
    return null;
  } catch (e) {
    await db.query("rollback");
    return (e as { code?: string }).code;
  }
}
const secondsAgo = (s: number, method = "password") => [{ method, timestamp: Math.floor(Date.now() / 1000) - s }];

beforeAll(async () => {
  db = await resetDatabase();
  await db.query(
    `insert into auth.users (id, email, raw_user_meta_data) values
       ($1, 'ra@example.test', '{"app":"mitiendaw"}'), ($2, 'rb@example.test', '{"app":"mitiendaw"}'),
       ($3, 'rc@example.test', '{"app":"mitiendaw"}'), ($4, 'rd@example.test', '{"app":"otra"}')`,
    [LEAVES, STAYS, BOSS, SHARED],
  );
  await db.query(`update public.profiles set role = 'admin' where id = $1`, [BOSS]);
  await db.query(`insert into public.profiles (id) values ($1)`, [SHARED]);
  const store = async (owner: string, slug: string, status: string) =>
    (
      await db.query(
        `insert into public.stores (owner_id, slug, name, whatsapp, status)
         values ($1, $2, 'Reportes', '573001234567', $3) returning id`,
        [owner, slug, status],
      )
    ).rows[0].id as string;
  const product = async (id: string) =>
    (
      await db.query(`insert into public.products (store_id, name, price) values ($1, 'Torta', 1000) returning id`, [
        id,
      ])
    ).rows[0].id as string;
  leaving = await store(LEAVES, "reportes-a", "activa");
  staying = await store(STAYS, "reportes-b", "activa");
  pending = await store(SHARED, "reportes-d", "pendiente");
  ownProduct = await product(leaving);
  otherProduct = await product(staying);
  for (const [s, p] of [
    [leaving, ownProduct],
    [staying, otherProduct],
  ]) {
    await db.query(
      `insert into public.sales (store_id, product_id, product_name, quantity, unit_price)
                    values ($1, $2, 'Torta', 1, 1000)`,
      [s, p],
    );
    await db.query(`insert into public.events (store_id, type, visitor_id) values ($1, 'visita_tienda', 'v')`, [s]);
  }
  await db.query(
    `insert into private.worker_config (secret_hash) values ($1)
     on conflict (id) do update set secret_hash = excluded.secret_hash`,
    [createHash("sha256").update(WORKER).digest("hex")],
  );
});
afterAll(() => cleanUp(db));

describe("reportar una tienda", () => {
  beforeEach(() => db.query("delete from public.reports"));

  it("un visitante reporta sin cuenta; solo el administrador lee y marca el reporte", async () => {
    await report(leaving, "Otro motivo", "  No entregan  ", ownProduct);
    const read = `select reason, details, product_id, resolved from public.reports`;
    const { rows } = await as(db, user(BOSS), () => db.query(read));
    expect(rows).toEqual([{ reason: "Otro motivo", details: "No entregan", product_id: ownProduct, resolved: false }]);
    expect((await as(db, user(LEAVES), () => db.query(read))).rows).toEqual([]);
    expect((await errorAs(db, ANON, read))?.code).toBe("42501");
    await as(db, user(LEAVES), () => db.query(`update public.reports set resolved = true`), { commit: true });
    expect(await count(`public.reports where resolved`)).toBe(0);
    await as(db, user(BOSS), () => db.query(`update public.reports set resolved = true`), { commit: true });
    expect(await count(`public.reports where resolved`)).toBe(1);
  });

  it("rechaza motivos inventados, “otro” sin explicación y tiendas que no son públicas", async () => {
    const code = async (...params: unknown[]) => (await errorAs(db, ANON, REPORT, params))?.code;
    expect(await code(leaving, null, "Me cae mal", null)).toBe("22023");
    expect(await code(leaving, null, null, null)).toBe("22023");
    expect(await code(leaving, null, "Otro motivo", "   ")).toBe("22023");
    expect(await code(pending, null, "Engaño o estafa", null)).toBe("P0002");
    expect(await code(uid("ff"), null, "Engaño o estafa", null)).toBe("P0002");
  });

  it("no enlaza un producto de otra tienda y recorta el texto a 500", async () => {
    await report(leaving, "Engaño o estafa", "x".repeat(600), otherProduct);
    const { rows } = await db.query(`select product_id, length(details) as n from public.reports`);
    expect(rows).toEqual([{ product_id: null, n: 500 }]);
  });

  it("máximo 10 al día por tienda, sin afectar a las demás", async () => {
    for (let i = 0; i < 10; i++) await report(leaving);
    expect((await errorAs(db, ANON, REPORT, [leaving, null, "Engaño o estafa", null]))?.code).toBe("54000");
    await report(staying);
    await db.query(`update public.reports set created_at = now() - interval '25 hours'`);
    await report(leaving);
  });

  it("máximo 100 al día en todo el sitio", async () => {
    await db.query(
      `insert into public.reports (store_id, reason) select $1, 'Engaño o estafa' from generate_series(1, 100)`,
      [staying],
    );
    expect((await errorAs(db, ANON, REPORT, [leaving, null, "Engaño o estafa", null]))?.code).toBe("54000");
  });

  it("la limpieza borra los revisados de más de 90 días y conserva los pendientes", async () => {
    await db.query(
      `insert into public.reports (store_id, reason, resolved, created_at) values
         ($1, 'viejo revisado', true, now() - interval '91 days'),
         ($1, 'viejo pendiente', false, now() - interval '91 days'),
         ($1, 'nuevo revisado', true, now() - interval '89 days')`,
      [staying],
    );
    await db.query(
      `insert into private.ai_suggestions (store_id, model, cost_usd, created_at) values
         ($1, 'm', 0.01, now() - interval '91 days'), ($1, 'm', 0.01, now() - interval '89 days')`,
      [staying],
    );
    await as(db, ANON, () => db.query(`select public.cleanup_old_data($1)`, [WORKER]), { commit: true });
    const { rows } = await db.query(`select reason from public.reports order by reason`);
    expect(rows.map((r) => r.reason)).toEqual(["nuevo revisado", "viejo pendiente"]);
    expect(await count(`private.ai_suggestions where store_id = $1`, [staying])).toBe(1);
  });
});

describe("eliminar la propia cuenta", () => {
  it("exige sesión y contraseña escrita hace menos de 10 minutos", async () => {
    expect((await errorAs(db, ANON, `select public.delete_my_account()`))?.code).toBe("42501");
    expect(await deleteAccount(LEAVES)).toBe("28000");
    expect(await deleteAccount(LEAVES, secondsAgo(11 * 60))).toBe("28000");
    expect(await deleteAccount(LEAVES, secondsAgo(5, "otp"))).toBe("28000");
    expect(await count(`auth.users where id = $1`, [LEAVES])).toBe(1);
  });

  it("una cuenta de administración no se puede borrar así", async () => {
    expect(await deleteAccount(BOSS, secondsAgo(5))).toBe("42501");
    expect(await count(`public.profiles where id = $1`, [BOSS])).toBe(1);
  });

  it("borra la cuenta y todo lo de su tienda, y nada de las demás", async () => {
    expect(await deleteAccount(LEAVES, secondsAgo(5))).toBeNull();
    expect(await count(`auth.users where id = $1`, [LEAVES])).toBe(0);
    expect(await count(`public.stores where id = $1`, [leaving])).toBe(0);
    for (const table of ["products", "sales", "events"]) {
      expect(await count(`public.${table} where store_id = $1`, [leaving]), table).toBe(0);
      expect(await count(`public.${table} where store_id = $1`, [staying]), table).toBe(1);
    }
    expect(await count(`auth.users where id = $1`, [STAYS])).toBe(1);
  });

  it("una cuenta registrada en otra app pierde la tienda, pero conserva su acceso allá", async () => {
    expect(await deleteAccount(SHARED, secondsAgo(5))).toBeNull();
    expect(await count(`public.profiles where id = $1`, [SHARED])).toBe(0);
    expect(await count(`public.stores where id = $1`, [pending])).toBe(0);
    expect(await count(`auth.users where id = $1`, [SHARED])).toBe(1);
  });
});
