import type { ProductRow } from "./queries";
import { variantPrice } from "./variants";

type StoreInfo = { name: string; slug: string };

/**
 * Datos schema.org del producto para que Google pueda mostrar precio y disponibilidad.
 * null si no hay precio que mostrar.
 */
export function productJsonLd(store: StoreInfo, p: ProductRow, site: string): object | null {
  const url = `${site}/${store.slug}/${p.id}`;
  const prices = p.variants.length ? p.variants.map((v) => variantPrice(p, v)) : [p.sale_price ?? p.price];
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  if (low <= 0) return null;
  const stock = { disponible: "InStock", agotado: "OutOfStock", vendido: "SoldOut" }[p.status];
  const common = {
    url,
    priceCurrency: "COP",
    availability: `https://schema.org/${stock}`,
    seller: { "@type": "Organization", name: store.name },
  };
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.description?.trim() || p.name,
    sku: p.id,
    url,
    ...(p.images.length && { image: p.images }),
    ...(p.category && { category: p.category }),
    offers:
      low === high
        ? { "@type": "Offer", price: low, ...common }
        : { "@type": "AggregateOffer", lowPrice: low, highPrice: high, offerCount: prices.length, ...common },
  };
}

export function storeJsonLd(
  store: StoreInfo & { description: string | null; city: string | null; logo_url: string | null },
  site: string,
): object {
  return {
    "@context": "https://schema.org",
    "@type": "Store",
    name: store.name,
    url: `${site}/${store.slug}`,
    ...(store.description && { description: store.description }),
    ...(store.logo_url && { image: store.logo_url }),
    ...(store.city && {
      address: { "@type": "PostalAddress", addressLocality: store.city, addressCountry: "CO" },
    }),
  };
}

/** El texto lo escribe el vendedor: sin "<" no puede cerrar la etiqueta script. */
export const jsonLdText = (data: object) => JSON.stringify(data).replace(/</g, "\\u003c");
