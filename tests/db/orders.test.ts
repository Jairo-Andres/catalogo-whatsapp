import { createHash } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Client } from "pg";
import { as, cleanUp, errorAs, resetDatabase, type Actor } from "./helpers";

/** Pedidos, webhooks y API por tienda: lógica de negocio y aislamiento entre vendedores. */
let db: Client;
const A: Actor = { role: "authenticated", uid: "00000000-0000-4000-8000-0000000000a1" };
const B: Actor = { role: "authenticated", uid: "00000000-0000-4000-8000-0000000000b1" };
const ANON: Actor = { role: "anon" };
const WORKER = "secreto-de-prueba-de-32-caracteres-o-mas";
let storeA = "",
  storeB = "",
  torta = "",
  ruana = "",
  libre = "",
  ajeno = "";
let seq = 0;
const ref = () => {
  const abc = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  seq++;
  return `PRUE${abc[Math.floor(seq / 32)]}${abc[seq % 32]}`;
};

type Line = { product_id: string; quantity: number };
const CREATE = `select public.create_order($1, $2, $3::jsonb, $4, $5, $6) as ok`;
let visitor = 0;
async function order(lines: Line[], reference = ref()) {
  const { rows } = await as(
    db,
    ANON,
    () =>
      db.query(CREATE, [storeA, reference, JSON.stringify(lines), `visitante_${++visitor}`, "domicilio", "instagram"]),
    { commit: true },
  );
  const o = (await db.query(`select * from public.orders where store_id = $1 and reference = $2`, [storeA, reference]))
    .rows[0];
  return { created: rows[0].ok as boolean, ...o } as {
    created: boolean;
    id: string;
    reference: string;
    total: string;
    status: string;
    source: string;
  };
}
const setStatus = (id: string, status: string, actor: Actor = A) =>
  as(db, actor, () => db.query(`select public.set_order_status($1, $2)`, [id, status]), { commit: true });
const product = async (id: string) =>
  (await db.query(`select stock, status from public.products where id = $1`, [id])).rows[0];
const salesOf = async (orderId: string) =>
  (await db.query(`select quantity, unit_price from public.sales where order_id = $1`, [orderId])).rows;
const claim = async () =>
  (
    await as(db, ANON, () => db.query(`select * from public.claim_webhook_deliveries($1, 50)`, [WORKER]), {
      commit: true,
    })
  ).rows as { id: string; url: string; secret: string; event_type: string; payload: Record<string, never> }[];

beforeAll(async () => {
  db = await resetDatabase();
  await db.query(
    `insert into auth.users (id, email, raw_user_meta_data) values
       ($1, 'pa@example.test', '{"app":"mitiendaw"}'), ($2, 'pb@example.test', '{"app":"mitiendaw"}')`,
    [(A as { uid: string }).uid, (B as { uid: string }).uid],
  );
  const store = async (uid: string, slug: string) =>
    (
      await db.query(
        `insert into public.stores (owner_id, slug, name, whatsapp, status)
         values ($1, $2, 'Tienda', '573001234567', 'activa') returning id`,
        [uid, slug],
      )
    ).rows[0].id as string;
  storeA = await store((A as { uid: string }).uid, "pedidos-a");
  storeB = await store((B as { uid: string }).uid, "pedidos-b");
  const prod = async (s: string, cols: string, vals: string) =>
    (await db.query(`insert into public.products (store_id, ${cols}) values ($1, ${vals}) returning id`, [s])).rows[0]
      .id as string;
  torta = await prod(storeA, "name, price, sale_price, stock", "'Torta', 10000, 8000, 10");
  ruana = await prod(storeA, "name, price, is_unique", "'Ruana', 90000, true");
  libre = await prod(storeA, "name, price", "'Brownie', 4000");
  ajeno = await prod(storeB, "name, price", "'Ajeno', 1");
  await db.query(`insert into private.worker_config (secret_hash) values ($1)`, [
    createHash("sha256").update(WORKER).digest("hex"),
  ]);
});
afterAll(async () => {
  if (db) await db.query(`delete from private.worker_config`);
  await cleanUp(db);
});

