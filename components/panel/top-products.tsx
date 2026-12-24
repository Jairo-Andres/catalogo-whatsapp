import Link from "next/link";
import { Meter } from "./bars";

export type TopProduct = { product_id: string; name: string; views: number; in_orders: number };

/**
 * Productos más vistos: tabla real (se lee bien con lector de pantalla) con barras
 * horizontales decorativas para comparar de un vistazo.
 */
export function TopProducts({ items, days }: { items: TopProduct[]; days: number }) {
  const top = [...items]
    .filter((p) => p.views > 0 || p.in_orders > 0)
    .sort((a, b) => b.views - a.views || b.in_orders - a.in_orders)
    .slice(0, 5);
  const max = Math.max(1, ...top.map((p) => p.views));

  return (
    <section aria-labelledby="mas-vistos" className="ja-card gap-4">
      <div className="grid gap-1">
        <h2 id="mas-vistos" className="font-display text-xl font-black">
          Productos más vistos ({days} días)
        </h2>
        <p className="text-sm text-fg-muted">
          Vistas de la página de cada producto y cuántas veces entró en un pedido enviado por WhatsApp.
        </p>
      </div>
      {top.length === 0 ? (
        <p className="rounded-2xl bg-[var(--mt-inset)] p-4 text-fg-muted">
          Todavía no hay vistas de productos. Comparte el link de tu tienda y aquí verás cuáles atraen más.
        </p>
      ) : (
        <table className="w-full border-collapse">
          <caption className="sr-only">Productos más vistos en los últimos {days} días</caption>
          <thead>
            <tr className="text-left text-sm text-fg-muted">
              <th scope="col" className="pb-2 font-normal">
                Producto
              </th>
              <th scope="col" className="pb-2 text-right font-normal">
                Vistas
              </th>
              <th scope="col" className="pb-2 pl-3 whitespace-nowrap text-right font-normal">
                En pedidos
              </th>
            </tr>
          </thead>
          <tbody>
            {top.map((p) => (
              <tr key={p.product_id} className="border-t border-border">
                <th scope="row" className="w-full py-2.5 pr-3 text-left font-normal">
                  <Link
                    href={`/panel/productos/${p.product_id}`}
                    className="font-bold underline-offset-4 hover:underline"
                  >
                    {p.name}
                  </Link>
                  <Meter share={p.views / max} />
                </th>
                <td className="ja-num py-2.5 text-right align-top font-bold">{p.views}</td>
                <td className="ja-num py-2.5 pl-3 text-right align-top">{p.in_orders}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
