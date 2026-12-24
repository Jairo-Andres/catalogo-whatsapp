import { createHmac } from "node:crypto";
import { EventEmitter } from "node:events";
import type { request } from "node:https";
import { describe, expect, it, vi } from "vitest";
import { NEXT_STATUS, ORDER_STATUSES, isOrderStatus, orderReference } from "@/lib/orders";
import { buildProductFeed } from "@/lib/product-feed";
import type { ProductRow } from "@/lib/queries";
import { deliver, isPublicIp, safeLookup, signature, publicUrlError } from "@/lib/webhooks/deliver";
import { buildOrderMessage } from "@/lib/whatsapp";

describe("código del pedido", () => {
  it("es estable, legible y cambia con el contenido", () => {
    const a = orderReference("visitante|hoy|carrito");
    expect(a).toMatch(/^[2-9A-HJ-NP-Z]{6}$/);
    expect(orderReference("visitante|hoy|carrito")).toBe(a);
    expect(orderReference("visitante|hoy|carrito2")).not.toBe(a);
  });

  it("casi no choca: 20.000 pedidos parecidos", () => {
    const n = 20_000;
    const seen = new Set(Array.from({ length: n }, (_, i) => orderReference(`v|${i}`)));
    expect(n - seen.size).toBeLessThanOrEqual(3); // lo esperado por azar en 30 bits es ~0,2
  });

  it("va en el mensaje de WhatsApp", () => {
    const base = { storeName: "T", storeUrl: "https://x.test/t", lines: [{ name: "Pan", quantity: 1, unitPrice: 1 }] };
    expect(buildOrderMessage({ ...base, reference: "7K3M9Q" })).toContain("*Pedido #7K3M9Q:*");
    expect(buildOrderMessage(base)).toContain("*Pedido:*");
  });

  it("los estados finales no tienen siguiente paso", () => {
    expect(ORDER_STATUSES.filter((s) => NEXT_STATUS[s].length === 0)).toEqual(["entregado", "cancelado"]);
    expect(isOrderStatus("pagado")).toBe(true);
    expect(isOrderStatus("otro")).toBe(false);
  });
});

describe("webhooks: destinos seguros", () => {
  it.each([
    "127.0.0.1",
    "10.1.2.3",
    "172.16.0.1",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "::1",
    "::",
    "fe80::1",
    "fd00::1",
    "::ffff:127.0.0.1",
    "64:ff9b::7f00:1",
    "2002:7f00:1::",
    "no-es-ip",
  ])("bloquea %s", (ip) => expect(isPublicIp(ip)).toBe(false));
  it.each(["8.8.8.8", "172.32.0.1", "2606:4700:4700::1111"])("permite %s", (ip) => expect(isPublicIp(ip)).toBe(true));

  it.each([
    "http://ejemplo.com",
    "https://localhost/x",
    "https://127.0.0.1/x",
    "https://2130706433/x", // 127.0.0.1 en decimal
    "https://0x7f.1/x",
    "https://[::1]/x",
    "https://[::ffff:7f00:1]/x",
    "https://bd.internal/x",
    "https://bd.internal./x",
    "https://user:pass@ejemplo.com",
    "https://ejemplo.com:8443/x",
    "nada",
  ])("rechaza %s", (url) => expect(publicUrlError(url)).not.toBeNull());
  it("acepta una dirección pública", () => expect(publicUrlError("https://hooks.ejemplo.com/a?b=c")).toBeNull());

  it("rechaza al conectar un nombre que resuelve a la red interna", async () => {
    const err = await new Promise<Error | null>((r) => safeLookup("localhost", {}, (e) => r(e)));
    expect(err?.message).toContain("red interna");
  });
});

