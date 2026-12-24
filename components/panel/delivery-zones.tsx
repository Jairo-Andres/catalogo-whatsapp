"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { DeliveryZone } from "@/lib/validators";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";

const MAX = 20;
type Row = { key: number; name: string; price: string };

/** Zonas de domicilio con su valor. Viajan en un campo oculto como JSON; las filas vacías se ignoran. */
export function DeliveryZones({ zones, error }: { zones: DeliveryZone[]; error?: string }) {
  const [rows, setRows] = useState<Row[]>(() => zones.map((z, key) => ({ key, name: z.name, price: String(z.price) })));
  const [nextKey, setNextKey] = useState(zones.length);
  const set = (key: number, patch: Partial<Row>) =>
    setRows((r) => r.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const value = rows
    .filter((r) => r.name.trim() || r.price.trim())
    // Sin valor va como null: el servidor pide escribirlo, no se asume gratis.
    .map((r) => ({ name: r.name.trim(), price: r.price.trim() === "" ? null : Number(r.price) }));

  return (
    <fieldset className="grid gap-3 rounded-xl border border-border bg-[var(--mt-card-bg)] p-4">
      <legend className="px-1 font-bold">
        Valor del domicilio por zona <span className="font-normal text-fg-muted">(opcional)</span>
      </legend>
      <p className="text-sm text-fg-muted">
        El cliente elige su zona y el valor se suma al total. Escribe 0 si es gratis. Si su zona no está, el pedido te
        llega con el domicilio por acordar.
      </p>
      <input type="hidden" name="delivery_zones" value={JSON.stringify(value)} />
      {rows.length > 0 && (
        <ul className="grid gap-3">
          {rows.map((r, i) => (
            <li key={r.key} className="grid grid-cols-[1fr_7rem_auto] items-end gap-2">
              <label className="grid gap-1 text-sm font-bold">
                <span>
                  Zona<span className="sr-only"> {i + 1}</span>
                </span>
                <Input value={r.name} maxLength={40} onChange={(e) => set(r.key, { name: e.target.value })} />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                <span>
                  Valor<span className="sr-only"> de la zona {i + 1}</span>
                </span>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={999999}
                  step={1}
                  value={r.price}
                  onChange={(e) => set(r.key, { price: e.target.value })}
                />
              </label>
              <Button
                variant="ghost"
                className="px-3"
                onClick={() => setRows((list) => list.filter((x) => x.key !== r.key))}
              >
                <Trash2 aria-hidden="true" className="size-4" />
                <span className="sr-only">Quitar zona {r.name || i + 1}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="text-sm font-bold text-status-bad">
          {error}
        </p>
      )}
      {rows.length < MAX && (
        <Button
          variant="secondary"
          size="sm"
          className="justify-self-start"
          onClick={() => {
            setRows((list) => [...list, { key: nextKey, name: "", price: "" }]);
            setNextKey((n) => n + 1);
          }}
        >
          <Plus aria-hidden="true" className="size-4" /> Agregar zona
        </Button>
      )}
    </fieldset>
  );
}
