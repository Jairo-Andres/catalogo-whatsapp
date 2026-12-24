import "server-only";
import { createAnonClient } from "@/lib/supabase/anon";
import { workerSecret } from "@/lib/webhooks/secret";
import { paymentsKey, unseal } from "./crypto";
import type { WompiKeys } from "./wompi";

/** ¿Este sitio puede recibir pagos? Necesita PAYMENTS_KEY y CRON_SECRET. */
export const paymentsReady = () => Boolean(paymentsKey() && workerSecret());

/** Llaves de Wompi de una tienda, descifradas. Nunca deben salir del servidor. null si no ha conectado. */
export async function storeKeys(storeId: string): Promise<WompiKeys | null> {
  const secret = workerSecret();
  const key = paymentsKey();
  if (!secret || !key) return null;
  const { data, error } = await createAnonClient().rpc("payment_account", { p_secret: secret, p_store_id: storeId });
  if (error) throw error;
  const a = data?.[0];
  if (!a) return null;
  const privateKey = unseal(a.private_key_enc, storeId, key);
  const eventsSecret = unseal(a.events_secret_enc, storeId, key);
  if (!privateKey || !eventsSecret)
    throw new Error("No se pudieron descifrar las llaves de pago: ¿cambió PAYMENTS_KEY?");
  return { publicKey: a.public_key, privateKey, eventsSecret };
}
