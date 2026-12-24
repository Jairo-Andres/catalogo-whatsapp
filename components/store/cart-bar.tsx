"use client";

import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { MessageCircle, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { getSource, getVisitorId, track } from "@/lib/analytics";
import { cleanCode, couponDiscount, type Coupon } from "@/lib/coupons";
import { formatCOP } from "@/lib/format";
import { orderReference } from "@/lib/orders";
import { storeHours, type Schedule } from "@/lib/schedule";
import type { DeliveryZone } from "@/lib/validators";
import { buildOrderMessage, whatsappLink } from "@/lib/whatsapp";
import { emptyCart, lineKey, useCart } from "@/stores/cart";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/field";
import { ProductThumb } from "./product-image";

/** Por línea: el id del producto, o "producto:variante" si tiene tallas o colores. */
type Catalog = Record<string, { name: string; unitPrice: number; available: boolean; image?: string }>;
type Props = {
  store: {
    id: string;
    name: string;
    whatsapp: string;
    offers_delivery: boolean;
    offers_pickup: boolean;
    delivery_zones: DeliveryZone[];
    schedule: Schedule | null;
    has_coupons: boolean;
    status: string;
  };
  storeUrl: string;
  catalog: Catalog;
};

/** Carrito flotante con contador y total; arma el pedido y abre WhatsApp. */
export function CartBar({ store, storeUrl, catalog }: Props) {
  const hydrated = useSyncExternalStore(
    (cb) => useCart.persist.onFinishHydration(cb),
    () => useCart.persist.hasHydrated(),
    () => false,
  );
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  // Visitante y día: se leen al abrir el diálogo, no al dibujar.
  const [seed, setSeed] = useState("");
  const [closed, setClosed] = useState("");
  const [couponError, setCouponError] = useState("");
  const [checking, setChecking] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const nameId = useId();
  const noteId = useId();
  const zoneId = useId();
  const couponId = useId();
  const cart = useCart((s) => s.carts[store.id]) ?? emptyCart();
  const { setQuantity, remove, setInfo, clear } = useCart.getState();

  useEffect(() => {
    void useCart.persist.rehydrate();
  }, []);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  // Precios y disponibilidad vigentes: el carrito guardado puede tener datos viejos.
  const lines = useMemo(
    () =>
      cart.items
        .map((i) => ({ ...i, key: lineKey(i) }))
        .filter((i) => catalog[i.key]?.available)
        .map((i) => ({
          ...i,
          name: catalog[i.key].name,
          unitPrice: catalog[i.key].unitPrice,
          image: catalog[i.key].image,
        })),
    [cart.items, catalog],
  );
  const dropped = cart.items.length - lines.length;
  const count = lines.reduce((n, l) => n + l.quantity, 0);
  const subtotal = lines.reduce((n, l) => n + l.quantity * l.unitPrice, 0);
  const deliveryOptions = [store.offers_delivery && "domicilio", store.offers_pickup && "recoger"].filter(Boolean) as (
    "domicilio" | "recoger"
  )[];
  const delivery = deliveryOptions.length === 1 ? deliveryOptions[0] : cart.delivery;

  const orderDelivery = deliveryOptions.length ? delivery : null;
  // undefined: no aplica; null: la tienda cobra por zona y el cliente no eligió una de la lista.
  const zone =
    orderDelivery === "domicilio" && store.delivery_zones.length
      ? (store.delivery_zones.find((z) => z.name === cart.zone) ?? null)
      : undefined;
  const coupon = cart.coupon;
  const discount = couponDiscount(lines, coupon);
  const total = subtotal - discount + (zone?.price ?? 0);
  const reference = useMemo(
    () =>
      orderReference(
        JSON.stringify([
          seed,
          store.id,
          cart.nonce ?? "",
          orderDelivery,
          ...(zone ? [zone.name, zone.price] : []),
          ...(discount ? [coupon?.code, discount] : []),
          lines.map((l) => [l.key, l.quantity, l.unitPrice]),
        ]),
      ),
    [seed, store.id, cart.nonce, orderDelivery, zone, coupon, discount, lines],
  );

  const message = buildOrderMessage({
    reference,
    storeName: store.name,
    storeUrl,
    lines,
    customerName: cart.customerName,
    delivery: orderDelivery,
    zone,
    note: cart.note,
    coupon: coupon && discount ? { ...coupon, discount } : undefined,
  });
  const href = whatsappLink(store.whatsapp, message);
  const canOrder = lines.length > 0 && store.status === "activa";

  async function checkCoupon(code: string) {
    if (code.length < 3) return setCouponError("Escribe el código completo.");
    setChecking(true);
    setCouponError("");
    try {
      const r = await fetch(`/api/cupones?${new URLSearchParams({ tienda: store.id, codigo: code })}`);
      const body = (await r.json()) as {
        datos?: { codigo: string; porcentaje: number; minimo: number };
        error?: string;
      };
      if (body.datos) {
        const next: Coupon = {
          code: body.datos.codigo,
          percent: body.datos.porcentaje,
          min: Number(body.datos.minimo),
        };
        setInfo(store.id, { coupon: next });
      } else {
        // Solo se quita si ya no sirve; un fallo de red no borra el cupón del cliente.
        if (r.status === 404) setInfo(store.id, { coupon: undefined });
        setCouponError(`${body.error ?? "No pudimos revisar el cupón"}.`);
      }
    } catch {
      setCouponError("No pudimos revisar el cupón. Intenta de nuevo.");
    }
    setChecking(false);
  }

  function onOrder() {
    setSent(true);
    // Guarda el pedido para el vendedor, sin nombre ni nota. keepalive: llega aunque se abra WhatsApp.
    // Si falla, el pedido igual va completo en el mensaje.
    void fetch("/api/pedidos", {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tienda: store.id,
        referencia: reference,
        visitante: getVisitorId(),
        entrega: orderDelivery,
        zona: zone?.name,
        cupon: discount ? coupon?.code : undefined,
        origen: getSource(),
        productos: lines.map((l) => ({ id: l.productId, variante: l.variantId, cantidad: l.quantity })),
      }),
    }).catch(() => {});
    void track(store.id, "clic_pedir");
    for (const id of new Set(lines.map((l) => l.productId))) void track(store.id, "producto_en_pedido", id);
  }

  if (!hydrated || (count === 0 && !open)) return null;

  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-30 px-3 pb-3">
        <div className="mt-cartbar mx-auto max-w-6xl">
          <div className="flex min-w-0 items-center gap-3">
            <span className="mt-icon-tile mt-icon-tile--b hidden min-[400px]:inline-grid" aria-hidden="true">
              <ShoppingBag className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="ja-label">Tu pedido</p>
              <p className="ja-num flex gap-3 whitespace-nowrap font-display font-black sm:text-lg">
                <span>
                  {count} {count === 1 ? "producto" : "productos"}
                </span>
                <span>{formatCOP(subtotal)}</span>
              </p>
            </div>
          </div>
          <Button
            variant="wa"
            className="shrink-0 whitespace-nowrap"
            onClick={() => {
              setSent(false);
              setSeed(`${getVisitorId()}|${new Date().toDateString()}`);
              const hours = storeHours(store.schedule);
              setClosed(hours && !hours.open ? hours.text : "");
              setCouponError("");
              if (cart.coupon) void checkCoupon(cart.coupon.code); // pudo vencer desde la última visita
              setOpen(true);
            }}
            aria-haspopup="dialog"
          >
            <MessageCircle aria-hidden="true" className="size-5" />
            <span>
              Pedir<span className="sr-only sm:not-sr-only"> por WhatsApp</span>
            </span>
          </Button>
        </div>
      </div>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onClose={() => setOpen(false)}
        className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-3xl border-0 bg-[var(--mt-card-bg)] p-0 text-fg shadow-lg backdrop:bg-black/60 sm:m-0 sm:ml-auto sm:h-dvh sm:max-h-none sm:max-w-[30rem] sm:rounded-none"
      >
        <div className="grid gap-5 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 id={titleId} className="ja-display text-3xl">
              Tu pedido
            </h2>
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
              <X aria-hidden="true" className="size-5" />
              <span className="sr-only">Cerrar</span>
            </Button>
          </div>

          {closed && (
            <p role="note" className="rounded-md bg-status-warn-bg p-3 text-sm text-status-warn">
              {closed.replace(/\.$/, "")}. Puedes enviar tu pedido ahora y te responderán al abrir.
            </p>
          )}

          {dropped > 0 && (
            <p className="rounded-md bg-status-warn-bg p-3 text-sm text-status-warn">
              {dropped === 1
                ? "Un producto ya no está disponible y se quitó"
                : `${dropped} productos ya no están disponibles y se quitaron`}{" "}
              del pedido.
            </p>
          )}

          <ul className="grid gap-3">
            {lines.map((l) => (
              <li
                key={l.key}
                className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 border-b border-border pb-4 sm:grid-cols-[auto_1fr_auto]"
              >
                <ProductThumb url={l.image ?? null} className="size-16 rounded-xl" />
                <div className="min-w-0">
                  <p className="font-bold leading-snug">{l.name}</p>
                  <p className="ja-num text-sm text-fg-muted">
                    <span className="whitespace-nowrap">{formatCOP(l.unitPrice)} c/u</span>
                    {l.quantity > 1 && (
                      <span className="whitespace-nowrap font-bold"> · {formatCOP(l.unitPrice * l.quantity)}</span>
                    )}
                  </p>
                </div>
                <div className="col-start-2 flex items-center gap-1 sm:col-start-auto">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="w-11 px-0"
                    onClick={() => setQuantity(store.id, l.key, l.quantity - 1)}
                  >
                    <Minus aria-hidden="true" className="size-4" />
                    <span className="sr-only">Quitar uno de {l.name}</span>
                  </Button>
                  <span className="ja-num w-8 text-center font-bold" aria-label={`Cantidad de ${l.name}`}>
                    {l.quantity}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="w-11 px-0"
                    onClick={() => setQuantity(store.id, l.key, l.quantity + 1)}
                  >
                    <Plus aria-hidden="true" className="size-4" />
                    <span className="sr-only">Agregar uno de {l.name}</span>
                  </Button>
                  <Button variant="ghost" size="sm" className="w-11 px-0" onClick={() => remove(store.id, l.key)}>
                    <Trash2 aria-hidden="true" className="size-4" />
                    <span className="sr-only">Eliminar {l.name}</span>
                  </Button>
                </div>
              </li>
            ))}
          </ul>

          <div className="grid gap-1.5">
            <label htmlFor={nameId} className="font-bold">
              Tu nombre <span className="font-normal text-fg-muted">(opcional)</span>
            </label>
            <Input
              id={nameId}
              autoComplete="given-name"
              maxLength={60}
              value={cart.customerName}
              onChange={(e) => setInfo(store.id, { customerName: e.target.value })}
            />
          </div>
          {deliveryOptions.length > 1 && (
            <fieldset className="grid grid-cols-2 gap-2">
              <legend className="mb-1.5 font-bold">Entrega</legend>
              {deliveryOptions.map((opt) => (
                <label
                  key={opt}
                  className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border border-border-strong px-3 py-2 text-sm font-bold leading-tight has-checked:border-accent has-checked:bg-[var(--mt-soft)]"
                >
                  <input
                    type="radio"
                    name="delivery"
                    value={opt}
                    checked={cart.delivery === opt}
                    onChange={() => setInfo(store.id, { delivery: opt })}
                    className="size-5 shrink-0 accent-[var(--color-accent)]"
                  />
                  {opt === "domicilio" ? "Domicilio" : "Recoger en tienda"}
                </label>
              ))}
            </fieldset>
          )}
          {zone !== undefined && (
            <div className="grid gap-1.5">
              <label htmlFor={zoneId} className="font-bold">
                Zona del domicilio
              </label>
              <Select
                id={zoneId}
                value={zone?.name ?? ""}
                onChange={(e) => setInfo(store.id, { zone: e.target.value || undefined })}
              >
                <option value="">Elige tu zona, o déjala por acordar</option>
                {store.delivery_zones.map((z) => (
                  <option key={z.name} value={z.name}>
                    {z.name}: {z.price ? formatCOP(z.price) : "gratis"}
                  </option>
                ))}
              </Select>
            </div>
          )}
          {(store.has_coupons || coupon) && (
            <form
              className="grid gap-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                void checkCoupon(cleanCode(String(new FormData(e.currentTarget).get("cupon") ?? "")));
              }}
            >
              <label htmlFor={couponId} className="font-bold">
                Cupón <span className="font-normal text-fg-muted">(opcional)</span>
              </label>
              {coupon ? (
                <div className="flex items-center justify-between gap-2 rounded-md bg-surface p-3">
                  <p>
                    <strong className="font-mono">{coupon.code}</strong>:{" "}
                    {discount ? `${coupon.percent} % menos` : `se aplica desde ${formatCOP(coupon.min)} en productos`}
                  </p>
                  <Button variant="ghost" size="sm" onClick={() => setInfo(store.id, { coupon: undefined })}>
                    Quitar<span className="sr-only"> el cupón</span>
                  </Button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Input
                    id={couponId}
                    name="cupon"
                    maxLength={24}
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    className="min-w-0 font-mono uppercase"
                    aria-describedby={couponError ? `${couponId}-error` : undefined}
                  />
                  <Button type="submit" variant="secondary" disabled={checking}>
                    Aplicar
                  </Button>
                </div>
              )}
              {couponError && (
                <p id={`${couponId}-error`} role="alert" className="text-sm font-bold text-status-bad">
                  {couponError}
                </p>
              )}
            </form>
          )}
          <div className="grid gap-1.5">
            <label htmlFor={noteId} className="font-bold">
              Nota <span className="font-normal text-fg-muted">(opcional)</span>
            </label>
            <Textarea
              id={noteId}
              rows={2}
              maxLength={300}
              value={cart.note}
              onChange={(e) => setInfo(store.id, { note: e.target.value })}
            />
          </div>

          <p className="text-sm text-fg-muted">
            El vendedor confirmará disponibilidad y precio final por WhatsApp. La tienda guarda los productos de tu
            pedido; tu nombre y tu nota solo van en el mensaje.
          </p>

          {/* Total y botón siempre a la vista al fondo del diálogo. */}
          <div className="sticky bottom-0 -mx-5 -mb-5 grid gap-3 border-t border-border bg-[var(--mt-card-bg)] px-5 pb-5 pt-4 sm:-mx-6 sm:-mb-6 sm:px-6">
            {discount > 0 && (
              <p className="ja-num flex justify-between text-sm">
                <span>Cupón {coupon?.code}</span>
                <span>-{formatCOP(discount)}</span>
              </p>
            )}
            {deliveryOptions.length > 1 && !delivery && (
              <p className="flex justify-between text-sm">
                <span>Entrega</span>
                <span className="font-bold">Por elegir</span>
              </p>
            )}
            {orderDelivery === "domicilio" && (
              <p className="ja-num flex justify-between text-sm">
                <span>Domicilio</span>
                <span>{!zone ? "Por acordar" : zone.price ? formatCOP(zone.price) : "Gratis"}</span>
              </p>
            )}
            <p className="ja-num flex items-baseline justify-between text-lg">
              <span className="font-bold">Total</span>
              <strong className="mt-price text-2xl">{formatCOP(total)}</strong>
            </p>
            {canOrder ? (
              <a
                href={href}
                target="_blank"
                rel="noopener"
                onClick={onOrder}
                className="ja-btn ja-btn--wa ja-btn--lg w-full"
              >
                <MessageCircle aria-hidden="true" className="size-5" /> Pedir por WhatsApp
                <span className="sr-only"> (abre WhatsApp)</span>
              </a>
            ) : (
              <p className="rounded-md bg-surface p-3 text-sm">Esta tienda aún no recibe pedidos (vista previa).</p>
            )}
            {sent && (
              <div role="status" className="grid gap-2 rounded-md bg-surface p-3 text-sm">
                <p>¿Ya enviaste el mensaje en WhatsApp?</p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    clear(store.id);
                    setOpen(false);
                  }}
                >
                  Sí, vaciar el carrito
                </Button>
              </div>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
