/** Describe un error en una línea, sin correos, claves ni números largos (teléfonos, documentos). */
export function describeError(error: unknown): string {
  const e = error as { code?: unknown; message?: unknown; digest?: unknown } | null | undefined;
  const parts =
    typeof error === "string" ? [error] : [e?.code, e?.message, e?.digest].filter((x) => typeof x === "string" && x);
  return (parts.join(" · ") || "Error sin detalle")
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[correo]")
    .replace(/\b(?:sk-|sb_|whsec_|mtw_|re_|eyJ)[\w.-]+/g, "[clave]")
    .replace(/\+?\d[\d\s-]{6,}\d/g, "[número]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
}
