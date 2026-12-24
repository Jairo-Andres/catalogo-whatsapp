// Tienda de demostración en el Supabase LOCAL, y la app en Docker.
//   npm run demo         levanta Supabase, carga los datos y arranca la app en http://localhost:3000
//   npm run demo:datos   solo carga los datos (para usar "npm run dev")
// Se puede repetir: borra y vuelve a crear únicamente las cuentas @demo.test.
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import pg from "pg";
import sharp from "sharp";

const SELLER = "vendedor@demo.test";
const ADMIN = "admin@demo.test";
const PENDING = "nueva@demo.test";
const PASSWORD = "Demo-local-2026"; // Solo existe en tu Supabase local.
const STORE = "00000000-0000-4000-8000-00000000de01";
// Las mismas de lib/postman.ts.
const API_KEY = `mtw_${"de".repeat(32)}`;
const READ_ONLY_KEY = `mtw_${"ad".repeat(32)}`;
const SKIP = "studio,vector,imgproxy,edge-runtime,supavisor,postgres-meta,realtime,logflare";

function supabaseStatus() {
  const r = spawnSync("npx", ["supabase", "status", "-o", "env"], { encoding: "utf8" });
  const env = Object.fromEntries([...(r.stdout ?? "").matchAll(/^(\w+)="?([^"\n]*)"?$/gm)].map((m) => [m[1], m[2]]));
  return env.API_URL && env.DB_URL ? env : null;
}

let env = supabaseStatus();
if (!env) {
  console.log("Levantando Supabase local (la primera vez descarga las imágenes)…");
  execFileSync("npx", ["supabase", "start", "-x", SKIP], { stdio: "inherit" });
  env = supabaseStatus();
}
if (!env) throw new Error("Supabase local no respondió. Revisa que Docker esté abierto.");
for (const url of [env.API_URL, env.DB_URL]) {
  if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
    throw new Error("La demostración solo se carga en un Supabase local.");
  }
}
const publishable = env.PUBLISHABLE_KEY ?? env.ANON_KEY;

const db = new pg.Client({ connectionString: env.DB_URL });
await db.connect();
await db.query("delete from auth.users where email = any ($1)", [[SELLER, ADMIN, PENDING]]);

async function signUp(email, full_name) {
  const client = createClient(env.API_URL, publishable, { auth: { persistSession: false } });
  const { data, error } = await client.auth.signUp({
    email,
    password: PASSWORD,
    options: { data: { full_name, app: "mitiendaw" } },
  });
  if (error || !data.session) throw new Error(`No se pudo crear ${email}: ${error?.message ?? "sin sesión"}`);
  return { client, id: data.user.id };
}
const seller = await signUp(SELLER, "Camila Demo");
const admin = await signUp(ADMIN, "Admin Demo");
const pending = await signUp(PENDING, "Andrés Demo");