describe("crear pedidos", () => {
  it("un anónimo crea el pedido con los precios de la base", async () => {
    const o = await order([
      { product_id: torta, quantity: 2 },
      { product_id: libre, quantity: 1 },
    ]);
    expect(o).toMatchObject({ created: true, total: "20000", status: "nuevo", source: "instagram" });
    expect((await product(torta)).stock).toBe(10); // crear no reserva stock
  });

  it("repetir la misma referencia no duplica", async () => {
    const r = ref();
    expect((await order([{ product_id: libre, quantity: 1 }], r)).created).toBe(true);
    expect((await order([{ product_id: libre, quantity: 5 }], r)).created).toBe(false);
    const { rows } = await db.query(`select total from public.orders where reference = $1`, [r]);
    expect(rows).toEqual([{ total: "4000" }]);
  });

  it("rechaza productos ajenos, repetidos, cantidades y referencias no válidas, sin dejar restos", async () => {
    const before = (await db.query(`select count(*)::int as n from public.orders`)).rows[0].n;
    const bad: [string, unknown][] = [
      [ref(), [{ product_id: ajeno, quantity: 1 }]],
      [
        ref(),
        [
          { product_id: libre, quantity: 1 },
          { product_id: libre, quantity: 1 },
        ],
      ],
      [ref(), [{ product_id: libre, quantity: 0 }]],
      [ref(), [{ product_id: libre, quantity: 100 }]],
      [ref(), []],
      ["abc", [{ product_id: libre, quantity: 1 }]],
    ];
    for (const [r, lines] of bad) {
      const e = await errorAs(db, ANON, CREATE, [storeA, r, JSON.stringify(lines), "visitante_malo", null, "directo"]);
      expect(e, JSON.stringify(lines)).not.toBeNull();
    }
    expect((await db.query(`select count(*)::int as n from public.orders`)).rows[0].n).toBe(before);
  });

  it("una tienda no activa no recibe pedidos", async () => {
    await db.query(`update public.stores set status = 'suspendida' where id = $1`, [storeB]);
    const e = await errorAs(db, ANON, CREATE, [
      storeB,
      ref(),
      JSON.stringify([{ product_id: ajeno, quantity: 1 }]),
      "visitante_x1",
      null,
      "directo",
    ]);
    expect(e?.message).toContain("no recibe pedidos");
    await db.query(`update public.stores set status = 'activa' where id = $1`, [storeB]);
  });

  it("limita a 10 pedidos por visitante cada 10 minutos", async () => {
    let failed: string | undefined;
    await as(db, ANON, async () => {
      const lines = JSON.stringify([{ product_id: libre, quantity: 1 }]);
      for (let i = 0; i < 10; i++) await db.query(CREATE, [storeA, ref(), lines, "visitante_spam", null, "qr"]);
      try {
        await db.query(CREATE, [storeA, ref(), lines, "visitante_spam", null, "qr"]);
      } catch (e) {
        failed = (e as { code?: string }).code;
      }
    });
    expect(failed).toBe("54000");
  });
});

