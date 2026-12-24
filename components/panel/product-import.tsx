"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { FileUp } from "lucide-react";
import { attachPhotos, importProducts, type ImportResult } from "@/lib/actions/import";
import { formatCOP } from "@/lib/format";
import { compressToWebp } from "@/lib/images";
import { decodeCsv } from "@/lib/import/csv";
import { planImport, type ImportPlan, type PlannedRow } from "@/lib/import/plan";
import { SOURCE_LABEL } from "@/lib/import/products";
import { uploadPhoto } from "@/lib/upload-photo";
import { StatusBadge } from "@/components/ui/badge";
import { Button, buttonClass } from "@/components/ui/button";

type Existing = { name: string; external_id: string | null }[];
type Summary = {
  created: number;
  updated: number;
  failed: { name: string; error: string }[];
  photos: number;
  photoErrors: string[];
};

const KIND = {
  nuevo: { label: "Nuevo", tone: "good" },
  actualiza: { label: "Se actualiza", tone: "good" },
  omitido: { label: "Se omite", tone: "warn" },
  error: { label: "Corregir", tone: "bad" },
} as const;

/** Elegir archivo → vista previa → guardar → traer fotos. El archivo se lee en el navegador. */
export function ProductImport({ storeId, existing }: { storeId: string; existing: Existing }) {
  const inputId = useId();
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [withPhotos, setWithPhotos] = useState(true);
  const [summary, setSummary] = useState<Summary | null>(null);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setPlan(null);
    setSummary(null);
    setError("");
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return setError("El archivo pesa más de 5 MB.");
    if (/\.xlsx?$/i.test(file.name)) return setError("Es un archivo de Excel: guárdalo como CSV y vuelve a subirlo.");
    try {
      const next = planImport(decodeCsv(await file.arrayBuffer()), existing);
      if ("error" in next) setError(next.error);
      else setPlan(next);
    } catch {
      setError("No pudimos leer el archivo. Elígelo de nuevo.");
    }
  }

  async function run(ready: PlannedRow[]) {
    setBusy(true);
    setError("");
    setStatus("Guardando los productos…");
    try {
      const r = await importProducts(ready.map((x) => x.item));
      if ("error" in r) return setError(r.error);
      const byCode = new Map(ready.map((x) => [x.item!.external_id, x]));
      const done: Summary = {
        created: r.results.filter((x) => x.created).length,
        updated: r.results.filter((x) => x.created === false).length,
        failed: r.results
          .filter((x) => x.error)
          .map((x) => ({ name: byCode.get(x.external_id)?.name ?? x.external_id, error: x.error! })),
        photos: 0,
        photoErrors: [],
      };
      if (withPhotos) await bringPhotos(r.results, byCode, done);
      setSummary(done);
      setPlan(null);
    } catch {
      setError("Se cortó la conexión. Vuelve a importar el mismo archivo: no se duplica nada.");
    } finally {
      setStatus("");
      setBusy(false);
    }
  }

  async function bringPhotos(results: ImportResult[], byCode: Map<string, PlannedRow>, done: Summary) {
    const pending = results.filter((r) => r.id && !r.hasPhotos && byCode.get(r.external_id)!.images.length);
    // De a una: comprimir varias a la vez agota la memoria de un celular.
    for (const [i, r] of pending.entries()) {
      const row = byCode.get(r.external_id)!;
      setStatus(`Trayendo fotos: ${i + 1} de ${pending.length} (${row.name})`);
      const urls: string[] = [];
      for (const url of row.images) {
        try {
          const res = await fetch("/api/importar/foto", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url }),
          });
          if (!res.ok) throw new Error(((await res.json()) as { error?: string }).error ?? "No se pudo traer");
          const blob = await res.blob();
          urls.push(await uploadPhoto(storeId, "productos", await compressToWebp(new File([blob], "foto", blob))));
        } catch (e) {
          done.photoErrors.push(`${row.name}: ${e instanceof Error ? e.message : "no se pudo traer la foto"}`);
        }
      }
      if (!urls.length) continue;
      if ((await attachPhotos(r.id!, urls)).ok) done.photos += urls.length;
      else done.photoErrors.push(`${row.name}: no pudimos guardar sus fotos`);
    }
  }

  const ready = plan?.rows.filter((r) => r.kind === "nuevo" || r.kind === "actualiza") ?? [];
  const count = (k: PlannedRow["kind"]) => plan?.rows.filter((r) => r.kind === k).length ?? 0;
  const photoCount = ready.reduce((n, r) => n + r.images.length, 0);

  return (
    <div className="grid min-w-0 grid-cols-1 gap-6">
      <div className="ja-card grid gap-3">
        <label htmlFor={inputId} className="font-bold">
          Archivo CSV
        </label>
        <input
          id={inputId}
          type="file"
          accept=".csv,text/csv,text/plain"
          disabled={busy}
          onChange={onFile}
          onClick={(e) => {
            e.currentTarget.value = ""; // volver a elegir el mismo archivo ya corregido
          }}
          className="field-input file:mr-3 file:rounded-md file:border-0 file:bg-surface-2 file:px-3 file:py-1 file:font-bold file:text-fg"
        />
      </div>

      {error && (
        <p role="alert" className="rounded-md bg-status-bad-bg px-4 py-3 font-bold text-status-bad">
          {error}
        </p>
      )}

      {plan && (
        <section aria-labelledby="vista-previa" className="grid gap-4">
          <div>
            <h2 id="vista-previa" className="font-display text-xl font-black">
              Vista previa: {SOURCE_LABEL[plan.source]}
            </h2>
            <p role="status" className="text-fg-muted">
              {count("nuevo")} nuevos, {count("actualiza")} por actualizar, {count("omitido")} omitidos y{" "}
              {count("error")} por corregir.
            </p>
          </div>
          <ul className="ja-card gap-0 p-0">
            {plan.rows.map((r) => (
              <li key={`${r.line}-${r.name}`} className="grid gap-1 border-b border-border p-4 last:border-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="min-w-0 break-words font-bold">
                    {r.name} <span className="text-sm font-normal text-fg-muted">línea {r.line}</span>
                  </p>
                  <StatusBadge tone={KIND[r.kind].tone}>{KIND[r.kind].label}</StatusBadge>
                </div>
                {r.item && (
                  <p className="text-sm text-fg-muted">
                    {formatCOP(r.item.sale_price ?? r.item.price)}
                    {r.item.sale_price !== null && ` (antes ${formatCOP(r.item.price)})`}
                    {!!r.item.variants?.length && ` · ${r.item.variants.length} opciones`}
                    {r.item.stock != null && ` · stock ${r.item.stock}`}
                    {r.images.length > 0 && ` · ${r.images.length} ${r.images.length === 1 ? "foto" : "fotos"}`}
                  </p>
                )}
                {[...r.errors, ...(r.skipped ? [r.skipped] : [])].map((t) => (
                  <p key={t} className="text-sm font-bold">
                    {t}
                  </p>
                ))}
                {r.warnings.map((t) => (
                  <p key={t} className="text-sm text-status-warn">
                    {t}
                  </p>
                ))}
              </li>
            ))}
          </ul>
          {photoCount > 0 && (
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={withPhotos}
                disabled={busy}
                onChange={(e) => setWithPhotos(e.target.checked)}
                className="mt-1 size-5 shrink-0 accent-[var(--color-accent)]"
              />
              <span>
                <span className="font-bold">Traer también las fotos</span>
                <span className="block text-sm text-fg-muted">
                  Solo para productos que aún no tienen. Deja esta página abierta hasta que termine.
                </span>
              </span>
            </label>
          )}
          <Button size="lg" disabled={busy || ready.length === 0} onClick={() => run(ready)}>
            <FileUp aria-hidden="true" className="size-5" />
            {busy ? "Importando…" : `Importar ${ready.length} ${ready.length === 1 ? "producto" : "productos"}`}
          </Button>
        </section>
      )}
      <p role="status" className="font-bold empty:hidden">
        {status}
      </p>

      {summary && (
        <section role="status" className="ja-card grid gap-3">
          <h2 className="font-display text-xl font-black">Importación terminada</h2>
          <p>
            Creados: {summary.created}. Actualizados: {summary.updated}. Fotos guardadas: {summary.photos}.
          </p>
          {(summary.failed.length > 0 || summary.photoErrors.length > 0) && (
            <ul className="grid gap-1 text-sm">
              {summary.failed.map((f) => (
                <li key={f.name} className="font-bold text-status-bad">
                  {f.name}: {f.error}
                </li>
              ))}
              {summary.photoErrors.map((t, i) => (
                <li key={i} className="text-status-warn">
                  {t}
                </li>
              ))}
            </ul>
          )}
          <Link href="/panel/productos" className={buttonClass("primary", "md", "w-fit")}>
            Ver mis productos
          </Link>
        </section>
      )}
    </div>
  );
}
