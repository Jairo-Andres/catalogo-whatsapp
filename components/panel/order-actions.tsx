"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { changeOrderStatus } from "@/lib/actions/orders";
import { NEXT_STATUS, type OrderStatus } from "@/lib/orders";

const LABELS: Record<OrderStatus, string> = {
  nuevo: "Nuevo",
  confirmado: "Confirmar",
  pagado: "Marcar pagado",
  enviado: "Marcar enviado",
  entregado: "Marcar entregado",
  cancelado: "Cancelar pedido",
};

export function OrderActions({ id, reference, status }: { id: string; reference: string; status: OrderStatus }) {
  const [state, action, pending] = useActionState(changeOrderStatus, {});
  const next = NEXT_STATUS[status];
  if (!next.length) return null;
  return (
    <form
      action={action}
      className="grid gap-2"
      onSubmit={(e) => {
        const button = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        const text =
          status === "nuevo"
            ? `¿Cancelar el pedido #${reference}?`
            : `¿Cancelar el pedido #${reference}? El stock vuelve a tus productos y sus ventas se borran.`;
        if (button?.value === "cancelado" && !window.confirm(text)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap gap-2">
        {next.map((s, i) => (
          <Button
            key={s}
            type="submit"
            name="status"
            value={s}
            size="sm"
            variant={s === "cancelado" ? "ghost" : i === 0 ? "primary" : "secondary"}
            className={s === "cancelado" ? "ml-auto text-fg-muted" : undefined}
            disabled={pending}
          >
            {LABELS[s]}
            <span className="sr-only">: {reference}</span>
          </Button>
        ))}
      </div>
      {state.error && (
        <p role="alert" className="font-bold text-status-bad">
          {state.error}
        </p>
      )}
    </form>
  );
}
