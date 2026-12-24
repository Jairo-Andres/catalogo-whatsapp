import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanCode, couponDiscount, withCoupon } from "@/lib/coupons";
import { readImportFile } from "@/lib/import/products";
import { orderEmail } from "@/lib/order-email";
import { paymentsKey, seal, unseal } from "@/lib/payments/crypto";
import { createPaymentLink, readEvent, readKeys } from "@/lib/payments/wompi";
import type { ProductRow } from "@/lib/queries";
import { parseSchedule, storeHours, type Schedule } from "@/lib/schedule";
import { jsonLdText, productJsonLd } from "@/lib/structured-data";
import { couponSchema } from "@/lib/validators";
import { buildOrderMessage } from "@/lib/whatsapp";

describe("cupones", () => {
  const lines = [{ quantity: 2, unitPrice: 24000 }];
  const coupon = { code: "NAVIDAD10", percent: 10, min: 0 };
  it("redondea a pesos igual que la base (mitad hacia arriba)", () => {
    expect([withCoupon(24000, 10), withCoupon(999, 50), withCoupon(33333, 15), withCoupon(5, 90)]).toEqual([
      21600, 500, 28333, 1,
    ]);
  });
  it("descuenta solo si llega al mínimo", () => {
    expect(couponDiscount(lines, coupon)).toBe(4800);
    expect(couponDiscount(lines, { ...coupon, min: 48000 })).toBe(4800);
    expect(couponDiscount(lines, { ...coupon, min: 48001 })).toBe(0);
    expect(couponDiscount(lines, undefined)).toBe(0);
  });
  it("el mensaje resta el cupón y suma el domicilio", () => {
    const text = buildOrderMessage({
      storeName: "X",
      storeUrl: "https://x.co/x",
      lines: [{ name: "Torta", ...lines[0] }],
      delivery: "domicilio",
      zone: { name: "Centro", price: 5000 },
      coupon: { ...coupon, discount: 4800 },
    });
    expect(text).toContain("• Cupón NAVIDAD10 (10 %): -$ 4.800");
    expect(text).toContain("*Total: $ 48.200*");
  });
  it("el correo dice cuánto ahorró", () => {
    const mail = orderEmail(
      "a@example.test",
      "X",
      {
        referencia: "7K3M9Q",
        entrega: null,
        zona_entrega: null,
        valor_domicilio: 0,
        cupon: "NAVIDAD10",
        descuento: 4800,
        total: 43200,
        productos: [{ nombre: "Torta", cantidad: 2, precio_unitario: 21600 }],
      },
      "https://x.co",
    );
    expect(mail.text).toContain("Cupón NAVIDAD10: ahorro de $ 4.800, ya incluido");
  });
  it("valida el formulario", () => {
    expect(cleanCode(" navidad-10 ")).toBe("NAVIDAD10");
    expect(couponSchema.parse({ code: "ab c1", percent: "10", min_total: "", expires_on: "" })).toEqual({
      code: "ABC1",
      percent: 10,
      min_total: 0,
      expires_on: null,
    });
    for (const bad of [
      { code: "ab" },
      { percent: "0" },
      { percent: "91" },
      { percent: "" },
      { expires_on: "2020-01-01" },
    ]) {
      expect(
        couponSchema.safeParse({ code: "ABC", percent: "10", min_total: "", expires_on: "", ...bad }).success,
      ).toBe(false);
    }
  });
});

describe("horario", () => {
  // 24 dic 2026 es jueves. Colombia va 5 horas detrás de UTC.
  const at = (hour: string, day = 24) => new Date(`2026-12-${day}T${hour}:00-05:00`);
  const s: Schedule = { "4": ["08:00", "18:00"], "5": ["18:00", "02:00"], "1": ["09:30", "12:00"] };
  it.each([
    ["07:59", 24, false, "Cerrado. Abre hoy a las 8:00 a.\u00a0m."],
    ["08:00", 24, true, "Abierto hasta las 6:00 p.\u00a0m."],
    ["18:00", 24, false, "Cerrado. Abre mañana a las 6:00 p.\u00a0m."],
    ["23:00", 25, true, "Abierto hasta las 2:00 a.\u00a0m."],
    ["01:59", 26, true, "Abierto hasta las 2:00 a.\u00a0m."],
    ["02:00", 26, false, "Cerrado. Abre el lunes a las 9:30 a.\u00a0m."],
    ["13:00", 28, false, "Cerrado. Abre el jueves a las 8:00 a.\u00a0m."],
  ])("a las %s del %i", (hour, day, open, text) => {
    expect(storeHours(s, at(hour, day))).toEqual({ open, text });
  });
  it("la una va en singular", () => {
    expect(storeHours({ "4": ["08:00", "13:00"] }, at("10:00"))?.text).toBe("Abierto hasta la 1:00 p.\u00a0m.");
  });
  it("abre un solo día: anuncia la semana siguiente", () => {
    expect(storeHours({ "4": ["08:00", "09:00"] }, at("10:00"))?.text).toBe(
      "Cerrado. Abre el jueves a las 8:00 a.\u00a0m.",
    );
  });
  it("sin horario no dice nada", () => {
    expect(storeHours(null)).toBeNull();
    expect([parseSchedule(""), parseSchedule("{}"), parseSchedule(null)]).toEqual([null, null, null]);
  });
  it("rechaza lo que la base rechazaría", () => {
    for (const bad of [
      "[]",
      "x",
      '{"8":["08:00","09:00"]}',
      '{"1":["8:00","09:00"]}',
      '{"1":["08:00","08:00"]}',
      '{"1":null}',
    ]) {
      expect(parseSchedule(bad)).toBeUndefined();
    }
  });
});

