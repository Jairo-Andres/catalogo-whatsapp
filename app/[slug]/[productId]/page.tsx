import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MessageCircle, Share2, Truck } from "lucide-react";
import { Awning } from "@/components/decor";
import { AddToCart } from "@/components/store/add-to-cart";
import { JsonLd } from "@/components/store/json-ld";
import { Price } from "@/components/store/price";
import { ProductCard } from "@/components/store/product-card";
import { ProductGallery } from "@/components/store/product-gallery";
import { TrackView } from "@/components/store/track-view";
import { VariantPicker } from "@/components/store/variant-picker";
import { PRODUCT_STATUS } from "@/components/ui/badge";
import { effectivePrice, formatCOP } from "@/lib/format";
import { getProduct } from "@/lib/queries";
import { getPublicProducts, getStoreBySlug } from "@/lib/public-store";
import { siteUrl } from "@/lib/site";
import { productJsonLd } from "@/lib/structured-data";
import { displayPrice, priceFrom } from "@/lib/variants";
import { whatsappLink } from "@/lib/whatsapp";

async function load(params: PageProps<"/[slug]/[productId]">["params"]) {
  const { slug, productId } = await params;
  const store = await getStoreBySlug(slug);
  if (!store) return null;
  const product = await getProduct(store.id, productId);
  return product ? { store, product } : null;
}

export async function generateMetadata({ params }: PageProps<"/[slug]/[productId]">): Promise<Metadata> {
  const data = await load(params);
  if (!data) return { title: "Producto no encontrado" };
  const { store, product } = data;
  const description =
    `${priceFrom(product).varies ? "Desde " : ""}${formatCOP(priceFrom(product).from)} en ${store.name}. ${product.description ?? "Pide por WhatsApp."}`.slice(
      0,
      200,
    );
  return {
    title: `${product.name} · ${store.name}`,
    description,
    alternates: { canonical: `/${store.slug}/${product.id}` },
    robots: store.status === "activa" ? undefined : { index: false },
    openGraph: {
      title: product.name,
      description,
      url: `/${store.slug}/${product.id}`,
      images: product.image_url ? [{ url: product.image_url, alt: product.name }] : undefined,
    },
    twitter: { card: product.image_url ? "summary_large_image" : "summary" },
  };
}

export default async function ProductPage({ params }: PageProps<"/[slug]/[productId]">) {
  const data = await load(params);
  if (!data) notFound();
  const { store, product } = data;
  const available = product.status === "disponible";
  const status = PRODUCT_STATUS[product.status];
  const url = `${siteUrl()}/${store.slug}/${product.id}`;

  // Primero los de la misma categoría; luego el resto de la tienda.
  const more = (await getPublicProducts(store.id))
    .filter((p) => p.id !== product.id && p.status === "disponible")
    .sort((x, y) => Number(y.category === product.category) - Number(x.category === product.category))
    .slice(0, 4);

  return (
    <div className="mt-papel">
      <Awning />
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-4 pb-14 pt-3 sm:pb-20 sm:pt-5">
        <TrackView storeId={store.id} productId={product.id} />
        {store.status === "activa" && <JsonLd data={productJsonLd(store, product, siteUrl())} />}
        <nav aria-label="Migas de pan">
          <ol className="flex flex-wrap items-center gap-2 text-sm">
            <li>
              <Link
                href={`/${store.slug}`}
                className="inline-flex min-h-11 items-center gap-2 text-base font-bold text-fg underline-offset-4 hover:underline"
              >
                <ArrowLeft aria-hidden="true" className="size-5" />
                {store.logo_url && (
                  <Image
                    src={store.logo_url}
                    alt=""
                    width={32}
                    height={32}
                    className="size-8 rounded-lg object-cover"
                  />
                )}
                {store.name}
              </Link>
            </li>
            {product.category && (
              <>
                <li aria-hidden="true">/</li>
                <li>
                  <Link
                    href={`/${store.slug}?${new URLSearchParams({ categoria: product.category })}#productos-titulo`}
                    className="inline-flex min-h-11 items-center text-base underline-offset-4 hover:underline"
                  >
                    {product.category}
                  </Link>
                </li>
              </>
            )}
          </ol>
        </nav>
        <article className="grid grid-cols-1 gap-6 md:grid-cols-[1.1fr_1fr] md:gap-12">
          <ProductGallery
            images={product.images}
            name={product.name}
            className="mt-tile-2 aspect-square w-full rounded-lg"
          />
          <div className="mt-frente__letrero content-start! gap-5! md:sticky md:top-24 md:self-start">
            <div className="grid gap-3">
              {!available && <span className={`mt-badge mt-badge--${status.tone} w-fit`}>{status.label}</span>}
              <h1 className="ja-display text-3xl sm:text-5xl">{product.name}</h1>
              <Price {...displayPrice(product)} size="lg" />
            </div>
            {available && product.variants.length > 0 && <VariantPicker storeId={store.id} product={product} />}
            {available && product.variants.length === 0 && (
              <AddToCart
                storeId={store.id}
                productId={product.id}
                name={product.name}
                unitPrice={effectivePrice(product)}
                size="lg"
                className="w-full"
              />
            )}
            {product.description && (
              <p className="max-w-prose whitespace-pre-line text-lg text-fg-muted">{product.description}</p>
            )}
            <ul className="grid gap-3 border-t border-border pt-5">
              <li className="flex gap-3">
                <MessageCircle aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-ink-b" />
                Haces el pedido por WhatsApp y acuerdas el pago con la tienda.
              </li>
              {(store.offers_delivery || store.offers_pickup) && (
                <li className="flex gap-3">
                  <Truck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-ink-b" />
                  {store.offers_delivery && store.offers_pickup
                    ? "Domicilio o recoger en la tienda."
                    : store.offers_delivery
                      ? "Entrega a domicilio."
                      : "Se recoge en la tienda."}
                </li>
              )}
            </ul>
            <a
              href={whatsappLink("", `Mira esto en ${store.name}: ${product.name} ${url}?src=whatsapp`)}
              target="_blank"
              rel="noopener"
              className="ja-btn ja-btn--secondary w-full sm:w-fit"
            >
              <Share2 aria-hidden="true" className="size-5" /> Compartir por WhatsApp
              <span className="sr-only"> (abre WhatsApp)</span>
            </a>
          </div>
        </article>
        {more.length > 0 && (
          <section aria-labelledby="mas-titulo" className="mt-10 pt-4 sm:mt-14">
            <h2 id="mas-titulo" className="ja-display mb-6 text-2xl sm:text-3xl">
              Más de {store.name}
            </h2>
            <ul className="mt-repisas">
              {more.map((p, i) => (
                <ProductCard key={p.id} product={p} storeId={store.id} slug={store.slug} index={i} linkOnly />
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
