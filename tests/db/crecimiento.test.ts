import { createHash } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Client } from "pg";
import { as, cleanUp, errorAs, resetDatabase, type Actor } from "./helpers";

/** Cupones, categorías, horario, origen y pagos con Wompi. */
let db: Client;
const uid = (n: string) => `00000000-0000-4000-8000-0000000000${n}`;
const OWNER: Actor = { role: "authenticated", uid: uid("a4") };
const OTHER: Actor = { role: "authenticated", uid: uid("b4") };
const ANON: Actor = { role: "anon" };
const WORKER = "secreto-de-crecimiento-de-32-caracteres";
const store = { a: "", b: "" };
let torta = "",
  jugo = "",
  ajeno = "";

const run = (actor: Actor, sql: string, params: unknown[] = []) =>
  as(db, actor, () => db.query(sql, params), { commit: true });
const ABC = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
let seq = 0;
const nextRef = () => `CRCM${ABC[Math.floor(++seq / 32)]}${ABC[seq % 32]}`;
const CREATE = `select public.create_order(p_store_id => $1, p_reference => $2, p_items => $3::jsonb,
  p_visitor_id => $4, p_source => $5, p_coupon => $6) as ok`;
const args = (ref: string, coupon: string | null, quantity = 2, source = "directo") => [
  store.a,
  ref,
  JSON.stringify([{ product_id: torta, quantity }]),
  `visitante_c${seq}`,
  source,
  coupon,
];
const order = async (coupon: string | null = null, quantity = 2, source = "directo") => {
  const ref = nextRef();
  await run(ANON, CREATE, args(ref, coupon, quantity, source));
  return (await db.query(`select * from public.orders where store_id = $1 and reference = $2`, [store.a, ref])).rows[0];
};
const setStatus = (id: string, status: string) =>
  run(OWNER, `select public.set_order_status($1, $2::public.order_status)`, [id, status]);

beforeAll(async () => {
  db = await resetDatabase();
  await db.query(
    `insert into auth.users (id, email, raw_user_meta_data) values
       ($1, 'ca@example.test', '{"app":"mitiendaw"}'), ($2, 'cb@example.test', '{"app":"mitiendaw"}')`,
    [uid("a4"), uid("b4")],
  );
  const newStore = async (owner: string, slug: string) =>
    (
      await db.query(
        `insert into public.stores (owner_id, slug, name, whatsapp, status)
         values ($1, $2, 'Crece', '573001234567', 'activa') returning id`,
        [uid(owner), slug],
      )
    ).rows[0].id as string;
  store.a = await newStore("a4", "crece-a");
  store.b = await newStore("b4", "crece-b");
  const newProduct = async (s: string, name: string, price: number) =>
    (
      await db.query(`insert into public.products (store_id, name, price) values ($1, $2, $3) returning id`, [
        s,
        name,
        price,
      ])
    ).rows[0].id as string;
  torta = await newProduct(store.a, "Torta", 24000);
  jugo = await newProduct(store.a, "Jugo", 999);
  ajeno = await newProduct(store.b, "Ajeno", 1000);
  await db.query(
    `insert into private.worker_config (secret_hash) values ($1)
     on conflict (id) do update set secret_hash = excluded.secret_hash`,
    [createHash("sha256").update(WORKER).digest("hex")],
  );
});
afterAll(() => cleanUp(db));

