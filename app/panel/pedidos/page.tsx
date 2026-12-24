import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { OrderActions } from "@/components/panel/order-actions";
import { ORDER_STATUS, StatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { requireStore } from "@/lib/auth";
import { formatCOP, formatDateTime } from "@/lib/format";
import { isOrderStatus, ORDER_STATUSES } from "@/lib/orders";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Pedidos" };

const PAGE_SIZE = 20;

export default async function PedidosPage({ searchParams }: PageProps<"/panel/pedidos">) {
  const { store } = await requireStore("/panel/pedidos");
  const { estado, pagina } = await searchParams;
  const filter = isOrderStatus(estado) ? estado : null;
  const page = Math.min(Math.max(1, Math.trunc(Number(pagina)) || 1), 1000);
  const start = (page - 1) * PAGE_SIZE;
  const href = (n: number) => {
    const q = new URLSearchParams();
    if (filter) q.set("estado", filter);
    if (n > 1) q.set("pagina", String(n));
    return `/panel/pedidos${q.size ? `?${q}` : ""}`;
  };
  const supabase = await createClient();
  let query = supabase
    .from("orders")
    .select(
      "id, reference, status, delivery, total, created_at, order_items(id, product_name, quantity, unit_price, position)",
    )
    .eq("store_id", store.id)
    .order("created_at", { ascending: false })
    .order("id")
    .range(start, start + PAGE_SIZE); // uno de más: dice si hay otra página
  if (filter) query = query.eq("status", filter);
  const { data, error } = await query;
  const orders = (data ?? []).slice(0, PAGE_SIZE);
  const hasNext = (data ?? []).length > PAGE_SIZE;

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="ja-display text-3xl">Pedidos</h1>
        <p className="text-fg-muted">
          Busca el código (por ejemplo #7K3M9Q) en tu WhatsApp para ver quién lo pidió. Al confirmar se descuenta el
          stock y se registra la venta.
        </p>
      </div>
      <nav aria-label="Filtrar por estado" className="flex flex-wrap gap-1">
        {[null, ...ORDER_STATUSES].map((s) => (
          <Link
            key={s ?? "todos"}
            href={s ? `/panel/pedidos?estado=${s}` : "/panel/pedidos"}
            aria-current={filter === s ? "true" : undefined}
            className={`ja-btn ja-btn--sm ${filter === s ? "ja-btn--primary" : "ja-btn--secondary"}`}
          >
            {s ? ORDER_STATUS[s].label : "Todos"}
          </Link>
        ))}
      </nav>
      {error ? (
        <p role="alert" className="ja-card font-bold text-status-bad">
          No pudimos cargar los pedidos. Intenta de nuevo en un momento.
        </p>
      ) : orders.length === 0 ? (
        <p className="ja-card text-fg-muted">
          {page > 1
            ? "No hay más pedidos."
            : filter
              ? "No hay pedidos en este estado."
              : "Aún no hay pedidos. Aparecerán aquí cuando un cliente toque “Pedir por WhatsApp”."}
        </p>
      ) : (
        <ul className="grid gap-4">
          {orders.map((o) => (
            <li key={o.id} className="ja-card grid gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-mono text-xl font-bold">#{o.reference}</h2>
                <StatusBadge tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</StatusBadge>
              </div>
              <p className="text-sm text-fg-muted">
                {formatDateTime(o.created_at)}
                {o.delivery && ` · ${o.delivery === "domicilio" ? "Domicilio" : "Recoger en tienda"}`}
              </p>
              <ul className="grid gap-1">
                {[...o.order_items]
                  .sort((a, b) => a.position - b.position)
                  .map((i) => (
                    <li key={i.id} className="flex justify-between gap-3">
                      <span className="min-w-0 break-words">
                        {i.quantity} x {i.product_name}
                      </span>
                      <span className="ja-num whitespace-nowrap">{formatCOP(i.quantity * Number(i.unit_price))}</span>
                    </li>
                  ))}
              </ul>
              <p className="ja-num flex justify-between border-t border-border pt-2 font-bold">
                <span>Total</span>
                <span>{formatCOP(o.total)}</span>
              </p>
              <OrderActions key={o.status} id={o.id} reference={o.reference} status={o.status} />
            </li>
          ))}
        </ul>
      )}
      {!error && (page > 1 || hasNext) && (
        <nav aria-label="Páginas de pedidos" className="flex items-center justify-between gap-3">
          {page > 1 ? (
            <ButtonLink href={href(page - 1)} variant="secondary" size="sm">
              <ArrowLeft aria-hidden="true" className="size-4" /> Más recientes
            </ButtonLink>
          ) : (
            <span />
          )}
          <span className="font-mono text-sm text-fg-muted">Página {page}</span>
          {hasNext ? (
            <ButtonLink href={href(page + 1)} variant="secondary" size="sm">
              Más antiguos <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
