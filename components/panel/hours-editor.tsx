"use client";

import { useState } from "react";
import { DAYS, type Schedule } from "@/lib/schedule";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";

type Row = { on: boolean; from: string; to: string };

/** Horario semanal. Viaja en un campo oculto como JSON; vacío = la tienda no muestra horario. */
export function HoursEditor({ schedule, error }: { schedule: Schedule | null; error?: string }) {
  const [shown, setShown] = useState(Boolean(schedule));
  const [rows, setRows] = useState<Row[]>(() =>
    DAYS.map((_, i) => {
      const r = schedule?.[String(i + 1)];
      return { on: schedule ? Boolean(r) : i < 6, from: r?.[0] ?? "08:00", to: r?.[1] ?? "18:00" };
    }),
  );
  const set = (i: number, patch: Partial<Row>) =>
    setRows((list) => list.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const first = rows.findIndex((r) => r.on);
  const value = shown
    ? JSON.stringify(Object.fromEntries(rows.flatMap((r, i) => (r.on ? [[i + 1, [r.from, r.to]]] : []))))
    : "";

  return (
    <fieldset className="grid min-w-0 gap-3">
      <legend className="sr-only">Horario de atención</legend>
      <input type="hidden" name="schedule" value={value} />
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={shown}
          onChange={(e) => setShown(e.target.checked)}
          className="mt-1 size-5 shrink-0 accent-[var(--color-accent)]"
        />
        <span>
          Mostrar mi horario en la tienda
          <span className="block text-sm text-fg-muted">
            Fuera del horario los clientes pueden pedir igual, y verán cuándo les respondes.
          </span>
        </span>
      </label>
      {shown && (
        <div className="grid gap-2 rounded-xl border border-border bg-[var(--mt-card-bg)] p-4">
          {rows.map((r, i) => (
            <div key={DAYS[i]} className="grid min-h-11 items-center gap-2 sm:grid-cols-[7.5rem_minmax(0,1fr)]">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={r.on}
                  onChange={(e) => set(i, { on: e.target.checked })}
                  className="size-5 shrink-0 accent-[var(--color-accent)]"
                />
                {DAYS[i]}
              </label>
              {r.on ? (
                <span className="flex min-w-0 items-center gap-2">
                  <Input
                    type="time"
                    required
                    aria-label={`${DAYS[i]}: abre`}
                    value={r.from}
                    onChange={(e) => set(i, { from: e.target.value })}
                    className="min-w-0 px-2 sm:w-36"
                  />
                  <span aria-hidden="true">a</span>
                  <Input
                    type="time"
                    required
                    aria-label={`${DAYS[i]}: cierra`}
                    value={r.to}
                    onChange={(e) => set(i, { to: e.target.value })}
                    className="min-w-0 px-2 sm:w-36"
                  />
                </span>
              ) : (
                <span className="text-fg-muted">Cerrado</span>
              )}
            </div>
          ))}
          {first >= 0 && (
            <Button
              variant="secondary"
              size="sm"
              className="justify-self-start"
              onClick={() => setRows((l) => l.map((r) => (r.on ? { ...r, from: l[first].from, to: l[first].to } : r)))}
            >
              Usar las horas del {DAYS[first].toLowerCase()} en todos
            </Button>
          )}
          <p className="text-sm text-fg-muted">
            Si cierras después de medianoche, escribe esa hora: de 6:00 p. m. a 2:00 a. m. funciona.
          </p>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm font-bold text-status-bad">
          {error}
        </p>
      )}
    </fieldset>
  );
}
