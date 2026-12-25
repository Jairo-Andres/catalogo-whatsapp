import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Bike, ShoppingBag, Sparkles } from "lucide-react";
import { Awning, tileClass } from "@/components/decor";
import type { StoreCardData } from "@/lib/public-store";
import { storeFont } from "@/lib/store-fonts";

/** Muro, toldo, techo y zócalo: seis fachadas distintas que se van turnando. */
const FACADES = [
  { muro: "coral", toldo: "azul", techo: "tejas", zocalo: 1 },
  { muro: "menta", toldo: "magenta", techo: "arco", zocalo: 2 },
  { muro: "sol", toldo: "teal", techo: "recto", zocalo: 3 },
  { muro: "rosa", toldo: "sol", techo: "arco", zocalo: 4 },
  { muro: "teal", toldo: "coral", techo: "tejas", zocalo: 5 },
  { muro: "crema", toldo: "verde", techo: "recto", zocalo: 2 },
] as const;

const ZOCALOS = [
  ["crema", "azul", "sol"],
  ["teal", "sol", "magenta"],
  ["azul", "blanco", "coral"],
  ["magenta", "rosa", "sol"],
  ["sol", "teal", "blanco"],
];

/** Los rombos de los zócalos, una sola vez por lista. */
function ZocaloDefs() {
  return (
    <svg aria-hidden="true" focusable="false" className="absolute size-0">
      <defs>
        {ZOCALOS.map(([base, a, b], i) => (
          <pattern key={i} id={`zocalo-${i + 1}`} width="30" height="36" patternUnits="userSpaceOnUse">
            <path d="M0 0h30v36H0z" fill={`var(--k-${base})`} />
            <path d="M0 0h30v4H0zM15 7l12 13-12 13L3 20z" fill={`var(--k-${a})`} />
            <path d="M15 14l6 6-6 6-6-6z" fill={`var(--k-${b})`} />
          </pattern>
        ))}
      </defs>
    </svg>
  );
}

function Facade({
  index,
  href,
  sign,
  free = false,
  children,
}: {
  index: number;
  href: string;
  sign: React.ReactNode;
  /** El local sin tienda, para invitar a vender. */
  free?: boolean;
  children: React.ReactNode;
}) {
  const f = FACADES[index % FACADES.length];
  return (
    <li
      className={`mt-fachada rise ${free ? "mt-fachada--libre" : ""}`}
      style={
        {
          "--muro": `var(--k-${f.muro})`,
          "--toldo": `var(--k-${f.toldo})`,
          animationDelay: `${Math.min(index, 8) * 40}ms`,
        } as React.CSSProperties
      }
    >
      {index === 0 && <ZocaloDefs />}
      <Link href={href} className="mt-fachada__casa">
        <span aria-hidden="true" className={`mt-fachada__techo mt-fachada__techo--${f.techo}`} />
        <div className="mt-fachada__muro">
          <div className={`mt-fachada__letrero ${free ? "" : "mt-fachada__letrero--tienda"}`}>{sign}</div>
          <Awning />
          {children}
          <svg aria-hidden="true" focusable="false" className="mt-fachada__zocalo">
            {/* Desde el centro, para que los rombos se corten igual a los dos lados. */}
            <svg x="50%" overflow="visible">
              <rect x="-900" width="1800" height="36" fill={`url(#zocalo-${f.zocalo})`} />
            </svg>
          </svg>
        </div>
      </Link>
      {index % 3 === 1 && (
        <svg viewBox="0 0 60 70" aria-hidden="true" focusable="false" className="mt-fachada__mata">
          <path d="M30 46Q4 38 8 12q20 4 22 26Q30 4 44 0q12 18-6 40 8-18 20-14-2 20-28 20z" fill="var(--k-verde)" />
          <path d="M14 44h32l-5 26H19z" fill="var(--k-magenta)" />
          <path d="M12 42h36v8H12z" fill="var(--k-teja2)" />
        </svg>
      )}
    </li>
  );
}

function StoreCard({ store, index }: { store: StoreCardData; index: number }) {
  const initials = store.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <Facade
      index={index}
      href={`/${store.slug}`}
      sign={
        <>
          {store.featured && (
            <span className="mt-fachada__destacada">
              <Sparkles aria-hidden="true" className="size-3.5" /> Destacada
            </span>
          )}
          <div className="size-10 overflow-hidden rounded-xl bg-bg sm:size-14">
            {store.logo_url ? (
              <Image src={store.logo_url} alt="" width={56} height={56} className="size-full object-cover" />
            ) : (
              <span
                aria-hidden="true"
                className="mt-icon-tile mt-icon-tile--b size-full rounded-none font-display text-base font-black sm:text-xl"
              >
                {initials}
              </span>
            )}
          </div>
          <div className="min-w-0">
            <p
              className="mt-fachada__nombre line-clamp-2 font-display text-base font-black leading-snug sm:text-xl"
              style={storeFont(store.font).title}
            >
              {store.name}
            </p>
            <p className="line-clamp-3 text-sm text-fg-muted">
              {[store.category ?? "Tienda", store.city].filter(Boolean).join(" · ")}
            </p>
          </div>
        </>
      }
    >
      <div className="mt-fachada__vitrina">
        <div className={`mt-fachada__foto ${store.banner_url ? "bg-surface-2" : tileClass(index)}`}>
          {store.banner_url && (
            <Image src={store.banner_url} alt="" fill sizes="(min-width: 1024px) 33vw, 50vw" className="object-cover" />
          )}
          {store.open !== null && (
            <span className={`mt-fachada__abierto ${store.open ? "mt-fachada__abierto--si" : ""}`}>
              {store.open ? "Abierto" : "Cerrado"}
            </span>
          )}
          {store.offers_delivery && (
            <span className="mt-fachada__dato">
              <Bike aria-hidden="true" className="size-4" /> Domicilio
            </span>
          )}
        </div>
        <div className="mt-fachada__estante">
          {[0, 1, 2].map((i) => (
            <div key={i} className={`mt-fachada__producto ${tileClass(index + i)}`}>
              {store.photos[i] ? (
                <Image
                  src={store.photos[i]}
                  alt=""
                  fill
                  sizes="(min-width: 640px) 110px, 60px"
                  className="object-cover"
                />
              ) : (
                <ShoppingBag aria-hidden="true" strokeWidth={1.6} className="size-1/2 opacity-35" />
              )}
            </div>
          ))}
        </div>
      </div>
    </Facade>
  );
}

/** Tiendas en fila, como una cuadra. Con `invite`, el último local está libre para quien quiera vender. */
export function StoreRow({ stores, invite = false }: { stores: StoreCardData[]; invite?: boolean }) {
  return (
    <ul className="mt-fachadas">
      {stores.map((s, i) => (
        <StoreCard key={s.slug} store={s} index={i} />
      ))}
      {invite && (
        <Facade
          index={stores.length}
          href="/registro"
          free
          sign={
            <div>
              <p className="mt-fachada__nombre font-display text-lg font-black leading-snug sm:text-2xl">
                Tu tienda va aquí
              </p>
              <p className="text-sm text-fg-muted">Este local está libre</p>
            </div>
          }
        >
          <div className="mt-fachada__persiana">
            <span className="ja-btn ja-btn--dark min-h-11 whitespace-nowrap px-3 text-sm sm:px-5 sm:text-base">
              Abrir la mía <ArrowRight aria-hidden="true" className="size-4" />
            </span>
          </div>
        </Facade>
      )}
    </ul>
  );
}
