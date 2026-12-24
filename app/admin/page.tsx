import Link from "next/link";
import { ArrowRight, Check, Eye, MousePointerClick } from "lucide-react";
import { Meter } from "@/components/panel/bars";
import { PageHead } from "@/components/panel/page-head";
import { StatCard } from "@/components/panel/stat-card";
import { formatCOP } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Métricas" };

type Overview = Record<string, number>;

const share = (part: number, total: number) => (total ? `${Math.round((part / total) * 100)} %` : "—");
const usd = new Intl.NumberFormat("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1, useGrouping: "always" });
const kept = (total: number) => `De ${total} que se guardaron`;

export default async function AdminPage() {
  const supabase = await createClient();
  const [{ data, error }, { data: usage }] = await Promise.all([
    supabase.rpc("admin_overview"),
    supabase.rpc("admin_ai_usage"),
  ]);
  const ai = (usage ?? {}) as Overview;
  const o = (data ?? {}) as Overview;
  const n = (k: string) => Number(o[k] ?? 0);
  const todo = [
    {
      count: n("tiendas_pendientes"),
      text: n("tiendas_pendientes") === 1 ? "tienda espera tu aprobación" : "tiendas esperan tu aprobación",
      href: "/admin/tiendas",
      action: "Revisar tiendas",
    },
    {
      count: n("reportes_pendientes"),
      text: n("reportes_pendientes") === 1 ? "reporte sin revisar" : "reportes sin revisar",
      href: "/admin/reportes",
      action: "Ver reportes",
    },
  ].filter((t) => t.count > 0);
  const stores = [
    { label: "Tiendas activas", value: n("tiendas_activas") },
    { label: "Pendientes", value: n("tiendas_pendientes") },
    { label: "Suspendidas", value: n("tiendas_suspendidas") },
  ];
  const allStores = Math.max(
    1,
    stores.reduce((sum, s) => sum + s.value, 0),
  );
  const heading = "font-display text-xl font-black";

  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHead
        title="Métricas de la plataforma"
        actions={
          <Link href="/admin/tiendas" className="ja-btn ja-btn--primary">
            Gestionar tiendas
          </Link>
        }
      />
      {error ? (
        <p role="alert" className="font-bold text-status-bad">
          No se pudieron cargar las métricas.
        </p>
      ) : (
        <section aria-label="Por hacer" className="grid gap-3 md:grid-cols-2">
          {todo.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className="group flex items-center gap-4 rounded-[var(--radius-xl)] bg-[var(--mt-sun)] p-5 text-[var(--mt-on-sun)]"
            >
              <span className="ja-num font-display text-5xl font-black leading-none">{t.count}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-bold leading-snug">{t.text}</span>
                <span className="underline-offset-4 group-hover:underline">{t.action}</span>
              </span>
              <ArrowRight aria-hidden="true" className="size-6 shrink-0" />
            </Link>
          ))}
          {!todo.length && (
            <p className="flex items-center gap-3 rounded-[var(--radius-xl)] bg-status-good-bg p-5 font-bold text-status-good">
              <Check aria-hidden="true" className="size-6" /> Todo al día: no hay tiendas ni reportes por revisar.
            </p>
          )}
        </section>
      )}
      <section aria-label="Actividad de 30 días" className="grid gap-4">
        <h2 className={heading}>Últimos 30 días</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-[1.5fr_1fr_1fr]">
          <StatCard
            main
            className="col-span-2 lg:col-span-1"
            label="Ventas marcadas"
            value={formatCOP(n("ventas_30d"))}
            hint="Suma de todas las tiendas"
          />
          <StatCard icon={Eye} label="Visitas" value={num.format(n("visitas_30d"))} />
          <StatCard icon={MousePointerClick} label="Clics en Pedir" value={num.format(n("clics_pedir_30d"))} />
        </div>
      </section>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.5fr_1fr]">
        <section aria-label="Tiendas y vendedores" className="ja-card content-start gap-4">
          <h2 className={heading}>Tiendas</h2>
          <dl className="grid gap-3.5">
            {stores.map((s) => (
              <div key={s.label} className="grid grid-cols-[1fr_auto]">
                <dt>{s.label}</dt>
                <dd className="ja-num font-bold">{s.value}</dd>
                <dd aria-hidden="true" className="col-span-2">
                  <Meter share={s.value / allStores} />
                </dd>
              </div>
            ))}
          </dl>
        </section>
        <section aria-label="Contenido" className="ja-card content-start gap-4">
          <h2 className={heading}>Contenido</h2>
          <dl className="grid divide-y divide-border">
            {[
              ["Vendedores", num.format(n("vendedores"))],
              ["Productos", num.format(n("productos"))],
              ["Fotos en Storage", `${num.format(n("fotos_mb"))} MB`],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-3 py-2.5 first:pt-0">
                <dt>{label}</dt>
                <dd className="ja-num font-bold">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-sm text-fg-muted">
            El plan gratis de Supabase incluye 1 GB para las fotos (verificar en su panel).
          </p>
        </section>
      </div>
      {Number(ai.pedidas) > 0 && (
        <section aria-label="Sugerencias con IA, 30 días" className="grid gap-4">
          <h2 className={heading}>Sugerencias con IA</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              label="Pedidas en 30 días"
              value={String(ai.pedidas)}
              hint={ai.fallidas ? `${ai.fallidas} ${ai.fallidas === 1 ? "falló" : "fallaron"}` : undefined}
            />
            <StatCard label="Costo de la IA" value={`US$ ${usd.format(ai.costo_usd)}`} />
            <StatCard
              label="Nombres sin cambios"
              value={share(ai.nombre_igual, ai.guardadas)}
              hint={kept(ai.guardadas)}
            />
            <StatCard
              label="Categorías sin cambios"
              value={share(ai.categoria_igual, ai.guardadas)}
              hint={kept(ai.guardadas)}
            />
          </div>
        </section>
      )}
    </div>
  );
}
