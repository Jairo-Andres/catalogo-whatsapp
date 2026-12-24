import "server-only";

/** Secreto que identifica al servidor de la app ante la base (que guarda solo su SHA-256). */
export function workerSecret(): string | null {
  const s = process.env.CRON_SECRET?.trim();
  return s && s.length >= 32 ? s : null;
}
