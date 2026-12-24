import { after } from "next/server";
import { z } from "zod";
import { reportError } from "@/lib/alerts";
import { apiError, apiOk, readJson } from "@/lib/api";
import { sendOrderEmails } from "@/lib/order-notices";
import { createAnonClient } from "@/lib/supabase/anon";
import { dispatchPending } from "@/lib/webhooks/dispatch";
import { LIMITS } from "@/lib/site";

const schema = z.object({
  tienda: z.uuid(),
  referencia: z.string().regex(/^[2-9A-HJ-NP-Z]{6}$/),
  visitante: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  entrega: z.enum(["domicilio", "recoger"]).nullable(),
  zona: z.string().min(2).max(40).optional(),
  cupon: z
    .string()
    .regex(/^[A-Z0-9]{3,20}$/)
    .optional(),
  origen: z.string().max(20),
  productos: z
    .array(
      z.object({ id: z.uuid(), variante: z.uuid().optional(), cantidad: z.int().min(1).max(LIMITS.cartQtyPerItem) }),
    )
    .min(1)
    .max(LIMITS.cartDistinctItems),
});

/** Guarda el pedido que el cliente está enviando por WhatsApp. No recibe nombre ni nota. */
export async function POST(request: Request) {
  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) return apiError(400, "Pedido no válido");
  const p = parsed.data;
  const { data, error } = await createAnonClient().rpc("create_order", {
    p_store_id: p.tienda,
    p_reference: p.referencia,
    p_items: p.productos.map((i) => ({ product_id: i.id, variant_id: i.variante, quantity: i.cantidad })),
    p_visitor_id: p.visitante,
    p_delivery: p.entrega ?? undefined,
    p_source: p.origen,
    p_zone: p.zona,
    p_coupon: p.cupon,
  });
  if (error) {
    if (error.code === "54000") return apiError(429, error.message);
    if (error.code === "22023") return apiError(409, error.message);
    after(() => reportError("guardar pedido", error));
    return apiError(500, "No se pudo guardar el pedido");
  }
  if (data) after(() => Promise.all([dispatchPending(), sendOrderEmails()]));
  return apiOk({ referencia: p.referencia, nuevo: data });
}
