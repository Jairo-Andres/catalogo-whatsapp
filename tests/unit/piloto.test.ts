import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { describeError } from "@/lib/alert-text";
import { orderEmail, type OrderData } from "@/lib/order-email";
import { newPasswordSchema, storeSchema } from "@/lib/validators";
import { buildOrderMessage } from "@/lib/whatsapp";

const rpc = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/anon", () => ({ createAnonClient: () => ({ rpc }) }));

const order: OrderData = {
  referencia: "7K3M9Q",
  entrega: "domicilio",
  zona_entrega: "Chapinero",
  valor_domicilio: 5000,
  cupon: null,
  descuento: 0,
  total: 53000,
  productos: [{ nombre: "Torta <b>", cantidad: 2, precio_unitario: 24000 }],
};
const digits = (s: string) => s.replace(/[^\d]/g, "");

describe("domicilio por zona", () => {
  const base = {
    storeName: "Dulces",
    storeUrl: "https://x.co/dulces",
    lines: [{ name: "Torta", quantity: 2, unitPrice: 24000 }],
    delivery: "domicilio" as const,
  };
  const total = (m: string) => digits(m.split("\n").find((l) => l.startsWith("*Total"))!);

  it("suma el valor de la zona al total del mensaje", () => {
    const m = buildOrderMessage({ ...base, zone: { name: "Chapinero", price: 5000 } });
    expect(m).toContain("• Domicilio a Chapinero:");
    expect(total(m)).toBe("53000");
  });
  it("sin zona elegida avisa que falta acordar; sin zonas en la tienda no cambia nada", () => {
    expect(buildOrderMessage({ ...base, zone: null })).toContain("* + domicilio por acordar");
    const m = buildOrderMessage(base);
    expect(m).not.toContain("acordar");
    expect(total(m)).toBe("48000");
  });

  const store = { name: "Dulces", slug: "dulces", whatsapp: "3001234567", whatsapp_public_ok: "on" };
  const zones = (z: unknown) => storeSchema.safeParse({ ...store, delivery_zones: JSON.stringify(z) });
  it("acepta zonas válidas y ninguna", () => {
    expect(zones([{ name: " Chapinero ", price: 0 }]).data?.delivery_zones).toEqual([{ name: "Chapinero", price: 0 }]);
    expect(storeSchema.safeParse(store).data?.delivery_zones).toEqual([]);
  });
  it.each([
    ["sin valor", [{ name: "Suba", price: null }]],
    ["negativa", [{ name: "Suba", price: -1 }]],
    ["con decimales", [{ name: "Suba", price: 1.5 }]],
    ["sin nombre", [{ name: "", price: 1000 }]],
    [
      "repetida",
      [
        { name: "Suba", price: 1 },
        { name: "suba", price: 2 },
      ],
    ],
    ["demasiadas", Array.from({ length: 21 }, (_, i) => ({ name: `Zona ${i}`, price: 1 }))],
    ["que no es lista", { name: "Suba" }],
  ])("rechaza una zona %s", (_n, z) => {
    expect(zones(z).success).toBe(false);
  });
  it("rechaza JSON roto sin lanzar", () => {
    expect(storeSchema.safeParse({ ...store, delivery_zones: "[{" }).success).toBe(false);
  });
});

describe("correo de pedido nuevo", () => {
  it("lleva código, productos, domicilio y enlace, con el HTML escapado", () => {
    const m = orderEmail("v@example.test", "Dulces & más", order, "https://x.co");
    expect(m.subject).toContain("#7K3M9Q");
    expect(m.text).toContain("Domicilio (Chapinero)");
    expect(m.text).toContain("https://x.co/panel/pedidos?codigo=7K3M9Q");
    expect(m.html).toContain("Torta &lt;b&gt;");
    expect(m.html).toContain("Dulces &amp; más");
    expect(m.html).not.toContain("<b>");
  });
  it("sin zona dice que el valor está por acordar", () => {
    expect(orderEmail("v@example.test", "D", { ...order, zona_entrega: null }, "https://x.co").text).toContain(
      "valor por acordar",
    );
  });
});

describe("alertas", () => {
  it("quita correos, claves y teléfonos del detalle", () => {
    const d = describeError(new Error("falló ana@correo.com con sb_secret_abc123 y +57 300 123 4567"));
    expect(d).toBe("falló [correo] con [clave] y [número]");
  });
  it("usa el código y aguanta valores raros", () => {
    expect(describeError({ code: "42501", message: "No autorizado" })).toBe("42501 · No autorizado");
    expect(describeError(undefined)).toBe("Error sin detalle");
    expect(describeError("x".repeat(999))).toHaveLength(200);
  });

  const send = vi.fn(async () => new Response("{}", { status: 200 }));
  beforeEach(() => {
    vi.resetModules();
    rpc.mockReset();
    send.mockClear();
    vi.stubGlobal("fetch", send);
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("CRON_SECRET", "s".repeat(32));
    vi.stubEnv("RESEND_API_KEY", "re_prueba");
    vi.stubEnv("EMAIL_FROM", "MiTiendaW <avisos@example.test>");
    vi.stubEnv("ALERT_EMAIL", "admin@example.test");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("envía la primera y no repite la misma", async () => {
    rpc.mockResolvedValue({ data: true, error: null });
    const { reportError } = await import("@/lib/alerts");
    await reportError("guardar pedido", "x");
    await reportError("guardar pedido", "x");
    expect(send).toHaveBeenCalledTimes(1);
  });
  it("respeta el tope que lleva la base, pero avisa si la base está caída", async () => {
    const { reportError } = await import("@/lib/alerts");
    rpc.mockResolvedValueOnce({ data: false, error: null });
    await reportError("a", "x");
    expect(send).not.toHaveBeenCalled();
    rpc.mockResolvedValueOnce({ data: null, error: { code: "500" } });
    await reportError("b", "x");
    expect(send).toHaveBeenCalledTimes(1);
  });
  it("sin configurar no envía y nunca lanza", async () => {
    vi.stubEnv("ALERT_EMAIL", "");
    const { reportError } = await import("@/lib/alerts");
    await expect(reportError("a", "x")).resolves.toBeUndefined();
    expect(send).not.toHaveBeenCalled();
  });

  it("un correo que falla se cierra con su motivo y no se da por enviado", async () => {
    rpc.mockImplementation(async (name: string) =>
      name === "claim_order_emails"
        ? { data: [{ id: "o1", email: "v@example.test", store_name: "D", order_data: order }], error: null }
        : { data: false, error: null },
    );
    send.mockResolvedValueOnce(new Response("{}", { status: 500 }));
    const { sendOrderEmails } = await import("@/lib/order-notices");
    expect(await sendOrderEmails()).toEqual({ sent: 0, failed: 1 });
    expect(rpc).toHaveBeenCalledWith(
      "finish_order_email",
      expect.objectContaining({ p_id: "o1", p_error: expect.stringContaining("500") }),
    );
    const [, init] = send.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.headers).toMatchObject({ "Idempotency-Key": "pedido-o1" });
  });
});

it("la contraseña nueva debe coincidir y tener 8 caracteres", () => {
  const ok = (a: string, b: string) => newPasswordSchema.safeParse({ new_password: a, confirm_password: b }).success;
  expect([ok("Clave-123", "Clave-123"), ok("Clave-123", "Clave-124"), ok("corta", "corta")]).toEqual([
    true,
    false,
    false,
  ]);
});
