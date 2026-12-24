import { after } from "next/server";
import { z } from "zod";
import { reportError } from "@/lib/alerts";
import { apiError, apiOk, readJson } from "@/lib/api";
import { storeKeys } from "@/lib/payments/account";
import { isLive, readEvent } from "@/lib/payments/wompi";
import { createAnonClient } from "@/lib/supabase/anon";
import { dispatchPending } from "@/lib/webhooks/dispatch";
import { workerSecret } from "@/lib/webhooks/secret";

/**
 * Avisos de Wompi, una dirección por tienda. Wompi reintenta (30 min, 3 h y 24 h) si no recibe 200:
 * por eso un fallo nuestro responde 500 y lo que no nos toca responde 200.
 */
export async function POST(request: Request, { params }: RouteContext<"/api/pagos/wompi/[tienda]">) {
  const { tienda } = await params;
  if (!z.uuid().safeParse(tienda).success) return apiError(404, "No encontrado");
  try {
    const keys = await storeKeys(tienda);
    if (!keys) return apiError(404, "No encontrado");
    const event = readEvent(await readJson(request), keys.eventsSecret);
    if ("error" in event) {
      return event.error === "otro" ? apiOk({ resultado: "ignorado" }) : apiError(401, "Firma no válida");
    }
    const t = event.transaction;
    if (!t.payment_link_id) return apiOk({ resultado: "ignorado" }); // venta de Wompi ajena a MiTiendaW
    const { data, error } = await createAnonClient().rpc("confirm_payment", {
      p_secret: workerSecret()!,
      p_store_id: tienda,
      p_link_id: t.payment_link_id,
      p_transaction_id: t.id,
      p_status: t.status,
      p_amount_cents: t.amount_in_cents,
      p_currency: t.currency,
      p_live: isLive(keys.publicKey),
    });
    if (error) throw error;
    if (data === "aprobado") after(() => dispatchPending());
    return apiOk({ resultado: data });
  } catch (e) {
    after(() => reportError("aviso de Wompi", e));
    return apiError(500, "No se pudo procesar");
  }
}
