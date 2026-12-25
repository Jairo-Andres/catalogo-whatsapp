import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Search, X } from "lucide-react";
import { Awning } from "@/components/decor";
import { PageShell } from "@/components/page-shell";
import { Plaza } from "@/components/plaza";
import { CategoryArt } from "@/components/store/category-art";
import { StoreRow } from "@/components/store/store-card";
import { CounterCat } from "@/components/street";
import { Button, ButtonLink } from "@/components/ui/button";
import { getActiveStores, getCategories } from "@/lib/public-store";

export const metadata: Metadata = {
  title: "Tiendas",
  description: "Todas las tiendas con catálogo y pedidos por WhatsApp.",
  alternates: { canonical: "/tiendas" },
};

export default async function TiendasPage({ searchParams }: PageProps<"/tiendas">) {
  const sp = await searchParams;
  const q = String(sp.q ?? "").slice(0, 40);
  const category = String(sp.categoria ?? "") || undefined;
  const [stores, categories] = await Promise.all([getActiveStores({ q, category, limit: 60 }), getCategories()]);
  const categoryName = categories.find((c) => c.slug === category)?.name;
  const href = (slug?: string) => {
    const p = new URLSearchParams({ ...(q && { q }), ...(slug && { categoria: slug }) });
    return `/tiendas${p.size ? `?${p}` : ""}`;
  };
  return (
    <PageShell>
      <div className="mt-calle">
        <Awning />
        <div className="mx-auto grid max-w-6xl gap-6 px-4 pb-2 pt-6 sm:pt-8 md:grid-cols-[1fr_26rem] md:items-end">
          <div className="grid gap-2">
            <h1 className="ja-display text-4xl sm:text-5xl lg:text-6xl">Todas las tiendas</h1>
            <p className="text-lg sm:text-xl">Date una vuelta por la plaza, elige y pide por WhatsApp.</p>
          </div>
          {/* Al buscar, la página vuelve directo a los resultados. */}
          <form action="/tiendas#resultados" role="search" className="grid gap-1.5">
            {category && <input type="hidden" name="categoria" value={category} />}
            <label htmlFor="q" className="font-bold">
              Buscar por nombre o ciudad
            </label>
            <div className="flex gap-2">
              <input
                id="q"
                name="q"
                type="search"
                maxLength={40}
                defaultValue={q}
                className="field-input min-w-0 text-fg"
              />
              <Button type="submit" variant="sun">
                <Search aria-hidden="true" className="size-5" /> Buscar
              </Button>
            </div>
          </form>
        </div>
        <Plaza />
      </div>

      <div className="mt-plaza__piso">
        <nav aria-label="Filtrar por categoría" className="mx-auto max-w-6xl px-4 pb-8 pt-5">
          <ul className="mt-rubros">
            {[{ name: "Todas", slug: undefined }, ...categories].map((c) => (
              <li key={c.slug ?? ""}>
                <Link
                  href={href(c.slug)}
                  scroll={false}
                  aria-current={category === c.slug ? "true" : undefined}
                  className="mt-rubro"
                >
                  <CategoryArt slug={c.slug} />
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <section
        id="resultados"
        aria-labelledby="tiendas-titulo"
        className="mx-auto w-full max-w-6xl scroll-mt-4 px-4 pb-16 pt-10 sm:pb-24 sm:pt-14"
      >
        <h2 id="tiendas-titulo" className="ja-display text-3xl sm:text-4xl">
          Elige una tienda
        </h2>
        <p className="mt-2 max-w-3xl text-lg text-fg-muted">
          Cada una es de un vendedor distinto, con sus propios productos, precios y WhatsApp.
        </p>
        <div className="mb-6 mt-5 flex min-h-11 flex-wrap items-center justify-between gap-x-6 gap-y-2 sm:mb-8">
          <p role="status" className="text-lg font-bold">
            {stores.length} {stores.length === 1 ? "tienda" : "tiendas"}
            {categoryName && ` en ${categoryName}`}
            {q && ` con “${q}”`}
          </p>
          {(q || category) && stores.length > 0 && (
            <ButtonLink href="/tiendas" scroll={false} variant="secondary" size="sm">
              <X aria-hidden="true" className="size-4" /> Quitar filtros
            </ButtonLink>
          )}
        </div>
        {stores.length > 0 ? (
          <>
            <StoreRow stores={stores} />
            <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-2xl)] bg-[var(--mt-sun-soft)] p-6 text-[var(--mt-on-sun-soft)] sm:mt-16 sm:px-10 sm:py-8">
              <div className="grid gap-1">
                <h2 className="font-display text-2xl font-black leading-tight sm:text-3xl">¿Vendes por WhatsApp?</h2>
                <p className="text-lg">Tu tienda también puede aparecer aquí, gratis.</p>
              </div>
              <ButtonLink href="/registro" variant="dark">
                Crear mi tienda <ArrowRight aria-hidden="true" className="size-5" />
              </ButtonLink>
            </div>
          </>
        ) : (
          <div className="grid items-center gap-8 rounded-[var(--radius-2xl)] bg-[var(--mt-sun-soft)] p-6 pb-0 text-[var(--mt-on-sun-soft)] sm:grid-cols-[1.2fr_1fr] sm:p-10 sm:pb-0">
            <div className="grid justify-items-start gap-4 sm:pb-10">
              <h3 className="font-display text-3xl font-black leading-tight">
                {q ? "No encontramos esa tienda" : "Aquí todavía no hay tiendas"}
              </h3>
              <p className="text-lg">
                Prueba con otra palabra u otra categoría. Si vendes, este puesto puede ser tuyo.
              </p>
              <div className="flex flex-wrap gap-3">
                <ButtonLink href="/tiendas" variant="dark">
                  Ver todas las tiendas
                </ButtonLink>
                <ButtonLink href="/registro" variant="secondary">
                  Crear mi tienda <ArrowRight aria-hidden="true" className="size-5" />
                </ButtonLink>
              </div>
            </div>
            <CounterCat className="mx-auto w-full max-w-sm self-end" />
          </div>
        )}
      </section>
    </PageShell>
  );
}
