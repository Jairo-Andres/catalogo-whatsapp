import { LIMITS } from "@/lib/site";
import { normalize, readImportFile, type ImportRow, type ImportSource } from "./products";

export type PlannedRow = ImportRow & { kind: "nuevo" | "actualiza" | "omitido" | "error" };
export type ImportPlan = { source: ImportSource; rows: PlannedRow[] };

/** Cruza el archivo con lo que ya tiene la tienda: qué se crea, qué se actualiza y qué no cabe. */
export function planImport(
  text: string,
  existing: { name: string; external_id: string | null }[],
): ImportPlan | { error: string } {
  const file = readImportFile(text);
  if ("error" in file) return file;
  const codes = new Set(existing.map((p) => p.external_id));
  const names = new Set(existing.filter((p) => !p.external_id).map((p) => normalize(p.name)));
  let room: number = LIMITS.productsPerStore - existing.length;

  const rows = file.rows.map((r): PlannedRow => {
    if (r.skipped) return { ...r, kind: "omitido" };
    if (!r.item) return { ...r, kind: "error" };
    if (codes.has(r.item.external_id)) return { ...r, kind: "actualiza" };
    if (room <= 0) {
      return { ...r, kind: "omitido", skipped: `No cabe: el límite es de ${LIMITS.productsPerStore} productos` };
    }
    room--;
    const warnings = names.has(normalize(r.name))
      ? [...r.warnings, "Ya tienes un producto con este nombre: se creará otro"]
      : r.warnings;
    return { ...r, warnings, kind: "nuevo" };
  });
  // Primero lo que hay que corregir.
  const order = { error: 0, omitido: 1, nuevo: 2, actualiza: 2 };
  return { source: file.source, rows: rows.sort((a, b) => order[a.kind] - order[b.kind] || a.line - b.line) };
}
