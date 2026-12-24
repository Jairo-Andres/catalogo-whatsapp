/** Cupón ya comprobado por la base. min: compra mínima en productos, sin contar el domicilio. */
export type Coupon = { code: string; percent: number; min: number };

/** Precio con el cupón, redondeado a pesos. Mismo redondeo que private.create_order. */
export function withCoupon(price: number, percent: number): number {
  return Math.round((price * (100 - percent)) / 100);
}

/** Cuánto baja el pedido. 0 si no llega al mínimo. */
export function couponDiscount(lines: { quantity: number; unitPrice: number }[], coupon: Coupon | undefined): number {
  if (!coupon) return 0;
  const list = lines.reduce((n, l) => n + l.quantity * l.unitPrice, 0);
  if (list < coupon.min) return 0;
  return list - lines.reduce((n, l) => n + l.quantity * withCoupon(l.unitPrice, coupon.percent), 0);
}

/** "verano 10" → "VERANO10": así lo guarda la base. */
export const cleanCode = (raw: string) =>
  raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 20);
