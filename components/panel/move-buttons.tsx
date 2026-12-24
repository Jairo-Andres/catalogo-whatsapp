import { ChevronDown, ChevronUp } from "lucide-react";
import { moveProduct } from "@/lib/actions/products";

/** Botones Subir y Bajar (funcionan sin arrastrar y sin JavaScript). */
export function MoveButtons({
  id,
  name,
  isFirst,
  isLast,
}: {
  id: string;
  name: string;
  isFirst: boolean;
  isLast: boolean;
}) {
  const cls =
    "grid h-9 w-11 place-items-center rounded-lg text-fg-muted hover:bg-surface-2 hover:text-fg disabled:cursor-not-allowed disabled:opacity-30";
  return (
    <div className="grid">
      <form action={moveProduct}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="direction" value="subir" />
        <button type="submit" className={cls} disabled={isFirst} aria-label={`Subir ${name}`}>
          <ChevronUp aria-hidden="true" className="size-5" />
        </button>
      </form>
      <form action={moveProduct}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="direction" value="bajar" />
        <button type="submit" className={cls} disabled={isLast} aria-label={`Bajar ${name}`}>
          <ChevronDown aria-hidden="true" className="size-5" />
        </button>
      </form>
    </div>
  );
}