describe("datos para Google", () => {
  const p: ProductRow = {
    id: "p1",
    name: "Torta </script><b>",
    description: null,
    category: "Postres",
    price: 30000,
    sale_price: 24000,
    stock: null,
    is_unique: false,
    status: "agotado",
    image_url: null,
    images: [],
    variants: [],
  };
  const store = { name: "Dulces", slug: "dulces" };
  it("precio vigente y disponibilidad", () => {
    expect(productJsonLd(store, p, "https://x.co")).toMatchObject({
      category: "Postres",
      offers: { "@type": "Offer", price: 24000, priceCurrency: "COP", availability: "https://schema.org/OutOfStock" },
    });
    expect(productJsonLd(store, { ...p, price: 0, sale_price: null }, "https://x.co")).toBeNull();
  });
  it("rango cuando cada opción tiene su precio", () => {
    const v = (id: string, price: number | null) => ({ id, size: id, color: "", price, stock: null });
    expect(productJsonLd(store, { ...p, variants: [v("a", null), v("b", 40000)] }, "https://x.co")).toMatchObject({
      offers: { "@type": "AggregateOffer", lowPrice: 24000, highPrice: 40000, offerCount: 2 },
    });
  });
  it("el nombre del producto no puede cerrar la etiqueta", () => {
    expect(jsonLdText(productJsonLd(store, p, "https://x.co")!)).not.toContain("<");
  });
});

describe("importar categorías", () => {
  const category = (csv: string) => {
    const f = readImportFile(csv);
    return "error" in f ? f.error : f.rows[0].item?.category;
  };
  it("las lee de los tres formatos", () => {
    expect(category("codigo;nombre;precio;categoria\nA;Torta;1000;Postres")).toBe("Postres");
    expect(category("codigo;nombre;precio;categoria\nA;Torta;1000;")).toBeNull();
    expect(category("codigo;nombre;precio\nA;Torta;1000")).toBeUndefined();
    expect(category("Handle,Title,Type,Variant Price\nt,Torta,Postres,1000")).toBe("Postres");
    expect(category('ID,Type,Name,Regular price,Categories\n1,simple,Torta,1000,"Comida > Postres, Ofertas"')).toBe(
      "Postres",
    );
  });
});

describe("llaves cifradas", () => {
  const key = paymentsKey("ab".repeat(32))!;
  it("ida y vuelta, y nunca el mismo texto", () => {
    const a = seal("prv_test_secreto", "tienda-1", key);
    expect(a).not.toContain("secreto");
    expect(a).not.toBe(seal("prv_test_secreto", "tienda-1", key));
    expect(unseal(a, "tienda-1", key)).toBe("prv_test_secreto");
  });
  it("no abre con otra tienda, otra llave ni alterado", () => {
    const a = seal("prv_test_secreto", "tienda-1", key);
    expect(unseal(a, "tienda-2", key)).toBeNull();
    expect(unseal(a, "tienda-1", paymentsKey("cd".repeat(32))!)).toBeNull();
    const [v, iv, tag, body] = a.split(".");
    expect(unseal([v, iv, tag, (body[0] === "A" ? "B" : "A") + body.slice(1)].join("."), "tienda-1", key)).toBeNull();
    expect(unseal([v, iv, tag.slice(0, 6), body].join("."), "tienda-1", key)).toBeNull();
    expect(unseal("", "tienda-1", key)).toBeNull();
  });
  it("exige una llave de 32 bytes", () => {
    expect([paymentsKey(""), paymentsKey("abc"), paymentsKey("zz".repeat(32))]).toEqual([null, null, null]);
  });
});

