"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const axis = { stroke: "var(--chart-axis)", fontSize: 12, tickLine: false };

/** Visitas por día. La tabla oculta da la misma información a lectores de pantalla. */
export function VisitsChart({
  data,
  title,
}: {
  data: { label: string; visitors: number; clicks: number }[];
  title: string;
}) {
  return (
    <figure className="grid min-w-0 gap-3 overflow-hidden">
      <figcaption className="sr-only">{title}</figcaption>
      <div className="h-64 w-full" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart accessibilityLayer={false} data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
            <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={16} />
            <YAxis {...axis} allowDecimals={false} width={40} />
            <Tooltip
              contentStyle={{
                background: "var(--color-bg)",
                border: "1px solid var(--color-border)",
                borderRadius: 12,
              }}
            />
            <Area
              type="linear"
              dataKey="visitors"
              name="Visitantes"
              stroke="var(--chart-1)"
              strokeWidth={3}
              fill="var(--chart-1)"
              fillOpacity={0.12}
              dot={false}
              isAnimationActive={false}
            />
            <Area
              type="linear"
              dataKey="clicks"
              name="Clics en Pedir"
              stroke="var(--chart-3)"
              strokeWidth={2}
              strokeDasharray="5 4"
              fill="none"
              dot={false}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <p className="flex flex-wrap gap-4 text-sm" aria-hidden="true">
        <span className="flex items-center gap-2">
          <span className="inline-block h-1 w-6 rounded bg-[var(--chart-1)]" />
          Visitantes
        </span>
        <span className="flex items-center gap-2">
          <span className="inline-block h-0 w-6 border-t-2 border-dashed border-[var(--chart-3)]" />
          Clics en Pedir
        </span>
      </p>
      <table className="sr-only">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th>Día</th>
            <th>Visitantes</th>
            <th>Clics en Pedir</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <td>{d.label}</td>
              <td>{d.visitors}</td>
              <td>{d.clicks}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
