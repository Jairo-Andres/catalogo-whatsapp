import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { apiError, apiOk, bearer, dbError, readJson } from "@/lib/api";
import { ORDER_STATUSES } from "@/lib/orders";
import { createAnonClient } from "@/lib/supabase/anon";
import { dispatchPending } from "@/lib/webhooks/dispatch";

const schema = z.strictObject({ estado: z.enum(ORDER_STATUSES) });

/** PATCH /api/v1/pedidos/7K3M9Q  {"estado":"confirmado"} */
export async function PATCH(request: Request, { params }: RouteContext<"/api/v1/pedidos/[referencia]">) {
  const key = bearer(request);
  if (!key) return apiError(401, "Falta la clave: Authorization: Bearer mtw_…");
  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) return apiError(400, `Envía {"estado": "…"} con uno de: ${ORDER_STATUSES.join(", ")}`);
  const { data, error } = await createAnonClient().rpc("api_set_order_status", {
    p_key: key,
    p_reference: (await params).referencia,
    p_status: parsed.data.estado,
  });
  if (error) return dbError(error);
  revalidatePath("/[slug]", "layout");
  after(() => dispatchPending());
  return apiOk(data);
}
