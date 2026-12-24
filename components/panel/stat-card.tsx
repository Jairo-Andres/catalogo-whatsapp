export function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="ja-kpi content-start [container-type:inline-size]">
      <p className="ja-label">{label}</p>
      {/* Un valor largo ($ 12.435.000) se achica para caber en una línea en vez de partirse. */}
      <p
        className="ja-kpi__value whitespace-nowrap"
        style={{ fontSize: `min(var(--text-3xl), ${Math.floor(165 / Math.max(value.length, 5))}cqi)` }}
      >
        {value}
      </p>
      {hint && <p className="text-sm text-fg-muted">{hint}</p>}
    </div>
  );
}
