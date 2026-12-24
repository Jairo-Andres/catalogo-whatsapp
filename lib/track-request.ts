import { DB_SCHEMA, supabaseEnv } from "@/lib/supabase/env";

export type TrackBody = {
  p_store_id: string;
  p_type: string;
  p_visitor_id: string;
  p_product_id: string | null;
  p_source: string;
};

/**
 * La petición que registra una visita. La usan el navegador y la revisión diaria (lib/health.ts):
 * al ser la misma, la revisión detecta si las visitas dejan de guardarse.
 */
export function trackRequest(body: TrackBody, token?: string): [string, RequestInit] {
  const { url, key } = supabaseEnv();
  const bearer = token ?? (key.startsWith("eyJ") ? key : null);
  return [
    `${url}/rest/v1/rpc/track_event`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // Sin esto la Data API busca en su esquema por defecto y responde 404 en producción.
        "Content-Profile": DB_SCHEMA,
        apikey: key,
        ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
      },
      body: JSON.stringify(body),
    },
  ];
}
