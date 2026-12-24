import "server-only";
import { describeError } from "@/lib/alert-text";
import { emailConfig, sendEmail } from "@/lib/email";
import { siteUrl } from "@/lib/site";
import { createAnonClient } from "@/lib/supabase/anon";
import { workerSecret } from "@/lib/webhooks/secret";

const SIX_HOURS = 6 * 3600_000;
/** Respaldo si la base no responde: evita repetir la alerta desde este mismo proceso. */
const recent = new Map<string, number>();

async function shouldSend(key: string): Promise<boolean> {
  if (Date.now() - (recent.get(key) ?? 0) < SIX_HOURS) return false;
  recent.set(key, Date.now());
  const secret = workerSecret();
  if (!secret) return true;
  try {
    const { data, error } = await createAnonClient().rpc("register_alert", { p_secret: secret, p_key: key });
    return error ? true : Boolean(data); // con la base caída, la alerta importa más
  } catch {
    return true;
  }
}

/** Correo a ALERT_EMAIL, una vez cada 6 horas por `key`. Sin correo configurado no hace nada. Nunca lanza. */
export async function notifyAdmin(key: string, subject: string, lines: string[]): Promise<void> {
  const to = process.env.ALERT_EMAIL?.trim();
  if (!to || !emailConfig()) return;
  try {
    if (!(await shouldSend(key))) return;
    const failure = await sendEmail({ to, subject: subject.slice(0, 150), text: lines.join("\n") });
    if (failure) console.error("alerta: no se pudo enviar", failure);
  } catch (e) {
    console.error("alerta: no se pudo enviar", describeError(e));
  }
}

/**
 * Deja el fallo en el registro y avisa por correo a ALERT_EMAIL (una vez cada 6 horas por tipo).
 * `where` identifica el lugar del fallo; no pongas datos de personas. Nunca lanza.
 */
export async function reportError(where: string, error: unknown): Promise<void> {
  const detail = describeError(error);
  console.error(where, detail);
  await notifyAdmin(where, `MiTiendaW: fallo en ${where}`, [
    `Algo falló en ${siteUrl()}`,
    "",
    `Lugar: ${where}`,
    `Detalle: ${detail}`,
    `Hora: ${new Date().toISOString()}`,
    "",
    "Si se repite, no recibirás otra alerta igual durante 6 horas. El detalle completo está en los registros de Vercel.",
  ]);
}
