import Link from "next/link";
import { ArrowLeft, ArrowRight, Search } from "lucide-react";
import { OrderActions } from "@/components/panel/order-actions";
import { OrderPayments } from "@/components/panel/order-payments";
import { PageHead } from "@/components/panel/page-head";
import { ORDER_STATUS, StatusBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { requireStore } from "@/lib/auth";
import { formatCOP, formatDateTime } from "@/lib/format";
import { isOrderStatus, ORDER_STATUSES } from "@/lib/orders";
import { paymentsReady } from "@/lib/payments/account";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Pedidos" };

const PAGE_SIZE = 20;
/** Los estados en orden, para la barra de avance. "Cancelado" no es un paso. */
const STEPS = ORDER_STATUSES.filter((s) => s !== "cancelado");

export default async function PedidosPage({ searchParams }: PageProps<"/panel/pedidos">) {
  const { store } = await requireStore("/panel/pedidos");
  const { estado, pagina, codigo } = await searchParams;
  // Se acepta "#7k3m9q" tal como se copia de WhatsApp.
  const typed =
    typeof codigo === "string"
      ? codigo
          .replace(/[^0-9a-z]/gi, "")
          .toUpperCase()
          .slice(0, 6)
      : "";
  const filter = isOrderStatus(estado) ? estado : null;
  const page = Math.min(Math.max(1, Math.trunc(Number(pagina)) || 1), 1000);
  const start = (page - 1) * PAGE_SIZE;
  const href = (n: number) => {
    const q = new URLSearchParams();
    if (filter) q.set("estado", filter);
    if (typed) q.set("codigo", typed);
    if (n > 1) q.set("pagina", String(n));
    return `/panel/pedidos${q.size ? `?${q}` : ""}`;
  };
  const supabase = await createClient();
  let query = supabase
    .from("orders")
    .select(
      "id, reference, status, delivery, delivery_zone, delivery_fee, coupon_code, discount, total, created_at, order_items(id, product_name, quantity, unit_price, position), payments(id, link_id, amount, live, status, review, expires_at, paid_at, created_at)",
    )
    .eq("store_id", store.id)
    .order("created_at", { ascending: false })
    .order("id")
    .range(start, start + PAGE_SIZE); // uno de más: dice si hay otra página
  if (filter) query = query.eq("status", filter);
  if (typed) query = query.like("reference", `${typed}%`);
  const [{ data, error }, { data: wompi }] = await Promise.all([query, supabase.rpc("my_payment_account")]);
  const canCharge = Boolean(wompi) && paymentsReady();
  const now = new Date().getTime();
  const orders = (data ?? []).slice(0, PAGE_SIZE);
  const hasNext = (data ?? []).length > PAGE_SIZE;

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHead
        title="Pedidos"
        actions={
          <form role="search" className="flex items-end gap-2">
            <label className="grid gap-1.5 text-sm font-bold">
              Buscar por código
              <Input
                name="codigo"
                defaultValue={typed}
                placeholder="#7K3M9Q"
                maxLength={7}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                className="w-40"
              />
            </label>
            <Button type="submit" variant="dark">
              <Search aria-hidden="true" className="size-5" /> Buscar
            </Button>
          </form>
        }
      >
        Busca el código en tu WhatsApp para ver quién lo pidió. Al confirmar se descuenta el stock y se registra la
        venta.
      </PageHead>
      {typed && (
        <p>
          Resultados para <strong>#{typed}</strong>.{" "}
          <Link href="/panel/pedidos" className="font-bold underline underline-offset-4">
            Ver todos los pedidos
          </Link>
        </p>
      )}
      <nav aria-label="Filtrar por estado">
        <ul className="mt-scroll-row">
          {[null, ...ORDER_STATUSES].map((s) => (
            <li key={s ?? "todos"}>
              <Link
                href={s ? `/panel/pedidos?estado=${s}` : "/panel/pedidos"}
                aria-current={filter === s ? "true" : undefined}
                className="mt-filter"
              >
                {s ? ORDER_STATUS[s].label : "Todos"}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {error ? (
        <p role="alert" className="ja-card font-bold text-status-bad">
          No pudimos cargar los pedidos. Intenta de nuevo en un momento.
        </p>
      ) : orders.length === 0 ? (
        <p className="ja-card text-fg-muted">
          {typed
            ? "No encontramos un pedido con ese código. Revisa que esté completo; si es de hoy, puede que solo haya llegado por WhatsApp."
            : page > 1
              ? "No hay más pedidos."
              : filter
                ? "No hay pedidos en este estado."
                : "Aún no hay pedidos. Aparecerán aquí cuando un cliente toque “Pedir por WhatsApp”."}
        </p>
      ) : (
        <ul className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
          {orders.map((o) => (
            <li key={o.id} className="ja-card flex flex-col gap-4">
              <div className="grid gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="ja-num font-display text-2xl font-black">#{o.reference}</h2>
                  <StatusBadge tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</StatusBadge>
                </div>
                {o.status !== "cancelado" && (
                  <div className="mt-track" aria-hidden="true">
                    {STEPS.map((s, i) => (
                      <span key={s} className={i <= ORDER_STATUSES.indexOf(o.status) ? "is-done" : undefined} />
                    ))}
                  </div>
                )}
                <p className="text-sm text-fg-muted">
                  {formatDateTime(o.created_at)}
                  {o.delivery && ` · ${o.delivery === "domicilio" ? "Domicilio" : "Recoger en tienda"}`}
                  {o.delivery_zone && ` a ${o.delivery_zone}`}
                </p>
              </div>
              <ul className="grid gap-1.5">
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
                {o.delivery_zone && (
                  <li className="flex justify-between gap-3">
                    <span>Domicilio</span>
                    <span className="ja-num whitespace-nowrap">{formatCOP(o.delivery_fee)}</span>
                  </li>
                )}
              </ul>
              {o.coupon_code && (
                <p className="text-sm text-fg-muted">
                  Cupón <strong>{o.coupon_code}</strong>: ahorro de {formatCOP(o.discount)}, ya incluido en los precios.
                </p>
              )}
              <div className="mt-auto grid gap-4">
                <p className="flex items-baseline justify-between border-t border-border pt-3">
                  <span className="font-bold">Total</span>
                  <span className="mt-price text-2xl">{formatCOP(o.total)}</span>
                </p>
                <OrderPayments order={o} payments={o.payments} canCharge={canCharge} now={now} />
                <OrderActions key={o.status} id={o.id} reference={o.reference} status={o.status} />
              </div>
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
          <span className="text-sm text-fg-muted">Página {page}</span>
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
