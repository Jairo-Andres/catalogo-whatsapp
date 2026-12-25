import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Search } from "lucide-react";
import { JsonLd } from "@/components/store/json-ld";
import { ProductCard } from "@/components/store/product-card";
import { SHOWCASE, StoreCounter, Storefront } from "@/components/store/storefront";
import { Zocalo } from "@/components/store/zocalo";
import { TrackView } from "@/components/store/track-view";
import { getPublicProducts, getStoreBySlug } from "@/lib/public-store";
import { categoriesOf } from "@/lib/queries";
import { matchesSearch } from "@/lib/search";
import { siteUrl } from "@/lib/site";
import { storeTheme } from "@/lib/store-theme";
import { storeJsonLd } from "@/lib/structured-data";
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
  return (
    <>
      <TrackView storeId={store.id} />
      {store.status === "activa" && <JsonLd data={storeJsonLd(store, siteUrl())} />}
      <Storefront
        store={store}
        photos={all.flatMap((p) => (p.status === "disponible" && p.image_url) || []).slice(0, SHOWCASE)}
      />

      <section aria-labelledby="productos-titulo" className="mt-papel">
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-10 sm:pb-20 sm:pt-14">
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="productos-titulo" className="ja-display scroll-mt-6 text-3xl sm:text-4xl">
              Productos
            </h2>
            <p className="text-lg">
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
                    <Link
                      href={categoryHref(c)}
                      aria-current={category === c ? "true" : undefined}
                      className="mt-filter"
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
            <ul className="mt-repisas">
              {products.map((p, i) => (
                <ProductCard key={p.id} product={p} storeId={store.id} slug={store.slug} index={i} />
              ))}
            </ul>
          )}
        </div>
      </section>
      <Zocalo n={storeTheme(store.category_slug).zocalo} className="mt-frente__zocalo" />
      <StoreCounter store={store} />
    </>
  );
}
