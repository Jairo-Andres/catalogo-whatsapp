import { PaymentForm, PaymentLink } from "@/components/panel/payments";
import { formatCOP, formatDateTime } from "@/lib/format";
import type { OrderStatus } from "@/lib/orders";
import { checkoutUrl } from "@/lib/payments/wompi";

export type Payment = {
  id: string;
  link_id: string;
  amount: number;
  live: boolean;
  status: string;
  review: string | null;
  expires_at: string;
  paid_at: string | null;
  created_at: string;
};
type Props = {
  order: { id: string; reference: string; status: OrderStatus; total: number };
  payments: Payment[];
  /** ¿La tienda tiene Wompi conectado? */
  canCharge: boolean;
  now: number;
};

const REVIEW: Record<string, string> = {
  valor: "Llegó un pago por un valor distinto. Revísalo en Wompi antes de entregar.",
  pedido: "Llegó un pago, pero el pedido no estaba confirmado. Habla con el cliente o devuélvelo desde Wompi.",
  doble: "Este pedido recibió más de un pago. Devuelve el que sobra desde Wompi.",
  anulado: "Wompi anuló este pago. Revísalo antes de entregar.",
};

/** Cobros de un pedido: estado, avisos y el link vigente. */
export function OrderPayments({ order, payments, canCharge, now }: Props) {
  const list = [...payments].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const paid = list.some((p) => p.status === "aprobado");
  const current = list.find((p) => p.status === "pendiente" && !p.review && Date.parse(p.expires_at) > now);
  const showForm = canCharge && order.status === "confirmado" && !paid;
  const shown = list.filter((p) => p === current || p.status !== "pendiente" || p.review);
  if (!shown.length && !showForm) return null;
  return (
    <section aria-label={`Pagos del pedido ${order.reference}`} className="grid gap-3 border-t border-border pt-3">
      {shown.map((p) => (
        <div key={p.id} className="grid gap-2">
          <p>
            <strong>
              {p.status === "aprobado" ? "Pagado con Wompi" : p.status === "anulado" ? "Pago anulado" : "Link de pago"}
            </strong>
            : <span className="ja-num">{formatCOP(p.amount)}</span>{" "}
            <span className="text-sm text-fg-muted">
              {p.paid_at ? formatDateTime(p.paid_at) : p === current ? `vence el ${formatDateTime(p.expires_at)}` : ""}
              {!p.live && " · modo de prueba, sin dinero real"}
            </span>
          </p>
          {p.review && (
            <p role="note" className="rounded-xl bg-status-warn-bg p-3 text-status-warn">
              {REVIEW[p.review]}
            </p>
          )}
          {p === current && order.status === "cancelado" && (
            <p role="note" className="rounded-xl bg-status-warn-bg p-3 text-status-warn">
              El pedido está cancelado, pero este link se puede pagar hasta que venza. Avísale al cliente.
            </p>
          )}
          {p === current && order.status === "confirmado" && !paid && (
            <PaymentLink url={checkoutUrl(p.link_id)} reference={order.reference} amount={Number(p.amount)} />
          )}
        </div>
      ))}
      {showForm &&
        (current ? (
          <details>
            <summary className="min-h-11 cursor-pointer content-center text-sm font-bold underline underline-offset-4">
              Cobrar otro valor
            </summary>
            <p className="pb-2 text-sm text-fg-muted">
              El link anterior sigue sirviendo hasta que venza: dile al cliente cuál usar.
            </p>
            <PaymentForm id={order.id} reference={order.reference} total={Number(order.total)} />
          </details>
        ) : (
          <PaymentForm id={order.id} reference={order.reference} total={Number(order.total)} />
        ))}
    </section>
  );
}
