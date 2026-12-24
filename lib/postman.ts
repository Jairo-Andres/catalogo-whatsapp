import { jsonSchema } from "@/lib/openapi";
import { errorOut, orderOut, productOut } from "@/lib/api-schemas";

/** Datos fijos de la tienda de demostración local (scripts/demo.mjs). No existen en producción. */
export const DEMO = {
  key: `mtw_${"de".repeat(32)}`,
  readOnlyKey: `mtw_${"ad".repeat(32)}`,
  newOrder: "DEM222",
};

type Json = Record<string, unknown>;
const listOf = (item: Json): Json => ({ type: "array", minItems: 1, items: item });
const data = (schema: Json): Json => ({ type: "object", required: ["datos"], properties: { datos: schema } });

const order = jsonSchema(orderOut);
const product = jsonSchema(productOut);

type Case = {
  name: string;
  method?: "GET" | "PATCH";
  path: string;
  body?: unknown;
  auth?: string | null;
  status: number;
  schema?: Json;
  extra?: string[];
};

const CASES: Case[] = [
  {
    name: "Listar pedidos",
    path: "pedidos?limite=5",
    status: 200,
    schema: data(listOf(order)),
    extra: [
      'pm.test("Respeta el límite", () => pm.expect(pm.response.json().datos.length).to.be.at.most(5));',
      'pm.test("Van del más nuevo al más viejo", () => { const f = pm.response.json().datos.map((p) => Date.parse(p.creado_en)); pm.expect(f).to.eql([...f].sort((a, b) => b - a)); });',
    ],
  },
  {
    name: "Filtrar por estado",
    path: "pedidos?estado=nuevo",
    status: 200,
    schema: data(listOf(order)),
    extra: [
      'pm.test("Todos son nuevos", () => pm.response.json().datos.forEach((p) => pm.expect(p.estado).to.eql("nuevo")));',
    ],
  },
  { name: "Límite fuera de rango", path: "pedidos?limite=101", status: 400 },
  { name: "Sin clave", path: "pedidos", auth: null, status: 401 },
  { name: "Clave inventada", path: "pedidos", auth: `mtw_${"0".repeat(64)}`, status: 401 },
  {
    name: "Clave sin permiso de escribir",
    method: "PATCH",
    path: "pedidos/{{pedidoNuevo}}",
    body: { estado: "confirmado" },
    auth: "{{claveSoloLectura}}",
    status: 403,
  },
  {
    name: "Saltar de nuevo a entregado",
    method: "PATCH",
    path: "pedidos/{{pedidoNuevo}}",
    body: { estado: "entregado" },
    status: 409,
  },
  {
    name: "Confirmar un pedido",
    method: "PATCH",
    path: "pedidos/{{pedidoNuevo}}",
    body: { estado: "confirmado" },
    status: 200,
    schema: data(order),
    extra: ['pm.test("Quedó confirmado", () => pm.expect(pm.response.json().datos.estado).to.eql("confirmado"));'],
  },
  {
    name: "Pedido que no existe",
    method: "PATCH",
    path: "pedidos/ZZZZZZ",
    body: { estado: "confirmado" },
    status: 404,
  },
  {
    name: "Listar productos",
    path: "productos",
    status: 200,
    schema: data(listOf(product)),
    extra: [
      "const productos = pm.response.json().datos;",
      'pm.collectionVariables.set("productoId", productos.find((p) => !p.variantes.length && p.stock !== null).id);',
      'pm.collectionVariables.set("conTallasId", productos.find((p) => p.variantes.length).id);',
    ],
  },
  {
    name: "Cambiar el stock",
    method: "PATCH",
    path: "productos/{{productoId}}",
    body: { stock: 12 },
    status: 200,
    schema: data(product),
    extra: ['pm.test("Quedó en 12", () => pm.expect(pm.response.json().datos.stock).to.eql(12));'],
  },
  {
    name: "Stock general en un producto con tallas",
    method: "PATCH",
    path: "productos/{{conTallasId}}",
    body: { stock: 12 },
    status: 409,
  },
  {
    name: "Oferta mayor que el precio",
    method: "PATCH",
    path: "productos/{{productoId}}",
    body: { precio: 1000, precio_oferta: 2000 },
    status: 422,
  },
  {
    name: "Campo que no existe",
    method: "PATCH",
    path: "productos/{{productoId}}",
    body: { nombre: "Otro" },
    status: 400,
  },
];

const bearer = (token: string) => ({ type: "bearer", bearer: [{ key: "token", value: token, type: "string" }] });

function item(c: Case) {
  const [path, search] = c.path.split("?");
  const schema = c.schema ?? jsonSchema(errorOut);
  return {
    name: `${c.status} · ${c.name}`,
    request: {
      method: c.method ?? "GET",
      header: c.body ? [{ key: "Content-Type", value: "application/json" }] : [],
      ...(c.auth === undefined ? {} : { auth: c.auth === null ? { type: "noauth" } : bearer(c.auth) }),
      ...(c.body ? { body: { mode: "raw", raw: JSON.stringify(c.body, null, 2) } } : {}),
      url: {
        raw: `{{baseUrl}}/api/v1/${c.path}`,
        host: ["{{baseUrl}}"],
        path: ["api", "v1", ...path.split("/")],
        ...(search ? { query: search.split("&").map((q) => ({ key: q.split("=")[0], value: q.split("=")[1] })) } : {}),
      },
    },
    event: [
      {
        listen: "test",
        script: {
          type: "text/javascript",
          exec: [
            `pm.test("Responde ${c.status}", () => pm.response.to.have.status(${c.status}));`,
            `pm.test("Cumple el contrato", () => pm.response.to.have.jsonSchema(${JSON.stringify(schema)}));`,
            ...(c.extra ?? []),
          ],
        },
      },
    ],
  };
}

/** Colección de Postman: cada caso revisa el código HTTP y que la respuesta cumpla el contrato publicado. */
export function postmanCollection() {
  return {
    info: {
      name: "MiTiendaW · API v1",
      description:
        "Se ejecuta en orden contra la tienda de demostración local (npm run demo). Para tu tienda, cambia baseUrl y clave; las peticiones PATCH modifican datos reales.",
      schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
    },
    auth: bearer("{{clave}}"),
    variable: [
      { key: "baseUrl", value: "http://localhost:3000" },
      { key: "clave", value: DEMO.key },
      { key: "claveSoloLectura", value: DEMO.readOnlyKey },
      { key: "pedidoNuevo", value: DEMO.newOrder },
      { key: "productoId", value: "" },
      { key: "conTallasId", value: "" },
    ],
    item: CASES.map(item),
  };
}
