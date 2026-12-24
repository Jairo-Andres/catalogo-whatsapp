import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { apiError, apiOk, bearer, dbError, readJson } from "@/lib/api";
import { LIMITS } from "@/lib/site";
import { createAnonClient } from "@/lib/supabase/anon";
import { dispatchPending } from "@/lib/webhooks/dispatch";

const price = z.int().min(0).max(999_999_999);
const schema = z
  .strictObject({
    precio: price.optional(),
    precio_oferta: price.nullable().optional(),
    stock: z.int().min(0).max(1_000_000).nullable().optional(),
    estado: z.enum(["disponible", "agotado", "vendido"]).optional(),
    variantes: z
      .array(
        z.strictObject({
          id: z.uuid(),
          stock: z.int().min(0).max(100_000).nullable().optional(),
          precio: price.nullable().optional(),
        }),
      )
      .min(1)
      .max(LIMITS.variantsPerProduct)
      .optional(),
  })
  .refine((o) => Object.keys(o).length > 0);

/** PATCH /api/v1/productos/{id}  {"stock": 12} — solo cambia los campos enviados. */
export async function PATCH(request: Request, { params }: RouteContext<"/api/v1/productos/[id]">) {
  const key = bearer(request);
  if (!key) return apiError(401, "Falta la clave: Authorization: Bearer mtw_…");
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return apiError(404, "Producto no encontrado");
  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) return apiError(400, "Envía al menos uno de: precio, precio_oferta, stock, estado, variantes");
  const { data, error } = await createAnonClient().rpc("api_update_product", {
    p_key: key,
    p_product_id: id.data,
    p_patch: parsed.data,
  });
  if (error) return dbError(error);
  revalidatePath("/[slug]", "layout");
  after(() => dispatchPending());
  return apiOk(data);
}
