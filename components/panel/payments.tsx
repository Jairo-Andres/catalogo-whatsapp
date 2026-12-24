"use client";

import { useActionState, useState } from "react";
import { Check, Copy, MessageCircle } from "lucide-react";
import { createOrderPayment, disconnectWompi, saveWompi } from "@/lib/actions/payments";
import { formatCOP } from "@/lib/format";
import { whatsappLink } from "@/lib/whatsapp";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input } from "@/components/ui/field";

export function WompiForm() {
  const [state, action, pending] = useActionState(saveWompi, {});
  const f = state.fields ?? {};
  const secret = (name: string, label: string, hint: string) => (
    <Field label={label} error={f[name]} hint={hint}>
      {({ id, describedBy, invalid }) => (
        <Input
          id={id}
          name={name}
          type="password"
          autoComplete="off"
          spellCheck={false}
          className="font-mono"
          aria-describedby={describedBy}
          aria-invalid={invalid}
        />
      )}
    </Field>
  );
  return (
    <form action={action} className="grid gap-4" noValidate>
      <FormMessage error={state.error} success={state.success} />
      <Field label="Llave pública" error={f.public_key} hint="Empieza por pub_prod_">
        {({ id, describedBy, invalid }) => (
          <Input
            id={id}
            name="public_key"
            autoComplete="off"
            spellCheck={false}
            defaultValue={state.values?.public_key}
            className="font-mono"
            aria-describedby={describedBy}
            aria-invalid={invalid}
          />
        )}
      </Field>
      {secret("private_key", "Llave privada", "Empieza por prv_prod_. La guardamos cifrada y no se vuelve a mostrar.")}
      {secret("events_secret", "Secreto de eventos", "Empieza por prod_events_. No es el de integridad.")}
      <Button type="submit" disabled={pending} className="w-fit">
        {pending ? "Comprobando…" : "Conectar Wompi"}
      </Button>
    </form>
  );
}

export function DisconnectWompi() {
  return (
    <form
      action={disconnectWompi}
      onSubmit={(e) => {
        const text = "¿Desconectar Wompi? Los links que ya enviaste se pueden pagar, pero no marcarán el pedido solos.";
        if (!window.confirm(text)) e.preventDefault();
      }}
    >
      <Button type="submit" variant="ghost" size="sm">
        Desconectar
      </Button>
    </form>
  );
}

/** Crear el cobro de un pedido confirmado. El valor se puede ajustar: por ejemplo, el domicilio acordado. */
export function PaymentForm({ id, reference, total }: { id: string; reference: string; total: number }) {
  const [state, action, pending] = useActionState(createOrderPayment, {});
  const [amount, setAmount] = useState(String(total));
  return (
    <form action={action} className="grid gap-2">
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1 text-sm font-bold">
          <span>
            Valor a cobrar<span className="sr-only"> del pedido {reference}</span>
          </span>
          <Input
            name="amount"
            inputMode="numeric"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 8))}
            className="w-36"
          />
        </label>
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? "Creando…" : "Crear link de pago"}
        </Button>
      </div>
      {state.error && (
        <p role="alert" className="font-bold text-status-bad">
          {state.error}
        </p>
      )}
    </form>
  );
}

/** Mensaje listo con el link. Se envía desde el WhatsApp del vendedor, al chat que elija. */
export function PaymentLink({ url, reference, amount }: { url: string; reference: string; amount: number }) {
  const [copied, setCopied] = useState(false);
  const text = `Tu pedido #${reference} está confirmado. Puedes pagar ${formatCOP(amount)} aquí: ${url}`;
  return (
    <div className="grid gap-2">
      <input
        readOnly
        value={url}
        aria-label={`Link de pago del pedido ${reference}`}
        className="field-input font-mono text-sm"
        onFocus={(e) => e.currentTarget.select()}
      />
      <div className="flex flex-wrap gap-2">
        <a href={whatsappLink("", text)} target="_blank" rel="noopener" className="ja-btn ja-btn--wa ja-btn--sm">
          <MessageCircle aria-hidden="true" className="size-4" /> Enviar por WhatsApp
          <span className="sr-only"> (abre WhatsApp)</span>
        </a>
        <Button
          variant="secondary"
          size="sm"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 2500);
            } catch {
              // Sin permiso para el portapapeles: el link se puede seleccionar arriba.
            }
          }}
        >
          {copied ? <Check aria-hidden="true" className="size-4" /> : <Copy aria-hidden="true" className="size-4" />}
          <span role="status">{copied ? "¡Copiado!" : "Copiar mensaje"}</span>
        </Button>
      </div>
    </div>
  );
}
