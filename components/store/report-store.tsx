"use client";

import { useParams } from "next/navigation";
import { useActionState } from "react";
import { Flag } from "lucide-react";
import type { AuthState } from "@/lib/actions/auth";
import { reportStore } from "@/lib/actions/report";
import { REPORT_REASONS } from "@/lib/reports";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Select, Textarea } from "@/components/ui/field";

/** "Reportar esta tienda", al final de la tienda y de cada producto. */
export function ReportStore({ storeId }: { storeId: string }) {
  const { productId } = useParams<{ productId?: string }>();
  const [state, action, pending] = useActionState<AuthState, FormData>(reportStore, {});
  const f = state.fields ?? {};
  return (
    <details className="mx-auto w-full max-w-6xl px-4 pt-8">
      <summary className="inline-flex min-h-11 w-fit cursor-pointer items-center gap-2 text-sm text-fg-muted underline underline-offset-4">
        <Flag aria-hidden="true" className="size-4" /> Reportar esta tienda
      </summary>
      <div className="mt-card mt-3 max-w-xl">
        {state.success ? (
          <FormMessage success={state.success} />
        ) : (
          <form action={action} className="grid gap-4" noValidate>
            <p className="text-sm">
              Lo revisa quien administra el sitio. No guardamos quién lo envía. Si tienes un problema con un pedido,
              escríbele primero a la tienda.
            </p>
            <FormMessage error={state.error} />
            <input type="hidden" name="store_id" value={storeId} />
            {productId && <input type="hidden" name="product_id" value={productId} />}
            <Field label="Motivo" error={f.reason}>
              {({ id, describedBy, invalid }) => (
                <Select
                  // Al responder el servidor, React reinicia el formulario: key conserva lo elegido.
                  key={state.values?.reason}
                  id={id}
                  name="reason"
                  required
                  defaultValue={state.values?.reason ?? ""}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                >
                  <option value="">Elige un motivo</option>
                  {REPORT_REASONS.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Qué pasó" optional error={f.details} hint="No escribas datos personales.">
              {({ id, describedBy, invalid }) => (
                <Textarea
                  id={id}
                  name="details"
                  maxLength={500}
                  defaultValue={state.values?.details}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                />
              )}
            </Field>
            <Button type="submit" variant="secondary" disabled={pending} className="justify-self-start">
              {pending ? "Enviando…" : "Enviar reporte"}
            </Button>
          </form>
        )}
      </div>
    </details>
  );
}
