import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronDown, Clock, MapPin, MessageCircle, Search } from "lucide-react";
import { Awning } from "@/components/decor";
import { storeFont } from "@/lib/store-fonts";
import { JsonLd } from "@/components/store/json-ld";
import { ProductCard } from "@/components/store/product-card";
import { TrackView } from "@/components/store/track-view";
import { getPublicProducts, getStoreBySlug } from "@/lib/public-store";
import { categoriesOf } from "@/lib/queries";
import { DAYS, formatTime, storeHours } from "@/lib/schedule";
import { matchesSearch } from "@/lib/search";
import { siteUrl } from "@/lib/site";
import { storeJsonLd } from "@/lib/structured-data";
import { whatsappLink } from "@/lib/whatsapp";
import { Button } from "@/components/ui/button";

export async function generateMetadata({ params }: PageProps<"/[slug]">): Promise<Metadata> {
  const store = await getStoreBySlug((await params).slug);
  if (!store) return { title: "Tienda no encontrada" };
  const description = store.description ?? `Mira el catálogo de ${store.name} y pide por WhatsApp.`;
  const image = store.banner_url ?? store.logo_url;
  return {
    title: store.name,
    description,
    alternates: { canonical: `/${store.slug}` },
    robots: store.status === "activa" ? undefined : { index: false },
    openGraph: {
      title: store.name,
      description,
      url: `/${store.slug}`,
      images: image ? [{ url: image, alt: store.name }] : undefined,
    },
    twitter: { card: image ? "summary_large_image" : "summary" },
  };
}

export default async function StorePage({ params, searchParams }: PageProps<"/[slug]">) {
  const store = await getStoreBySlug((await params).slug);
  if (!store) notFound();
  const all = await getPublicProducts(store.id);
  const { q, categoria } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 40) : "";
  const categories = categoriesOf(all);
  const category = typeof categoria === "string" && categories.includes(categoria) ? categoria : null;
  const products = all.filter(
    (p) =>
      (!category || p.category === category) &&
      matchesSearch(`${p.name} ${p.description ?? ""} ${p.category ?? ""}`, query),
  );
  // Con una sola categoría y todo dentro de ella, filtrar no sirve de nada.
  const showCategories = categories.length > 1 || (categories.length === 1 && all.some((p) => !p.category));
  const categoryHref = (c: string | null) =>
    `/${store.slug}${c ? `?${new URLSearchParams({ categoria: c })}` : ""}#productos-titulo`;
  const hours = storeHours(store.schedule);
  const look = storeFont(store.font);
  const initials = store.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <>
      <TrackView storeId={store.id} />
      {store.status === "activa" && <JsonLd data={storeJsonLd(store, siteUrl())} />}
      <section aria-labelledby="tienda-titulo">
        <div className={`relative isolate ${store.banner_url ? "h-52 sm:h-80" : "mt-wall h-36 sm:h-48"}`}>
          {store.banner_url && (
            <Image src={store.banner_url} alt="" fill priority sizes="100vw" className="-z-10 object-cover" />
          )}
          <Awning tone="b" />
        </div>
        <div className="mx-auto grid max-w-6xl gap-5 px-4">
          <div className="relative -mt-12 size-24 overflow-hidden rounded-[var(--radius-2xl)] bg-bg shadow-[var(--mt-lift)] ring-4 ring-bg sm:-mt-20 sm:size-36">
            {store.logo_url ? (
              <Image
                src={store.logo_url}
                alt={`Logo de ${store.name}`}
                width={144}
                height={144}
                className="size-full object-cover"
              />
            ) : (
              <div
                className="mt-icon-tile mt-icon-tile--q size-full rounded-none font-display text-3xl font-black sm:text-5xl"
                aria-hidden="true"
              >
                {initials}
              </div>
            )}
          </div>
          <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
            <div className="grid min-w-0 gap-3">
              <h1 id="tienda-titulo" className="ja-display break-words text-4xl sm:text-6xl" style={look.title}>
                {store.name}
              </h1>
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
                <p className="max-w-2xl whitespace-pre-line text-lg text-fg-muted" style={look.body}>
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
            </div>
            <a
              href={whatsappLink(store.whatsapp, `Hola ${store.name}, vi tu catálogo y tengo una pregunta.`)}
              target="_blank"
              rel="noopener"
              className="ja-btn ja-btn--wa ja-btn--lg sm:w-fit"
            >
              <MessageCircle aria-hidden="true" className="size-5" /> Escribir por WhatsApp
              <span className="sr-only"> (abre WhatsApp)</span>
            </a>
          </div>
        </div>
      </section>

      <section aria-labelledby="productos-titulo" className="mx-auto max-w-6xl px-4 pb-12 pt-10 sm:pt-14">
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2 border-t border-border pt-8">
          <h2 id="productos-titulo" className="ja-display scroll-mt-6 text-3xl sm:text-4xl">
            Productos
          </h2>
          <p className="text-fg-muted">
            {products.length} {products.length === 1 ? "producto" : "productos"}
            {category && ` en ${category}`}
            {query && ` con “${query}”`}
          </p>
        </div>
        {(all.length > 8 || query) && (
          <form action={`/${store.slug}`} role="search" className="mb-6 flex max-w-xl gap-2">
            {category && <input type="hidden" name="categoria" value={category} />}
            <label htmlFor="buscar-producto" className="sr-only">
              Buscar en esta tienda
            </label>
            <input
              id="buscar-producto"
              name="q"
              type="search"
              maxLength={40}
              defaultValue={query}
              placeholder="Buscar en esta tienda"
              className="field-input min-w-0"
            />
            <Button type="submit" variant="secondary">
              <Search aria-hidden="true" className="size-5" /> Buscar
            </Button>
          </form>
        )}
        {showCategories && (
          <nav aria-label="Categorías" className="mb-6">
            <ul className="mt-scroll-row">
              {[null, ...categories].map((c) => (
                <li key={c ?? ""}>
                  <Link href={categoryHref(c)} aria-current={category === c ? "true" : undefined} className="mt-filter">
                    {c ?? "Todo"}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
        {products.length === 0 && query ? (
          <p className="mt-card text-fg-muted">
            No encontramos “{query}”{category && ` en ${category}`}.{" "}
            <Link href={`/${store.slug}`} className="font-bold text-fg underline underline-offset-4">
              Ver todos los productos
            </Link>
          </p>
        ) : products.length === 0 ? (
          <p className="mt-card text-fg-muted">Esta tienda todavía no ha publicado productos.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-6 sm:gap-y-10 md:grid-cols-3 lg:grid-cols-4">
            {products.map((p, i) => (
              <ProductCard key={p.id} product={p} storeId={store.id} slug={store.slug} index={i} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
