import { CouponActions, CouponForm } from "@/components/panel/coupons";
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
    <div className="grid max-w-3xl gap-6">
      <div>
        <h1 className="ja-display text-3xl">Cupones</h1>
        <p className="text-fg-muted">
          Comparte un código y el cliente lo escribe al hacer el pedido. El descuento se aplica a los productos, no al
          domicilio.
        </p>
      </div>
      <section aria-labelledby="nuevo" className="ja-card grid gap-4">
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
        <p className="ja-card text-fg-muted">Aún no tienes cupones.</p>
      ) : (
        <ul className="grid gap-3">
          {coupons.map((c) => {
            const expired = Boolean(c.expires_on && c.expires_on < today);
            return (
              <li key={c.id} className="ja-card flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-lg font-bold">
                    {c.code} <span className="font-sans">· {c.percent} %</span>
                  </p>
                  <p className="text-sm text-fg-muted">
                    {expired ? "Vencido" : c.active ? "Activo" : "Pausado"}
                    {Number(c.min_total) > 0 && ` · desde ${formatCOP(c.min_total)}`}
                    {c.expires_on && ` · hasta el ${formatDay(c.expires_on)}`}
                  </p>
                </div>
                <CouponActions id={c.id} code={c.code} active={c.active} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
