import { TicketPercent } from "lucide-react";
import { CouponActions, CouponForm } from "@/components/panel/coupons";
import { BackLink, PageHead } from "@/components/panel/page-head";
import { requireStore } from "@/lib/auth";
import { bogotaToday, formatCOP, formatDay } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Cupones" };

export default async function CuponesPage() {
  const { store } = await requireStore("/panel/cupones");
  const supabase = await createClient();
  const { data: coupons, error } = await supabase
    .from("coupons")
    .select("id, code, percent, min_total, expires_on, active")
    .eq("store_id", store.id)
    .order("created_at", { ascending: false });
  const today = bogotaToday();
  return (
    <div className="grid grid-cols-1 gap-6">
      <BackLink href="/panel/tienda" className="md:hidden">
        Tienda
      </BackLink>
      <PageHead title="Cupones">
        Comparte un código y el cliente lo escribe al hacer el pedido. El descuento se aplica a los productos, no al
        domicilio.
      </PageHead>
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[1fr_1.1fr]">
        <section aria-labelledby="nuevo" className="ja-card gap-4">
          <h2 id="nuevo" className="font-display text-xl font-black">
            Nuevo cupón
          </h2>
          <CouponForm today={today} />
        </section>
        {error ? (
          <p role="alert" className="ja-card font-bold text-status-bad">
            No pudimos cargar tus cupones. Intenta de nuevo en un momento.
          </p>
        ) : !coupons.length ? (
          <div className="grid justify-items-center gap-2 rounded-[var(--radius-xl)] border border-dashed border-border-strong p-10 text-center">
            <TicketPercent aria-hidden="true" strokeWidth={1.4} className="size-14 text-ink-b" />
            <p className="font-display text-xl font-black">Aún no tienes cupones</p>
            <p className="text-fg-muted">Crea el primero y compártelo en tus estados.</p>
          </div>
        ) : (
          <ul className="grid gap-3">
            {coupons.map((c) => {
              const expired = Boolean(c.expires_on && c.expires_on < today);
              return (
                <li key={c.id} className={`mt-ticket ${expired || !c.active ? "mt-ticket--off" : ""}`}>
                  <p className="mt-ticket__stub">
                    <span className="ja-num font-display whitespace-nowrap text-3xl font-black leading-none">
                      {c.percent}%
                    </span>
                    <span className="text-sm font-bold">menos</span>
                  </p>
                  <div className="grid gap-3 p-4 pl-5">
                    <div>
                      <p className="break-all font-display text-xl font-black">{c.code}</p>
                      <p className="text-sm text-fg-muted">
                        {expired ? "Vencido" : c.active ? "Activo" : "Pausado"}
                        {Number(c.min_total) > 0 && ` · desde ${formatCOP(c.min_total)}`}
                        {c.expires_on && ` · hasta el ${formatDay(c.expires_on)}`}
                      </p>
                    </div>
                    <CouponActions id={c.id} code={c.code} active={c.active} expired={expired} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
