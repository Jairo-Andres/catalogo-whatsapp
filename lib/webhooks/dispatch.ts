import "server-only";
import { createAnonClient } from "@/lib/supabase/anon";
import { deliver } from "./deliver";

/** Secreto que identifica al proceso de envío (la base guarda solo su SHA-256). */
export function workerSecret(): string | null {
  const s = process.env.CRON_SECRET?.trim();
  return s && s.length >= 32 ? s : null;
}

/**
 * Borra visitas de más de 90 días y pedidos cerrados de más de 12 meses (las ventas se quedan).
 * La base borra por tandas; aquí se repite un número fijo de veces y mañana sigue si falta.
 */
export async function cleanupOldData(maxRounds = 10): Promise<{ visitas: number; pedidos: number } | null> {
  const secret = workerSecret();
  if (!secret) return null;
  const total = { visitas: 0, pedidos: 0 };
  for (let i = 0; i < maxRounds; i++) {
    const { data, error } = await createAnonClient().rpc("cleanup_old_data", { p_secret: secret });
    if (error) {
      console.error("limpieza: no se pudo completar", error.code);
      return null;
    }
    const r = data as { visitas: number; pedidos: number; pendiente: boolean };
    total.visitas += r.visitas;
    total.pedidos += r.pedidos;
    if (!r.pendiente) break;
  }
  return total;
}

/**
 * Envía lo que esté pendiente. Se llama con after() tras cada cambio (envío casi inmediato)
 * y desde el cron (reintentos). Nunca lanza: un webhook caído no afecta un pedido.
 */
export async function dispatchPending(limit = 20): Promise<{ sent: number; failed: number }> {
  const result = { sent: 0, failed: 0 };
  const secret = workerSecret();
  if (!secret) return result;
  try {
    const db = createAnonClient();
    const { data, error } = await db.rpc("claim_webhook_deliveries", { p_secret: secret, p_limit: limit });
    if (error) throw error;
    await Promise.all(
      (data ?? []).map(async (d) => {
        const r = await deliver(d);
        result[r.ok ? "sent" : "failed"]++;
        const { error: e } = await db.rpc("finish_webhook_delivery", {
          p_secret: secret,
          p_id: d.id,
          p_ok: r.ok,
          p_response_status: r.status ?? undefined,
          p_error: r.error ?? undefined,
        });
        if (e) console.error("webhooks: no se pudo cerrar el envío", e.code);
      }),
    );
  } catch (e) {
    console.error("webhooks: fallo al enviar", (e as { code?: string }).code ?? (e as Error).message);
  }
  return result;
}
