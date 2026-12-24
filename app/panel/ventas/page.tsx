import { ExportSalesButton } from "@/components/panel/export-sales";
import { PageHead } from "@/components/panel/page-head";
import { StatCard } from "@/components/panel/stat-card";
import { requireStore } from "@/lib/auth";
import { formatCOP, formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Ventas" };

export default async function VentasPage() {
  const { store } = await requireStore("/panel/ventas");
  const supabase = await createClient();
  const { data: sales } = await supabase
    .from("sales")
    .select("id, product_name, quantity, unit_price, created_at")
    .eq("store_id", store.id)
    .order("created_at", { ascending: false })
    .limit(200);
  const rows = sales ?? [];
  const total = rows.reduce((n, r) => n + r.quantity * Number(r.unit_price), 0);
  const units = rows.reduce((n, r) => n + r.quantity, 0);
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHead
        title="Ventas"
        actions={
          <ExportSalesButton
            slug={store.slug}
            storeName={store.name}
            rows={rows.map((r) => ({
              created_at: r.created_at,
              product_name: r.product_name,
              quantity: r.quantity,
              unit_price: Number(r.unit_price),
            }))}
          />
        }
      >
        Cada venta guarda el nombre y el precio que tenía el producto al venderse.
      </PageHead>
      {rows.length > 0 && (
        <section aria-label="Totales" className="grid grid-cols-2 gap-3 lg:grid-cols-[1.5fr_1fr_1fr]">
          <StatCard
            main
            className="col-span-2 lg:col-span-1"
            label="Total vendido"
            value={formatCOP(total)}
            hint={rows.length === 200 ? "En las últimas 200 ventas" : undefined}
          />
          <StatCard label="Unidades" value={String(units)} />
          <StatCard label="Promedio por venta" value={formatCOP(Math.round(total / rows.length))} />
        </section>
      )}
      {rows.length === 0 ? (
        <p className="ja-card text-fg-muted">Aún no has registrado ventas. Usa “Marcar vendido” en tus productos.</p>
      ) : (
        <div className="ja-table-wrap" role="region" aria-label="Historial de ventas" tabIndex={0}>
          <table className="ja-table">
            <caption className="sr-only">Historial de ventas (últimas 200)</caption>
            <thead>
              <tr>
                <th scope="col" className="max-sm:hidden">
                  Fecha
                </th>
                <th scope="col">Producto</th>
                <th scope="col" className="is-num max-sm:hidden">
                  Cant.
                </th>
                <th scope="col" className="is-num max-sm:hidden">
                  Precio
                </th>
                <th scope="col" className="is-num">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap max-sm:hidden">{formatDateTime(r.created_at)}</td>
                  <td>
                    {r.product_name}
                    <span className="block text-sm text-fg-muted sm:hidden">
                      {formatDateTime(r.created_at)}
                      <br />
                      {r.quantity} × {formatCOP(r.unit_price)}
                    </span>
                  </td>
                  <td className="is-num max-sm:hidden">{r.quantity}</td>
                  <td className="is-num whitespace-nowrap max-sm:hidden">{formatCOP(r.unit_price)}</td>
                  <td className="is-num whitespace-nowrap font-bold">{formatCOP(r.quantity * Number(r.unit_price))}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3} className="max-sm:hidden" />
                <th scope="row" className="text-right">
                  Total
                </th>
                <td className="is-num whitespace-nowrap font-bold">{formatCOP(total)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
