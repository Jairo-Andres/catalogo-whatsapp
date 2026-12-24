import { createHash } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Client } from "pg";
import { as, cleanUp, errorAs, resetDatabase, type Actor } from "./helpers";

/** Tallas y colores, importación, limpieza y pausa de webhooks. */
let db: Client;
const uid = (n: string) => `00000000-0000-4000-8000-0000000000${n}`;
const A: Actor = { role: "authenticated", uid: uid("a2") };
const B: Actor = { role: "authenticated", uid: uid("b2") };
const ANON: Actor = { role: "anon" };
const WORKER = "otro-secreto-de-prueba-de-32-caracteres";
let storeA = "",
  storeB = "",
  camiseta = "";

const ABC = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
let seq = 0;
const ref = () => `VARA${ABC[Math.floor(++seq / 32)]}${ABC[seq % 32]}`;
type V = { id: string; size: string; color: string; price: string | null; stock: number | null };
const variants = async (product = camiseta) =>
  (
    await db.query(
      `select id, size, color, price, stock from public.product_variants where product_id = $1 order by position`,
      [product],
    )
  ).rows as V[];
const product = async (id = camiseta) =>
  (await db.query(`select stock, status from public.products where id = $1`, [id])).rows[0];
const SAVE = `select public.save_product_variants($1, $2::jsonb)`;
const save = (list: unknown[], actor: Actor = A, id = camiseta) =>
  as(db, actor, () => db.query(SAVE, [id, JSON.stringify(list)]), { commit: true });
const CREATE = `select public.create_order($1, $2, $3::jsonb, $4) as ok`;
const order = async (lines: unknown[]) => {
  const r = ref();
  await as(db, ANON, () => db.query(CREATE, [storeA, r, JSON.stringify(lines), `visitante_v${seq}`]), { commit: true });
  return (await db.query(`select id, total from public.orders where store_id = $1 and reference = $2`, [storeA, r]))
    .rows[0] as { id: string; total: string };
};
const STATUS = `select public.set_order_status($1, $2)`;
const setStatus = (id: string, s: string) => as(db, A, () => db.query(STATUS, [id, s]), { commit: true });

beforeAll(async () => {
  db = await resetDatabase();
  await db.query(
    `insert into auth.users (id, email, raw_user_meta_data) values
       ($1, 'va@example.test', '{"app":"mitiendaw"}'), ($2, 'vb@example.test', '{"app":"mitiendaw"}')`,
    [uid("a2"), uid("b2")],
  );
  const store = async (owner: string, slug: string) =>
    (
      await db.query(
        `insert into public.stores (owner_id, slug, name, whatsapp, status)
         values ($1, $2, 'Ropa', '573001234567', 'activa') returning id`,
        [owner, slug],
      )
    ).rows[0].id as string;
  storeA = await store(uid("a2"), "variantes-a");
  storeB = await store(uid("b2"), "variantes-b");
  camiseta = (
    await db.query(
      `insert into public.products (store_id, name, price, sale_price) values ($1, 'Camiseta', 40000, 30000) returning id`,
      [storeA],
    )
  ).rows[0].id;
  await db.query(`insert into private.worker_config (secret_hash) values ($1)`, [
    createHash("sha256").update(WORKER).digest("hex"),
  ]);
});
afterAll(async () => {
  if (db) await db.query(`delete from private.worker_config`);
  await cleanUp(db);
});

