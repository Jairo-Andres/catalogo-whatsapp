import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { Awning } from "@/components/decor";
import { PageShell } from "@/components/page-shell";
import { StoreCard } from "@/components/store/store-card";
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
  const href = (slug?: string) => {
    const p = new URLSearchParams({ ...(q && { q }), ...(slug && { categoria: slug }) });
    return `/tiendas${p.size ? `?${p}` : ""}`;
  };
  return (
    <PageShell>
      <div className="mt-wall">
        <Awning />
        <div className="mx-auto grid max-w-6xl gap-6 px-4 pb-10 pt-6 sm:pb-14 sm:pt-8 md:grid-cols-[1fr_26rem] md:items-end">
          <div className="grid gap-2">
            <h1 className="ja-display text-4xl sm:text-5xl">Todas las tiendas</h1>
            <p className="mt-muted text-lg">Entra, elige y pide directo por WhatsApp.</p>
          </div>
          <form role="search" className="grid gap-1.5">
            {category && <input type="hidden" name="categoria" value={category} />}
            <label htmlFor="q" className="font-bold">
              Buscar por nombre o ciudad
            </label>
            <div className="flex gap-2">
              <input id="q" name="q" type="search" maxLength={40} defaultValue={q} className="field-input text-fg" />
              <Button type="submit" variant="sun">
                <Search aria-hidden="true" className="size-5" /> Buscar
              </Button>
            </div>
          </form>
        </div>
      </div>
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 py-8 sm:py-10">
        <nav aria-label="Filtrar por categoría">
          <ul className="mt-scroll-row">
            {[{ name: "Todas", slug: undefined }, ...categories].map((c) => (
              <li key={c.slug ?? ""}>
                <Link href={href(c.slug)} aria-current={category === c.slug ? "true" : undefined} className="mt-filter">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p role="status" className="text-fg-muted">
          {stores.length} {stores.length === 1 ? "tienda" : "tiendas"}
          {q && ` con “${q}”`}
        </p>
        {stores.length > 0 ? (
          <ul className="grid grid-cols-2 gap-x-3 gap-y-7 pb-8 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-3">
            {stores.map((s, i) => (
              <StoreCard key={s.slug} store={s} index={i} />
            ))}
          </ul>
        ) : (
          <div className="mt-card grid justify-items-start gap-3 p-8">
            <p className="font-display text-xl font-black">No encontramos tiendas con esos filtros</p>
            <ButtonLink href="/tiendas" variant="secondary">
              Ver todas las tiendas
            </ButtonLink>
          </div>
        )}
      </div>
    </PageShell>
  );
}
