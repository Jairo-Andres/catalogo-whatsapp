import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/page-shell";
import { NewPasswordForm } from "@/components/recover-forms";
import { isRecovering } from "@/lib/recovery";
import { getSession } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Contraseña nueva", robots: { index: false } };

/** Solo se llega desde el enlace del correo (ver app/auth/callback). */
export default async function NuevaClavePage() {
  const session = await getSession();
  if (!session || !(await isRecovering(session.userId))) redirect("/login/recuperar?error=enlace");
  return (
    <AuthShell title="Crea una contraseña nueva" intro={`Para la cuenta ${session.email ?? ""}`}>
      <NewPasswordForm />
    </AuthShell>
  );
}
