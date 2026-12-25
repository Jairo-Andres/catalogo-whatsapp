import Image from "next/image";
import { Bike, ChevronDown, Clock, MapPin, MessageCircle, Store, TicketPercent } from "lucide-react";
import { Awning } from "@/components/decor";
import { CounterCat } from "@/components/street";
import { formatCOP } from "@/lib/format";
import type { PublicStore } from "@/lib/public-store";
import { DAYS, formatTime, storeHours } from "@/lib/schedule";
import { storeFont } from "@/lib/store-fonts";
import { storeTheme } from "@/lib/store-theme";
import { whatsappLink } from "@/lib/whatsapp";
import { CategoryArt } from "./category-art";
import { Zocalo, ZocaloDefs } from "./zocalo";

/** Productos en la vitrina del frente. */
export const SHOWCASE = 4;

/** El frente del local: letrero con los datos y vitrina con la portada completa. */
export function Storefront({ store, photos }: { store: PublicStore; photos: string[] }) {
  const hours = storeHours(store.schedule);
  const look = storeFont(store.font);
  const initials = store.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  const facts = [
    store.offers_delivery && { icon: Bike, text: "Domicilio" },
    store.offers_pickup && { icon: Store, text: "Recoges en la tienda" },
    store.has_coupons && { icon: TicketPercent, text: "Recibe cupones" },
    { icon: MessageCircle, text: "Pides por WhatsApp" },
  ].filter((f) => !!f);

  return (
    <section aria-labelledby="tienda-titulo" className="mt-frente">
      <ZocaloDefs />
      <Awning />
      <div className="mx-auto grid max-w-6xl gap-5 px-4 pb-6 pt-5 sm:pt-7 lg:grid-cols-[1fr_1.3fr] lg:gap-8 lg:pb-9">
        <div className="mt-frente__letrero">
          <div className="flex items-center gap-4">
            <div className="size-20 shrink-0 overflow-hidden rounded-[var(--radius-xl)] bg-bg shadow-[var(--mt-lift)] sm:size-24">
              {store.logo_url ? (
                <Image
                  src={store.logo_url}
                  alt={`Logo de ${store.name}`}
                  width={96}
                  height={96}
                  className="size-full object-cover"
                />
              ) : (
                <div
                  className="mt-icon-tile mt-icon-tile--q size-full rounded-none font-display text-3xl font-black"
                  aria-hidden="true"
                >
                  {initials}
                </div>
              )}
            </div>
            <h1
              id="tienda-titulo"
              className="ja-display min-w-0 text-3xl leading-tight [overflow-wrap:anywhere] sm:text-4xl xl:text-5xl"
              style={look.title}
            >
              {store.name}
            </h1>
          </div>
          {(store.category || store.city || hours) && (
            <p className="flex flex-wrap items-center gap-2">
              {hours && (
                <span
                  className={`mt-chip ${hours.open ? "bg-status-good-bg text-status-good" : "bg-status-warn-bg text-status-warn"}`}
                >
                  <Clock aria-hidden="true" className="size-4" />
                  {hours.text}
                </span>
              )}
              {store.city && (
                <span className="mt-chip">
                  <MapPin aria-hidden="true" className="size-4" />
                  {store.city}
                </span>
              )}
              {store.category && <span className="mt-chip">{store.category}</span>}
            </p>
          )}
          {store.description && (
            <p className="whitespace-pre-line text-lg text-fg-muted" style={look.body}>
              {store.description}
            </p>
          )}
          {store.schedule && (
            <details className="group w-fit">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 font-bold text-ink-b [&::-webkit-details-marker]:hidden">
                Ver horario
                <ChevronDown aria-hidden="true" className="size-5 transition-transform group-open:rotate-180" />
              </summary>
              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 pb-2 text-fg-muted">
                {DAYS.map((d, i) => {
                  const r = store.schedule?.[String(i + 1)];
                  return (
                    <div key={d} className="contents">
                      <dt>{d}</dt>
                      <dd className="ja-num">{r ? `${formatTime(r[0])} a ${formatTime(r[1])}` : "Cerrado"}</dd>
                    </div>
                  );
                })}
              </dl>
            </details>
          )}
          <a
            href={whatsappLink(store.whatsapp, `Hola ${store.name}, vi tu catálogo y tengo una pregunta.`)}
            target="_blank"
            rel="noopener"
            className="ja-btn ja-btn--wa ja-btn--lg w-full sm:w-fit"
          >
            <MessageCircle aria-hidden="true" className="size-5" /> Escribir por WhatsApp
            <span className="sr-only"> (abre WhatsApp)</span>
          </a>
        </div>
        <div className="mt-ventana order-first lg:order-none">
          <div className="mt-ventana__foto">
            {store.banner_url ? (
              <Image
                src={store.banner_url}
                alt=""
                fill
                priority
                sizes="(min-width: 1024px) 640px, 100vw"
                className="object-cover"
              />
            ) : (
              <CategoryArt slug={store.category_slug ?? "otros"} />
            )}
          </div>
          {/* Solo en computador: en celular los productos ya están a un gesto. */}
          {photos.length >= 3 && (
            <div className="mt-ventana__muestra">
              {photos.map((url) => (
                <div key={url}>
                  <Image src={url} alt="" fill sizes="150px" className="object-cover" />
                </div>
              ))}
            </div>
          )}
          <ul className="mt-ventana__repisa">
            {facts.map(({ icon: Icon, text }) => (
              <li key={text}>
                <Icon aria-hidden="true" className="size-5 shrink-0" /> {text}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <Zocalo n={storeTheme(store.category_slug).zocalo} className="mt-frente__zocalo" />
    </section>
  );
}

/** El mostrador al fondo: cómo se entrega el pedido y dónde preguntar. */
export function StoreCounter({ store }: { store: PublicStore }) {
  return (
    <section aria-label="Entrega y preguntas" className="mt-mostrador">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 pt-12 sm:pt-16 lg:grid-cols-2 lg:gap-16">
        {(store.offers_delivery || store.offers_pickup) && (
          <div className="grid content-start gap-5 lg:pb-16">
            <h2 className="ja-display text-3xl sm:text-4xl">Cómo recibes tu pedido</h2>
            <ul className="grid gap-5 text-lg">
              {store.offers_delivery && (
                <li className="flex gap-4">
                  <span className="mt-icon-tile mt-icon-tile--b" aria-hidden="true">
                    <Bike className="size-6" />
                  </span>
                  <div className="grid min-w-0 flex-1 gap-2">
                    <p className="font-bold">A domicilio</p>
                    {store.delivery_zones.length > 0 ? (
                      <dl className="grid max-w-sm gap-1.5">
                        {store.delivery_zones.map((z) => (
                          <div key={z.name} className="flex items-baseline gap-2">
                            <dt className="min-w-0 [overflow-wrap:anywhere]">{z.name}</dt>
                            <span aria-hidden="true" className="flex-1 border-b-2 border-dotted border-border-strong" />
                            <dd className="ja-num font-bold">{z.price > 0 ? formatCOP(z.price) : "Gratis"}</dd>
                          </div>
                        ))}
                      </dl>
                    ) : (
                      <p>La tienda te confirma el costo por WhatsApp.</p>
                    )}
                  </div>
                </li>
              )}
              {store.offers_pickup && (
                <li className="flex gap-4">
                  <span className="mt-icon-tile mt-icon-tile--q" aria-hidden="true">
                    <Store className="size-6" />
                  </span>
                  <div className="grid gap-1">
                    <p className="font-bold">Lo recoges en la tienda</p>
                    <p>Acuerdas el lugar y la hora por WhatsApp{store.city && `, en ${store.city}`}.</p>
                  </div>
                </li>
              )}
            </ul>
          </div>
        )}
        <div className="grid content-end gap-6">
          <div className="grid justify-items-start gap-4">
            <h2 className="ja-display text-3xl sm:text-4xl">¿Tienes una pregunta?</h2>
            <p className="text-lg">Escríbele a {store.name} antes de pedir. El pago también lo acuerdan por ahí.</p>
            <a
              href={whatsappLink(store.whatsapp, `Hola ${store.name}, tengo una pregunta sobre tu catálogo.`)}
              target="_blank"
              rel="noopener"
              className="ja-btn ja-btn--dark"
            >
              <MessageCircle aria-hidden="true" className="size-5" /> Preguntar
              <span className="sr-only"> a {store.name} (abre WhatsApp)</span>
            </a>
          </div>
          <CounterCat className="w-full max-w-md" />
        </div>
      </div>
    </section>
  );
}
