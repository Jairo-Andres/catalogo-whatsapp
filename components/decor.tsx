import { ShoppingBag } from "lucide-react";
import { cn } from "@/lib/cn";

/** Toldo a rayas que cuelga de la cabecera. Decorativo. */
export function Awning({ tone, className }: { tone?: "b" | "q"; className?: string }) {
  return <span aria-hidden="true" className={cn("mt-awning", tone && `mt-awning--${tone}`, className)} />;
}

/** Lugar de la foto cuando el producto no tiene: una bolsa sobre el color de la tarjeta. */
export function NoPhoto() {
  return <ShoppingBag aria-hidden="true" strokeWidth={1.4} className="size-16 opacity-35" />;
}

/** Clase de fondo pastel según el índice (1 a 6). */
export function tileClass(index: number) {
  return `mt-tile-${(index % 6) + 1}`;
}
