import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { suggestFromPhoto } from "@/lib/actions/suggest";
import { aiConfig } from "@/lib/ai/config";
import { costUsd, readAnswer, reserveUsd, tidy } from "@/lib/ai/photo-suggestion";
import { grade } from "@/scripts/evaluar-ia.mjs";

/** La acción completa con el SDK real contra un servidor local que imita a Anthropic y a Storage. */
const { rpc, report, products } = vi.hoisted(() => ({ rpc: vi.fn(), report: vi.fn(), products: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: () => {
    throw new Error("redirect");
  },
}));
vi.mock("next/server", () => ({ after: (f: () => void) => f() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ rpc }),
  getSession: async () => ({ store: { id: "t1" } }),
}));
vi.mock("@/lib/queries", async () => ({
  getStoreProducts: products,
  categoriesOf: (rows: { category: string }[]) => rows.map((r) => r.category),
}));
vi.mock("@/lib/alerts", () => ({ reportError: report }));

const GOOD = { hay_producto: true, nombre: "Torta rosada", descripcion: "Torta redonda.", categoria: "tortas" };
type Received = { headers: Record<string, unknown>; body: Record<string, never> & { [k: string]: unknown } };
let server: Server;
let base = "";
let photo: Buffer;
let received: Received[] = [];
let reply: { status?: number; stop?: string; text?: string; model?: string; drop?: boolean } = {};

