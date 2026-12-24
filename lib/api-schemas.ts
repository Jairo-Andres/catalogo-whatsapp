import { z } from "zod";
import { ORDER_STATUSES } from "@/lib/orders";
import { LIMITS } from "@/lib/site";

/**
 * Entradas y salidas de la API v1. Las rutas validan con estos esquemas y la documentación
 * (lib/openapi.ts) se genera de ellos, así que no pueden decir cosas distintas.
 */
export const REFERENCE_PATTERN = /^[2-9A-HJ-NP-Z]{6}$/;
const status = z.enum(ORDER_STATUSES);
const price = z.int().min(0).max(999_999_999);

export const listOrdersQuery = z.object({
  estado: status.optional().describe("Solo los pedidos en este estado"),
  antes_de: z.iso
    .datetime({ offset: true })
    .optional()
    .describe("Para paginar: el `creado_en` del último pedido recibido"),
  limite: z.coerce.number().int().min(1).max(100).default(50).describe("Pedidos por respuesta"),
});

export const orderPatch = z.strictObject({ estado: status });

export const productPatch = z
  .strictObject({
    precio: price.optional(),
    precio_oferta: price.nullable().optional().describe("Menor que `precio`; `null` quita la oferta"),
    stock: z.int().min(0).max(1_000_000).nullable().optional().describe("`null` = sin control de stock"),
    estado: z.enum(["disponible", "agotado", "vendido"]).optional(),
    variantes: z
      .array(
        z.strictObject({
          id: z.uuid(),
          stock: z.int().min(0).max(100_000).nullable().optional(),
          precio: price.nullable().optional().describe("`null` = usa el precio del producto"),
        }),
      )
      .min(1)
      .max(LIMITS.variantsPerProduct)
      .optional(),
  })
  .refine((o) => Object.keys(o).length > 0);

const timestamp = z.iso.datetime({ offset: true });

export const orderOut = z.object({
  referencia: z.string().regex(REFERENCE_PATTERN).describe("El código que el cliente ve en WhatsApp"),
  estado: status,
  entrega: z.enum(["domicilio", "recoger"]).nullable(),
  zona_entrega: z.string().nullable(),
  valor_domicilio: z.number(),
  cupon: z.string().nullable(),
  descuento: z.number(),
  total: z.number().describe("Productos más `valor_domicilio`, con el cupón ya restado"),
  moneda: z.literal("COP"),
  origen: z.string().describe("De dónde llegó: whatsapp, instagram, facebook, qr o directo"),
  creado_en: timestamp,
  actualizado_en: timestamp,
  productos: z.array(
    z.object({
      producto_id: z.uuid().nullable().describe("`null` si el producto se borró"),
      variante_id: z.uuid().nullable(),
      nombre: z.string(),
      cantidad: z.int(),
      precio_unitario: z.number(),
    }),
  ),
});

export const productOut = z.object({
  id: z.uuid(),
  codigo_externo: z.string().nullable().describe("Código en Shopify, WooCommerce o la plantilla"),
  nombre: z.string(),
  descripcion: z.string().nullable(),
  precio: z.number(),
  precio_oferta: z.number().nullable(),
  stock: z.int().nullable(),
  unico: z.boolean(),
  estado: z.enum(["disponible", "agotado", "vendido"]),
  actualizado_en: timestamp,
  variantes: z.array(
    z.object({
      id: z.uuid(),
      talla: z.string().nullable(),
      color: z.string().nullable(),
      precio: z.number(),
      stock: z.int().nullable(),
    }),
  ),
});

export const errorOut = z.object({ error: z.string() });