describe("tallas y colores", () => {
  it("el stock del producto es la suma y los ids se conservan al editar", async () => {
    await save([
      { size: "M", color: "Rojo", price: null, stock: 3 },
      { size: "L", color: "Rojo", price: 35000, stock: 2 },
    ]);
    expect((await product()).stock).toBe(5);
    const [m, l] = await variants();
    await save([
      { size: "l", color: "rojo", price: 35000, stock: 4 }, // sin id: se reconoce por talla y color
      { id: m.id, size: "M", color: "Rojo oscuro", price: null, stock: 3 },
    ]);
    const after = await variants();
    expect(after.map((v) => v.id)).toEqual([l.id, m.id]);
    expect((await product()).stock).toBe(7);
    await save([{ size: "M", color: "", price: null, stock: null }]);
    expect((await product()).stock).toBeNull(); // una opción sin control: el total tampoco lo lleva
  });

  it("sin unidades queda agotado y al reponer vuelve a estar disponible", async () => {
    await save([{ size: "M", color: "", price: null, stock: 0 }]);
    expect(await product()).toEqual({ stock: 0, status: "agotado" });
    await save([{ size: "M", color: "", price: null, stock: 2 }]);
    expect(await product()).toEqual({ stock: 2, status: "disponible" });
  });

  it("rechaza repetidas, vacías, más de 30 y productos únicos", async () => {
    const bad = (list: unknown[]) => errorAs(db, A, SAVE, [camiseta, JSON.stringify(list)]);
    expect(
      (
        await bad([
          { size: "M", color: "" },
          { size: " m ", color: "" },
        ])
      )?.message,
    ).toContain("repetidas");
    expect((await bad([{ size: "", color: "" }]))?.code).toBe("23514");
    expect((await bad(Array.from({ length: 31 }, (_, i) => ({ size: `T${i}`, color: "" }))))?.message).toContain(
      "Máximo 30",
    );
    const { rows } = await db.query(
      `insert into public.products (store_id, name, price, is_unique) values ($1, 'Ruana', 1000, true) returning id`,
      [storeA],
    );
    const e = await errorAs(db, A, SAVE, [rows[0].id, JSON.stringify([{ size: "M", color: "" }])]);
    expect(e?.message).toContain("único");
  });

  it("todos leen las de tiendas activas; solo el dueño las cambia, y nunca directo", async () => {
    const read = `select id from public.product_variants where product_id = '${camiseta}'`;
    expect((await as(db, ANON, () => db.query(read))).rows).toHaveLength(1);
    await db.query(`update public.stores set status = 'suspendida' where id = $1`, [storeA]);
    expect((await as(db, ANON, () => db.query(read))).rows).toHaveLength(0);
    await db.query(`update public.stores set status = 'activa' where id = $1`, [storeA]);
    expect((await errorAs(db, B, SAVE, [camiseta, "[]"]))?.code).toBe("P0002");
    expect((await errorAs(db, ANON, SAVE, [camiseta, "[]"]))?.code).toBe("42501");
    for (const actor of [A, B, ANON]) {
      expect((await errorAs(db, actor, `update public.product_variants set stock = 99`))?.code).toBe("42501");
      expect((await errorAs(db, actor, `select private.write_variants('${camiseta}', '[]')`))?.code).toBe("42501");
    }
  });
});

