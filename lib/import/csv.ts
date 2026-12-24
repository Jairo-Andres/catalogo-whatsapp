/** Lee un CSV (RFC 4180): comillas, saltos de línea dentro de una celda y separador , ; o tabulador. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const sep = detectSeparator(src);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (src[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === sep) {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) rows.push([...row, cell]);
  return rows.filter((r) => r.some((x) => x.trim() !== ""));
}

/** El separador que más se repite en el encabezado, sin contar lo que va entre comillas. */
function detectSeparator(text: string): string {
  const header = text
    .slice(0, 20_000)
    .replace(/"[^"]*"/g, "")
    .split(/[\r\n]/, 1)[0];
  const count = (s: string) => header.split(s).length;
  return [",", ";", "\t"].reduce((best, s) => (count(s) > count(best) ? s : best));
}

/** Excel en español suele guardar en Windows-1252: si no es UTF-8 válido, se lee así. */
export function decodeCsv(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** Precio en pesos: acepta 60000, 60.000, 60,000.00, "$ 60.000" y 60000.00. null si no es un precio. */
export function parseMoney(raw: string): number | null {
  const s = raw.replace(/COP|\$|\s/gi, "");
  if (!/^\d[\d.,]*$/.test(s)) return null;
  const last = Math.max(s.lastIndexOf("."), s.lastIndexOf(","));
  let int = s;
  let dec = "";
  if (last >= 0) {
    const kinds = new Set(s.replace(/\d/g, ""));
    const tail = s.slice(last + 1);
    const separators = s.replace(/\d/g, "").length;
    // Dos signos distintos: el último es el decimal. Uno solo: es de miles si deja grupos de 3.
    if (kinds.size === 2 || (separators === 1 && tail.length !== 3)) {
      int = s.slice(0, last);
      dec = tail;
    } else if (!/^\d{1,3}([.,]\d{3})+$/.test(s)) return null;
  }
  const n = Math.round(Number(`${int.replace(/[.,]/g, "")}.${dec || "0"}`));
  return Number.isFinite(n) && n <= 999_999_999 ? n : null;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/** Descripción con HTML a texto plano. El resultado se muestra siempre como texto, nunca como HTML. */
export function htmlToText(html: string): string {
  return html
    .replace(/\\n/g, "\n") // WooCommerce exporta los saltos como \n literal
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<br\s*\/?>|<\/(p|div|li|h[1-6]|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&#(x?)([0-9a-f]+);/gi, (m, hex, code) => {
      const n = parseInt(code, hex ? 16 : 10);
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
    })
    .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m)
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
