import type { ProductRow } from "./queries";

/** Escapa XML y quita caracteres de control que XML 1.0 no admite. */
export function xml(text: string): string {
  return text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

type FeedStore = { name: string; slug: string; description: string | null };

/**
 * Catálogo RSS 2.0 con los campos g: que leen Meta Commerce Manager y Google Merchant Center.
 * Se omiten los vendidos y los productos sin foto o con precio 0 (esos canales los rechazan).
 */
export function buildProductFeed(
  store: FeedStore,
  products: ProductRow[],
  baseUrl: string,
  condition: "new" | "used" = "new",
): string {
  const storeUrl = `${baseUrl}/${store.slug}`;
  const items = products
    .filter((p) => p.status !== "vendido" && p.image_url && p.price > 0 && p.sale_price !== 0)
    .map((p) => {
      const tag = (name: string, value: string) => `      <g:${name}>${xml(value)}</g:${name}>`;
      return [
        "    <item>",
        tag("id", p.id),
        tag("title", p.name),
        tag("description", p.description?.trim() || p.name),
        tag("link", `${storeUrl}/${p.id}`),
        tag("image_link", p.image_url!),
        ...p.images.slice(1).map((u) => tag("additional_image_link", u)),
        tag("availability", p.status === "disponible" && p.stock !== 0 ? "in_stock" : "out_of_stock"),
        tag("price", `${p.price} COP`),
        ...(p.sale_price != null ? [tag("sale_price", `${p.sale_price} COP`)] : []),
        tag("condition", condition),
        tag("brand", store.name),
        tag("identifier_exists", "no"),
        "    </item>",
      ].join("\n");
    });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    "  <channel>",
    `    <title>${xml(store.name)}</title>`,
    `    <link>${xml(storeUrl)}</link>`,
    `    <description>${xml(store.description ?? `Catálogo de ${store.name}`)}</description>`,
    ...items,
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");
}
