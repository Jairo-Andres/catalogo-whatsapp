import { createHash, timingSafeEqual } from "node:crypto";
import { apiError, apiOk } from "@/lib/api";
import { checkHealth } from "@/lib/health";
import { sendOrderEmails } from "@/lib/order-notices";
import { cleanupOldData, dispatchPending } from "@/lib/webhooks/dispatch";
import { workerSecret } from "@/lib/webhooks/secret";

const sha = (s: string) => createHash("sha256").update(s).digest();

/** Reintentos, limpieza y revisión diaria. Lo llama Vercel Cron (o cualquier programador) con "Authorization: Bearer CRON_SECRET". */
export async function GET(request: Request) {
  const secret = workerSecret();
  if (!secret) return apiError(503, "Falta CRON_SECRET (mínimo 32 caracteres)");
  if (!timingSafeEqual(sha(request.headers.get("authorization") ?? ""), sha(`Bearer ${secret}`))) {
    return apiError(401, "No autorizado");
  }
  const envios = await dispatchPending(50);
  const correos = await sendOrderEmails(50);
  const limpieza = await cleanupOldData();
  return apiOk({ ...envios, correos, limpieza, fallos: await checkHealth() });
}
