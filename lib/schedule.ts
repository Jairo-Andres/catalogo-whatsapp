/** Horario por día: "1" = lunes … "7" = domingo. Un día sin clave está cerrado. */
export type Schedule = Partial<Record<string, [string, string]>>;

export const DAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"] as const;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** null = sin horario; undefined = no válido. Mismas reglas que private.valid_schedule. */
export function parseSchedule(raw: unknown): Schedule | null | undefined {
  let v = raw;
  if (typeof raw === "string") {
    if (!raw) return null;
    try {
      v = JSON.parse(raw);
    } catch {
      return undefined;
    }
  }
  if (v == null) return null;
  if (typeof v !== "object" || Array.isArray(v)) return undefined;
  const days = Object.entries(v);
  if (!days.length) return null;
  const ok = days.every(
    ([day, range]) =>
      /^[1-7]$/.test(day) &&
      Array.isArray(range) &&
      range.length === 2 &&
      range.every((t) => typeof t === "string" && TIME.test(t)) &&
      range[0] !== range[1],
  );
  return ok ? (v as Schedule) : undefined;
}

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

/** "08:00" → "8:00 a. m.", con espacio fijo para que "a. m." no se parta entre líneas. */
export function formatTime(t: string): string {
  const h = Number(t.slice(0, 2));
  return `${h % 12 || 12}:${t.slice(3)} ${h < 12 ? "a.\u00a0m." : "p.\u00a0m."}`;
}

/** "a las 8:00 a. m.", "a la 1:00 p. m." */
const atTime = (t: string) => `${Number(t.slice(0, 2)) % 12 === 1 ? "la" : "las"} ${formatTime(t)}`;

/** ¿Está abierta? Usa la hora de Colombia (UTC-5, sin horario de verano). null si no puso horario. */
export function storeHours(schedule: Schedule | null, now = new Date()): { open: boolean; text: string } | null {
  if (!schedule || !Object.keys(schedule).length) return null;
  const local = new Date(now.getTime() - 5 * 3_600_000);
  const today = local.getUTCDay() || 7;
  const at = local.getUTCHours() * 60 + local.getUTCMinutes();
  const range = (offset: number) => schedule[String(((today - 1 + offset + 7) % 7) + 1)];
  const overnight = (r: [string, string]) => minutes(r[1]) < minutes(r[0]);

  const yesterday = range(-1);
  if (yesterday && overnight(yesterday) && at < minutes(yesterday[1])) {
    return { open: true, text: `Abierto hasta ${atTime(yesterday[1])}` };
  }
  const r = range(0);
  if (r && at >= minutes(r[0]) && (overnight(r) || at < minutes(r[1]))) {
    return { open: true, text: `Abierto hasta ${atTime(r[1])}` };
  }
  for (let i = 0; i <= 7; i++) {
    const next = range(i);
    if (!next || (i === 0 && at >= minutes(next[0]))) continue;
    const day = i === 0 ? "hoy" : i === 1 ? "mañana" : `el ${DAYS[(today - 1 + i) % 7].toLowerCase()}`;
    return { open: false, text: `Cerrado. Abre ${day} a ${atTime(next[0])}` };
  }
  return { open: false, text: "Cerrado" };
}
