import { createHash } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Client } from "pg";
import { as, cleanUp, errorAs, resetDatabase, type Actor } from "./helpers";

/** Sugerencias con foto: quién las pide, cuántas, cuánto pueden costar y cómo se miden. */
let db: Client;
const uid = (n: string) => `00000000-0000-4000-8000-0000000000${n}`;
const OWNER: Actor = { role: "authenticated", uid: uid("a4") };
const OTHER: Actor = { role: "authenticated", uid: uid("b4") };
const ADMIN: Actor = { role: "authenticated", uid: uid("c4") };
const ANON: Actor = { role: "anon" };
const WORKER = "secreto-de-sugerencias-de-32-caracteres";
const START = `select public.start_ai_suggestion($1, 'claude-opus-5-6', $2, $3) as id`;
let store = "";
let otherStore = "";

const start = async (actor: Actor = OWNER, reserve = 0.07, budget = 1000) =>
  (await as(db, actor, () => db.query(START, [WORKER, reserve, budget]), { commit: true })).rows[0].id as string;
const finish = (id: string, status: string, suggestion: unknown, cost: number, actor: Actor = OWNER) =>
  as(
    db,
    actor,
    () =>
      db.query(`select public.finish_ai_suggestion($1, $2, $3, $4::jsonb, 1500, 120, $5)`, [
        WORKER,
        id,
        status,
        suggestion ? JSON.stringify(suggestion) : null,
        cost,
      ]),
    { commit: true },
  );
const rate = (id: string, product: string, actor: Actor = OWNER) =>
  as(db, actor, () => db.query(`select public.rate_ai_suggestion($1, $2)`, [id, product]), { commit: true });
const row = async (id: string) =>
  (await db.query(`select *, cost_usd::float as cost from private.ai_suggestions where id = $1`, [id])).rows[0];
const product = async (name: string, description: string | null) =>
  (
    await db.query(
      `insert into public.products (store_id, name, description, price) values ($1, $2, $3, 1000) returning id`,
      [store, name, description],
    )
  ).rows[0].id as string;
const clear = () => db.query(`delete from private.ai_suggestions`);

beforeAll(async () => {
  db = await resetDatabase();
  await db.query(
    `insert into auth.users (id, email, raw_user_meta_data) values
       ($1, 'sa@example.test', '{"app":"mitiendaw"}'), ($2, 'sb@example.test', '{"app":"mitiendaw"}'),
       ($3, 'sc@example.test', '{"app":"mitiendaw"}')`,
    [uid("a4"), uid("b4"), uid("c4")],
  );
  await db.query(`update public.profiles set role = 'admin' where id = $1`, [uid("c4")]);
  const add = async (owner: string, slug: string) =>
    (
      await db.query(
        `insert into public.stores (owner_id, slug, name, whatsapp, status)
         values ($1, $2, 'Sugerencias', '573001234567', 'activa') returning id`,
        [owner, slug],
      )
    ).rows[0].id as string;
  store = await add(uid("a4"), "sugerencias-a");
  otherStore = await add(uid("b4"), "sugerencias-b");
  await db.query(
    `insert into private.worker_config (secret_hash) values ($1)
     on conflict (id) do update set secret_hash = excluded.secret_hash`,
    [createHash("sha256").update(WORKER).digest("hex")],
  );
});
afterAll(() => cleanUp(db));

describe("quién puede pedirlas", () => {
  it("hace falta la sesión del vendedor y también el secreto del servidor", async () => {
    expect((await errorAs(db, OWNER, START, ["otro-secreto-cualquiera-de-32-caracteres", 0.07, 5]))?.code).toBe(
      "42501",
    );
    expect((await errorAs(db, ANON, START, [WORKER, 0.07, 5]))?.code).toBe("42501");
    expect((await errorAs(db, ADMIN, START, [WORKER, 0.07, 5]))?.code).toBe("42501"); // sin tienda
    expect((await db.query(`select count(*)::int as n from private.ai_suggestions`)).rows[0].n).toBe(0);
  });

  it("nadie lee la tabla desde el navegador, ni siquiera lo suyo", async () => {
    for (const actor of [OWNER, ADMIN, ANON]) {
      expect((await errorAs(db, actor, `select * from private.ai_suggestions`))?.code).toBe("42501");
    }
  });

  it("una tienda suspendida no gasta", async () => {
    await db.query(`update public.stores set status = 'suspendida' where id = $1`, [otherStore]);
    expect((await errorAs(db, OTHER, START, [WORKER, 0.07, 5]))?.code).toBe("42501");
    await db.query(`update public.stores set status = 'activa' where id = $1`, [otherStore]);
  });
});

