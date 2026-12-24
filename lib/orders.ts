import type { Database } from "./database.types";

export type OrderStatus = Database["public"]["Enums"]["order_status"];

export const ORDER_STATUSES = ["nuevo", "confirmado", "pagado", "enviado", "entregado", "cancelado"] as const;

/** Mismas transiciones que private.apply_order_status: la base es quien las hace cumplir. */
export const NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  nuevo: ["confirmado", "cancelado"],
  confirmado: ["pagado", "enviado", "entregado", "cancelado"],
  pagado: ["enviado", "entregado", "cancelado"],
  enviado: ["entregado", "cancelado"],
  entregado: [],
  cancelado: [],
};

export function isOrderStatus(value: unknown): value is OrderStatus {
  return (ORDER_STATUSES as readonly unknown[]).includes(value);
}

// Sin 0, 1, I ni O: se dicta y se lee sin confusiones.
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

/**
 * Código corto del pedido, calculado del contenido (visitante, día y carrito). El mismo pedido
 * da siempre el mismo código, así que un doble clic no lo duplica; si algo cambia, cambia el código.
 * Se calcula en el navegador para que el enlace a WhatsApp siga siendo un enlace normal.
 */
export function orderReference(seed: string): string {
  // Mezcla tipo cyrb53; se usan 30 bits (6 letras). No es un secreto: solo identifica el pedido.
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < seed.length; i++) {
    const c = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  let bits = h1 >>> 0;
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += ALPHABET[bits & 31];
    bits >>>= 5;
  }
  return out;
}
