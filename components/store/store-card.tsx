import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Bike, Sparkles } from "lucide-react";
import { Awning, NoPhoto, tileClass } from "@/components/decor";
import { formatCOP } from "@/lib/format";
import type { StoreCardData } from "@/lib/public-store";
import { storeFont } from "@/lib/store-fonts";

/** Muro, toldo y techo: seis locales distintos que se van turnando. */
const FACADES = [
  { muro: "coral", toldo: "azul", techo: "tejas" },
  { muro: "menta", toldo: "magenta", techo: "arco" },
  { muro: "sol", toldo: "teal", techo: "recto" },
  { muro: "rosa", toldo: "sol", techo: "arco" },
  { muro: "teal", toldo: "coral", techo: "tejas" },
  { muro: "crema", toldo: "verde", techo: "recto" },
] as const;

function StoreCard({ store, index }: { store: StoreCardData; index: number }) {
  const f = FACADES[index % FACADES.length];
  const initials = store.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <li
      className="mt-fachada rise"
      style={
        {
          "--muro": `var(--k-${f.muro})`,
          "--toldo": `var(--k-${f.toldo})`,
          animationDelay: `${Math.min(index, 8) * 40}ms`,
        } as React.CSSProperties
      }
    >
      <span aria-hidden="true" className={`mt-fachada__techo mt-fachada__techo--${f.techo}`} />
      <div className="mt-fachada__muro">
        <div className="mt-fachada__letrero">
          {store.featured && (
            <span className="mt-fachada__destacada">
              <Sparkles aria-hidden="true" className="size-3.5" /> Destacada
            </span>
          )}
          <div className="size-14 overflow-hidden rounded-xl bg-bg">
            {store.logo_url ? (
              <Image src={store.logo_url} alt="" width={56} height={56} className="size-full object-cover" />
            ) : (
              <span
                aria-hidden="true"
                className="mt-icon-tile mt-icon-tile--b size-full rounded-none font-display text-xl font-black"
              >
                {initials}
              </span>
            )}
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-xl font-black leading-snug" style={storeFont(store.font).title}>
              <Link href={`/${store.slug}`} className="mt-fachada__enlace line-clamp-2">
                {store.name}
              </Link>
            </h3>
            <p className="line-clamp-2 text-sm text-fg-muted">
              {[store.category ?? "Tienda", store.city].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>
        <Awning />
        <div className="mt-fachada__vitrina">
          <div className={`mt-fachada__foto ${store.banner_url ? "bg-surface-2" : tileClass(index)}`}>
            {store.banner_url && (
              <Image
                src={store.banner_url}
                alt=""
                fill
                sizes="(min-width: 1024px) 33vw, (min-width: 600px) 50vw, 100vw"
                className="object-cover"
              />
            )}
          </div>
        </div>
        <div className="mt-fachada__catalogo">
          <p className="mt-fachada__datos">
            <span className="bg-[var(--mt-inset)]">
              {store.total} producto{store.total !== 1 && "s"}
            </span>
            {store.open !== null && (
              <span
                className={store.open ? "bg-status-good-bg text-status-good" : "bg-status-warn-bg text-status-warn"}
              >
                {store.open ? "Abierto" : "Cerrado"}
              </span>
            )}
            {store.offers_delivery && (
              <span className="bg-[var(--mt-inset)]">
                <Bike aria-hidden="true" className="size-4" /> Domicilio
              </span>
            )}
          </p>
          {store.products.length === 0 ? (
            <p className="grid aspect-[2/1] place-items-center rounded-[10px] bg-[var(--mt-inset)] p-4 text-center">
              Todavía no ha publicado productos.
            </p>
          ) : (
            <ul className="mt-fachada__estante" aria-label={`Productos de ${store.name}`}>
              {store.products.map((p, i) => (
                <li key={i} className="min-w-0 text-sm leading-snug">
                  <div className={`mt-fachada__producto ${tileClass(index + i)}`}>
                    {p.image ? <Image src={p.image} alt="" fill sizes="110px" className="object-cover" /> : <NoPhoto />}
                  </div>
                  <p className="line-clamp-2 min-h-[2lh] [overflow-wrap:anywhere]">{p.name}</p>
                  <p className="ja-num mt-0.5 whitespace-nowrap font-bold">
                    {p.from && <span className="block text-xs font-normal text-fg-muted">Desde</span>}
                    {formatCOP(p.price)}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {/* Se ve como botón; el enlace es el nombre, que cubre todo el local. */}
          <span aria-hidden="true" className="ja-btn ja-btn--dark min-h-11 w-full">
            Ver tienda <ArrowRight className="size-5" />
          </span>
        </div>
      </div>
    </li>
  );
}

/** Tiendas para elegir. Con `short`, en celular solo las primeras cuatro. */
export function StoreRow({ stores, short = false }: { stores: StoreCardData[]; short?: boolean }) {
  return (
    <ul className={`mt-fachadas ${short ? "mt-fachadas--corta" : ""}`}>
      {stores.map((s, i) => (
        <StoreCard key={s.slug} store={s} index={i} />
      ))}
    </ul>
  );
}
