"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Coupon } from "@/lib/coupons";
import { LIMITS } from "@/lib/site";

export type CartItem = { productId: string; variantId?: string; name: string; unitPrice: number; quantity: number };

/** Identifica una línea del carrito: el mismo producto en dos tallas son dos líneas. */
export const lineKey = (i: { productId: string; variantId?: string }) =>
  i.variantId ? `${i.productId}:${i.variantId}` : i.productId;

type StoreCart = {
  items: CartItem[];
  customerName: string;
  delivery: "domicilio" | "recoger" | null;
  /** Zona de domicilio elegida, o undefined si aún no elige u "otra". */
  zone?: string;
  note: string;
  coupon?: Coupon;
  /** Cambia con cada carrito nuevo: repetir un pedido igual genera otro código. */
  nonce?: string;
};
type CartState = {
  carts: Record<string, StoreCart>;
  add: (storeId: string, item: Omit<CartItem, "quantity">) => "ok" | "full";
  setQuantity: (storeId: string, key: string, quantity: number) => void;
  remove: (storeId: string, key: string) => void;
  setInfo: (storeId: string, info: Partial<Omit<StoreCart, "items">>) => void;
  clear: (storeId: string) => void;
};

const empty: StoreCart = { items: [], customerName: "", delivery: null, note: "" };

const newNonce = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/** Carrito separado por tienda y guardado en el navegador (localStorage). */
export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      carts: {},
      add: (storeId, item) => {
        const cart = get().carts[storeId] ?? empty;
        const key = lineKey(item);
        const existing = cart.items.find((i) => lineKey(i) === key);
        if (!existing && cart.items.length >= LIMITS.cartDistinctItems) return "full";
        const items = existing
          ? cart.items.map((i) =>
              lineKey(i) === key ? { ...i, quantity: Math.min(i.quantity + 1, LIMITS.cartQtyPerItem) } : i,
            )
          : [...cart.items, { ...item, quantity: 1 }];
        set({ carts: { ...get().carts, [storeId]: { ...cart, items, nonce: cart.nonce ?? newNonce() } } });
        return "ok";
      },
      setQuantity: (storeId, key, quantity) => {
        const cart = get().carts[storeId] ?? empty;
        const q = Math.max(0, Math.min(Math.floor(quantity), LIMITS.cartQtyPerItem));
        const items =
          q === 0
            ? cart.items.filter((i) => lineKey(i) !== key)
            : cart.items.map((i) => (lineKey(i) === key ? { ...i, quantity: q } : i));
        set({ carts: { ...get().carts, [storeId]: { ...cart, items } } });
      },
      remove: (storeId, key) => get().setQuantity(storeId, key, 0),
      setInfo: (storeId, info) => {
        const cart = get().carts[storeId] ?? empty;
        set({ carts: { ...get().carts, [storeId]: { ...cart, ...info } } });
      },
      clear: (storeId) => {
        const { [storeId]: _removed, ...rest } = get().carts;
        void _removed;
        set({ carts: rest });
      },
    }),
    { name: "cw_carritos_v1", storage: createJSONStorage(() => localStorage), skipHydration: true },
  ),
);

export function emptyCart(): StoreCart {
  return empty;
}
