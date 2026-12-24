import "server-only";
import { reportError } from "@/lib/alerts";
import { createAnonClient } from "@/lib/supabase/anon";
import { trackRequest } from "@/lib/track-request";

/** Tienda que no existe: la función responde bien y no guarda nada. */
const NO_STORE = "00000000-0000-4000-8000-000000000000";

const checks: Record<string, () => Promise<string | null>> = {
  "registro de visitas": async () => {
    const [url, init] = trackRequest({
      p_store_id: NO_STORE,
      p_type: "visita_tienda",
      p_visitor_id: "revision_diaria",
      p_product_id: null,
      p_source: "directo",
    });
    const res = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(8000) });
    return res.ok ? null : `HTTP ${res.status}`;
  },
  "tiendas públicas": async () => {
    const { count, error } = await createAnonClient()
      .from("stores")
      .select("id", { count: "exact", head: true })
      .eq("status", "activa");
    if (error) return `${error.code}: ${error.message}`;
    return count ? null : "Ninguna tienda activa es visible";
  },
};

/** Revisa lo que puede fallar sin que nadie lo note. Devuelve los nombres de lo que falló. */
export async function checkHealth(): Promise<string[]> {
  const failed: string[] = [];
  for (const [name, check] of Object.entries(checks)) {
    const problem = await check().catch((e: Error) => e.message);
    if (problem) {
      failed.push(name);
      await reportError(`revisión diaria: ${name}`, problem);
    }
  }
  return failed;
}
