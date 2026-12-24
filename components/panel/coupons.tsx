"use client";

import { useActionState, useState } from "react";
import { couponAction, createCoupon } from "@/lib/actions/coupons";
import { cleanCode } from "@/lib/coupons";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input } from "@/components/ui/field";

export function CouponForm({ today }: { today: string }) {
  const [state, action, pending] = useActionState(createCoupon, {});
  const v = state.values;
  const f = state.fields ?? {};
  return (
    // Al crear uno, la clave cambia y el formulario queda limpio.
    <form action={action} key={state.success ?? "nuevo"} className="grid gap-4" noValidate>
      <FormMessage error={state.error} success={state.success} />
      <div className="grid gap-4 sm:grid-cols-2">
        <CodeField error={f.code} initial={v?.code ?? ""} />
        <Field label="Descuento (%)" error={f.percent} hint="De 1 a 90, sobre los productos.">
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              name="percent"
              inputMode="numeric"
              maxLength={2}
              placeholder="10"
              defaultValue={v?.percent}
              aria-describedby={describedBy}
              aria-invalid={invalid}
            />
          )}
        </Field>
        <Field label="Compra mínima (COP)" error={f.min_total} optional>
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              name="min_total"
              inputMode="numeric"
              placeholder="50000"
              defaultValue={v?.min_total}
              aria-describedby={describedBy}
              aria-invalid={invalid}
            />
          )}
        </Field>
        <Field label="Último día" error={f.expires_on} optional>
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              name="expires_on"
              type="date"
              min={today}
              defaultValue={v?.expires_on}
              aria-describedby={describedBy}
              aria-invalid={invalid}
            />
          )}
        </Field>
      </div>
      <Button type="submit" disabled={pending} className="w-fit">
        {pending ? "Creando…" : "Crear cupón"}
      </Button>
    </form>
  );
}

function CodeField({ error, initial }: { error?: string; initial: string }) {
  const [code, setCode] = useState(initial);
  return (
    <Field label="Código" error={error} hint="Letras y números, por ejemplo NAVIDAD10.">
      {({ id, describedBy, invalid }) => (
        <Input
          id={id}
          name="code"
          value={code}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          className="font-bold"
          onChange={(e) => setCode(cleanCode(e.target.value))}
          aria-describedby={describedBy}
          aria-invalid={invalid}
        />
      )}
    </Field>
  );
}

export function CouponActions({
  id,
  code,
  active,
  expired,
}: {
  id: string;
  code: string;
  active: boolean;
  /** Vencido: pausarlo o activarlo ya no cambia nada. */
  expired: boolean;
}) {
  const [state, action, pending] = useActionState(couponAction, {});
  return (
    <form
      action={action}
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        const button = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        if (button?.value === "borrar" && !window.confirm(`¿Borrar el cupón ${code}?`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      {!expired && (
        <Button
          type="submit"
          name="op"
          value={active ? "pausar" : "activar"}
          size="sm"
          variant="secondary"
          disabled={pending}
        >
          {active ? "Pausar" : "Activar"}
          <span className="sr-only">: {code}</span>
        </Button>
      )}
      <Button
        type="submit"
        name="op"
        value="borrar"
        size="sm"
        variant="ghost"
        className="text-status-bad"
        disabled={pending}
      >
        Borrar<span className="sr-only">: {code}</span>
      </Button>
      {state.error && (
        <span role="alert" className="text-sm font-bold text-status-bad">
          {state.error}
        </span>
      )}
    </form>
  );
}
