import type { NextRequest } from "next/server";
import { z } from "zod";
import { apiError, apiOk, bearer, dbError } from "@/lib/api";
import { ORDER_STATUSES } from "@/lib/orders";
import { createAnonClient } from "@/lib/supabase/anon";

const query = z.object({
  estado: z.enum(ORDER_STATUSES).optional(),
  antes_de: z.iso.datetime({ offset: true }).optional(),
  limite: z.coerce.number().int().min(1).max(100).default(50),
});

/** GET /api/v1/pedidos?estado=nuevo&limite=50&antes_de=2026-12-23T00:00:00Z */
export async function GET(request: NextRequest) {
  const key = bearer(request);
  if (!key) return apiError(401, "Falta la clave: Authorization: Bearer mtw_…");
  const parsed = query.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return apiError(400, "Filtros no válidos: revisa estado, limite (1 a 100) y antes_de");
  const { data, error } = await createAnonClient().rpc("api_list_orders", {
    p_key: key,
    p_status: parsed.data.estado,
    p_before: parsed.data.antes_de,
    p_limit: parsed.data.limite,
  });
  return error ? dbError(error) : apiOk(data);
}
