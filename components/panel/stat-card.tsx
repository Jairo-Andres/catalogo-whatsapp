import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

/** Una cifra. `main` es la más importante de la pantalla: va sobre el azul de la marca. */
export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  main,
  className,
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: LucideIcon;
  main?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("ja-kpi content-start [container-type:inline-size]", main && "mt-kpi--main", className)}>
      <p className="ja-label flex items-center gap-2">
        {Icon && <Icon aria-hidden="true" className="size-4 shrink-0" />}
        {label}
      </p>
      {/* Un valor largo ($ 12.435.000) se achica para caber en una línea en vez de partirse. */}
      <p
        className="ja-kpi__value whitespace-nowrap"
        style={{
          fontSize: `min(var(--text-${main ? "4xl" : "3xl"}), ${Math.floor(165 / Math.max(value.length, 5))}cqi)`,
        }}
      >
        {value}
      </p>
      {hint && <p className={cn("text-sm", !main && "text-fg-muted")}>{hint}</p>}
    </div>
  );
}
