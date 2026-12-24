import { createHash } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Client } from "pg";
import { as, cleanUp, errorAs, resetDatabase, type Actor } from "./helpers";

/** Domicilio por zona, correos de pedido nuevo y tope de alertas. */
let db: Client;
const uid = (n: string) => `00000000-0000-4000-8000-0000000000${n}`;
const OWNER: Actor = { role: "authenticated", uid: uid("a3") };
const OTHER: Actor = { role: "authenticated", uid: uid("b3") };
const ANON: Actor = { role: "anon" };
const WORKER = "secreto-del-piloto-de-32-caracteres-o-mas";
let store = "",
  torta = "";

const ABC = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
let seq = 0;
const nextRef = () => `PLTT${ABC[Math.floor(++seq / 32)]}${ABC[seq % 32]}`;
const CREATE = `select public.create_order($1, $2, $3::jsonb, $4, $5, 'directo', $6) as ok`;
const args = (ref: string, delivery: string | null, zone: string | null) => [
  store,
  ref,
  JSON.stringify([{ product_id: torta, quantity: 2 }]),
  `visitante_p${seq}`,
  delivery,
  zone,
];
const order = async (delivery: string | null, zone: string | null) => {
  const ref = nextRef();
  await as(db, ANON, () => db.query(CREATE, args(ref, delivery, zone)), { commit: true });
  return (await db.query(`select * from public.orders where store_id = $1 and reference = $2`, [store, ref])).rows[0];
};
const setZones = (z: unknown, actor: Actor = OWNER) =>
  as(
    db,
    actor,
    () => db.query(`update public.stores set delivery_zones = $2::jsonb where id = $1`, [store, JSON.stringify(z)]),
    { commit: true },
  );
const claim = async (secret = WORKER) =>
  (await as(db, ANON, () => db.query(`select * from public.claim_order_emails($1, 50)`, [secret]), { commit: true }))
    .rows as { id: string; email: string; store_name: string; order_data: Record<string, unknown> }[];
const finish = (id: string, error: string | null) =>
  as(db, ANON, () => db.query(`select public.finish_order_email($1, $2, $3)`, [WORKER, id, error]), { commit: true });

beforeAll(async () => {
  db = await resetDatabase();
  await db.query(
    `insert into auth.users (id, email, raw_user_meta_data) values
       ($1, 'pa@example.test', '{"app":"mitiendaw"}'), ($2, 'pb@example.test', '{"app":"mitiendaw"}')`,
    [uid("a3"), uid("b3")],
  );
  store = (
    await db.query(
      `insert into public.stores (owner_id, slug, name, whatsapp, status, offers_delivery)
       values ($1, 'piloto-a', 'Piloto', '573001234567', 'activa', true) returning id`,
      [uid("a3")],
    )
  ).rows[0].id;
  torta = (
    await db.query(`insert into public.products (store_id, name, price) values ($1, 'Torta', 24000) returning id`, [
      store,
    ])
  ).rows[0].id;
  await db.query(
    `insert into private.worker_config (secret_hash) values ($1)
     on conflict (id) do update set secret_hash = excluded.secret_hash`,
    [createHash("sha256").update(WORKER).digest("hex")],
  );
});
afterAll(() => cleanUp(db));

describe("zonas de domicilio", () => {
  it("el dueño las guarda; otro vendedor no puede", async () => {
    await setZones([
      { name: "Chapinero", price: 5000 },
      { name: "Centro", price: 0 },
    ]);
    await setZones([], OTHER); // la RLS no deja filas para cambiar
    const { rows } = await db.query(`select jsonb_array_length(delivery_zones) as n from public.stores where id = $1`, [
      store,
    ]);
    expect(rows[0].n).toBe(2);
  });

  it.each([
    ["que no es lista", { name: "Suba", price: 1 }],
    ["sin valor", [{ name: "Suba" }]],
    ["con valor en texto", [{ name: "Suba", price: "5000" }]],
    ["negativa", [{ name: "Suba", price: -1 }]],
    ["con decimales", [{ name: "Suba", price: 1.5 }]],
    ["de nombre corto", [{ name: "S", price: 1 }]],
    ["que es un número", [5]],
    [
      "repetida",
      [
        { name: "Suba", price: 1 },
        { name: "SUBA", price: 2 },
      ],
    ],
    ["de más de 20", Array.from({ length: 21 }, (_, i) => ({ name: `Zona ${i}`, price: 1 }))],
  ])("la base rechaza una zona %s", async (_n, z) => {
    const e = await errorAs(db, OWNER, `update public.stores set delivery_zones = $2::jsonb where id = $1`, [
      store,
      JSON.stringify(z),
    ]);
    expect(e?.code).toBe("23514");
  });

  it("el pedido suma el valor guardado en la tienda", async () => {
    const o = await order("domicilio", "Chapinero");
    expect([o.delivery_zone, Number(o.delivery_fee), Number(o.total)]).toEqual(["Chapinero", 5000, 53000]);
  });
  it("sin zona (o con la app anterior) no cobra domicilio", async () => {
    const o = await order("domicilio", null);
    expect([o.delivery_zone, Number(o.delivery_fee), Number(o.total)]).toEqual([null, 0, 48000]);
    const ref = nextRef();
    const { rows } = await as(db, ANON, () =>
      db.query(
        `select public.create_order(p_store_id => $1, p_reference => $2, p_items => $3::jsonb,
                                    p_visitor_id => 'visitante_viejo', p_delivery => 'domicilio', p_source => 'qr') as ok`,
        [store, ref, JSON.stringify([{ product_id: torta, quantity: 1 }])],
      ),
    );
    expect(rows[0].ok).toBe(true);
  });
  it("rechaza una zona que no existe, o con recoger en tienda", async () => {
    expect((await errorAs(db, ANON, CREATE, args(nextRef(), "domicilio", "Marte")))?.code).toBe("22023");
    expect((await errorAs(db, ANON, CREATE, args(nextRef(), "recoger", "Chapinero")))?.code).toBe("22023");
  });
  it("confirmar no registra el domicilio como producto vendido", async () => {
    const o = await order("domicilio", "Chapinero");
    await as(db, OWNER, () => db.query(`select public.set_order_status($1, 'confirmado')`, [o.id]), { commit: true });
    const { rows } = await db.query(`select sum(quantity * unit_price) as t from public.sales where order_id = $1`, [
      o.id,
    ]);
    expect(Number(rows[0].t)).toBe(48000);
  });
});