describe("estados, stock y ventas", () => {
  it("confirmar descuenta stock y registra ventas; cancelar lo devuelve", async () => {
    const o = await order([
      { product_id: torta, quantity: 4 },
      { product_id: ruana, quantity: 1 },
      { product_id: libre, quantity: 2 },
    ]);
    await setStatus(o.id, "confirmado");
    expect(await product(torta)).toEqual({ stock: 6, status: "disponible" });
    expect(await product(ruana)).toEqual({ stock: 0, status: "vendido" });
    expect(await product(libre)).toEqual({ stock: null, status: "disponible" });
    expect(await salesOf(o.id)).toHaveLength(3);
    await setStatus(o.id, "pagado");
    expect(await salesOf(o.id)).toHaveLength(3); // no se duplican
    await setStatus(o.id, "cancelado");
    expect(await product(torta)).toEqual({ stock: 10, status: "disponible" });
    expect((await product(ruana)).status).toBe("disponible");
    expect((await product(libre)).stock).toBeNull();
    expect(await salesOf(o.id)).toHaveLength(0);
  });

  it("si un producto no alcanza, no se confirma nada", async () => {
    const o = await order([
      { product_id: libre, quantity: 1 },
      { product_id: torta, quantity: 11 },
    ]);
    const e = await errorAs(db, A, `select public.set_order_status($1, 'confirmado')`, [o.id]);
    expect(e?.message).toContain('No hay stock suficiente de "Torta": quedan 10');
    expect(await salesOf(o.id)).toHaveLength(0);
    expect((await product(torta)).stock).toBe(10);
  });

  it("agotar y cancelar vuelve a dejar el producto disponible", async () => {
    const o = await order([{ product_id: torta, quantity: 10 }]);
    await setStatus(o.id, "confirmado");
    expect(await product(torta)).toEqual({ stock: 0, status: "agotado" });
    await setStatus(o.id, "cancelado");
    expect(await product(torta)).toEqual({ stock: 10, status: "disponible" });
  });

  it("rechaza saltos no válidos y no reabre pedidos cerrados", async () => {
    const o = await order([{ product_id: libre, quantity: 1 }]);
    expect((await errorAs(db, A, `select public.set_order_status($1, 'pagado')`, [o.id]))?.code).toBe("22023");
    await setStatus(o.id, "cancelado");
    expect((await errorAs(db, A, `select public.set_order_status($1, 'confirmado')`, [o.id]))?.code).toBe("22023");
  });

  it("nadie ve ni cambia pedidos ajenos, ni los edita saltándose la función", async () => {
    const o = await order([{ product_id: libre, quantity: 1 }]);
    const seen = await as(db, B, async () => (await db.query(`select id from public.orders`)).rows);
    expect(seen).toEqual([]);
    const items = await as(db, B, async () => (await db.query(`select id from public.order_items`)).rows);
    expect(items).toEqual([]);
    expect((await errorAs(db, B, `select public.set_order_status($1, 'confirmado')`, [o.id]))?.code).toBe("P0002");
    expect((await errorAs(db, ANON, `select * from public.orders`))?.code).toBe("42501");
    expect((await errorAs(db, ANON, `select public.set_order_status($1, 'confirmado')`, [o.id]))?.code).toBe("42501");
    expect((await errorAs(db, A, `update public.orders set total = 1 where id = $1`, [o.id]))?.code).toBe("42501");
    for (const fn of [`private.apply_order_status('${o.id}', 'confirmado')`, `private.order_json('${o.id}')`]) {
      expect((await errorAs(db, A, `select ${fn}`))?.code).toBe("42501");
    }
  });
});