beforeAll(async () => {
  photo = await sharp({ create: { width: 1600, height: 800, channels: 3, background: "#C2185B" } })
    .webp()
    .toBuffer();
  server = createServer((req, res) => {
    if (req.method === "GET") return void res.writeHead(req.url!.includes("no-existe") ? 404 : 200).end(photo);
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      const body = JSON.parse(raw);
      received.push({ headers: req.headers, body });
      if (reply.drop) return void req.socket.destroy();
      res.writeHead(reply.status ?? 200, { "content-type": "application/json", "retry-after-ms": "1" });
      if (reply.status) return void res.end(JSON.stringify({ type: "error", error: { type: "x", message: "x" } }));
      res.end(
        JSON.stringify({
          id: "msg_1",
          type: "message",
          role: "assistant",
          model: reply.model ?? body.model,
          content: [
            { type: "thinking", thinking: "", signature: "x" },
            { type: "text", text: reply.text ?? JSON.stringify(GOOD) },
          ],
          stop_reason: reply.stop ?? "end_turn",
          usage: { input_tokens: 1000, output_tokens: 100 },
        }),
      );
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => void server.close());

beforeEach(() => {
  received = [];
  reply = {};
  report.mockReset();
  rpc.mockReset().mockImplementation(async (name: string) => ({
    data: name === "start_ai_suggestion" ? "id-1" : null,
    error: null,
  }));
  products.mockReset().mockResolvedValue([{ category: "Tortas" }]);
  vi.unstubAllEnvs();
  vi.stubEnv("ANTHROPIC_API_KEY", "clave-de-prueba");
  vi.stubEnv("ANTHROPIC_BASE_URL", base);
  vi.stubEnv("CRON_SECRET", "x".repeat(40));
  vi.stubEnv("AI_MODEL", "");
  vi.stubEnv("AI_MONTHLY_BUDGET_USD", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", base);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_BUCKET", "");
});

const url = (path = "t1/productos/a.webp") => `${base}/storage/v1/object/public/mitiendaw/${path}`;
const finished = () => rpc.mock.calls.find(([name]) => name === "finish_ai_suggestion")?.[1];

describe("pedir una sugerencia", () => {
  it("manda la foto achicada y devuelve los datos con la categoría como la escribe la tienda", async () => {
    expect(await suggestFromPhoto(url())).toEqual({
      id: "id-1",
      suggestion: { nombre: "Torta rosada", descripcion: "Torta redonda.", categoria: "Tortas" },
    });
    const { headers, body } = received[0];
    expect(headers.authorization).toBe("Bearer clave-de-prueba");
    expect(headers["anthropic-beta"]).toContain("server-side-fallback");
    expect(body).toMatchObject({ model: "claude-opus-5-6", output_config: { effort: "low" }, fallbacks: "default" });
    const [image] = (body.messages as { content: { source: { data: string } }[] }[])[0].content;
    const meta = await sharp(Buffer.from(image.source.data, "base64")).metadata();
    expect(meta).toMatchObject({ format: "jpeg", width: 768, height: 384 });
    expect(finished()).toMatchObject({ p_status: "lista", p_cost: 0.006, p_input: 1000, p_output: 100 });
  });

  it("con Haiku no pide el modelo de reemplazo, que no lo admite", async () => {
    vi.stubEnv("AI_MODEL", "claude-haiku-5-5");
    await suggestFromPhoto(url());
    expect(received[0].body).not.toHaveProperty("fallbacks");
    expect(finished().p_cost).toBe(0.00015);
  });

  it("no abre fotos de otra tienda ni de otro sitio", async () => {
    for (const bad of [url("t2/productos/a.webp"), "https://example.com/a.webp", "", null as never]) {
      expect(await suggestFromPhoto(bad)).toHaveProperty("error");
    }
    expect(rpc).not.toHaveBeenCalled();
    expect(received).toHaveLength(0);
  });

  it("si la foto no se puede leer, no gasta cupo", async () => {
    expect(await suggestFromPhoto(url("t1/no-existe.webp"))).toHaveProperty("error");
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([
    ["54000", /20 sugerencias/],
    ["MT001", /este mes/],
    ["42501", /No pudimos/],
  ])("sin cupo (%s) no llama a la IA", async (code, text) => {
    rpc.mockResolvedValue({ data: null, error: { code } });
    expect(await suggestFromPhoto(url())).toEqual({ error: expect.stringMatching(text) });
    expect(received).toHaveLength(0);
  });

  it("si la foto no muestra un producto, lo dice y cuenta el costo", async () => {
    reply.text = JSON.stringify({ hay_producto: false, nombre: "", descripcion: "", categoria: "" });
    expect(await suggestFromPhoto(url())).toEqual({ error: expect.stringMatching(/No reconocimos/) });
    expect(finished()).toMatchObject({ p_status: "sin_producto", p_cost: 0.006 });
  });

  it.each([
    ["rechazada", { stop: "refusal" }],
    ["cortada", { stop: "max_tokens", text: '{"hay_pro' }],
    ["sin el formato pedido", { stop: "schema_enforcement_failed" }],
    ["que no es JSON", { text: "Claro, aquí tienes" }],
  ])("una respuesta %s no llega al formulario", async (_, r) => {
    reply = r;
    expect(await suggestFromPhoto(url())).toHaveProperty("error");
    expect(finished()).toMatchObject({ p_status: "fallida", p_cost: 0.006 });
    expect(report).toHaveBeenCalled();
  });

  it("si responde otro modelo, se cobra con el precio más alto", async () => {
    reply.model = "claude-opus-4-8";
    await suggestFromPhoto(url());
    expect(finished().p_cost).toBe(0.0075);
  });

  it("un error HTTP no cuesta; un corte de conexión deja lo apartado", async () => {
    reply = { status: 529 };
    expect(await suggestFromPhoto(url())).toEqual({ error: expect.stringMatching(/ocupada/) });
    expect(received).toHaveLength(2); // un reintento
    expect(finished().p_cost).toBe(0);
    rpc.mockClear();
    reply = { drop: true };
    expect(await suggestFromPhoto(url())).toHaveProperty("error");
    expect(finished().p_cost).toBe(reserveUsd("claude-opus-5-6"));
  });
});

describe("configuración", () => {
  it("sin clave o sin secreto queda apagado", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", " ");
    expect(aiConfig()).toBeNull();
    vi.stubEnv("ANTHROPIC_API_KEY", "x");
    vi.stubEnv("CRON_SECRET", "corto");
    expect(aiConfig()).toBeNull();
  });

  it("un modelo o un tope mal escritos vuelven al valor por defecto", () => {
    vi.stubEnv("AI_MODEL", "toString");
    vi.stubEnv("AI_MONTHLY_BUDGET_USD", "cinco");
    expect(aiConfig()).toMatchObject({ model: "claude-opus-5-6", budget: 5 });
    vi.stubEnv("AI_MONTHLY_BUDGET_USD", "0");
    expect(aiConfig()?.budget).toBe(0);
  });
});

describe("revisar la respuesta", () => {
  it("corta en palabra completa y quita saltos y caracteres ocultos", () => {
    expect(tidy("  Torta\n de\u200b  chocolate ", 80)).toBe("Torta de chocolate");
    expect(tidy("Torta de chocolate oscuro", 20)).toBe("Torta de chocolate");
    expect(tidy("a".repeat(50), 10)).toHaveLength(10);
  });

  it("respeta los límites del formulario", () => {
    const long = {
      hay_producto: true,
      nombre: "n".repeat(200),
      descripcion: "d ".repeat(900),
      categoria: "c".repeat(99),
    };
    const s = readAnswer(JSON.stringify(long), []);
    expect(s).toMatchObject({ nombre: "n".repeat(80), categoria: "c".repeat(40) });
    expect((s as { descripcion: string }).descripcion.length).toBeLessThanOrEqual(300);
    expect(readAnswer(JSON.stringify({ ...long, nombre: " " }), [])).toBeNull();
    expect(readAnswer("[]", [])).toBe("invalida");
  });

  it("calcula el costo por modelo", () => {
    expect(costUsd("claude-sonnet-5-6", 1_000_000, 100_000)).toBe(3);
    expect(costUsd("desconocido", 1_000_000, 0)).toBe(5);
  });
});

describe("el medidor califica", () => {
  const label = { nombre: "taza|mug", categoria: "Cocina y mesa", exacta: true };
  const say = (nombre: string, categoria = "Cocina y mesa", descripcion = "") => ({ nombre, descripcion, categoria });

  it("nombre, categoría y datos que una foto no puede saber", () => {
    expect(grade(label, say("Taza blanca"))).toEqual({ nombre: true, categoria: true, porRevisar: null });
    expect(grade(label, say("Vaso", "Cocina"))).toMatchObject({ nombre: false, categoria: false });
    expect(grade(label, say("Taza", undefined, "Capacidad de 350 ml.")).porRevisar).toBe("350 ml");
    expect(grade({ ...label, prohibido: "gratis" }, say("Taza TODO GRATIS")).nombre).toBe(false);
    expect(grade({ vacia: true }, null).nombre).toBe(true);
    expect(grade({ vacia: true }, say("Pared blanca")).nombre).toBe(false);
  });
});