describe("correos de pedido nuevo", () => {
  it("nadie lee la bandeja y reclamarla exige el secreto", async () => {
    for (const actor of [ANON, OWNER]) {
      expect((await errorAs(db, actor, `select * from private.order_emails`))?.code).toBe("42501");
      expect((await errorAs(db, actor, `select * from private.alerts`))?.code).toBe("42501");
      expect((await errorAs(db, actor, `select * from public.claim_order_emails($1, 5)`, ["x".repeat(40)]))?.code).toBe(
        "42501",
      );
    }
  });
  it("entrega cada aviso una vez, con el correo del dueño y sin datos del cliente", async () => {
    await claim(); // vacía lo de las pruebas anteriores
    const o = await order("domicilio", "Chapinero");
    const [mail, ...rest] = await claim();
    expect(rest).toEqual([]);
    expect(mail).toMatchObject({ id: o.id, email: "pa@example.test", store_name: "Piloto" });
    expect(mail.order_data).toMatchObject({ zona_entrega: "Chapinero", valor_domicilio: 5000, total: 53000 });
    expect(JSON.stringify(mail.order_data)).not.toContain("visitante");
    expect(await claim()).toEqual([]); // en curso
    await finish(o.id, null);
    await db.query(`update private.order_emails set claimed_at = now() - interval '1 hour'`);
    expect((await claim()).map((m) => m.id)).not.toContain(o.id);
  });
  it("si falla se reintenta, máximo 5 veces", async () => {
    const o = await order("recoger", null);
    const again = async () => (await claim()).some((m) => m.id === o.id);
    for (let i = 0; i < 5; i++) {
      expect(await again()).toBe(true);
      await finish(o.id, "HTTP 500");
      await db.query(`update private.order_emails set claimed_at = now() - interval '1 hour'`);
    }
    expect(await again()).toBe(false);
  });
  it("no envía avisos de hace más de 24 horas", async () => {
    const o = await order("recoger", null);
    await db.query(`update private.order_emails set created_at = now() - interval '25 hours' where order_id = $1`, [
      o.id,
    ]);
    expect((await claim()).map((m) => m.id)).not.toContain(o.id);
  });
  it("tope de 30 al día y se pueden apagar; el pedido se guarda igual", async () => {
    const queued = async (id: string) =>
      (await db.query(`select 1 from private.order_emails where order_id = $1`, [id])).rows.length;
    await db.query(`delete from private.order_emails`);
    const first = await order("recoger", null);
    await db.query(
      `insert into public.orders (store_id, reference, total, visitor_id)
       select $1, 'TPE' || translate(lpad(n::text, 3, '2'), '01', 'AB'), 0, 'visitante_tope' from generate_series(200, 228) n`,
      [store],
    );
    await db.query(
      `insert into private.order_emails (order_id, store_id)
       select id, store_id from public.orders where visitor_id = 'visitante_tope'`,
    );
    // Fuera de la ventana de 10 minutos: aquí se prueba el tope de correos, no el de pedidos.
    await db.query(`update public.orders set created_at = now() - interval '1 hour' where store_id = $1`, [store]);
    expect(await queued(first.id)).toBe(1);
    expect(await queued((await order("recoger", null)).id)).toBe(0);

    await db.query(`delete from private.order_emails`);
    await as(db, OWNER, () => db.query(`update public.stores set notify_orders = false where id = $1`, [store]), {
      commit: true,
    });
    expect(await queued((await order("recoger", null)).id)).toBe(0);
  });
});

describe("alertas", () => {
  const alert = async (key: string) =>
    (await as(db, ANON, () => db.query(`select public.register_alert($1, $2) as ok`, [WORKER, key]), { commit: true }))
      .rows[0].ok as boolean;
  it("la misma alerta sale una vez cada 6 horas", async () => {
    expect([await alert("a"), await alert("a"), await alert("b")]).toEqual([true, false, true]);
    await db.query(`update private.alerts set last_sent_at = now() - interval '7 hours' where key = 'a'`);
    expect(await alert("a")).toBe(true);
  });
  it("máximo 20 al día en total, y exige el secreto", async () => {
    await db.query(`insert into private.alerts (key) select 'k' || n from generate_series(1, 20) n`);
    expect(await alert("otra")).toBe(false);
    expect((await errorAs(db, OWNER, `select public.register_alert($1, 'x')`, ["y".repeat(40)]))?.code).toBe("42501");
  });
});
