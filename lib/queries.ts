import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Variant } from "@/lib/variants";

export const PRODUCT_FIELDS =
  "id, name, description, price, sale_price, stock, is_unique, status, sort_order, created_at, product_images(url, position), product_variants(id, size, color, price, stock, position), product_categories(name)";

export type ProductRow = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  sale_price: number | null;
  stock: number | null;
  is_unique: boolean;
  status: "disponible" | "agotado" | "vendido";
  category: string | null;
  /** Foto principal (la primera de images). */
  image_url: string | null;
  /** Hasta 3 fotos, en orden. */
  images: string[];
  /** Tallas y colores, en orden. Vacío si el producto no tiene. */
  variants: Variant[];
};

type RawProduct = Omit<ProductRow, "image_url" | "images" | "variants" | "category"> & {
  product_categories: { name: string } | null;
  product_images: { url: string; position: number }[] | null;
  product_variants: (Variant & { position: number })[] | null;
};

export function toProductRow(p: RawProduct): ProductRow {
  const { product_images, product_variants, product_categories, ...rest } = p;
  const images = [...(product_images ?? [])].sort((a, b) => a.position - b.position).map((i) => i.url);
  return {
    ...rest,
    price: Number(rest.price),
    sale_price: rest.sale_price == null ? null : Number(rest.sale_price),
    category: product_categories?.name ?? null,
    image_url: images[0] ?? null,
    images,
    variants: [...(product_variants ?? [])]
      .sort((a, b) => a.position - b.position)
      .map(({ id, size, color, price, stock }) => ({
        id,
        size,
        color,
        price: price == null ? null : Number(price),
        stock,
      })),
  };
}

/** Categorías con productos, en el orden en que aparecen. */
export const categoriesOf = (products: { category: string | null }[]): string[] => [
  ...new Set(products.flatMap((p) => p.category ?? [])),
];

export async function getStoreProducts(storeId: string): Promise<ProductRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select(PRODUCT_FIELDS)
    .eq("store_id", storeId)
    .order("sort_order")
    .order("created_at", { ascending: false });
  return (data as unknown as RawProduct[] | null)?.map(toProductRow) ?? [];
}

export async function getProduct(storeId: string, productId: string): Promise<ProductRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(productId)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select(PRODUCT_FIELDS)
    .eq("store_id", storeId)
    .eq("id", productId)
    .maybeSingle();
  return data ? toProductRow(data as unknown as RawProduct) : null;
}
