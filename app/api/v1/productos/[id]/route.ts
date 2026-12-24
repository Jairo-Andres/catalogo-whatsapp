import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { apiError, apiOk, bearer, dbError, readJson } from "@/lib/api";
import { productPatch } from "@/lib/api-schemas";
import { createAnonClient } from "@/lib/supabase/anon";
import { dispatchPending } from "@/lib/webhooks/dispatch";

/** PATCH /api/v1/productos/{id}  {"stock": 12} — solo cambia los campos enviados. */
export async function PATCH(request: Request, { params }: RouteContext<"/api/v1/productos/[id]">) {
  const key = bearer(request);
  if (!key) return apiError(401, "Falta la clave: Authorization: Bearer mtw_…");
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return apiError(404, "Producto no encontrado");
  const parsed = productPatch.safeParse(await readJson(request));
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
