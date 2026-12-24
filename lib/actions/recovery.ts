"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { reportError } from "@/lib/alerts";
import { endRecovery, isRecovering, RECOVERY_PATH } from "@/lib/recovery";
import { siteUrl } from "@/lib/site";
import { createClient, getSession } from "@/lib/supabase/server";
import { emailOnlySchema, fieldErrors, newPasswordSchema } from "@/lib/validators";
import type { AuthState } from "./auth";

/** Pide el enlace. La respuesta es la misma exista o no la cuenta, para no revelar quién está registrado. */
export async function requestRecovery(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const values = { email: String(formData.get("email") ?? "") };
  const parsed = emailOnlySchema.safeParse(values);
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${siteUrl()}/auth/callback?next=${RECOVERY_PATH}`,
  });
  // 429 es normal (pidió otro muy pronto); lo demás es un fallo del correo.
  if (error && error.status !== 429) after(() => reportError("recuperar contraseña", error));
  return {
    success: `Si ${parsed.data.email} tiene una cuenta, en unos minutos recibirá un enlace. Ábrelo en este mismo navegador y revisa también el correo no deseado.`,
    values,
  };
}

export async function saveNewPassword(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const session = await getSession();
  if (!session || !(await isRecovering(session.userId))) redirect("/login/recuperar?error=enlace");
  const parsed = newPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fields: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.new_password });
  if (error && error.code !== "same_password") {
    return {
      error: /weak|pwned/i.test(`${error.code} ${error.message}`)
        ? "Esa contraseña es muy fácil de adivinar. Usa una más larga o menos común."
        : "No pudimos cambiar la contraseña. Intenta de nuevo en unos minutos.",
    };
  }
  await endRecovery();
  // Si alguien más había entrado a la cuenta, queda fuera.
  await supabase.auth.signOut({ scope: "others" });
  redirect("/panel");
}