describe("cupones", () => {
  const ADD = `insert into public.coupons (store_id, code, percent, min_total, expires_on) values ($1, $2, $3, $4, $5)`;
  const check = async (code: string) =>
    (await as(db, ANON, () => db.query(`select public.check_coupon($1, $2) as c`, [store.a, code]))).rows[0].c;
  const has = async () =>
    (
      await as(db, ANON, () =>
        db.query(`select public.has_coupons(s) as h from public.stores s where id = $1`, [store.a]),
      )
    ).rows[0].h;

  it("solo el dueño los crea y el público no puede listarlos", async () => {
    expect(await has()).toBe(false);
    await run(OWNER, ADD, [store.a, "DIEZ", 10, 0, null]);
    await run(OWNER, ADD, [store.a, "GRANDE", 20, 100000, null]);
    await run(OWNER, ADD, [store.a, "VENCIDO", 20, 0, "2020-01-01"]);
    expect((await errorAs(db, OTHER, ADD, [store.a, "ROBO", 90, 0, null]))?.code).toBe("42501");
    expect((await errorAs(db, OWNER, ADD, [store.a, "DIEZ", 5, 0, null]))?.code).toBe("23505");
    expect((await errorAs(db, OWNER, ADD, [store.a, "TODO", 100, 0, null]))?.code).toBe("23514");
    expect((await errorAs(db, ANON, `select * from public.coupons`))?.code).toBe("42501");
    expect((await as(db, OTHER, () => db.query(`select * from public.coupons`))).rows).toEqual([]);
    expect(await has()).toBe(true);
  });
  it("se consulta por código, sin importar mayúsculas", async () => {
    expect(await check(" diez ")).toEqual({ codigo: "DIEZ", porcentaje: 10, minimo: 0 });
    expect(await check("VENCIDO")).toBeNull();
    expect(await check("NOEXISTE")).toBeNull();
  });
  it("el descuento queda en los precios y las ventas cuadran", async () => {
    const o = await order("DIEZ");
    expect([o.coupon_code, Number(o.discount), Number(o.total)]).toEqual(["DIEZ", 4800, 43200]);
    await setStatus(o.id, "confirmado");
    const { rows } = await db.query(`select sum(quantity * unit_price) as t from public.sales where order_id = $1`, [
      o.id,
    ]);
    expect(Number(rows[0].t)).toBe(43200);
  });
  it("redondea a pesos como el navegador", async () => {
    const ref = nextRef();
    const a = args(ref, "DIEZ");
    a[2] = JSON.stringify([{ product_id: jugo, quantity: 3 }]);
    await run(ANON, CREATE, a);
    const { rows } = await db.query(`select total, discount from public.orders where reference = $1`, [ref]);
    expect([Number(rows[0].total), Number(rows[0].discount)]).toEqual([2697, 300]); // 999 → 899
  });
  it("rechaza uno vencido, inventado, pausado o por debajo del mínimo", async () => {
    for (const c of ["VENCIDO", "NOEXISTE", "GRANDE"]) {
      expect((await errorAs(db, ANON, CREATE, args(nextRef(), c)))?.code).toBe("22023");
    }
    await run(OWNER, `update public.coupons set active = false where code = 'DIEZ'`);
    expect((await errorAs(db, ANON, CREATE, args(nextRef(), "DIEZ")))?.code).toBe("22023");
  });
});

describe("categorías", () => {
  const set = (items: unknown, actor: Actor = OWNER) =>
    run(actor, `select public.set_product_categories($1::jsonb)`, [JSON.stringify(items)]);
  const names = async () =>
    (
      await db.query(`select name from public.product_categories where store_id = $1 order by name`, [store.a])
    ).rows.map((r) => r.name);
  const of = async (id: string) =>
    (
      await db.query(
        `select c.name from public.products p left join public.product_categories c on c.id = p.category_id where p.id = $1`,
        [id],
      )
    ).rows[0].name;

  it("se crean al usarlas, sin repetir por mayúsculas, y se borran al quedar vacías", async () => {
    await set([
      { id: torta, category: " Postres " },
      { id: jugo, category: "postres" },
    ]);
    expect(await names()).toEqual(["Postres"]);
    await set([{ id: jugo, category: "Bebidas" }]);
    expect(await names()).toEqual(["Bebidas", "Postres"]);
    await set([{ id: jugo, category: null }]);
    expect(await names()).toEqual(["Postres"]);
    expect([await of(torta), await of(jugo)]).toEqual(["Postres", null]);
  });
  it("no toca productos ajenos ni acepta una categoría de otra tienda", async () => {
    await set([{ id: torta, category: "Intruso" }], OTHER);
    expect(await of(torta)).toBe("Postres");
    const { rows } = await db.query(`select id from public.product_categories where store_id = $1`, [store.a]);
    const e = await errorAs(db, OTHER, `update public.products set category_id = $1 where id = $2`, [
      rows[0].id,
      ajeno,
    ]);
    expect(e?.code).toBe("23503");
    expect((await errorAs(db, ANON, `select public.set_product_categories('[]')`))?.code).toBe("42501");
  });
  it("borrar la categoría deja el producto", async () => {
    await run(OWNER, `delete from public.product_categories where store_id = $1`, [store.a]);
    expect(await of(torta)).toBeNull();
  });
});

