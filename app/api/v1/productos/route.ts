import { apiError, apiOk, bearer, dbError } from "@/lib/api";
import { createAnonClient } from "@/lib/supabase/anon";

/** GET /api/v1/productos */
export async function GET(request: Request) {
  const key = bearer(request);
  if (!key) return apiError(401, "Falta la clave: Authorization: Bearer mtw_…");
  const { data, error } = await createAnonClient().rpc("api_list_products", { p_key: key });
  return error ? dbError(error) : apiOk(data);
}
