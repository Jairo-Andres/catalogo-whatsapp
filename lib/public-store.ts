import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { PRODUCT_FIELDS, toProductRow, type ProductRow } from "@/lib/queries";
import { isValidSlug } from "@/lib/slug";
import { storeHours, type Schedule } from "@/lib/schedule";
import { displayPrice, type Variant } from "@/lib/variants";
import type { DeliveryZone } from "@/lib/validators";

export type PublicStore = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  city: string | null;
  whatsapp: string;
  logo_url: string | null;
  banner_url: string | null;
  status: "pendiente" | "activa" | "suspendida";
  offers_delivery: boolean;
  offers_pickup: boolean;
  delivery_zones: DeliveryZone[];
  schedule: Schedule | null;
  has_coupons: boolean | null;
  category: string | null;
  category_slug: string | null;
  font: string;
};

/**
 * Tienda por slug. La RLS decide qué se ve: activas para todos; pendientes o
 * suspendidas solo para su dueño (vista previa) y el admin.
 */
export const getStoreBySlug = cache(async (slug: string): Promise<PublicStore | null> => {
  if (!isValidSlug(slug)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("stores")
    .select(
      "id, slug, name, description, city, whatsapp, logo_url, banner_url, font, status, offers_delivery, offers_pickup, delivery_zones, schedule, has_coupons, store_categories(name, slug)",
    )
    .eq("slug", slug)
    .maybeSingle();
  if (!data) return null;
  const { store_categories, ...rest } = data as typeof data & {
    store_categories: { name: string; slug: string } | null;
  };
  return {
    ...rest,
    delivery_zones: rest.delivery_zones as DeliveryZone[],
    schedule: rest.schedule as Schedule | null,
    category: store_categories?.name ?? null,
    category_slug: store_categories?.slug ?? null,
  };
});

async function fetchPublicProducts(storeId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_FIELDS)
    .eq("store_id", storeId)
    .order("status") // disponible, agotado, vendido (orden del enum)
    .order("sort_order")
    .order("created_at", { ascending: false });
  const rows = (data as unknown as Parameters<typeof toProductRow>[0][] | null)?.map(toProductRow) ?? [];
  return { rows, failed: Boolean(error) };
}

export const getPublicProducts = cache(
  async (storeId: string): Promise<ProductRow[]> => (await fetchPublicProducts(storeId)).rows,
);

/** Para el catálogo XML: null si la consulta falló, para no publicar un catálogo vacío por error. */
export async function getFeedProducts(storeId: string): Promise<ProductRow[] | null> {
  const { rows, failed } = await fetchPublicProducts(storeId);
  return failed ? null : rows;
}

/** Se piden de más porque algún producto puede no tener foto. */
const SHELF_CANDIDATES = 8;

type ShelfProduct = { name: string; image: string | null; price: number; from: boolean };

export type StoreCardData = {
  slug: string;
  name: string;
  city: string | null;
  logo_url: string | null;
  banner_url: string | null;
  font: string | null;
  featured: boolean;
  offers_delivery: boolean;
  category: string | null;
  /** Según su horario; null si no lo publicó. */
  open: boolean | null;
  /** Cuántos productos tiene disponibles. */
  total: number;
  /** Hasta 3 productos disponibles; primero los que tienen foto. */
  products: ShelfProduct[];
};

type RawShelfProduct = {
  name: string;
  price: number;
  sale_price: number | null;
  product_images: { url: string; position: number }[] | null;
  product_variants: Variant[] | null;
};

type RawActiveStore = Omit<StoreCardData, "category" | "open" | "total" | "products"> & {
  schedule: Schedule | null;
  store_categories: { name: string } | null;
  shelf: RawShelfProduct[] | null;
  total: { count: number }[] | null;
};

function toShelfProduct(p: RawShelfProduct): ShelfProduct {
  const { price, salePrice, from } = displayPrice({
    price: Number(p.price),
    sale_price: p.sale_price == null ? null : Number(p.sale_price),
    variants: (p.product_variants ?? []).map((v) => ({ ...v, price: v.price == null ? null : Number(v.price) })),
  });
  const image = [...(p.product_images ?? [])].sort((a, b) => a.position - b.position)[0]?.url ?? null;
  return { name: p.name, image, price: salePrice ?? price, from };
}

export async function getActiveStores(opts: { category?: string; q?: string; limit?: number } = {}) {
  const supabase = await createClient();
  let query = supabase
    .from("stores")
    .select(
      `slug, name, city, logo_url, banner_url, font, featured, offers_delivery, schedule, store_categories${opts.category ? "!inner" : ""}(name, slug), shelf:products(name, price, sale_price, product_images(url, position), product_variants(id, size, color, price, stock)), total:products(count)`,
    )
    .eq("status", "activa")
    // Los primeros productos de cada tienda y cuántos son; una tienda sin productos también sale.
    // Con alias los dos: si no, el orden se aplicaría también al conteo y la base lo rechaza.
    .eq("shelf.status", "disponible")
    .eq("total.status", "disponible")
    .order("sort_order", { referencedTable: "shelf" })
    .order("created_at", { referencedTable: "shelf", ascending: false })
    .limit(SHELF_CANDIDATES, { referencedTable: "shelf" })
    .order("featured", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(opts.limit ?? 60);
  if (opts.category) query = query.eq("store_categories.slug", opts.category);
  if (opts.q) {
    const term = opts.q
      .replace(/[%_,()]/g, " ")
      .trim()
      .slice(0, 40);
    if (term) query = query.or(`name.ilike.%${term}%,city.ilike.%${term}%`);
  }
  const { data } = await query;
  return ((data ?? []) as unknown as RawActiveStore[]).map(
    ({ store_categories, shelf, total, schedule, ...rest }): StoreCardData => ({
      ...rest,
      category: store_categories?.name ?? null,
      open: storeHours(schedule)?.open ?? null,
      total: total?.[0]?.count ?? 0,
      products: (shelf ?? [])
        .map(toShelfProduct)
        .sort((a, b) => Number(Boolean(b.image)) - Number(Boolean(a.image)))
        .slice(0, 3),
    }),
  );
}

export async function getCategories() {
  const supabase = await createClient();
  const { data } = await supabase.from("store_categories").select("name, slug").order("name");
  return data ?? [];
}