describe("pedidos con variantes", () => {
  let m: V, l: V;
  beforeAll(async () => {
    await save([
      { size: "M", color: "", price: null, stock: 3 },
      { size: "L", color: "", price: 35000, stock: 1 },
    ]);
    [m, l] = await variants();
  });

  it("usa el precio de cada variante y descuenta su stock; cancelar lo devuelve", async () => {
    const o = await order([
      { product_id: camiseta, variant_id: m.id, quantity: 2 },
      { product_id: camiseta, variant_id: l.id, quantity: 1 },
    ]);
    expect(o.total).toBe("95000"); // 2 x 30.000 (oferta) + 35.000 (precio propio)
    await setStatus(o.id, "confirmado");
    expect((await variants()).map((v) => v.stock)).toEqual([1, 0]);
    expect(await product()).toEqual({ stock: 1, status: "disponible" });
    const sales = (
      await db.query(`select product_name from public.sales where order_id = $1 order by unit_price`, [o.id])
    ).rows;
    expect(sales.map((s) => s.product_name)).toEqual(["Camiseta (M)", "Camiseta (L)"]);
    await setStatus(o.id, "cancelado");
    expect((await variants()).map((v) => v.stock)).toEqual([3, 1]);
    expect((await product()).stock).toBe(4);
  });

  it("vender la última unidad agota el producto y cancelar lo reabre", async () => {
    const o = await order([
      { product_id: camiseta, variant_id: m.id, quantity: 3 },
      { product_id: camiseta, variant_id: l.id, quantity: 1 },
    ]);
    await setStatus(o.id, "confirmado");
    expect(await product()).toEqual({ stock: 0, status: "agotado" });
    await setStatus(o.id, "cancelado");
    expect(await product()).toEqual({ stock: 4, status: "disponible" });
  });

  it("no confirma si esa talla no alcanza, aunque el producto tenga más", async () => {
    const o = await order([{ product_id: camiseta, variant_id: l.id, quantity: 2 }]);
    expect((await errorAs(db, A, STATUS, [o.id, "confirmado"]))?.message).toContain('"Camiseta (L)": quedan 1');
  });

  it("exige una variante del mismo producto", async () => {
    const other = (
      await db.query(`insert into public.products (store_id, name, price) values ($1, 'Gorra', 1000) returning id`, [
        storeA,
      ])
    ).rows[0].id;
    for (const line of [
      { product_id: camiseta, quantity: 1 },
      { product_id: other, variant_id: m.id, quantity: 1 },
    ]) {
      const e = await errorAs(db, ANON, CREATE, [storeA, ref(), JSON.stringify([line]), "visitante_mal"]);
      expect(e?.code).toBe("22023");
    }
    const twice = [m, m].map((v) => ({ product_id: camiseta, variant_id: v.id, quantity: 1 }));
    expect((await errorAs(db, ANON, CREATE, [storeA, ref(), JSON.stringify(twice), "visitante_mal"]))?.code).toBe(
      "22023",
    );
  });

  it("si el vendedor quita la talla después del pedido, no se confirma a ciegas", async () => {
    await save([
      { size: "M", color: "", price: null, stock: 3 },
      { size: "L", color: "", price: 35000, stock: 1 },
      { size: "XL", color: "", price: null, stock: 1 },
    ]);
    const xl = (await variants())[2];
    const o = await order([{ product_id: camiseta, variant_id: xl.id, quantity: 1 }]);
    await save([
      { size: "M", color: "", price: null, stock: 3 },
      { size: "L", color: "", price: 35000, stock: 1 },
    ]);
    expect((await errorAs(db, A, STATUS, [o.id, "confirmado"]))?.message).toContain("ya no existe");
    await setStatus(o.id, "cancelado");
  });

  it("marcar vendido pide la variante y descuenta la correcta", async () => {
    const sold = `select public.mark_product_sold($1, $2, $3)`;
    expect((await errorAs(db, A, sold, [camiseta, 1, null]))?.message).toContain("Elige la talla");
    expect((await errorAs(db, A, sold, [camiseta, 2, l.id]))?.message).toContain("supera el stock");
    expect((await errorAs(db, B, sold, [camiseta, 1, l.id]))?.code).toBe("42501");
    await as(db, A, () => db.query(sold, [camiseta, 1, m.id]), { commit: true });
    expect((await variants()).map((v) => v.stock)).toEqual([2, 1]);
  });

  it("la API lista y actualiza variantes", async () => {
    const key = (
      await as(
        db,
        A,
        () => db.query(`select public.create_api_key('Var', array['productos:leer','productos:escribir']) as k`),
        { commit: true },
      )
    ).rows[0].k;
    const upd = `select public.api_update_product($1, $2, $3::jsonb) as r`;
    expect((await errorAs(db, ANON, upd, [key, camiseta, '{"stock": 5}']))?.code).toBe("22023");
    expect((await errorAs(db, ANON, upd, [key, camiseta, `{"variantes":[{"id":"${uid("ff")}"}]}`]))?.code).toBe(
      "P0002",
    );
    const patch = JSON.stringify({ variantes: [{ id: l.id, stock: 9 }] });
    const r = (await as(db, ANON, () => db.query(upd, [key, camiseta, patch]), { commit: true })).rows[0].r;
    expect(r).toMatchObject({ stock: 11, variantes: [{ stock: 2 }, { talla: "L", stock: 9, precio: 35000 }] });
  });
});

describe("importar", () => {
  const IMPORT = `select public.import_products($1::jsonb) as r`;
  const run = async (items: unknown[], actor: Actor = A) =>
    (await as(db, actor, () => db.query(IMPORT, [JSON.stringify(items)]), { commit: true })).rows[0].r as {
      external_id: string;
      id?: string;
      created?: boolean;
      error?: string;
    }[];
  const count = async (s: string) =>
    (await db.query(`select count(*)::int as n from public.products where store_id = $1`, [s])).rows[0].n;
  const file = [
    { external_id: "sku-1", name: "Buzo", description: "Gris", price: 80000, sale_price: 60000, stock: 4 },
    {
      external_id: "sku-2",
      name: "Jean",
      price: 90000,
      sale_price: null,
      variants: [
        { size: "30", color: "", price: null, stock: 1 },
        { size: "32", color: "", price: null, stock: 2 },
      ],
    },
  ];

  it("el mismo archivo dos veces no duplica nada", async () => {
    const before = await count(storeA);
    const first = await run(file);
    expect(first.map((r) => r.created)).toEqual([true, true]);
    const second = await run(file);
    expect(second.map((r) => r.created)).toEqual([false, false]);
    expect(second.map((r) => r.id)).toEqual(first.map((r) => r.id));
    expect(await count(storeA)).toBe(before + 2);
    expect(await variants(first[1].id)).toHaveLength(2);
    expect((await product(first[1].id)).stock).toBe(3);
  });

  it("actualiza solo lo que trae el archivo", async () => {
    const [r] = await run([{ external_id: "sku-1", name: "Buzo nuevo", price: 85000, sale_price: null }]);
    const row = (
      await db.query(`select name, description, price, sale_price, stock from public.products where id = $1`, [r.id])
    ).rows[0];
    expect(row).toEqual({ name: "Buzo nuevo", description: "Gris", price: "85000", sale_price: null, stock: 4 });
  });

  it("una fila mala no detiene las demás", async () => {
    const r = await run([
      { external_id: "mala", name: "X", price: 1000 },
      { external_id: "buena", name: "Medias", price: 1000 },
    ]);
    expect(r[0].error).toContain("reglas");
    expect(r[1].created).toBe(true);
  });

  it("cada tienda tiene sus propios códigos y nadie importa sin tienda", async () => {
    const before = await count(storeA);
    expect((await run([file[0]], B))[0].created).toBe(true);
    expect(await count(storeA)).toBe(before);
    expect((await errorAs(db, ANON, IMPORT, [JSON.stringify(file)]))?.code).toBe("42501");
  });

  it("respeta el límite de 60 productos", async () => {
    const many = Array.from({ length: 60 }, (_, i) => ({ external_id: `lote-${i}`, name: `Lote ${i}`, price: 1000 }));
    const r = await run(many, B);
    expect(await count(storeB)).toBe(60);
    expect(r.filter((x) => x.error?.includes("límite de 60"))).toHaveLength(1);
  });
});

