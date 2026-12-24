import { formatCOP } from "@/lib/format";

/** Barra decorativa: el número va siempre escrito al lado. */
export function Meter({ share }: { share: number }) {
  return (
    <span aria-hidden="true" className="mt-1.5 block h-2 overflow-hidden rounded-full bg-surface-2">
      <span
        className="block h-full rounded-full bg-[var(--chart-1)]"
        style={{ width: share > 0 ? `${Math.max(3, share * 100)}%` : 0 }}
      />
    </span>
  );
}

const compact = new Intl.NumberFormat("es-CO", { notation: "compact", maximumFractionDigits: 1 });

/** Ventas por mes en columnas, de la más antigua a la más reciente. La tabla oculta trae el valor exacto. */
export function MonthColumns({ data }: { data: { label: string; value: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div>
      <div aria-hidden="true" className="flex h-56 gap-2 sm:gap-3">
        {data.map((d, i) => (
          <div key={d.label} className="flex min-w-0 max-w-24 flex-1 flex-col justify-end gap-1.5 text-center text-sm">
            <span className="ja-num truncate font-bold">{d.value ? compact.format(d.value) : "0"}</span>
            <span
              className={`min-h-1 rounded-t-lg ${i === data.length - 1 ? "bg-[var(--chart-1)]" : "bg-[color-mix(in_srgb,var(--chart-1)_45%,var(--mt-card-bg))]"}`}
              style={{ height: `${(d.value / max) * 78}%` }}
            />
            <span className="truncate text-fg-muted">{d.label}</span>
          </div>
        ))}
      </div>
      <table className="sr-only">
        <caption>Ventas por mes (marcadas como vendidas)</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <th scope="row">{d.label}</th>
              <td>{formatCOP(d.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Lista de mayor a menor con barra para comparar de un vistazo. */
export function Ranking({ data }: { data: { label: string; value: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ol className="grid gap-3.5">
      {data.map((d) => (
        <li key={d.label}>
          <span className="flex justify-between gap-3">
            <span className="min-w-0 truncate font-bold">{d.label}</span>
            <span className="ja-num shrink-0">
              {d.value} {d.value === 1 ? "pedido" : "pedidos"}
            </span>
          </span>
          <Meter share={d.value / max} />
        </li>
      ))}
    </ol>
  );
}
