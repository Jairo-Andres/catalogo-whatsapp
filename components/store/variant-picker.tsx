"use client";

import { useId, useState } from "react";
import { formatCOP } from "@/lib/format";
import { optionState, variantLabel, variantPrice, type Variant } from "@/lib/variants";
import { AddToCart } from "./add-to-cart";

/** Elegir talla y color antes de agregar al carrito. Las opciones sin unidades quedan desactivadas. */
export function VariantPicker({
  storeId,
  product,
}: {
  storeId: string;
  product: { id: string; name: string; price: number; sale_price: number | null; variants: Variant[] };
}) {
  const [size, setSize] = useState<string | null>(null);
  const [color, setColor] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const errorId = useId();
  const { sizes, colors, selected } = optionState(product.variants, size, color);

  const groups = [
    { label: "Talla", options: sizes, value: size, name: "size" },
    { label: "Color", options: colors, value: color, name: "color" },
  ].filter((g) => g.options.length > 0);

  return (
    <div className="grid gap-4">
      {groups.map((g) => (
        <fieldset key={g.name} className="grid gap-2" aria-describedby={error ? errorId : undefined}>
          <legend className="mb-1 font-bold">{g.label}</legend>
          <div className="flex flex-wrap gap-2">
            {g.options.map((o) => (
              <label key={o.value} className="mt-option">
                <input
                  type="radio"
                  name={`${errorId}-${g.name}`}
                  value={o.value}
                  checked={g.value === o.value}
                  disabled={!o.available}
                  onChange={() => {
                    setError(false);
                    if (g.name === "color") return setColor(o.value);
                    setSize(o.value);
                    // El color elegido puede no existir en la nueva talla.
                    const next = optionState(product.variants, o.value, color).colors;
                    if (!next.some((c) => c.value === color && c.available)) setColor(null);
                  }}
                />
                <span>
                  {o.value}
                  {!o.available && <span className="sr-only"> (sin unidades)</span>}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <p role="status" className="ja-num min-h-6 font-bold">
        {selected && `${variantLabel(selected)} · ${formatCOP(variantPrice(product, selected))}`}
      </p>
      {error && !selected && (
        <p id={errorId} role="alert" className="font-bold text-status-bad">
          Elige {groups.map((g) => g.label.toLowerCase()).join(" y ")} para agregarlo.
        </p>
      )}
      <AddToCart
        storeId={storeId}
        productId={product.id}
        variantId={selected?.id}
        name={selected ? `${product.name} (${variantLabel(selected)})` : product.name}
        unitPrice={selected ? variantPrice(product, selected) : 0}
        onBeforeAdd={() => {
          setError(!selected);
          return Boolean(selected);
        }}
        size="lg"
        className="w-full sm:w-auto"
      />
    </div>
  );
}
