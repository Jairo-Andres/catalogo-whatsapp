import type { Metadata } from "next";
import { ChangeEmailForm, ChangePasswordForm, DeleteAccountForm } from "@/components/panel/account-forms";
import { PageHead, Setting } from "@/components/panel/page-head";
import { SignOutButton } from "@/components/panel/sign-out-button";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Mi cuenta" };

/** Cuenta del vendedor (y del admin): cambiar correo y contraseña. No necesita tienda. */
export default async function CuentaPage() {
  const session = await requireUser("/panel/cuenta");
  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHead title="Mi cuenta">Cierra sesión, cambia tu correo o tu contraseña, o elimina tu cuenta.</PageHead>
      <Setting id="sesion-titulo" title="Sesión" text="En este dispositivo.">
        <div className="mt-card flex flex-wrap items-center justify-between gap-4">
          <p className="min-w-0 break-all">
            Entraste como <strong>{session.email ?? "usuario"}</strong>
          </p>
          <SignOutButton />
        </div>
      </Setting>
      <Setting id="correo-titulo" title="Correo" text="Con el que entras y recibes los avisos.">
        <div className="mt-card">
          <ChangeEmailForm currentEmail={session.email} />
        </div>
      </Setting>
      <Setting id="clave-titulo" title="Contraseña">
        <div className="mt-card">
          <ChangePasswordForm />
        </div>
      </Setting>
      {session.role !== "admin" && (
        <Setting id="eliminar-titulo" title="Eliminar mi cuenta">
          <div className="mt-card">
            <DeleteAccountForm storeName={session.store?.name ?? null} />
          </div>
        </Setting>
      )}
    </div>
  );
}
