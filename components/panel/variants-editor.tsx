"use client";

import { useId, useState } from "react";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import { LIMITS } from "@/lib/site";
import { combineVariants, type VariantRow } from "@/lib/variants";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

/**
 * Tallas y colores de un producto. Guarda las filas como JSON en el campo oculto "variants",
 * así entran en el borrador y en el envío normal del formulario.
 */
export function VariantsEditor({
  rows,
  onChange,
  error,
}: {
  rows: VariantRow[];
  onChange: (rows: VariantRow[]) => void;
  error?: string;
}) {
  const errorId = useId();
  const [sizes, setSizes] = useState("");
  const [colors, setColors] = useState("");
  const [msg, setMsg] = useState("");
  const [openAtStart] = useState(rows.length > 0 || Boolean(error));

  const update = (i: number, patch: Partial<VariantRow>) =>
    onChange(rows.map((r, n) => (n === i ? { ...r, ...patch } : r)));

  function generate() {
    const next = combineVariants(rows, sizes, colors);
    const added = next.length - rows.length;
    if (next.length > LIMITS.variantsPerProduct) {
      setMsg(`Serían ${next.length} combinaciones y el máximo es ${LIMITS.variantsPerProduct}.`);
      return;
    }
    setMsg(
      added ? `Se agregaron ${added} combinaciones. Escribe el stock de cada una.` : "No hay nada nuevo que crear.",
    );
    if (added) {
      onChange(next);
      setSizes("");
      setColors("");
    }
  }

  return (
    <details open={openAtStart} className="group rounded-xl border border-border">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-4 py-3 font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
        <span>
          Tallas y colores{" "}
          <span className="font-normal text-fg-muted">{rows.length ? `(${rows.length})` : "(opcional)"}</span>
        </span>
        <ChevronDown aria-hidden="true" className="size-5 shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <div className="grid gap-4 px-4 pb-4">
        <input type="hidden" name="variants" value={rows.length ? JSON.stringify(rows) : ""} />
        <p className="text-sm text-fg-muted">
          Escribe las opciones separadas por comas y crea las combinaciones. “Talla” también sirve para tamaño o sabor.
        </p>
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Field label="Tallas">
            {({ id }) => (
              <Input id={id} value={sizes} placeholder="S, M, L" onChange={(e) => setSizes(e.target.value)} />
            )}
          </Field>
          <Field label="Colores">
            {({ id }) => (
              <Input id={id} value={colors} placeholder="Negro, Rojo" onChange={(e) => setColors(e.target.value)} />
            )}
          </Field>
          <Button variant="secondary" onClick={generate} disabled={!sizes.trim() && !colors.trim()}>
            <Plus aria-hidden="true" className="size-5" /> Crear
          </Button>
        </div>
        <p role="status" className="text-sm text-fg-muted empty:hidden">
          {msg}
        </p>
        {error && (
          <p id={errorId} role="alert" className="font-bold text-status-bad">
            {error}
          </p>
        )}
        {rows.length > 0 && (
          <>
            <ul className="grid gap-3" aria-describedby={error ? errorId : undefined}>
              {rows.map((r, i) => {
                const name = [r.size, r.color].filter(Boolean).join(" / ") || `opción ${i + 1}`;
                return (
                  <li
                    key={r.id ?? i}
                    className="grid grid-cols-2 gap-2 rounded-xl bg-[var(--mt-inset)] p-3 sm:grid-cols-[1fr_1fr_1fr_6rem_auto] sm:items-end"
                  >
                    {(
                      [
                        ["size", "Talla", "", false],
                        ["color", "Color", "", false],
                        ["price", "Precio", "El del producto", true],
                        ["stock", "Stock", "Sin control", true],
                      ] as const
                    ).map(([key, label, placeholder, numeric]) => (
                      <label key={key} className="grid gap-1 text-sm">
                        <span className="font-bold">
                          {label}
                          <span className="sr-only"> de {name}</span>
                        </span>
                        <Input
                          value={r[key]}
                          placeholder={placeholder}
                          maxLength={numeric ? 9 : 40}
                          inputMode={numeric ? "numeric" : undefined}
                          onChange={(e) =>
                            update(i, { [key]: numeric ? e.target.value.replace(/\D/g, "") : e.target.value })
                          }
                        />
                      </label>
                    ))}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="col-span-2 justify-self-start sm:col-span-1"
                      onClick={() => onChange(rows.filter((_, n) => n !== i))}
                    >
                      <Trash2 aria-hidden="true" className="size-4" /> <span className="sm:sr-only">Quitar</span>
                      <span className="sr-only"> {name}</span>
                    </Button>
                  </li>
                );
              })}
            </ul>
            <p className="text-sm text-fg-muted">
              Si escribes un precio, reemplaza al del producto y a su descuento en esa combinación.
            </p>
          </>
        )}
      </div>
    </details>
  );
}
