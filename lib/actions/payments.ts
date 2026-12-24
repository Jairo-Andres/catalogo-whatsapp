"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { reportError } from "@/lib/alerts";
import { paymentsReady, storeKeys } from "@/lib/payments/account";
import { paymentsKey, seal } from "@/lib/payments/crypto";
import { createPaymentLink, findMerchant, isLive, readKeys } from "@/lib/payments/wompi";
import { siteUrl } from "@/lib/site";
import { createClient, getSession } from "@/lib/supabase/server";
import type { FormState } from "./store";

const LINK_HOURS = 24;

async function myStore(next: string) {
  const session = await getSession();
  if (!session?.store) redirect(`/login?next=${next}`);
  return session.store;
}

/** Guarda las llaves cifradas. Las secretas nunca vuelven al navegador, ni siquiera si hay un error. */
export async function saveWompi(_prev: FormState, fd: FormData): Promise<FormState> {
  const store = await myStore("/panel/integraciones");
  const key = paymentsKey();
  if (!key || !paymentsReady()) return { error: "Los pagos aún no están activados en este sitio." };
  const read = readKeys(Object.fromEntries(fd));
  const values = { public_key: String(fd.get("public_key") ?? "") };
  if ("fields" in read) return { fields: read.fields, values };
  const { publicKey, privateKey, eventsSecret } = read.keys;
  const merchant = await findMerchant(publicKey);
  if (!merchant.ok) {
    return merchant.status >= 400 && merchant.status < 500
      ? { fields: { public_key: "Wompi no reconoce esta llave" }, values }
      : { error: "Wompi no responde en este momento. Intenta de nuevo.", values };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_payment_account", {
    p_public_key: publicKey,
    p_private_key_enc: seal(privateKey, store.id, key),
    p_events_secret_enc: seal(eventsSecret, store.id, key),
  });
  if (error) return { error: "No pudimos guardar las llaves.", values };
  revalidatePath("/panel", "layout");
  return { success: "Wompi quedó conectado." };
}

export async function disconnectWompi(): Promise<void> {
  await myStore("/panel/integraciones");
  await (await createClient()).rpc("delete_payment_account");
  revalidatePath("/panel", "layout");
}

export async function createOrderPayment(_prev: FormState, fd: FormData): Promise<FormState> {
  const store = await myStore("/panel/pedidos");
  const amount = Number(String(fd.get("amount") ?? "").replace(/\D/g, ""));
  if (!Number.isInteger(amount) || amount < 1 || amount > 99_999_999) return { error: "Escribe un valor válido." };
  const supabase = await createClient();
  const { data: order } = await supabase
    .from("orders")
    .select("id, reference, status")
    .eq("id", String(fd.get("id") ?? ""))
    .eq("store_id", store.id)
    .maybeSingle();
  if (!order) return { error: "No encontramos ese pedido." };
  if (order.status !== "confirmado") return { error: "Solo se cobra un pedido confirmado." };
  try {
    const keys = await storeKeys(store.id);
    if (!keys) return { error: "Conecta tu cuenta de Wompi en Integraciones." };
    const live = isLive(keys.publicKey);
    // Doble clic: ya hay un link igual y vigente.
    const { data: same } = await supabase
      .from("payments")
      .select("id")
      .eq("order_id", order.id)
      .eq("status", "pendiente")
      .eq("amount", amount)
      .eq("live", live)
      .is("review", null)
      .gt("expires_at", new Date().toISOString())
      .limit(1);
    if (same?.length) return {};

    const expiresAt = new Date(Date.now() + LINK_HOURS * 3_600_000);
    const site = siteUrl();
    const link = await createPaymentLink(keys, {
      name: `Pedido #${order.reference}`,
      description: `Pedido #${order.reference} en ${store.name}`,
      amount,
      expiresAt,
      redirectUrl: site.startsWith("https://") ? `${site}/${store.slug}` : undefined,
    });
    if (!link.ok) {
      return {
        error:
          link.status === 401 || link.status === 403
            ? "Wompi no aceptó tu llave privada. Vuelve a conectarla en Integraciones."
            : link.status === 422
              ? "Wompi no aceptó este cobro. Revisa que el valor llegue a su mínimo."
              : "Wompi no responde en este momento. Intenta de nuevo.",
      };
    }
    const { error } = await supabase.rpc("register_payment_link", {
      p_order_id: order.id,
      p_link_id: link.data.id,
      p_amount: amount,
      p_live: live,
      p_expires_at: expiresAt.toISOString(),
    });
    if (error) throw error;
  } catch (e) {
    after(() => reportError("crear link de pago", e));
    return { error: "No pudimos crear el link de pago. Intenta de nuevo." };
  }
  revalidatePath("/panel/pedidos");
  return {};
}