describe("webhooks", () => {
  let endpoint = "",
    secret = "";
  it("el dueño crea un webhook y recibe el secreto una sola vez", async () => {
    const { rows } = await as(
      db,
      A,
      () =>
        db.query(
          `select public.create_webhook('https://ejemplo.test/hook', array['pedido.creado','stock.bajo','producto.agotado']) as w`,
        ),
      { commit: true },
    );
    ({ id: endpoint, secret } = rows[0].w);
    expect(secret).toMatch(/^whsec_[0-9a-f]{64}$/);
    expect((await errorAs(db, A, `select * from private.webhook_secrets`))?.code).toBe("42501");
  });

  it("solo https, eventos conocidos y máximo 3", async () => {
    const mk = `select public.create_webhook($1, $2)`;
    expect((await errorAs(db, A, mk, ["http://ejemplo.test", ["pedido.creado"]]))?.code).toBe("23514");
    expect((await errorAs(db, A, mk, ["https://ejemplo.test", ["otro"]]))?.code).toBe("23514");
    expect((await errorAs(db, ANON, mk, ["https://ejemplo.test", ["pedido.creado"]]))?.code).toBe("42501");
    const e = await errorAs(
      db,
      A,
      `select public.create_webhook('https://ejemplo.test/' || n, array['pedido.creado']) from generate_series(1, 3) n`,
    );
    expect(e?.message).toContain("Máximo 3");
  });

  it("encola solo los eventos suscritos y sin datos personales", async () => {
    const o = await order([{ product_id: libre, quantity: 1 }]);
    await setStatus(o.id, "cancelado"); // no suscrito
    const got = await claim();
    expect(got).toHaveLength(1);
    expect(got[0]).toMatchObject({ url: "https://ejemplo.test/hook", secret, event_type: "pedido.creado" });
    expect(got[0].payload).toMatchObject({
      tipo: "pedido.creado",
      tienda: { slug: "pedidos-a" },
      datos: { referencia: o.reference, total: 4000, estado: "nuevo" },
    });
    expect(JSON.stringify(got[0].payload)).not.toContain("visitante_");
    expect(await claim()).toHaveLength(0); // reclamado: otro proceso no lo repite

    const finish = (ok: boolean) =>
      as(
        db,
        ANON,
        () => db.query(`select public.finish_webhook_delivery($1, $2, $3, 500, 'HTTP 500')`, [WORKER, got[0].id, ok]),
        { commit: true },
      );
    // Falla 6 veces: queda pendiente con espera y al final fallido.
    for (let i = 1; i <= 6; i++) {
      await finish(false);
      const row = (await db.query(`select status, attempts from public.webhook_deliveries where id = $1`, [got[0].id]))
        .rows[0];
      expect(row).toEqual({ status: i < 6 ? "pendiente" : "fallido", attempts: i });
      if (i < 6) {
        expect(await claim()).toHaveLength(0); // respeta la espera
        await db.query(`update public.webhook_deliveries set next_attempt_at = now() where id = $1`, [got[0].id]);
        expect(await claim()).toHaveLength(1);
      }
    }
    // Reenvío manual: solo el dueño y no de inmediato.
    const retry = `select public.retry_webhook_delivery($1)`;
    expect((await errorAs(db, A, retry, [got[0].id]))?.message).toContain("30 segundos");
    await db.query(`update public.webhook_deliveries set claimed_at = now() - interval '1 minute' where id = $1`, [
      got[0].id,
    ]);
    expect(await errorAs(db, B, retry, [got[0].id])).not.toBeNull();
    await as(db, A, () => db.query(retry, [got[0].id]), { commit: true });
    expect(await claim()).toHaveLength(1);
    await finish(true);
    const done = (
      await db.query(`select status, last_error, delivered_at from public.webhook_deliveries where id = $1`, [
        got[0].id,
      ])
    ).rows[0];
    expect(done).toMatchObject({ status: "entregado", last_error: null });
    expect(done.delivered_at).not.toBeNull();
  });

  it("avisa stock bajo una vez al cruzar el umbral y luego agotado", async () => {
    for (const n of [3, 2, 0]) {
      await db.query(
        `update public.products set stock = $2::int, status = case when $2::int = 0 then 'agotado' else 'disponible' end::public.product_status where id = $1`,
        [torta, n],
      );
    }
    expect((await claim()).map((d) => d.event_type).sort()).toEqual(["producto.agotado", "stock.bajo"]);
    await db.query(`update public.products set stock = 10, status = 'disponible' where id = $1`, [torta]);
  });

  it("sin el secreto del proceso no se reclaman ni cierran envíos", async () => {
    for (const s of [null, "", "x".repeat(40)]) {
      expect((await errorAs(db, ANON, `select * from public.claim_webhook_deliveries($1)`, [s]))?.code).toBe("42501");
    }
    const f = `select public.finish_webhook_delivery('malo', gen_random_uuid(), true)`;
    expect((await errorAs(db, A, f))?.code).toBe("42501");
  });

  it("otro vendedor no ve, prueba, pausa ni borra mis webhooks; cambiar la URL no se permite", async () => {
    await as(db, B, async () => {
      expect((await db.query(`select id from public.webhook_endpoints`)).rows).toEqual([]);
      expect((await db.query(`select id from public.webhook_deliveries`)).rows).toEqual([]);
      expect((await db.query(`update public.webhook_endpoints set active = false`)).rowCount).toBe(0);
      expect((await db.query(`delete from public.webhook_endpoints`)).rowCount).toBe(0);
    });
    expect((await errorAs(db, B, `select public.test_webhook($1)`, [endpoint]))?.code).toBe("P0002");
    expect((await errorAs(db, A, `update public.webhook_endpoints set url = 'https://x.test'`))?.code).toBe("42501");
  });

  it("la prueba se envía y se limita a 5 cada 10 minutos", async () => {
    const e = await errorAs(db, A, `select public.test_webhook($1) from generate_series(1, 6)`, [endpoint]);
    expect(e?.code).toBe("54000");
    await as(db, A, () => db.query(`select public.test_webhook($1)`, [endpoint]), { commit: true });
    expect((await claim()).map((d) => d.event_type)).toEqual(["prueba"]);
  });
});

