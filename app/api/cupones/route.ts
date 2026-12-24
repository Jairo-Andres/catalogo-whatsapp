import { after } from "next/server";
import { z } from "zod";
import { reportError } from "@/lib/alerts";
import { apiError, apiOk } from "@/lib/api";
import { createAnonClient } from "@/lib/supabase/anon";

const schema = z.object({ tienda: z.uuid(), codigo: z.string().regex(/^[A-Z0-9]{3,20}$/) });

/** ¿Sirve este cupón hoy en esta tienda? El descuento lo vuelve a comprobar la base al guardar el pedido. */
export async function GET(request: Request) {
  const parsed = schema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return apiError(404, "Ese cupón no existe o ya venció");
  const { data, error } = await createAnonClient().rpc("check_coupon", {
    p_store_id: parsed.data.tienda,
    p_code: parsed.data.codigo,
  });
  if (error) {
    after(() => reportError("consultar cupón", error));
    return apiError(500, "No pudimos revisar el cupón");
  }
  return data ? apiOk(data) : apiError(404, "Ese cupón no existe o ya venció");
}
