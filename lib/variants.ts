import { z } from "zod";
import { effectivePrice } from "./format";
import { LIMITS } from "./site";

/** Combinación de talla y color. price: null = el precio del producto; stock: null = sin control. */
export type Variant = { id: string; size: string; color: string; price: number | null; stock: number | null };

type Priced = { price: number; sale_price: number | null };
type WithVariants = Priced & {
  id: string;
  name: string;
  status: string;
  image_url?: string | null;
  variants: Variant[];
};

/** "M / Rojo". Mismo formato que private.variant_label en la base. */
export function variantLabel(v: { size: string; color: string }): string {
  return [v.size, v.color].filter(Boolean).join(" / ");
}

/** El precio propio de la variante manda sobre el precio y la oferta del producto. */
export function variantPrice(product: Priced, v: { price: number | null }): number {
  return v.price ?? effectivePrice(product);
}

/** Precio más bajo que se puede pagar y si hay más de uno ("Desde…"). */
export function priceFrom(p: Priced & { variants: Variant[] }): { from: number; varies: boolean } {
  if (!p.variants.length) return { from: effectivePrice(p), varies: false };
  const prices = p.variants.map((v) => variantPrice(p, v));
  const from = Math.min(...prices);
  return { from, varies: prices.some((x) => x !== from) };
}

/** Precio para tarjetas y encabezados: tachado si hay oferta, "Desde" si depende de la variante. */
export function displayPrice(p: Priced & { variants: Variant[] }) {
  if (p.variants.every((v) => v.price === null)) return { price: p.price, salePrice: p.sale_price, from: false };
  const { from, varies } = priceFrom(p);
  return { price: from, salePrice: null, from: varies };
}

/** Qué se puede pedir y a qué precio, por línea de carrito (ver lineKey en stores/cart.ts). */
export function cartCatalog(products: WithVariants[]) {
  const out: Record<string, { name: string; unitPrice: number; available: boolean; image?: string }> = {};
  for (const p of products) {
    const available = p.status === "disponible";
    const image = p.image_url ?? undefined;
    if (!p.variants.length) out[p.id] = { name: p.name, unitPrice: effectivePrice(p), available, image };
    for (const v of p.variants) {
      out[`${p.id}:${v.id}`] = {
        name: `${p.name} (${variantLabel(v)})`,
        unitPrice: variantPrice(p, v),
        available: available && v.stock !== 0,
        image,
      };
    }
  }
  return out;
}

const text = z.string().trim().max(40, "Talla y color: máximo 40 letras");
const optionalInt = (label: string, max: number) =>
  z
    .union(
      [
        z.literal(""),
        z.coerce
          .number({ error: `${label}: escribe un número` })
          .int()
          .min(0)
          .max(max),
      ],
      {
        error: `${label}: escribe un número entero entre 0 y ${max.toLocaleString("es-CO")}`,
      },
    )
    .transform((v) => (v === "" ? null : v));

const variantsSchema = z
  .array(
    z.object({
      id: z.uuid().optional(),
      size: text,
      color: text,
      price: optionalInt("Precio", 999_999_999),
      stock: optionalInt("Stock", 100_000),
    }),
  )
  .max(LIMITS.variantsPerProduct, `Máximo ${LIMITS.variantsPerProduct} combinaciones por producto`)
  .refine((list) => list.every((v) => v.size || v.color), "Escribe la talla o el color en cada fila")
  .refine(
    (list) =>
      new Set(list.map((v) => JSON.stringify([v.size.toLowerCase(), v.color.toLowerCase()]))).size === list.length,
    "Hay combinaciones de talla y color repetidas",
  );

export type VariantInput = z.output<typeof variantsSchema>[number];

/** Lee el campo oculto "variants" del formulario (JSON de filas con texto). */
export function parseVariants(raw: string | undefined): { variants: VariantInput[] } | { error: string } {
  if (!raw) return { variants: [] };
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { error: "No pudimos leer las tallas y colores" };
  }
  const r = variantsSchema.safeParse(json);
  return r.success ? { variants: r.data } : { error: r.error.issues[0].message };
}

/** Fila del editor: todo es texto mientras se escribe. */
export type VariantRow = { id?: string; size: string; color: string; price: string; stock: string };

export function toRows(variants: Variant[]): VariantRow[] {
  return variants.map((v) => ({
    id: v.id,
    size: v.size,
    color: v.color,
    price: v.price == null ? "" : String(v.price),
    stock: v.stock == null ? "" : String(v.stock),
  }));
}

/** Filas guardadas en el campo oculto o en el borrador. */
export function readRows(raw: string | undefined): VariantRow[] {
  try {
    const rows: unknown = JSON.parse(raw || "[]");
    if (!Array.isArray(rows)) return [];
    const str = (v: unknown) => (typeof v === "string" ? v : "");
    return rows.map((r) => ({
      ...(typeof r?.id === "string" && { id: r.id }),
      size: str(r?.size),
      color: str(r?.color),
      price: str(r?.price),
      stock: str(r?.stock),
    }));
  } catch {
    return [];
  }
}

/** Agrega a las filas las combinaciones de "S, M" x "Rojo, Azul" que falten. */
export function combineVariants(rows: VariantRow[], sizes: string, colors: string): VariantRow[] {
  const list = (s: string) => {
    const items = s
      .split(/[,;\n]/)
      .map((x) => x.trim().slice(0, 40))
      .filter(Boolean);
    return items.length ? items : [""];
  };
  const key = (r: { size: string; color: string }) => `${r.size.toLowerCase()}\n${r.color.toLowerCase()}`;
  const seen = new Set(rows.map(key));
  const out = [...rows];
  for (const size of list(sizes)) {
    for (const color of list(colors)) {
      const row = { size, color, price: "", stock: "" };
      if ((!size && !color) || seen.has(key(row))) continue;
      seen.add(key(row));
      out.push(row);
    }
  }
  return out;
}

/** Opciones para el cliente. Una talla se puede elegir si algún color suyo tiene unidades. */
export function optionState(variants: Variant[], size: string | null, color: string | null) {
  const inStock = (v: Variant) => v.stock !== 0;
  const unique = (values: string[]) => [...new Set(values.filter(Boolean))];
  const sizes = unique(variants.map((v) => v.size)).map((value) => ({
    value,
    available: variants.some((v) => v.size === value && inStock(v)),
  }));
  const colors = unique(variants.map((v) => v.color)).map((value) => ({
    value,
    available: variants.some((v) => v.color === value && inStock(v) && (size === null || v.size === size)),
  }));
  const selected = variants.find((v) => v.size === (size ?? "") && v.color === (color ?? "") && inStock(v));
  return { sizes, colors, selected };
}