// ===== Dibujos de los productos =====
const shape = {
  bag: '<path d="M250 240h300l30 400H220z" fill="C1"/><path d="M250 240h300l-20-60H270z" fill="C2"/><rect x="290" y="360" width="220" height="150" rx="16" fill="#fff"/><ellipse cx="400" cy="435" rx="34" ry="48" fill="C1"/><path d="M400 390q-20 45 0 90" stroke="#fff" stroke-width="8" fill="none"/>',
  mug: '<rect x="230" y="270" width="290" height="320" rx="36" fill="C1"/><path d="M520 340h50a70 70 0 0 1 0 150h-50" fill="none" stroke="C1" stroke-width="40"/><ellipse cx="375" cy="290" rx="120" ry="26" fill="C2"/><path d="M320 220q-24-36 0-70M400 220q-24-36 0-70" stroke="C2" stroke-width="16" stroke-linecap="round" fill="none"/>',
  shirt:
    '<path d="M290 200l-150 90 50 110 70-34v270h280V366l70 34 50-110-150-90q-110 90-220 0z" fill="C1"/><circle cx="400" cy="430" r="54" fill="C2"/>',
  cookie:
    '<circle cx="400" cy="410" r="210" fill="C1"/><g fill="C2"><circle cx="330" cy="340" r="30"/><circle cx="460" cy="330" r="24"/><circle cx="400" cy="440" r="32"/><circle cx="300" cy="470" r="22"/><circle cx="500" cy="480" r="28"/></g>',
  jar: '<rect x="270" y="270" width="260" height="360" rx="44" fill="C1"/><rect x="290" y="200" width="220" height="70" rx="14" fill="C2"/><rect x="300" y="390" width="200" height="130" rx="12" fill="#fff"/>',
  press:
    '<rect x="280" y="260" width="220" height="360" rx="20" fill="#fff" stroke="C1" stroke-width="18"/><rect x="290" y="420" width="200" height="190" fill="C2"/><path d="M500 340h70v200h-70" fill="none" stroke="C1" stroke-width="22"/><path d="M390 260V150M350 150h80" stroke="C1" stroke-width="22" stroke-linecap="round"/>',
  box: '<path d="M200 330l200-90 200 90v230l-200 90-200-90z" fill="C1"/><path d="M200 330l200 90 200-90M400 420v230" stroke="#fff" stroke-width="10" fill="none"/><path d="M300 285l200 90v70" stroke="C2" stroke-width="34" fill="none"/>',
};
const draw = (kind, c1, c2, bg) =>
  sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800"><rect width="800" height="800" fill="${bg}"/><ellipse cx="400" cy="660" rx="230" ry="26" fill="#000" opacity=".1"/>${shape[kind].replaceAll("C1", c1).replaceAll("C2", c2)}</svg>`,
    ),
  )
    .webp({ quality: 85 })
    .toBuffer();

// ===== Tienda =====
const week = Object.fromEntries([1, 2, 3, 4, 5].map((d) => [d, ["08:00", "18:00"]]));
const categories = (await db.query("select id, slug from public.store_categories")).rows;
const category = (...slugs) => categories.find((c) => slugs.includes(c.slug))?.id ?? categories[0].id;
await db.query(
  `insert into public.stores (id, owner_id, slug, name, description, category_id, city, whatsapp, status, featured,
     offers_delivery, offers_pickup, delivery_zones, schedule, created_at)
   values ($1, $2, 'cafe-la-cumbre-demo', 'Café La Cumbre (demo)',
     'Café de origen, tostado cada semana. Tienda de ejemplo: los datos son inventados.', $3, 'Bogotá',
     '573000000000', 'activa', true, true, true, $4, $5, now() - interval '60 days')`,
  [
    STORE,
    seller.id,
    category("comida", "alimentos", "reposteria"),
    JSON.stringify([
      { name: "Chapinero", price: 6000 },
      { name: "Usaquén", price: 8000 },
      { name: "Suba", price: 9000 },
    ]),
    JSON.stringify({ ...week, 6: ["09:00", "14:00"] }),
  ],
);
await db.query(
  `insert into public.stores (owner_id, slug, name, description, city, whatsapp)
   values ($1, 'barro-y-fuego-demo', 'Barro y Fuego (demo)', 'Tienda de ejemplo, pendiente de aprobar.', 'Ráquira', '573000000001')`,
  [pending.id],
);
await db.query("update public.profiles set role = 'admin' where id = $1", [admin.id]);

