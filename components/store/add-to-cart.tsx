"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { useCart } from "@/stores/cart";
import { Button } from "@/components/ui/button";
import { LIMITS } from "@/lib/site";

export function AddToCart({
  storeId,
  productId,
  name,
  unitPrice,
  variantId,
  onBeforeAdd,
  size = "sm",
  className,
}: {
  storeId: string;
  productId: string;
  name: string;
  unitPrice: number;
  variantId?: string;
  /** Devuelve false para no agregar (falta elegir algo). */
  onBeforeAdd?: () => boolean;
  size?: "sm" | "lg";
  className?: string;
}) {
  const add = useCart((s) => s.add);
  const [msg, setMsg] = useState("");
  return (
    <>
      <Button
        variant={size === "lg" ? "primary" : "soft"}
        size={size}
        className={className}
        onClick={() => {
          if (onBeforeAdd && !onBeforeAdd()) return setMsg("");
          const r = add(storeId, { productId, variantId, name, unitPrice });
          setMsg(
            r === "full"
              ? `El carrito admite hasta ${LIMITS.cartDistinctItems} productos distintos.`
              : `${name} agregado al carrito.`,
          );
        }}
      >
        <Plus aria-hidden="true" className="size-4" /> Agregar<span className="sr-only"> {name} al carrito</span>
      </Button>
      <span role="status" aria-live="polite" className="sr-only">
        {msg}
      </span>
    </>
  );
}