describe("horario", () => {
  const save = (v: unknown) =>
    errorAs(db, OWNER, `update public.stores set schedule = $2::jsonb where id = $1`, [store.a, JSON.stringify(v)]);
  it("acepta días abiertos y cierres de madrugada", async () => {
    expect(await save({ "1": ["08:00", "18:00"], "5": ["18:00", "02:00"] })).toBeNull();
  });
  it.each([
    [[]],
    [{ "8": ["08:00", "18:00"] }],
    [{ "1": ["8:00", "18:00"] }],
    [{ "1": ["08:00"] }],
    [{ "1": ["08:00", "08:00"] }],
    [{ "1": "08:00" }],
    [{ "1": [8, 18] }],
  ])("rechaza %j", async (v) => {
    expect((await save(v))?.code).toBe("23514");
  });
});

describe("origen", () => {
  it("cuenta visitas y pedidos por origen, solo de la tienda propia", async () => {
    await order(null, 1, "qr");
    const sql = `select * from public.stats_by_source($1, 30)`;
    const { rows } = await as(db, OWNER, () => db.query(sql, [store.a]));
    expect(rows.map((r) => [r.source, Number(r.visitors), Number(r.orders)])).toContainEqual(["qr", 0, 1]);
    expect((await as(db, OTHER, () => db.query(sql, [store.a]))).rows).toEqual([]);
    expect((await errorAs(db, ANON, sql, [store.a]))?.code).toBe("42501");
  });
});

