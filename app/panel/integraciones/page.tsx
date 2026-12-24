import { ActionButton, ApiKeyForm, WebhookForm } from "@/components/panel/integrations";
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
    <div className="grid max-w-3xl gap-6">
      <div>
        <h1 className="ja-display text-3xl">Integraciones</h1>
        <p className="text-fg-muted">Conecta tu tienda con Instagram, Google, hojas de cálculo y otras herramientas.</p>
      </div>
      {failed && (
        <p role="alert" className="ja-card font-bold text-status-bad">
          No pudimos cargar tus integraciones. Intenta de nuevo en un momento.
        </p>
      )}

      <section aria-labelledby="catalogo" className="ja-card grid gap-3">
        <h2 id="catalogo" className="font-display text-xl font-black">
          Catálogo para Meta y Google
        </h2>
        <p className="text-fg-muted">
          Pega esta dirección como fuente programada en Meta Commerce Manager o en Google Merchant Center. Se actualiza
          sola. {store.status !== "activa" && "Funcionará cuando tu tienda esté activa."}
        </p>
        <label htmlFor="feed" className="sr-only">
          Dirección del catálogo
        </label>
        <input id="feed" readOnly value={feed} className="field-input font-mono text-sm" />
        <p className="text-sm text-fg-muted">
          Solo incluye productos con foto. Si vendes de segunda mano, agrega <code>?condicion=usado</code> al final.
        </p>
      </section>

      <section aria-labelledby="pagos" className="ja-card grid gap-4">
        <div>
          <h2 id="pagos" className="font-display text-xl font-black">
            Pagos con Wompi
          </h2>
          <p className="text-fg-muted">
            Cobra tus pedidos con un link: tarjeta, PSE, Nequi y lo que tengas activo en tu cuenta. El dinero llega
            directo a tu Wompi, y el pedido se marca pagado solo.
          </p>
        </div>
        {!paymentsReady() ? (
          <p role="note" className="rounded-md bg-status-warn-bg p-3 text-status-warn">
            Los pagos aún no están activados en este sitio.
          </p>
        ) : (
          <>
            {wompi && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-3">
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
              <input
                id="eventos"
                readOnly
                value={`${siteUrl()}/api/pagos/wompi/${store.id}`}
                className="field-input font-mono text-sm"
              />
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
      </section>

      <section aria-labelledby="webhooks" className="ja-card grid gap-4">
        <div>
          <h2 id="webhooks" className="font-display text-xl font-black">
            Webhooks
          </h2>
          <p className="text-fg-muted">Avisan a otra herramienta cuando pasa algo en tu tienda. Máximo 3.</p>
        </div>
        {!workerSecret() && (
          <p role="note" className="rounded-md bg-status-warn-bg p-3 text-status-warn">
            Los envíos aún no están activados en este sitio: los avisos quedarán pendientes.
          </p>
        )}
        {!!webhooks.data?.length && (
          <ul className="grid gap-3">
            {webhooks.data.map((w) => (
              <li key={w.id} className="grid gap-2 rounded-md border border-border p-3">
                <p className="break-all font-mono text-sm">{w.url}</p>
                <p className="text-sm text-fg-muted">
                  {w.active ? "Activo" : "Pausado"} · {w.events.map((e) => labelOf(WEBHOOK_EVENTS, e)).join(", ")}
                </p>
                {w.paused_at && (
                  <p role="note" className="rounded-md bg-status-warn-bg p-3 text-status-warn">
                    Lo pausamos el {formatDateTime(w.paused_at)} porque fallaron 5 envíos seguidos. Revisa la dirección,
                    envía una prueba y actívalo de nuevo: lo pendiente se enviará.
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
      </section>

      <section aria-labelledby="api" className="ja-card grid gap-4">
        <div>
          <h2 id="api" className="font-display text-xl font-black">
            Claves de API
          </h2>
          <p className="text-fg-muted">
            Para que un programa lea o actualice tu tienda. Quien tenga la clave puede hacer lo que permitas. Máximo 3.
          </p>
        </div>
        {!!keys.data?.length && (
          <ul className="grid gap-3">
            {keys.data.map((k) => (
              <li key={k.id} className="grid gap-2 rounded-md border border-border p-3">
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
      </section>
    </div>
  );
}
