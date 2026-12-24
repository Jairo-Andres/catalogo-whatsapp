import "server-only";
import { cookies } from "next/headers";
import { siteUrl } from "@/lib/site";

/** A dónde lleva el enlace del correo de recuperación. */
export const RECOVERY_PATH = "/login/nueva-clave";
const COOKIE = "mtw_recuperar";

/**
 * Marca que esta sesión se abrió con el enlace del correo, durante 15 minutos. Así, quien
 * encuentre una sesión abierta no puede usar esta pantalla para saltarse la contraseña actual.
 */
export async function startRecovery(userId: string) {
  (await cookies()).set(COOKIE, userId, {
    httpOnly: true,
    sameSite: "lax",
    secure: siteUrl().startsWith("https://"),
    path: "/login",
    maxAge: 15 * 60,
  });
}

export async function isRecovering(userId: string): Promise<boolean> {
  return (await cookies()).get(COOKIE)?.value === userId;
}

export async function endRecovery() {
  (await cookies()).set(COOKIE, "", { path: "/login", maxAge: 0 });
}
