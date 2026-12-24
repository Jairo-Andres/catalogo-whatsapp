import "server-only";

const ENDPOINT = "https://api.resend.com/emails";
const TIMEOUT_MS = 8000;

/** Correo del sitio (Resend). Sin las dos variables no se envía nada y la app sigue igual. */
export function emailConfig(): { key: string; from: string } | null {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  return key && from ? { key, from } : null;
}

export type Email = { to: string; subject: string; text: string; html?: string };

/** Envía un correo. Nunca lanza: devuelve null si salió, o el motivo sin datos personales. */
export async function sendEmail(email: Email, idempotencyKey?: string): Promise<string | null> {
  const config = emailConfig();
  if (!config) return "El correo no está configurado";
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        Authorization: `Bearer ${config.key}`,
        "Content-Type": "application/json",
        // Un reintento del mismo aviso no llega dos veces.
        ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
      },
      body: JSON.stringify({ ...email, from: config.from, to: [email.to] }),
    });
    return res.ok ? null : `El servicio de correo respondió HTTP ${res.status}`;
  } catch (e) {
    return (e as Error).name === "TimeoutError" ? "El servicio de correo tardó demasiado" : "Sin conexión al correo";
  }
}
