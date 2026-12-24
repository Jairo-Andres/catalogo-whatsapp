"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import type { AuthState } from "@/lib/actions/auth";
import { requestRecovery, saveNewPassword } from "@/lib/actions/recovery";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input } from "@/components/ui/field";

export function RecoverForm({ initialError }: { initialError?: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(
    requestRecovery,
    initialError ? { error: initialError } : {},
  );
  return (
    <form action={action} className="grid gap-4" noValidate>
      <FormMessage error={state.error} success={state.success} />
      <Field label="Correo" error={state.fields?.email}>
        {({ id, describedBy, invalid }) => (
          <Input
            id={id}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            defaultValue={state.values?.email}
            aria-describedby={describedBy}
            aria-invalid={invalid}
          />
        )}
      </Field>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Enviando…" : state.success ? "Enviar otra vez" : "Enviar enlace"}
      </Button>
      <p className="text-center text-sm">
        <Link href="/login" className="font-bold underline underline-offset-4">
          Volver a entrar
        </Link>
      </p>
    </form>
  );
}

export function NewPasswordForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(saveNewPassword, {});
  const [visible, setVisible] = useState(false);
  const f = state.fields ?? {};
  return (
    <form action={action} className="grid gap-4" noValidate>
      <FormMessage error={state.error} />
      {(
        [
          ["new_password", "Contraseña nueva", "Mínimo 8 caracteres."],
          ["confirm_password", "Repite la contraseña nueva", undefined],
        ] as const
      ).map(([name, label, hint]) => (
        <Field key={name} label={label} hint={hint} error={f[name]}>
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              name={name}
              type={visible ? "text" : "password"}
              autoComplete="new-password"
              maxLength={72}
              required
              aria-describedby={describedBy}
              aria-invalid={invalid}
            />
          )}
        </Field>
      ))}
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          checked={visible}
          onChange={(e) => setVisible(e.target.checked)}
          className="size-5 accent-[var(--color-accent)]"
        />
        Mostrar contraseñas
      </label>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Guardando…" : "Guardar y entrar"}
      </Button>
    </form>
  );
}
