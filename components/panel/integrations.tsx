"use client";

import { useActionState, useId } from "react";
import { Button, type ButtonVariant } from "@/components/ui/button";
import { Field, FormMessage, Input } from "@/components/ui/field";
import { createApiKey, createWebhook, integrationAction, type IntegrationState } from "@/lib/actions/integrations";

type Option = { id: string; label: string };

function Checks({
  legend,
  name,
  options,
  checked,
}: {
  legend: string;
  name: string;
  options: readonly Option[];
  checked: string[];
}) {
  return (
    <fieldset className="grid gap-1">
      <legend className="mb-1 font-bold">{legend}</legend>
      <div className="grid gap-x-4 sm:grid-cols-2">
        {options.map((o) => (
          <label key={o.id} className="flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              name={name}
              value={o.id}
              defaultChecked={checked.includes(o.id)}
              className="size-5 shrink-0 accent-[var(--color-accent)]"
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Secreto recién creado: es la única vez que se puede ver. */
function NewSecret({ state, label }: { state: IntegrationState; label: string }) {
  const id = useId();
  if (!state.secret) return null;
  return (
    <div className="grid gap-1.5 rounded-xl bg-status-warn-bg p-3">
      <label htmlFor={id} className="font-bold text-status-warn">
        {label}: cópialo ahora, no se vuelve a mostrar
      </label>
      <input
        id={id}
        readOnly
        value={state.secret}
        className="field-input font-mono text-sm"
        onFocus={(e) => e.currentTarget.select()}
      />
    </div>
  );
}

export function WebhookForm({ events }: { events: readonly Option[] }) {
  const [state, action, pending] = useActionState(createWebhook, {});
  return (
    <form action={action} className="grid gap-4">
      <Field
        label="Dirección que recibirá los avisos"
        hint="La copias de n8n, Make o Zapier. Debe empezar por https://"
      >
        {({ id, describedBy }) => (
          <Input id={id} name="url" type="url" required maxLength={500} aria-describedby={describedBy} />
        )}
      </Field>
      <Checks legend="Avisar cuando haya" name="events" options={events} checked={["pedido.creado"]} />
      <FormMessage error={state.error} success={state.success} />
      <NewSecret state={state} label="Secreto de firma" />
      <Button type="submit" disabled={pending} className="w-fit">
        {pending ? "Creando…" : "Crear webhook"}
      </Button>
    </form>
  );
}

export function ApiKeyForm({ scopes }: { scopes: readonly Option[] }) {
  const [state, action, pending] = useActionState(createApiKey, {});
  return (
    <form action={action} className="grid gap-4">
      <Field label="Nombre de la clave" hint="Para reconocerla, por ejemplo “Inventario en Sheets”.">
        {({ id, describedBy }) => (
          <Input id={id} name="name" required minLength={2} maxLength={40} aria-describedby={describedBy} />
        )}
      </Field>
      <Checks legend="Permisos" name="scopes" options={scopes} checked={["pedidos:leer"]} />
      <FormMessage error={state.error} success={state.success} />
      <NewSecret state={state} label="Clave de API" />
      <Button type="submit" disabled={pending} className="w-fit">
        {pending ? "Creando…" : "Crear clave"}
      </Button>
    </form>
  );
}

/** Un botón que ejecuta una acción sobre un webhook, un envío o una clave. */
export function ActionButton({
  id,
  op,
  children,
  about,
  confirm,
  variant = "secondary",
}: {
  id: string;
  op: string;
  children: string;
  about: string;
  confirm?: string;
  variant?: ButtonVariant;
}) {
  const [state, action, pending] = useActionState(integrationAction, {});
  return (
    <form
      action={action}
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="op" value={op} />
      <Button
        type="submit"
        size="sm"
        variant={variant}
        disabled={pending}
        className={op.startsWith("borrar") ? "text-status-bad" : undefined}
      >
        {children}
        <span className="sr-only">: {about}</span>
      </Button>
      <span role="status" className={`text-sm font-bold ${state.error ? "text-status-bad" : "text-status-good"}`}>
        {state.error ?? state.success}
      </span>
    </form>
  );
}