const PRODUCTS = [
  ["Café Huila 340 g", "Café", 32000, 28000, 18, "bag", "#8A5A2B", "#4B2E16", "#F6E7D3"],
  ["Café Nariño 340 g", "Café", 34000, null, 2, "bag", "#1959D1", "#0E3A8C", "#E3ECFB"],
  ["Prensa francesa 600 ml", "Métodos", 78000, null, 6, "press", "#3A3F45", "#6B4423", "#E9EBEF"],
  ["Mug de cerámica", "Accesorios", 26000, null, 14, "mug", "#C2185B", "#7A0E39", "#FCE4EC"],
  ["Camiseta La Cumbre", "Accesorios", 48000, null, null, "shirt", "#1C7C3A", "#F2B705", "#E3F4E7"],
  ["Galletas de café x6", "Para acompañar", 15000, null, 20, "cookie", "#C98B4B", "#5B3419", "#FFF3DC"],
  ["Mermelada de mora", "Para acompañar", 18000, null, 0, "jar", "#8E1B4A", "#F2B705", "#F8E1EA"],
  ["Caja de regalo", "Para acompañar", 95000, 85000, null, "box", "#D4A017", "#C2185B", "#FFF6D9"],
];
const products = [];
for (const [i, [name, cat, price, sale, stock, kind, c1, c2, bg]] of PRODUCTS.entries()) {
  const { rows: c } = await db.query(
    `insert into public.product_categories (store_id, name) values ($1, $2)
     on conflict (store_id, lower(name)) do update set name = excluded.name returning id`,
    [STORE, cat],
  );
  const { rows } = await db.query(
    `insert into public.products (store_id, category_id, name, description, price, sale_price, stock, status, sort_order)
     values ($1, $2, $3, 'Producto de ejemplo.', $4, $5, $6, $7, $8) returning id`,
    [STORE, c[0].id, name, price, sale, stock, stock === 0 ? "agotado" : "disponible", i],
  );
  const path = `${STORE}/productos/demo-${i + 1}.webp`;
  const bucket = seller.client.storage.from("catalogo");
  const { error } = await bucket.upload(path, await draw(kind, c1, c2, bg), {
    contentType: "image/webp",
    upsert: true,
  });
  if (error) throw new Error(`No se pudo subir ${path}: ${error.message}`);
  await db.query("insert into public.product_images (product_id, url) values ($1, $2)", [
    rows[0].id,
    bucket.getPublicUrl(path).data.publicUrl,
  ]);
  products.push({ id: rows[0].id, name, price: sale ?? price, sellable: stock !== 0 && name !== "Camiseta La Cumbre" });
}
const shirt = products.find((p) => p.name === "Camiseta La Cumbre");
await db.query(
  `insert into public.product_variants (product_id, size, color, stock, position)
   select $1, v.size, v.color, v.stock, v.pos
   from (values ('S', 'Verde', 4, 0), ('M', 'Verde', 7, 1), ('L', 'Verde', 0, 2), ('M', 'Blanco', 5, 3)) v(size, color, stock, pos)`,
  [shirt.id],
);
await db.query("update public.products set stock = 16 where id = $1", [shirt.id]);
await db.query(
  "insert into public.coupons (store_id, code, percent, min_total) values ($1, 'CUMBRE10', 10, 50000), ($1, 'PRIMERA', 15, 0)",
  [STORE],
);
for (const [name, key, scopes] of [
  ["Demostración", API_KEY, ["pedidos:leer", "pedidos:escribir", "productos:leer", "productos:escribir"]],
  ["Solo lectura", READ_ONLY_KEY, ["pedidos:leer", "productos:leer"]],
]) {
  await db.query("insert into public.api_keys (store_id, name, prefix, key_hash, scopes) values ($1, $2, $3, $4, $5)", [
    STORE,
    name,
    key.slice(0, 10),
    createHash("sha256").update(key).digest("hex"),
    scopes,
  ]);
}