describe("Wompi", () => {
  afterEach(() => vi.unstubAllGlobals());
  const good = {
    public_key: "pub_test_abcdefgh12345678",
    private_key: " prv_test_abcdefgh12345678 ",
    events_secret: "test_events_abcdefgh12345678",
  };
  it("lee las llaves y no deja mezclar ambientes ni tipos", () => {
    expect(readKeys(good)).toEqual({
      keys: {
        publicKey: good.public_key,
        privateKey: good.private_key.trim(),
        eventsSecret: good.events_secret,
      },
    });
    expect(readKeys({ ...good, private_key: "prv_prod_abcdefgh12345678" })).toHaveProperty("fields.public_key");
    expect(readKeys({ ...good, private_key: good.public_key })).toHaveProperty("fields.private_key");
    expect(readKeys({ ...good, events_secret: "test_integrity_abcdefgh12345678" })).toHaveProperty(
      "fields.events_secret",
    );
  });

  const SECRET = "prod_events_OcHnIzeBl5socpwByQ4hA52Em3USQ93Z";
  const event = (transaction: object = {}, extra: { properties?: string[]; secret?: string; event?: string } = {}) => {
    const t: Record<string, unknown> = {
      id: "1234-1610641025-49201",
      status: "APPROVED",
      amount_in_cents: 4490000,
      currency: "COP",
      payment_link_id: "3Z0Cfi",
      ...transaction,
    };
    const properties = extra.properties ?? ["transaction.id", "transaction.status", "transaction.amount_in_cents"];
    const signed = properties.map((p) => t[p.split(".")[1]]).join("");
    const checksum = createHash("sha256")
      .update(`${signed}1530291411${extra.secret ?? SECRET}`)
      .digest("hex");
    return {
      event: extra.event ?? "transaction.updated",
      data: { transaction: t },
      signature: { properties, checksum },
      timestamp: 1530291411,
    };
  };
  it("acepta un aviso firmado, también en mayúsculas o con otro orden de campos", () => {
    const e = event();
    expect(readEvent(e, SECRET)).toMatchObject({
      transaction: { payment_link_id: "3Z0Cfi", amount_in_cents: 4490000 },
    });
    e.signature.checksum = e.signature.checksum.toUpperCase();
    expect(readEvent(e, SECRET)).toHaveProperty("transaction");
    const properties = ["transaction.amount_in_cents", "transaction.id", "transaction.currency", "transaction.status"];
    expect(readEvent(event({}, { properties }), SECRET)).toHaveProperty("transaction");
  });
  it("rechaza firma falsa, valor alterado y campos importantes sin firmar", () => {
    expect(readEvent(event({}, { secret: "otro" }), SECRET)).toEqual({ error: "invalido" });
    const e = event();
    e.data.transaction.amount_in_cents = 100;
    expect(readEvent(e, SECRET)).toEqual({ error: "invalido" });
    expect(readEvent(event({}, { properties: ["transaction.id", "transaction.status"] }), SECRET)).toEqual({
      error: "invalido",
    });
    for (const p of ["transaction.nada", "__proto__.x", "transaction"]) {
      expect(readEvent(event({}, { properties: [p] }), SECRET)).toEqual({ error: "invalido" });
    }
    for (const bad of [null, {}, "x", { ...event(), signature: { properties: [], checksum: "" } }]) {
      expect(readEvent(bad, SECRET)).toEqual({ error: "invalido" });
    }
  });
  it("un aviso auténtico de otro tipo no es un error", () => {
    expect(readEvent(event({}, { event: "nequi_token.updated" }), SECRET)).toEqual({ error: "otro" });
  });

  const respond = (status: number, data: object) => {
    const f = vi.fn(async (...args: [string, RequestInit]) => {
      void args;
      return new Response(JSON.stringify({ data }), { status });
    });
    vi.stubGlobal("fetch", f);
    return f;
  };
  const link = () =>
    createPaymentLink(
      { publicKey: "pub_test_abcdefgh12345678", privateKey: "prv_test_x" },
      { name: "Pedido", description: "d", amount: 53000, expiresAt: new Date("2026-12-25T15:04:05.678Z") },
    );
  it("crea el link en el ambiente de la llave, de un solo uso, en centavos y con vencimiento en UTC", async () => {
    const f = respond(201, {
      id: "3Z0Cfi",
      merchant_public_key: "pub_test_abcdefgh12345678",
      amount_in_cents: 5300000,
    });
    expect(await link()).toEqual({ ok: true, data: { id: "3Z0Cfi" } });
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("https://sandbox.wompi.co/v1/payment_links");
    expect(JSON.parse(String(init.body))).toMatchObject({
      single_use: true,
      currency: "COP",
      amount_in_cents: 5300000,
      expires_at: "2026-12-25 15:04:05",
    });
  });
  it("no sirve un link de otro comercio, por otro valor o con error", async () => {
    respond(201, { id: "a", merchant_public_key: "pub_test_otro" });
    expect(await link()).toEqual({ ok: false, status: 401 });
    respond(201, { id: "a", amount_in_cents: 1 });
    expect(await link()).toEqual({ ok: false, status: 502 });
    respond(422, {});
    expect(await link()).toEqual({ ok: false, status: 422 });
    vi.stubGlobal("fetch", async () => {
      throw new Error("sin red");
    });
    expect(await link()).toEqual({ ok: false, status: 0 });
  });
});
