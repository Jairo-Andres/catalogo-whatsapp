"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { createClient, getSession } from "@/lib/supabase/server";
import { webhookUrlError } from "@/lib/webhooks/deliver";
import { dispatchPending } from "@/lib/webhooks/dispatch";

/** secret: se muestra una sola vez, justo después de crearlo. */
export type IntegrationState = { error?: string; success?: string; secret?: string };

const PATH = "/panel/integraciones";

async function ownerClient() {
  const session = await getSession();
  if (!session?.store) redirect(`/login?next=${PATH}`);
  return createClient();
}

function message(error: { code?: string; message: string }) {
  return ["22023", "54000"].includes(error.code ?? "") ? `${error.message}.` : "No pudimos guardar el cambio.";
}

export async function createWebhook(_prev: IntegrationState, fd: FormData): Promise<IntegrationState> {
  const supabase = await ownerClient();
  const url = String(fd.get("url") ?? "").trim();
  const events = fd.getAll("events").map(String);
  const invalid = webhookUrlError(url);
  if (invalid) return { error: invalid };
  if (!events.length) return { error: "Elige al menos un evento." };
  const { data, error } = await supabase.rpc("create_webhook", { p_url: url, p_events: events });
  if (error) return { error: message(error) };
  revalidatePath(PATH);
  return { success: "Webhook creado.", secret: (data as { secret: string }).secret };
}

export async function createApiKey(_prev: IntegrationState, fd: FormData): Promise<IntegrationState> {
  const supabase = await ownerClient();
  const name = String(fd.get("name") ?? "").trim();
  const scopes = fd.getAll("scopes").map(String);
  if (name.length < 2 || name.length > 40) return { error: "Ponle un nombre de 2 a 40 letras." };
  if (!scopes.length) return { error: "Elige al menos un permiso." };
  const { data, error } = await supabase.rpc("create_api_key", { p_name: name, p_scopes: scopes });
  if (error) return { error: message(error) };
  revalidatePath(PATH);
  return { success: "Clave creada.", secret: data };
}

export async function integrationAction(_prev: IntegrationState, fd: FormData): Promise<IntegrationState> {
  const supabase = await ownerClient();
  const id = String(fd.get("id") ?? "");
  const run = async () => {
    switch (fd.get("op")) {
      case "probar":
        return { ...(await supabase.rpc("test_webhook", { p_endpoint_id: id })), ok: "Prueba enviada." };
      case "reenviar":
        return { ...(await supabase.rpc("retry_webhook_delivery", { p_delivery_id: id })), ok: "Reenviando." };
      case "pausar":
        return { ...(await supabase.from("webhook_endpoints").update({ active: false }).eq("id", id)), ok: "Pausado." };
      case "activar":
        return { ...(await supabase.from("webhook_endpoints").update({ active: true }).eq("id", id)), ok: "Activado." };
      case "borrar-webhook":
        return { ...(await supabase.from("webhook_endpoints").delete().eq("id", id)), ok: "Borrado." };
      case "borrar-clave":
        return { ...(await supabase.from("api_keys").delete().eq("id", id)), ok: "Clave borrada." };
      default:
        return { error: { message: "" }, ok: "" };
    }
  };
  const { error, ok } = await run();
  if (error) return { error: message(error) };
  revalidatePath(PATH);
  after(() => dispatchPending());
  return { success: ok };
}