describe("API por tienda", () => {
  const key = async (actor: Actor, scopes: string[]) =>
    (
      await as(db, actor, () => db.query(`select public.create_api_key('Prueba', $1) as k`, [scopes]), {
        commit: true,
      })
    ).rows[0].k as string;
  let full = "",
    readOnly = "",
    keyB = "";
  beforeAll(async () => {
    full = await key(A, ["pedidos:leer", "pedidos:escribir", "productos:leer", "productos:escribir"]);
    readOnly = await key(A, ["productos:leer"]);
    keyB = await key(B, ["pedidos:leer", "pedidos:escribir", "productos:leer", "productos:escribir"]);
  });
  const call = async (sql: string, params: unknown[]) =>
    (await as(db, ANON, () => db.query(`select ${sql} as r`, params), { commit: true })).rows[0].r;

  it("la clave no se guarda en claro ni se puede leer su hash", async () => {
    const { rows } = await db.query(`select * from public.api_keys`);
    expect(JSON.stringify(rows)).not.toContain(full);
    expect((await errorAs(db, A, `select key_hash from public.api_keys`))?.code).toBe("42501");
    const mine = await as(db, A, async () => (await db.query(`select id, prefix from public.api_keys`)).rows);
    expect(mine).toHaveLength(2);
  });

  it("lista y cambia pedidos solo de su tienda", async () => {
    const o = await order([{ product_id: torta, quantity: 1 }]);
    const list = await call(`public.api_list_orders($1, 'nuevo')`, [full]);
    expect(list.map((x: { referencia: string }) => x.referencia)).toContain(o.reference);
    expect(await call(`public.api_list_orders($1)`, [keyB])).toEqual([]);
    expect(
      (await errorAs(db, ANON, `select public.api_set_order_status($1, $2, 'confirmado')`, [keyB, o.reference]))?.code,
    ).toBe("P0002");
    const r = await call(`public.api_set_order_status($1, $2, 'confirmado')`, [full, o.reference.toLowerCase()]);
    expect(r.estado).toBe("confirmado");
    expect((await product(torta)).stock).toBe(9);
  });

  it("actualiza solo los campos enviados y respeta las reglas de la base", async () => {
    const r = await call(`public.api_update_product($1, $2, '{"stock": 7}')`, [full, torta]);
    expect(r).toMatchObject({ stock: 7, precio: 10000, precio_oferta: 8000 });
    const upd = `select public.api_update_product($1, $2, $3::jsonb)`;
    expect((await errorAs(db, ANON, upd, [full, torta, '{"precio": 1}']))?.code).toBe("23514");
    expect((await errorAs(db, ANON, upd, [full, ajeno, '{"stock": 1}']))?.code).toBe("P0002");
  });

  it("rechaza claves falsas, sin permiso, borradas o pasadas del límite", async () => {
    const list = `select public.api_list_products($1)`;
    expect((await errorAs(db, ANON, list, ["mtw_falsa"]))?.code).toBe("MT401");
    expect((await errorAs(db, ANON, `select public.api_list_orders($1)`, [readOnly]))?.code).toBe("MT403");
    await db.query(`update public.api_keys set window_count = 120, window_start = now() where prefix = $1`, [
      readOnly.slice(0, 10),
    ]);
    expect((await errorAs(db, ANON, list, [readOnly]))?.code).toBe("MT429");
    await db.query(`update public.api_keys set window_start = now() - interval '2 minutes' where prefix = $1`, [
      readOnly.slice(0, 10),
    ]);
    expect(await call(`public.api_list_products($1)`, [readOnly])).toHaveLength(3);
    await as(db, A, () => db.query(`delete from public.api_keys where prefix = $1`, [readOnly.slice(0, 10)]), {
      commit: true,
    });
    expect((await errorAs(db, ANON, list, [readOnly]))?.code).toBe("MT401");
  });
});