describe("pagos con Wompi", () => {
  const ENC = "v1." + "x".repeat(60);
  const LINK = `select public.register_payment_link($1, $2, $3, true, now() + interval '1 day')`;
  const event = async (link: string, tx: string, o: Partial<Record<string, unknown>> = {}) => {
    const e = { store: store.a, status: "APPROVED", cents: 4800000, currency: "COP", live: true, ...o };
    const { rows } = await run(ANON, `select public.confirm_payment($1, $2, $3, $4, $5, $6, $7, $8) as r`, [
      WORKER,
      e.store,
      link,
      tx,
      e.status,
      e.cents,
      e.currency,
      e.live,
    ]);
    return rows[0].r as string;
  };
  const read = async (id: string) =>
    (
      await db.query(
        `select o.status as pedido, p.status as pago, p.review from public.orders o
         join public.payments p on p.order_id = o.id where o.id = $1 order by p.created_at, p.link_id`,
        [id],
      )
    ).rows;
  /** Pedido confirmado de 48000 con su link. */
  const charged = async (link: string) => {
    await db.query(`update public.orders set created_at = now() - interval '1 hour' where store_id = $1`, [store.a]);
    const o = await order();
    await setStatus(o.id, "confirmado");
    await run(OWNER, LINK, [o.id, link, 48000]);
    return o.id as string;
  };

  it("las llaves solo salen con el secreto del servidor", async () => {
    await run(OWNER, `select public.save_payment_account('pub_prod_abcdefgh12', $1, $1)`, [ENC]);
    const mine = await as(db, OWNER, () => db.query(`select public.my_payment_account() as a`));
    expect(mine.rows[0].a).toEqual({ public_key: "pub_prod_abcdefgh12", live: true });
    expect((await as(db, OTHER, () => db.query(`select public.my_payment_account() as a`))).rows[0].a).toBeNull();
    for (const actor of [ANON, OWNER]) {
      expect((await errorAs(db, actor, `select * from private.payment_accounts`))?.code).toBe("42501");
      expect(
        (await errorAs(db, actor, `select * from public.payment_account($1, $2)`, ["x".repeat(40), store.a]))?.code,
      ).toBe("42501");
      expect(
        (
          await errorAs(
            db,
            actor,
            `select public.confirm_payment($1, $2, 'x', 't', 'APPROVED', 1::bigint, 'COP', true)`,
            ["x".repeat(40), store.a],
          )
        )?.code,
      ).toBe("42501");
    }
    const { rows } = await as(db, ANON, () =>
      db.query(`select * from public.payment_account($1, $2)`, [WORKER, store.a]),
    );
    expect(rows[0].private_key_enc).toBe(ENC);
  });
  it("solo se cobra un pedido propio y confirmado, y nadie escribe pagos a mano", async () => {
    const o = await order();
    expect((await errorAs(db, OWNER, LINK, [o.id, "nuevo1", 48000]))?.code).toBe("22023");
    await setStatus(o.id, "confirmado");
    expect((await errorAs(db, OTHER, LINK, [o.id, "ajeno1", 48000]))?.code).toBe("22023");
    expect((await errorAs(db, OWNER, `update public.payments set status = 'aprobado'`))?.code).toBe("42501");
    expect((await errorAs(db, ANON, `select * from public.payments`))?.code).toBe("42501");
  });
  it("un pago aprobado marca el pedido una sola vez", async () => {
    const id = await charged("link_ok");
    expect(await event("link_ok", "t0", { status: "DECLINED" })).toBe("ignorado");
    expect(await event("link_ok", "t1")).toBe("aprobado");
    expect(await event("link_ok", "t1")).toBe("repetido");
    expect(await read(id)).toEqual([{ pedido: "pagado", pago: "aprobado", review: null }]);
    expect((await as(db, OTHER, () => db.query(`select * from public.payments`))).rows).toEqual([]);
  });
  it.each([
    ["valor menor", { cents: 100 }],
    ["otra moneda", { currency: "USD" }],
    ["ambiente de pruebas", { live: false }],
  ])("con %s no marca el pedido y pide revisar", async (_n, o) => {
    const link = `link_mal_${seq}`;
    const id = await charged(link);
    expect(await event(link, "t2", o)).toBe("revisar");
    expect(await read(id)).toEqual([{ pedido: "confirmado", pago: "pendiente", review: "valor" }]);
  });
  it("un link de otra tienda es desconocido", async () => {
    await charged("link_mio");
    expect(await event("link_mio", "t3", { store: store.b })).toBe("desconocido");
    expect(await event("link_que_no_existe", "t3")).toBe("desconocido");
  });
  it("pagar un pedido cancelado no lo revive", async () => {
    const id = await charged("link_canc");
    await setStatus(id, "cancelado");
    expect(await event("link_canc", "t4")).toBe("revisar");
    expect(await read(id)).toEqual([{ pedido: "cancelado", pago: "aprobado", review: "pedido" }]);
  });
  it("dos links pagados: el segundo pide devolverlo", async () => {
    const id = await charged("link_dos_a");
    await run(OWNER, LINK, [id, "link_dos_b", 48000]);
    expect(await event("link_dos_a", "t5")).toBe("aprobado");
    expect(await event("link_dos_b", "t6")).toBe("revisar");
    expect((await read(id)).map((r) => r.review)).toEqual([null, "doble"]);
  });
  it("si ya iba enviado, registra el pago sin devolver el estado", async () => {
    const id = await charged("link_env");
    await setStatus(id, "enviado");
    expect(await event("link_env", "t7")).toBe("aprobado");
    expect(await read(id)).toEqual([{ pedido: "enviado", pago: "aprobado", review: null }]);
  });
  it("una anulación avisa, y un aprobado atrasado no la deshace", async () => {
    const id = await charged("link_void");
    await event("link_void", "t8");
    expect(await event("link_void", "t8", { status: "VOIDED" })).toBe("anulado");
    expect(await event("link_void", "t8")).toBe("repetido");
    expect(await read(id)).toEqual([{ pedido: "pagado", pago: "anulado", review: "anulado" }]);
  });
});
