import Link from "next/link";
import { ArrowRight, Eye, MousePointerClick, Plus, UserRound } from "lucide-react";
import { Meter, MonthColumns, Ranking } from "@/components/panel/bars";
import { VisitsChart } from "@/components/panel/charts";
import { PageHead } from "@/components/panel/page-head";
import { StatCard } from "@/components/panel/stat-card";
import { TopProducts } from "@/components/panel/top-products";
import { ButtonLink } from "@/components/ui/button";
import { requireStore } from "@/lib/auth";
import { formatCOP, formatDay } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Resumen" };

const monthFmt = new Intl.DateTimeFormat("es-CO", { month: "short", timeZone: "UTC" });

const SOURCE: Record<string, string> = {
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  facebook: "Facebook",
  qr: "Código QR",
  directo: "Directo u otro",
};

type Summary = Record<
  | "visitas_hoy"
  | "visitas_7d"
  | "visitas_30d"
  | "clics_pedir_30d"
  | "unidades_vendidas_30d"
  | "total_vendido_30d"
  | "total_vendido_mes",
  number
>;

export default async function PanelPage({ searchParams }: PageProps<"/panel">) {
  const { store } = await requireStore("/panel");
  const days = (await searchParams).dias === "7" ? 7 : 30;
  const supabase = await createClient();
  const [
    { data: summary },
    { data: byDay },
    { data: topRaw },
    { data: months },
    { count: newOrders },
    { count: pausedHooks },
    { data: sources },
  ] = await Promise.all([
    supabase.rpc("store_summary", { p_store_id: store.id }),
    supabase.rpc("stats_by_day", { p_store_id: store.id, p_days: days }),
    supabase.rpc("stats_top_products", { p_store_id: store.id, p_days: 30 }),
    supabase.rpc("stats_sales_by_month", { p_store_id: store.id, p_months: 6 }),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("store_id", store.id).eq("status", "nuevo"),
    supabase
      .from("webhook_endpoints")
      .select("id", { count: "exact", head: true })
      .eq("store_id", store.id)
      .not("paused_at", "is", null),
    supabase.rpc("stats_by_source", { p_store_id: store.id, p_days: 30 }),
  ]);
  const topOrders = [...(topRaw ?? [])]
    .filter((t) => Number(t.in_orders) > 0)
    .sort((a, b) => Number(b.in_orders) - Number(a.in_orders))
    .slice(0, 5)
    .map((t) => ({ label: t.name, value: Number(t.in_orders) }));
  const sales = (months ?? []).map((m) => ({
    label: monthFmt.format(new Date(`${m.month}T00:00:00Z`)),
    value: Number(m.revenue),
  }));
  const top = (topRaw ?? []).map((t) => ({
    product_id: t.product_id,
    name: t.name,
    views: Number(t.views),
    in_orders: Number(t.in_orders),
  }));
  const s = (summary ?? {}) as Partial<Summary>;
  const n = (k: keyof Summary) => Number(s[k] ?? 0);
  const rate = n("visitas_30d") > 0 ? Math.round((n("clics_pedir_30d") / n("visitas_30d")) * 100) : 0;
  const chart = (byDay ?? []).map((d) => ({
    label: formatDay(d.day),
    visitors: Number(d.visitors),
    clicks: Number(d.order_clicks),
  }));

  const maxVisitors = Math.max(1, ...(sources ?? []).map((o) => Number(o.visitors)));

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHead
        title="Resumen"
        actions={
          <ButtonLink href="/panel/productos/nuevo">
            <Plus aria-hidden="true" className="size-5" /> Nuevo producto
          </ButtonLink>
        }
      >
        Las ventas cuentan cuando confirmas un pedido o marcas un producto como vendido.
      </PageHead>
      {!!newOrders && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-xl)] bg-[var(--mt-sun)] p-4 text-[var(--mt-on-sun)] sm:px-6">
          <p className="flex items-center gap-4">
            <span className="ja-num font-display text-5xl font-black leading-none" aria-hidden="true">
              {newOrders}
            </span>
            <span>
              <span className="block font-display text-xl font-black leading-tight">
                {newOrders === 1 ? "Tienes 1 pedido nuevo" : `Tienes ${newOrders} pedidos nuevos`}
              </span>
              Confírmalos para descontar el stock.
            </span>
          </p>
          <Link
            href="/panel/pedidos?estado=nuevo"
            className="ja-btn bg-[#1a1d21] text-[#fff] hover:bg-[#33383f] focus-visible:outline-[#1a1d21]"
          >
            Revisar pedidos <ArrowRight aria-hidden="true" className="size-5" />
          </Link>
        </div>
      )}
      {!!pausedHooks && (
        <p role="note" className="rounded-xl bg-status-warn-bg p-4 text-status-warn">
          <Link href="/panel/integraciones" className="font-bold underline underline-offset-4">
            {pausedHooks === 1 ? "Un webhook está pausado" : `${pausedHooks} webhooks están pausados`}
          </Link>{" "}
          porque sus envíos fallaron varias veces seguidas.
        </p>
      )}
      <section
        aria-label="Cifras principales"
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-[1.5fr_1fr_1fr_1fr]"
      >
        <StatCard
          main
          className="col-span-2 sm:col-span-3 xl:col-span-1"
          label="Vendido este mes"
          value={formatCOP(n("total_vendido_mes"))}
          hint={`${n("unidades_vendidas_30d")} unidades en 30 días`}
        />
        <StatCard
          icon={MousePointerClick}
          className="max-sm:order-last max-sm:col-span-2"
          label="Clics en Pedir"
          value={String(n("clics_pedir_30d"))}
          hint={`${rate} % de las visitas (30 días)`}
        />
        <StatCard
          icon={Eye}
          label="Visitas 7 días"
          value={String(n("visitas_7d"))}
          hint={`${n("visitas_30d")} en 30 días`}
        />
        <StatCard icon={UserRound} label="Visitantes hoy" value={String(n("visitas_hoy"))} />
      </section>
      {n("unidades_vendidas_30d") === 0 && (
        <p className="rounded-xl bg-[var(--mt-soft)] p-4">
          <strong>Marca tus ventas y verás cuánto has vendido este mes.</strong> En{" "}
          <Link href="/panel/productos" className="font-bold underline underline-offset-4">
            Productos
          </Link>
          , usa “Marcar vendido”.
        </p>
      )}
      <div className={`grid grid-cols-1 gap-6 ${sources?.length ? "xl:grid-cols-[2fr_1fr]" : ""}`}>
        <section aria-labelledby="grafico" className="ja-card content-start gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="grafico" className="font-display text-xl font-black">
              Visitas por día
            </h2>
            <nav aria-label="Periodo" className="flex gap-1">
              {[7, 30].map((d) => (
                <Link
                  key={d}
                  href={`/panel?dias=${d}`}
                  aria-current={days === d ? "true" : undefined}
                  className="mt-filter"
                >
                  {d} días
                </Link>
              ))}
            </nav>
          </div>
          <VisitsChart data={chart} title={`Visitantes y clics en Pedir, últimos ${days} días`} />
        </section>
        {!!sources?.length && (
          <section aria-labelledby="origen" className="ja-card content-start gap-4">
            <h2 id="origen" className="font-display text-xl font-black">
              De dónde llegan
            </h2>
            <table className="w-full text-left">
              <caption className="sr-only">Visitantes y pedidos por origen, últimos 30 días</caption>
              <thead className="text-sm text-fg-muted">
                <tr>
                  <th scope="col" className="pb-2 font-normal">
                    30 días
                  </th>
                  <th scope="col" className="pb-2 text-right font-normal">
                    Visitantes
                  </th>
                  <th scope="col" className="pb-2 pl-3 text-right font-normal">
                    Pedidos
                  </th>
                </tr>
              </thead>
              <tbody>
                {sources.map((o) => (
                  <tr key={o.source}>
                    <th scope="row" className="w-full py-2">
                      {SOURCE[o.source] ?? o.source}
                      <Meter share={Number(o.visitors) / maxVisitors} />
                    </th>
                    <td className="ja-num py-2 text-right align-top font-bold">{o.visitors}</td>
                    <td className="ja-num py-2 pl-3 text-right align-top">{o.orders}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-sm text-fg-muted">
              Agrega <code>?src=instagram</code> al link que pones en Instagram para contarlo aparte. El QR ya lo trae.
            </p>
          </section>
        )}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section aria-label="Ventas por mes" className="ja-card content-start gap-5">
          <h2 className="font-display text-xl font-black">Ventas por mes</h2>
          {sales.length === 0 ? (
            <p className="text-fg-muted">Aún no hay ventas marcadas en los últimos 6 meses.</p>
          ) : (
            <MonthColumns data={sales} />
          )}
        </section>
        <section aria-label="Más incluidos en pedidos" className="ja-card content-start gap-5">
          <h2 className="font-display text-xl font-black">Más incluidos en pedidos</h2>
          {topOrders.length === 0 ? (
            <p className="text-fg-muted">Cuando tus clientes pidan por WhatsApp verás aquí sus favoritos.</p>
          ) : (
            <Ranking data={topOrders} />
          )}
        </section>
      </div>
      <TopProducts items={top} days={30} />
    </div>
  );
}