describe("webhooks: envío", () => {
  const d = {
    id: "11111111-1111-4111-8111-111111111111",
    url: "https://hooks.ejemplo.com/a",
    secret: "whsec_x",
    event_type: "pedido.creado",
    payload: { tipo: "pedido.creado", nombre: "Café ñ" },
  };
  /** Imita https.request: responde con ese código o emite un error. */
  const fake = (outcome: number | Error) => {
    const sent = { body: "", options: {} as Record<string, unknown> };
    const fn = vi.fn((_url: string, options: Record<string, unknown>, cb: (r: unknown) => void) => {
      const req = Object.assign(new EventEmitter(), {
        end(body: string) {
          sent.body = body;
          sent.options = options;
          if (typeof outcome === "number") cb({ statusCode: outcome, destroy() {} });
          else req.emit("error", outcome);
        },
      });
      return req;
    });
    return { sent, send: fn as unknown as typeof request };
  };

  it("firma el cuerpo exacto y manda el id para descartar repetidos", async () => {
    const { sent, send } = fake(200);
    expect(await deliver(d, send)).toEqual({ ok: true, status: 200, error: null });
    const h = sent.options.headers as Record<string, string>;
    const [, t, v1] = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(h["X-MiTiendaW-Signature"])!;
    expect(v1).toBe(createHmac("sha256", d.secret).update(`${t}.${sent.body}`).digest("hex"));
    expect(h["X-MiTiendaW-Signature"]).toBe(signature(d.secret, Number(t), sent.body));
    expect(h["X-MiTiendaW-Delivery"]).toBe(d.id);
    expect(Number(h["Content-Length"])).toBe(Buffer.byteLength(sent.body));
    expect(sent.options.lookup).toBe(safeLookup);
  });

  it("errores del destino y redirecciones cuentan como fallo", async () => {
    expect(await deliver(d, fake(500).send)).toMatchObject({ ok: false, status: 500 });
    expect(await deliver(d, fake(302).send)).toMatchObject({ ok: false, status: 302 });
    expect(await deliver(d, fake(new Error("ECONNREFUSED")).send)).toMatchObject({ ok: false, error: "ECONNREFUSED" });
    const dns = Object.assign(new Error("getaddrinfo ENOTFOUND x"), { code: "ENOTFOUND" });
    expect((await deliver(d, fake(dns).send)).error).toContain("no existe");
    const timeout = Object.assign(new Error("x"), { name: "AbortError" });
    expect((await deliver(d, fake(timeout).send)).error).toContain("8 segundos");
  });

  it("no conecta si la URL guardada no es válida", async () => {
    const { send } = fake(200);
    expect((await deliver({ ...d, url: "https://169.254.169.254/" }, send)).ok).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });
});

describe("catálogo para Meta y Google", () => {
  const product = (o: Partial<ProductRow>): ProductRow => ({
    id: "p1",
    name: "Torta",
    description: null,
    category: null,
    price: 10000,
    sale_price: null,
    stock: null,
    is_unique: false,
    status: "disponible",
    image_url: "https://x.test/1.webp",
    images: ["https://x.test/1.webp"],
    variants: [],
    ...o,
  });
  const store = { name: "Café & Más", slug: "cafe", description: null };
  const feed = (ps: ProductRow[], c?: "used") => buildProductFeed(store, ps, "https://sitio.test", c);

  it("escapa el texto y escribe precio, oferta, fotos y enlace", () => {
    const out = feed([
      product({
        name: 'Pan <b> & "queso"\u0007',
        sale_price: 8000,
        images: ["https://x.test/1.webp", "https://x.test/2.webp"],
      }),
    ]);
    expect(out).toContain("<title>Café &amp; Más</title>");
    expect(out).toContain("<g:title>Pan &lt;b&gt; &amp; &quot;queso&quot;</g:title>");
    expect(out).toContain("<g:price>10000 COP</g:price>");
    expect(out).toContain("<g:sale_price>8000 COP</g:sale_price>");
    expect(out).toContain("<g:additional_image_link>https://x.test/2.webp</g:additional_image_link>");
    expect(out).toContain("<g:link>https://sitio.test/cafe/p1</g:link>");
    expect(out).toContain("<g:condition>new</g:condition>");
  });

  it("omite vendidos, sin foto y gratis; marca agotados y usados", () => {
    const out = feed(
      [
        product({ id: "vendido", status: "vendido" }),
        product({ id: "sinfoto", image_url: null, images: [] }),
        product({ id: "gratis", price: 0 }),
        product({ id: "agotado", status: "agotado" }),
      ],
      "used",
    );
    expect(out.match(/<item>/g)).toHaveLength(1);
    expect(out).toContain("<g:id>agotado</g:id>");
    expect(out).toContain("<g:availability>out_of_stock</g:availability>");
    expect(out).toContain("<g:condition>used</g:condition>");
  });
});
