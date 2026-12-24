import "server-only";
import { reportError } from "@/lib/alerts";
import { emailConfig, sendEmail } from "@/lib/email";
import { orderEmail, type OrderData } from "@/lib/order-email";
import { siteUrl } from "@/lib/site";
import { createAnonClient } from "@/lib/supabase/anon";
import { workerSecret } from "@/lib/webhooks/secret";

/** Avisa por correo los pedidos nuevos pendientes. Nunca lanza: un correo caído no afecta un pedido. */
export async function sendOrderEmails(limit = 10): Promise<{ sent: number; failed: number }> {
  const result = { sent: 0, failed: 0 };
  const secret = workerSecret();
  if (!secret || !emailConfig()) return result;
  try {
    const db = createAnonClient();
    const { data, error } = await db.rpc("claim_order_emails", { p_secret: secret, p_limit: limit });
    if (error) throw error;
    // De uno en uno: el servicio de correo limita los envíos por segundo.
    for (const d of data ?? []) {
      const message = orderEmail(d.email, d.store_name, d.order_data as unknown as OrderData, siteUrl());
      const failure = await sendEmail(message, `pedido-${d.id}`);
      result[failure ? "failed" : "sent"]++;
      const { error: e } = await db.rpc("finish_order_email", {
        p_secret: secret,
        p_id: d.id,
        p_error: failure ?? undefined,
      });
      if (e) await reportError("correo de pedido: cerrar envío", e);
      else if (failure) await reportError("correo de pedido", failure);
    }
  } catch (e) {
    await reportError("correo de pedido: leer pendientes", e);
  }
  return result;
}
