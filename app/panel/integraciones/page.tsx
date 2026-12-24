import { CopyField } from "@/components/panel/copy-field";
import { ActionButton, ApiKeyForm, WebhookForm } from "@/components/panel/integrations";
import { BackLink, PageHead, Setting } from "@/components/panel/page-head";
import { DisconnectWompi, WompiForm } from "@/components/panel/payments";
import { DELIVERY_STATUS, StatusBadge } from "@/components/ui/badge";
import { requireStore } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { paymentsReady } from "@/lib/payments/account";
import { siteUrl } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { workerSecret } from "@/lib/webhooks/secret";
import { API_SCOPES, WEBHOOK_EVENTS } from "@/lib/webhooks/events";

export const metadata = { title: "Integraciones" };

const labelOf = (list: readonly { id: string; label: string }[], id: string) =>
  list.find((x) => x.id === id)?.label ?? (id === "prueba" ? "Prueba" : id);

export default async function IntegracionesPage() {
  const { store } = await requireStore("/panel/integraciones");
  const supabase = await createClient();
  const [webhooks, deliveries, keys, account] = await Promise.all([
    supabase
      .from("webhook_endpoints")
      .select("id, url, events, active, paused_at")
      .eq("store_id", store.id)
      .order("created_at"),
    supabase
      .from("webhook_deliveries")
      .select("id, event_type, status, attempts, last_error, created_at")
      .eq("store_id", store.id)
      .order("created_at", { ascending: false })
      .limit(15),
    supabase
      .from("api_keys")
      .select("id, name, prefix, scopes, last_used_at")
      .eq("store_id", store.id)
      .order("created_at"),
    supabase.rpc("my_payment_account"),
  ]);
  const failed = webhooks.error || deliveries.error || keys.error || account.error;
  const wompi = account.data as { public_key: string; live: boolean } | null;
  const feed = `${siteUrl()}/${store.slug}/catalogo.xml`;

  return (
    <div className="grid grid-cols-1 gap-8">
      <BackLink href="/panel/tienda" className="-mb-6 md:hidden">
        Tienda
      </BackLink>
      <PageHead title="Integraciones">
        Conecta tu tienda con Instagram, Google, hojas de cálculo y otras herramientas.
      </PageHead>
      {failed && (
        <p role="alert" className="ja-card font-bold text-status-bad">
          No pudimos cargar tus integraciones. Intenta de nuevo en un momento.
        </p>
      )}

      <Setting
        id="catalogo"
        title="Catálogo para Meta y Google"
        text={
          <>
            Pega esta dirección como fuente programada en Meta Commerce Manager o en Google Merchant Center. Se
            actualiza sola. {store.status !== "activa" && "Funcionará cuando tu tienda esté activa."}
          </>
        }
      >
        <div className="ja-card gap-4">
          <label htmlFor="feed" className="sr-only">
            Dirección del catálogo
          </label>
          <CopyField id="feed" value={feed} about="la dirección del catálogo" />
          <p className="text-sm text-fg-muted">
            Solo incluye productos con foto. Si vendes de segunda mano, agrega <code>?condicion=usado</code> al final.
          </p>
        </div>
      </Setting>

      <Setting
        id="pagos"
        title="Pagos con Wompi"
        text={
          <>
            Cobra tus pedidos con un link: tarjeta, PSE, Nequi y lo que tengas activo en tu cuenta. El dinero llega
            directo a tu Wompi, y el pedido se marca pagado solo.
          </>
        }
      >
        <div className="ja-card gap-4">
          {!paymentsReady() ? (
            <p role="note" className="rounded-xl bg-status-warn-bg p-3 text-status-warn">
              Los pagos aún no están activados en este sitio.
            </p>
          ) : (
            <>
              {wompi && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-4">
                  <p>
                    <strong>{wompi.live ? "Conectado" : "Conectado en modo de prueba"}</strong>{" "}
                    <span className="font-mono text-sm text-fg-muted">{wompi.public_key.slice(0, 14)}…</span>
                    {!wompi.live && <span className="block text-sm">Los pagos no mueven dinero real.</span>}
                  </p>
                  <DisconnectWompi />
                </div>
              )}
              <div className="grid gap-1.5">
                <label htmlFor="eventos" className="font-bold">
                  {wompi ? "URL de eventos" : "1. Pega esta URL de eventos en tu panel de Wompi"}
                </label>
                <CopyField id="eventos" value={`${siteUrl()}/api/pagos/wompi/${store.id}`} about="la URL de eventos" />
                <p className="text-sm text-fg-muted">
                  Sin ella, Wompi no nos avisa y tendrás que marcar los pagos a mano. Pruebas y producción se configuran
                  por separado.
                </p>
              </div>
              {wompi ? (
                <details>
                  <summary className="min-h-11 cursor-pointer content-center font-bold underline underline-offset-4">
                    Cambiar las llaves
                  </summary>
                  <WompiForm />
                </details>
              ) : (
                <>
                  <h3 className="font-bold">2. Copia aquí tus llaves</h3>
                  <WompiForm />
                </>
              )}
            </>
          )}
        </div>
      </Setting>

      <Setting
        id="webhooks"
        title="Webhooks"
        text={<>Avisan a otra herramienta cuando pasa algo en tu tienda. Máximo 3.</>}
      >
        <div className="ja-card gap-4">
          {!workerSecret() && (
            <p role="note" className="rounded-xl bg-status-warn-bg p-3 text-status-warn">
              Los envíos aún no están activados en este sitio: los avisos quedarán pendientes.
            </p>
          )}
          {!!webhooks.data?.length && (
            <ul className="grid gap-3">
              {webhooks.data.map((w) => (
                <li key={w.id} className="grid gap-2 rounded-xl border border-border p-4">
                  <p className="break-all font-mono text-sm">{w.url}</p>
                  <p className="text-sm text-fg-muted">
                    {w.active ? "Activo" : "Pausado"} · {w.events.map((e) => labelOf(WEBHOOK_EVENTS, e)).join(", ")}
                  </p>
                  {w.paused_at && (
                    <p role="note" className="rounded-xl bg-status-warn-bg p-3 text-status-warn">
                      Lo pausamos el {formatDateTime(w.paused_at)} porque fallaron 5 envíos seguidos. Revisa la
                      dirección, envía una prueba y actívalo de nuevo: lo pendiente se enviará.
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <ActionButton id={w.id} op="probar" about={w.url}>
                      Enviar prueba
                    </ActionButton>
                    <ActionButton
                      key={String(w.active)}
                      id={w.id}
                      op={w.active ? "pausar" : "activar"}
                      about={w.url}
                      variant="ghost"
                    >
                      {w.active ? "Pausar" : "Activar"}
                    </ActionButton>
                    <ActionButton
                      id={w.id}
                      op="borrar-webhook"
                      about={w.url}
                      variant="ghost"
                      confirm="¿Borrar este webhook y su historial?"
                    >
                      Borrar
                    </ActionButton>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <WebhookForm events={WEBHOOK_EVENTS} />
          {!!deliveries.data?.length && (
            <div className="grid gap-2">
              <h3 className="font-bold">Últimos envíos</h3>
              <ul className="grid gap-2">
                {deliveries.data.map((d) => (
                  <li key={d.id} className="grid gap-1 border-b border-border pb-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        {labelOf(WEBHOOK_EVENTS, d.event_type)}{" "}
                        <span className="text-sm text-fg-muted">{formatDateTime(d.created_at)}</span>
                      </span>
                      <StatusBadge tone={DELIVERY_STATUS[d.status].tone}>{DELIVERY_STATUS[d.status].label}</StatusBadge>
                    </div>
                    {d.last_error && (
                      <p className="break-words text-sm text-fg-muted">
                        {d.last_error} · intento {d.attempts} de 6
                      </p>
                    )}
                    {d.status === "fallido" && (
                      <ActionButton id={d.id} op="reenviar" about={labelOf(WEBHOOK_EVENTS, d.event_type)}>
                        Reenviar
                      </ActionButton>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Setting>

      <Setting
        id="api"
        title="Claves de API"
        text={
          <>
            Para que un programa lea o actualice tu tienda. Quien tenga la clave puede hacer lo que permitas. Máximo 3.
          </>
        }
      >
        <div className="ja-card gap-4">
          {!!keys.data?.length && (
            <ul className="grid gap-3">
              {keys.data.map((k) => (
                <li key={k.id} className="grid gap-2 rounded-xl border border-border p-4">
                  <p className="font-bold">
                    {k.name} <span className="font-mono text-sm font-normal text-fg-muted">{k.prefix}…</span>
                  </p>
                  <p className="text-sm text-fg-muted">
                    {k.scopes.map((s) => labelOf(API_SCOPES, s)).join(", ")} ·{" "}
                    {k.last_used_at ? `usada el ${formatDateTime(k.last_used_at)}` : "sin usar"}
                  </p>
                  <ActionButton
                    id={k.id}
                    op="borrar-clave"
                    about={k.name}
                    variant="ghost"
                    confirm="¿Borrar esta clave? Lo que la use dejará de funcionar."
                  >
                    Borrar
                  </ActionButton>
                </li>
              ))}
            </ul>
          )}
          <ApiKeyForm scopes={API_SCOPES} />
        </div>
      </Setting>
    </div>
  );
}