// ===== 30 días de visitas, pedidos y ventas. Siempre los mismos: el azar parte de una semilla fija. =====
let seed = 2026;
const random = () => ((seed = (seed * 48271) % 2147483647) - 1) / 2147483646;
const pick = (list) => list[Math.floor(random() * list.length)];
const HOUR = 3_600_000;
const SOURCES = ["instagram", "instagram", "instagram", "whatsapp", "whatsapp", "qr", "directo", "facebook"];
const events = [];
for (let day = 29; day >= 0; day--) {
  const visitors = 6 + Math.floor(random() * 9) + Math.floor((30 - day) / 4);
  for (let n = 0; n < visitors; n++) {
    const at = new Date(Date.now() - day * 24 * HOUR - (1 + random() * 9) * HOUR).toISOString();
    const visitor_id = `demo-${day}-${n}`;
    const source = pick(SOURCES);
    events.push({ type: "visita_tienda", product_id: null, source, visitor_id, created_at: at });
    for (let k = 0; k < Math.floor(random() * 3); k++) {
      const product_id = products[Math.floor(random() ** 1.6 * products.length)].id;
      events.push({ type: "visita_producto", product_id, source, visitor_id, created_at: at });
    }
    if (random() < 0.18) events.push({ type: "clic_pedir", product_id: null, source, visitor_id, created_at: at });
  }
}
await db.query(
  `insert into public.events (store_id, product_id, type, source, visitor_id, created_at)
   select $1, e.product_id, e.type, e.source, e.visitor_id, e.created_at
   from jsonb_to_recordset($2::jsonb) as e(product_id uuid, type public.event_type, source text, visitor_id text, created_at timestamptz)`,
  [STORE, JSON.stringify(events)],
);

const ZONES = [
  ["Chapinero", 6000],
  ["Usaquén", 8000],
  ["Suba", 9000],
];
const TOTAL = 26;
for (let n = 0; n < TOTAL; n++) {
  // Los 3 últimos quedan nuevos; antes, uno pagado, uno enviado y un cancelado.
  const left = TOTAL - 1 - n;
  const status = left < 3 ? "nuevo" : (["pagado", "enviado", "cancelado", "confirmado"][left - 3] ?? "entregado");
  const at = new Date(Date.now() - (left * 27 + 1 + random() * 3) * HOUR).toISOString();
  const items = [];
  for (const p of products.filter((x) => x.sellable)) {
    if (random() < 0.35) items.push({ p, quantity: 1 + Math.floor(random() * 2) });
  }
  if (!items.length) items.push({ p: products[0], quantity: 2 });
  const zone = random() < 0.65 ? pick(ZONES) : null;
  const sum = items.reduce((t, i) => t + i.p.price * i.quantity, 0);
  const reference = `DEM${[64, 8, 1].map((d) => 2 + (Math.floor(left / d) % 8)).join("")}`;
  const { rows } = await db.query(
    `insert into public.orders (store_id, reference, status, delivery, delivery_zone, delivery_fee, total, source, visitor_id, created_at, updated_at)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10) returning id`,
    [
      STORE,
      reference,
      status,
      zone ? "domicilio" : "recoger",
      zone?.[0] ?? null,
      zone?.[1] ?? 0,
      sum + (zone?.[1] ?? 0),
      pick(SOURCES),
      `demo-pedido-${n}`,
      at,
    ],
  );
  const sold = !["nuevo", "cancelado"].includes(status);
  for (const [position, { p, quantity }] of items.entries()) {
    await db.query(
      `insert into public.order_items (order_id, product_id, product_name, quantity, unit_price, position, stock_taken)
       values ($1, $2, $3, $4, $5, $6, $7)`,
      [rows[0].id, p.id, p.name, quantity, p.price, position, sold],
    );
    if (sold) {
      await db.query(
        `insert into public.sales (store_id, product_id, product_name, quantity, unit_price, created_at, order_id)
         values ($1, $2, $3, $4, $5, $6, $7)`,
        [STORE, p.id, p.name, quantity, p.price, at, rows[0].id],
      );
    }
  }
}
await db.end();
console.log("Tienda de demostración cargada.");

if (process.argv.includes("--docker")) {
  execFileSync("docker", ["compose", "up", "--build", "--detach", "--wait"], {
    stdio: "inherit",
    env: {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: env.API_URL,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publishable,
    },
  });
}
console.log(`
Tienda:   http://localhost:3000/cafe-la-cumbre-demo
Panel:    http://localhost:3000/login    ${SELLER} · ${PASSWORD}
Admin:    http://localhost:3000/admin    ${ADMIN} · ${PASSWORD}
API:      http://localhost:3000/api/docs
Apagar:   docker compose down && npx supabase stop`);