describe("cuántas y cuánto", () => {
  it("20 al día por tienda; otra tienda no se ve afectada", async () => {
    await clear();
    for (let i = 0; i < 20; i++) await start();
    expect((await errorAs(db, OWNER, START, [WORKER, 0.07, 1000]))?.code).toBe("54000");
    expect(await start(OTHER)).toBeTruthy();
    await db.query(`update private.ai_suggestions set created_at = now() - interval '25 hours'`);
    expect(await start()).toBeTruthy();
  });

  it("el tope de dinero del mes cuenta lo apartado y lo gastado, entre todas las tiendas", async () => {
    await clear();
    const id = await start(OWNER, 0.07, 0.1);
    expect((await errorAs(db, OTHER, START, [WORKER, 0.07, 0.1]))?.code).toBe("MT001"); // aún apartado
    await finish(id, "lista", { nombre: "Torta" }, 0.01);
    expect(await start(OTHER, 0.07, 0.1)).toBeTruthy(); // costó menos de lo apartado
    expect((await errorAs(db, OTHER, START, [WORKER, 0.07, 0]))?.code).toBe("MT001"); // tope 0 = apagado
    expect((await errorAs(db, OTHER, START, [WORKER, 0, 5]))?.code).toBe("22023");
  });

  it("una sugerencia terminada no se vuelve a escribir", async () => {
    const id = await start();
    await finish(id, "fallida", null, 0);
    await finish(id, "lista", { nombre: "Otra" }, 9);
    expect(await row(id)).toMatchObject({ status: "fallida", suggestion: null, cost: 0 });
  });

  it("borra las de más de 90 días", async () => {
    const id = await start();
    await db.query(`update private.ai_suggestions set created_at = now() - interval '91 days' where id = $1`, [id]);
    await start();
    expect(await row(id)).toBeUndefined();
  });
});

describe("cuánto acierta", () => {
  const suggestion = { nombre: "Torta de chocolate", descripcion: "Torta redonda.", categoria: "" };

  it("anota qué se publicó sin cambios, solo la primera vez", async () => {
    await clear();
    const id = await start();
    await finish(id, "lista", suggestion, 0.01);
    const p = await product("Torta de chocolate", "La escribí yo.");
    await rate(id, p);
    const expected = { kept_name: true, kept_description: false, kept_category: true };
    expect(await row(id)).toMatchObject(expected);
    await db.query(`update public.products set name = 'Otro nombre' where id = $1`, [p]);
    await rate(id, p);
    expect(await row(id)).toMatchObject(expected);
  });

  it("otro vendedor no puede calificar una sugerencia ajena", async () => {
    const id = await start();
    await finish(id, "lista", suggestion, 0.01);
    await rate(id, await product("Torta de chocolate", null), OTHER);
    expect((await row(id)).kept_name).toBeNull();
  });

  it("solo el administrador ve los totales", async () => {
    const usage = `select public.admin_ai_usage() as u`;
    expect((await errorAs(db, OWNER, usage))?.code).toBe("42501");
    const { rows } = await as(db, ADMIN, () => db.query(usage));
    expect(rows[0].u).toEqual({
      pedidas: 2,
      fallidas: 0,
      costo_usd: 0.02,
      guardadas: 1,
      nombre_igual: 1,
      descripcion_igual: 0,
      categoria_igual: 1,
    });
  });
});
