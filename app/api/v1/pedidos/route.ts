import type { NextRequest } from "next/server";
import { apiError, apiOk, bearer, dbError } from "@/lib/api";
import { listOrdersQuery } from "@/lib/api-schemas";
import { createAnonClient } from "@/lib/supabase/anon";

/** GET /api/v1/pedidos?estado=nuevo&limite=50&antes_de=2026-12-23T00:00:00Z */
export async function GET(request: NextRequest) {
  const key = bearer(request);
  if (!key) return apiError(401, "Falta la clave: Authorization: Bearer mtw_…");
  const parsed = listOrdersQuery.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return apiError(400, "Filtros no válidos: revisa estado, limite (1 a 100) y antes_de");
  const { data, error } = await createAnonClient().rpc("api_list_orders", {
    p_key: key,
    p_status: parsed.data.estado,
    p_before: parsed.data.antes_de,
    p_limit: parsed.data.limite,
  });
  return error ? dbError(error) : apiOk(data);
}