describe("limpieza y pausa de webhooks", () => {
  it("borra visitas y pedidos cerrados viejos, y conserva las ventas", async () => {
    const [m] = await variants();
    const closed = await order([{ product_id: camiseta, variant_id: m.id, quantity: 1 }]);
    const open = await order([{ product_id: camiseta, variant_id: m.id, quantity: 1 }]);
    await setStatus(closed.id, "confirmado");
    await setStatus(closed.id, "entregado");
    await db.query(`alter table public.orders disable trigger orders_updated_at`);
    await db.query(`update public.orders set updated_at = now() - interval '13 months' where id in ($1, $2)`, [
      closed.id,
      open.id,
    ]);
    await db.query(`alter table public.orders enable trigger orders_updated_at`);
    await db.query(
      `insert into public.events (store_id, type, visitor_id, created_at) values
         ($1, 'visita_tienda', 'visita_vieja', now() - interval '91 days'),
         ($1, 'visita_tienda', 'visita_nueva', now() - interval '89 days')`,
      [storeA],
    );
    const salesBefore = (await db.query(`select count(*)::int as n from public.sales`)).rows[0].n;

    const clean = `select public.cleanup_old_data($1) as r`;
    expect((await errorAs(db, ANON, clean, ["x".repeat(40)]))?.code).toBe("42501");
    const { rows } = await as(db, ANON, () => db.query(clean, [WORKER]), { commit: true });
    expect(rows[0].r).toEqual({ visitas: 1, pedidos: 1, pendiente: false });

    const left = (await db.query(`select id from public.orders where id in ($1, $2)`, [closed.id, open.id])).rows;
    expect(left).toEqual([{ id: open.id }]);
    const ev = (await db.query(`select visitor_id from public.events where visitor_id like 'visita_%'`)).rows;
    expect(ev).toEqual([{ visitor_id: "visita_nueva" }]);
    expect((await db.query(`select count(*)::int as n from public.sales`)).rows[0].n).toBe(salesBefore);
  });

  it("5 envíos fallidos seguidos pausan el webhook; un éxito reinicia la cuenta; activar también", async () => {
    const id = (
      await as(
        db,
        A,
        () => db.query(`select public.create_webhook('https://ejemplo.test/x', array['stock.bajo']) as w`),
        { commit: true },
      )
    ).rows[0].w.id;
    const finish = async (ok: boolean, type = "stock.bajo") => {
      const d = (
        await db.query(
          `insert into public.webhook_deliveries (endpoint_id, store_id, event_type, payload, status, attempts)
           values ($1, $2, $3, '{}', 'enviando', 6) returning id`,
          [id, storeA, type],
        )
      ).rows[0].id;
      await as(db, ANON, () => db.query(`select public.finish_webhook_delivery($1, $2, $3)`, [WORKER, d, ok]), {
        commit: true,
      });
    };
    const hook = async () =>
      (
        await db.query(
          `select active, failures, paused_at is not null as paused from public.webhook_endpoints where id = $1`,
          [id],
        )
      ).rows[0];
    for (let i = 0; i < 4; i++) await finish(false);
    await finish(false, "prueba"); // las pruebas no cuentan
    expect(await hook()).toEqual({ active: true, failures: 4, paused: false });
    await finish(true);
    expect((await hook()).failures).toBe(0);
    for (let i = 0; i < 5; i++) await finish(false);
    expect(await hook()).toEqual({ active: false, failures: 5, paused: true });
    await as(db, A, () => db.query(`update public.webhook_endpoints set active = true where id = $1`, [id]), {
      commit: true,
    });
    expect(await hook()).toEqual({ active: true, failures: 0, paused: false });
  });
});
