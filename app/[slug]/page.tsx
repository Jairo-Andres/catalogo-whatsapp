import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Clock, MapPin, MessageCircle, Search } from "lucide-react";
import { Shape } from "@/components/decor";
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
import { Button, buttonClass } from "@/components/ui/button";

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
      <div className="px-3 pt-4 sm:px-4">
        <section aria-labelledby="tienda-titulo" className="mt-hero mx-auto max-w-[78rem]">
          {store.banner_url && (
            <Image
              src={store.banner_url}
              alt=""
              fill
              priority
              sizes="100vw"
              className="-z-10 object-cover opacity-25"
            />
          )}
          <Shape kind="sphere-q" bob="fast" className="right-[22%] top-5 hidden size-16 sm:block" />
          <Shape kind="cube-d" bob="slow" className="right-6 top-8 hidden size-20 sm:block" />
          <Shape kind="sphere-b" className="bottom-8 right-[14%] hidden size-12 sm:block" />
          <div className="mx-auto grid max-w-6xl gap-4 px-5 py-6 sm:gap-5 sm:px-10 sm:py-12">
            <nav aria-label="Migas de pan">
              <ol className="flex flex-wrap gap-2 font-mono text-xs uppercase tracking-[0.12em]">
                <li>
                  <Link href="/tiendas" className="mt-muted underline-offset-4 hover:underline">
                    Tiendas
                  </Link>
                </li>
                <li aria-hidden="true" className="mt-muted">
                  /
                </li>
                <li aria-current="page" className="mt-muted truncate">
                  {store.name}
                </li>
              </ol>
            </nav>
            <div className="grid grid-cols-[auto_1fr] items-center gap-4 sm:gap-5">
              <div className="size-16 overflow-hidden rounded-2xl shadow-lg sm:size-28 sm:rounded-3xl">
                {store.logo_url ? (
                  <Image
                    src={store.logo_url}
                    alt={`Logo de ${store.name}`}
                    width={112}
                    height={112}
                    className="size-full object-cover"
                  />
                ) : (
                  <div
                    className="mt-icon-tile mt-icon-tile--q size-full rounded-none font-display text-2xl font-black sm:text-3xl"
                    aria-hidden="true"
                  >
                    {initials}
                  </div>
                )}
              </div>
              <div className="grid min-w-0 gap-3">
                <h1 id="tienda-titulo" className="ja-display break-words text-3xl sm:text-6xl" style={look.title}>
                  {store.name}
                </h1>
                {(store.category || store.city || hours) && (
                  <p className="flex flex-wrap gap-2">
                    {store.category && <span className="mt-chip">{store.category}</span>}
                    {store.city && (
                      <span className="mt-chip">
                        <MapPin aria-hidden="true" className="size-3.5 text-[var(--mt-yellow)]" />
                        {store.city}
                      </span>
                    )}
                    {hours && (
                      <span className="mt-chip">
                        <Clock aria-hidden="true" className="size-3.5 text-[var(--mt-yellow)]" />
                        {hours.text}
                      </span>
                    )}
                  </p>
                )}
              </div>
            </div>
            {store.description && (
              <p className="mt-muted max-w-2xl whitespace-pre-line text-lg" style={look.body}>
                {store.description}
              </p>
            )}
            {store.schedule && (
              <details className="w-fit">
                <summary className="mt-muted min-h-11 cursor-pointer content-center underline underline-offset-4">
                  Ver horario
                </summary>
                <dl className="mt-muted grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                  {DAYS.map((d, i) => {
                    const r = store.schedule?.[String(i + 1)];
                    return (
                      <div key={d} className="contents">
                        <dt>{d}</dt>
                        <dd>{r ? `${formatTime(r[0])} a ${formatTime(r[1])}` : "Cerrado"}</dd>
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
              className="ja-btn ja-btn--wa ja-btn--lg w-fit"
            >
              <MessageCircle aria-hidden="true" className="size-5" /> Escribir por WhatsApp
              <span className="sr-only"> (abre WhatsApp)</span>
            </a>
          </div>
        </section>
      </div>

      <section aria-labelledby="productos-titulo" className="mx-auto max-w-6xl px-4 py-12">
        <p className="ja-label">Catálogo</p>
        <div className="mb-6 mt-2 flex flex-wrap items-end justify-between gap-2">
          <h2 id="productos-titulo" className="ja-display text-3xl sm:text-4xl">
            Productos
          </h2>
          <p className="font-mono text-sm text-fg-muted">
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
            <ul className="flex flex-wrap gap-2">
              {[null, ...categories].map((c) => (
                <li key={c ?? ""}>
                  <Link
                    href={categoryHref(c)}
                    aria-current={category === c ? "true" : undefined}
                    className={buttonClass(category === c ? "primary" : "secondary", "sm")}
                  >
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
          <ul className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {products.map((p, i) => (
              <ProductCard key={p.id} product={p} storeId={store.id} slug={store.slug} index={i} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
