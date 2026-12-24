import { createHash, timingSafeEqual } from "node:crypto";
import { apiError, apiOk } from "@/lib/api";
import { cleanupOldData, dispatchPending, workerSecret } from "@/lib/webhooks/dispatch";

const sha = (s: string) => createHash("sha256").update(s).digest();

/** Reintentos y limpieza diaria. Lo llama Vercel Cron (o cualquier programador) con "Authorization: Bearer CRON_SECRET". */
export async function GET(request: Request) {
  const secret = workerSecret();
  if (!secret) return apiError(503, "Falta CRON_SECRET (mínimo 32 caracteres)");
  if (!timingSafeEqual(sha(request.headers.get("authorization") ?? ""), sha(`Bearer ${secret}`))) {
    return apiError(401, "No autorizado");
  }
  const envios = await dispatchPending(50);
  return apiOk({ ...envios, limpieza: await cleanupOldData() });
}
