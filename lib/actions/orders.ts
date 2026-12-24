"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { isOrderStatus } from "@/lib/orders";
import { createClient, getSession } from "@/lib/supabase/server";
import { dispatchPending } from "@/lib/webhooks/dispatch";

export type OrderState = { error?: string };

export async function changeOrderStatus(_prev: OrderState, formData: FormData): Promise<OrderState> {
  const session = await getSession();
  if (!session?.store) redirect("/login?next=/panel/pedidos");
  const status = formData.get("status");
  if (!isOrderStatus(status)) return { error: "Estado no válido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_order_status", {
    p_order_id: String(formData.get("id") ?? ""),
    p_status: status,
  });
  if (error) {
    // 22023 trae un mensaje escrito para el vendedor (stock, producto no disponible, cambio no válido).
    return { error: error.code === "22023" ? `${error.message}.` : "No pudimos cambiar el pedido. Intenta de nuevo." };
  }
  revalidatePath("/panel", "layout");
  revalidatePath(`/${session.store.slug}`, "layout");
  after(() => dispatchPending());
  return {};
}
