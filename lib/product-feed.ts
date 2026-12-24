import type { ProductRow } from "./queries";
import { variantLabel, variantPrice } from "./variants";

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
 * Cada talla o color va como un artículo con el mismo item_group_id.
 * Se omiten los vendidos y los productos sin foto o con precio 0 (esos canales los rechazan).
 */
export function buildProductFeed(
  store: FeedStore,
  products: ProductRow[],
  baseUrl: string,
  condition: "new" | "used" = "new",
): string {
  const storeUrl = `${baseUrl}/${store.slug}`;
  const tag = (name: string, value: string) => `      <g:${name}>${xml(value)}</g:${name}>`;
  const items = products
    .filter((p) => p.status !== "vendido" && p.image_url)
    .flatMap((p) => {
      const item = (
        o: { id: string; title: string; price: number; sale: number | null; stock: number | null },
        extra: string[] = [],
      ) =>
        o.price <= 0 || o.sale === 0
          ? []
          : [
              [
                "    <item>",
                tag("id", o.id),
                ...extra,
                tag("title", o.title),
                tag("description", p.description?.trim() || p.name),
                tag("link", `${storeUrl}/${p.id}`),
                tag("image_link", p.image_url!),
                ...p.images.slice(1).map((u) => tag("additional_image_link", u)),
                tag("availability", p.status === "disponible" && o.stock !== 0 ? "in_stock" : "out_of_stock"),
                tag("price", `${o.price} COP`),
                ...(o.sale != null ? [tag("sale_price", `${o.sale} COP`)] : []),
                tag("condition", condition),
                tag("brand", store.name),
                ...(p.category ? [tag("product_type", p.category)] : []),
                tag("identifier_exists", "no"),
                "    </item>",
              ].join("\n"),
            ];
      if (!p.variants.length) {
        return item({ id: p.id, title: p.name, price: p.price, sale: p.sale_price, stock: p.stock });
      }
      return p.variants.flatMap((v) =>
        item(
          {
            id: v.id,
            title: `${p.name} (${variantLabel(v)})`,
            price: v.price === null ? p.price : variantPrice(p, v),
            sale: v.price === null ? p.sale_price : null,
            stock: v.stock,
          },
          [
            tag("item_group_id", p.id),
            ...(v.size ? [tag("size", v.size)] : []),
            ...(v.color ? [tag("color", v.color)] : []),
          ],
        ),
      );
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
