import { z } from "zod";
import {
  errorOut,
  listOrdersQuery,
  orderOut,
  orderPatch,
  productOut,
  productPatch,
  REFERENCE_PATTERN,
} from "@/lib/api-schemas";
import { SITE_NAME } from "@/lib/site";

type Json = Record<string, unknown>;

/** Sin "$schema": en OpenAPI 3.1 el dialecto lo define el documento. */
export function jsonSchema(schema: z.ZodType, io: "input" | "output" = "output"): Json {
  const out = {
    ...(z.toJSONSchema(schema, {
      io,
      override: ({ jsonSchema: s }) => {
        // "format" ya lo dice; la expresión regular de Zod solo estorba a quien lee el documento.
        if (s.format) delete s.pattern;
        if (s.maximum === Number.MAX_SAFE_INTEGER) delete s.maximum;
        if (s.minimum === Number.MIN_SAFE_INTEGER) delete s.minimum;
      },
    }) as Json),
  };
  delete out.$schema;
  return out;
}

const ERRORS: Record<number, string> = {
  400: "Filtros o cuerpo mal formados",
  401: "Falta la clave o no es válida",
  403: "La clave no tiene ese permiso, o la tienda está suspendida",
  404: "No existe en tu tienda",
  409: "Cambio no permitido: por ejemplo, un salto de estado o falta de stock",
  422: "No cumple las reglas del producto: por ejemplo, oferta mayor que el precio",
  429: "Más de 120 peticiones en un minuto. Espera lo que indica `Retry-After`",
  500: "Error interno",
};

const json = (schema: Json, example?: unknown) => ({
  "application/json": { schema, ...(example === undefined ? {} : { example }) },
});
const errors = (...codes: number[]) =>
  Object.fromEntries(
    codes.map((code) => [
      String(code),
      {
        description: ERRORS[code],
        ...(code === 429
          ? { headers: { "Retry-After": { schema: { type: "integer" }, description: "Segundos de espera" } } }
          : {}),
        content: json({ $ref: "#/components/schemas/Error" }),
      },
    ]),
  );
const ok = (description: string, schema: Json) => ({
  "200": { description, content: json({ type: "object", required: ["datos"], properties: { datos: schema } }) },
});
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const list = (name: string) => ({ type: "array", items: ref(name) });

const query = jsonSchema(listOrdersQuery, "input") as { properties: Record<string, Json> };

/** Documento OpenAPI 3.1 de la API v1, generado de los mismos esquemas con los que valida. */
export function openApiDocument(serverUrl: string) {
  return {
    openapi: "3.1.0",
    info: {
      title: `API de ${SITE_NAME}`,
      version: "1.0.0",
      description:
        "Lee y actualiza los pedidos y productos de una tienda. La clave se crea en Panel → Integraciones, con los permisos que elijas, y solo sirve para esa tienda.",
      license: { name: "MIT", identifier: "MIT" },
    },
    servers: [{ url: serverUrl }],
    security: [{ clave: [] }],
    tags: [{ name: "Pedidos" }, { name: "Productos" }],
    paths: {
      "/api/v1/pedidos": {
        get: {
          operationId: "listarPedidos",
          tags: ["Pedidos"],
          summary: "Listar pedidos",
          description: "Del más nuevo al más viejo. Permiso: `pedidos:leer`.",
          parameters: Object.entries(query.properties).map(([name, { description, ...schema }]) => ({
            name,
            in: "query",
            required: false,
            description,
            schema,
          })),
          responses: { ...ok("Pedidos de la tienda", list("Pedido")), ...errors(400, 401, 403, 429, 500) },
        },
      },
      "/api/v1/pedidos/{referencia}": {
        patch: {
          operationId: "cambiarEstadoPedido",
          tags: ["Pedidos"],
          summary: "Cambiar el estado de un pedido",
          description:
            "Confirmar descuenta el stock y registra la venta; cancelar los devuelve. Permiso: `pedidos:escribir`.",
          parameters: [
            {
              name: "referencia",
              in: "path",
              required: true,
              description: "Código del pedido",
              schema: { type: "string", pattern: REFERENCE_PATTERN.source },
              example: "7K3M9Q",
            },
          ],
          requestBody: { required: true, content: json(ref("CambioPedido"), { estado: "confirmado" }) },
          responses: { ...ok("Pedido actualizado", ref("Pedido")), ...errors(400, 401, 403, 404, 409, 429, 500) },
        },
      },
      "/api/v1/productos": {
        get: {
          operationId: "listarProductos",
          tags: ["Productos"],
          summary: "Listar productos",
          description: "Todos los productos de la tienda, con sus tallas y colores. Permiso: `productos:leer`.",
          responses: { ...ok("Productos de la tienda", list("Producto")), ...errors(401, 403, 429, 500) },
        },
      },
      "/api/v1/productos/{id}": {
        patch: {
          operationId: "actualizarProducto",
          tags: ["Productos"],
          summary: "Actualizar precio, stock o estado",
          description:
            "Solo cambia los campos enviados. Si el producto tiene tallas o colores, el stock va en `variantes`. Permiso: `productos:escribir`.",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          requestBody: { required: true, content: json(ref("CambioProducto"), { stock: 12 }) },
          responses: {
            ...ok("Producto actualizado", ref("Producto")),
            ...errors(400, 401, 403, 404, 409, 422, 429, 500),
          },
        },
      },
    },
    components: {
      securitySchemes: { clave: { type: "http", scheme: "bearer", description: "Clave de la tienda: `mtw_…`" } },
      schemas: {
        Pedido: jsonSchema(orderOut),
        Producto: jsonSchema(productOut),
        CambioPedido: jsonSchema(orderPatch, "input"),
        CambioProducto: { ...jsonSchema(productPatch, "input"), minProperties: 1 },
        Error: jsonSchema(errorOut),
      },
    },
  };
}
