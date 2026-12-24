import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { openApiDocument } from "@/lib/openapi";
import { postmanCollection } from "@/lib/postman";

const root = path.resolve(__dirname, "../..");
const doc = openApiDocument("https://catalogo-whatsapp-sandy.vercel.app");
const file = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

describe("contrato de la API", () => {
  // Si cambias la API: npm test -- -u, y revisa la diferencia antes de guardarla.
  it("docs/api/openapi.json está al día", async () => {
    await expect(file(doc)).toMatchFileSnapshot("../../docs/api/openapi.json");
  });

  it("la colección de Postman está al día", async () => {
    await expect(file(postmanCollection())).toMatchFileSnapshot("../../docs/api/postman.json");
  });

  it("documenta todas las rutas de app/api/v1, y solo esas", () => {
    const base = path.join(root, "app/api/v1");
    const routes = readdirSync(base, { recursive: true, encoding: "utf8" })
      .filter((f) => f.endsWith("route.ts"))
      .map((f) => `/api/v1/${path.dirname(f).split(path.sep).join("/")}`.replace(/\[(\w+)\]/g, "{$1}"));
    expect(Object.keys(doc.paths).sort()).toEqual(routes.sort());
  });

  it("no deja referencias rotas ni operaciones sin 401, 403 y 429", () => {
    const refs = [...file(doc).matchAll(/"#\/components\/schemas\/(\w+)"/g)].map((m) => m[1]);
    for (const name of refs) expect(doc.components.schemas).toHaveProperty(name);
    for (const methods of Object.values(doc.paths)) {
      for (const op of Object.values(methods)) {
        expect(Object.keys(op.responses)).toEqual(expect.arrayContaining(["200", "401", "403", "429"]));
      }
    }
  });

  it("la colección prueba cada operación con éxito", () => {
    const tried = postmanCollection().item.filter((i) => i.name.startsWith("200"));
    const seen = new Set(
      tried.map(
        (i) => `${i.request.method} ${i.request.url.path.slice(2, 3)}${i.request.url.path.length > 3 ? "/{}" : ""}`,
      ),
    );
    expect([...seen].sort()).toEqual(["GET pedidos", "GET productos", "PATCH pedidos/{}", "PATCH productos/{}"]);
  });
});
