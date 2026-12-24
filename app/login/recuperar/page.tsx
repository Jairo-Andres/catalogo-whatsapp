import type { Metadata } from "next";
import { AuthShell } from "@/components/page-shell";
import { RecoverForm } from "@/components/recover-forms";

export const metadata: Metadata = { title: "Recuperar contraseña", robots: { index: false } };

export default async function RecuperarPage({ searchParams }: PageProps<"/login/recuperar">) {
  const { error } = await searchParams;
  return (
    <AuthShell title="Recupera tu contraseña" intro="Te enviamos un enlace al correo de tu cuenta.">
      <RecoverForm
        initialError={
          error === "enlace"
            ? "El enlace venció, ya se usó o se abrió en otro navegador. Pide uno nuevo y ábrelo en este mismo navegador."
            : undefined
        }
      />
    </AuthShell>
  );
}
