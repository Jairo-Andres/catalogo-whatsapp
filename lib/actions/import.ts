"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { reportError } from "@/lib/alerts";
import { LIMITS } from "@/lib/site";
import { isOwnStorageUrl } from "@/lib/storage";
import { createClient, getSession } from "@/lib/supabase/server";
import { charCount } from "@/lib/validators";
import { dispatchPending } from "@/lib/webhooks/dispatch";

const text = (max: number) => z.string().refine((v) => charCount(v) <= max);
const money = z.int().min(0).max(999_999_999);
const stock = z.int().min(0).max(100_000).nullable().optional();
const itemsSchema = z
  .array(
    z.object({
      external_id: text(120).min(1),
      name: text(80).min(1),
      description: text(1000).nullable().optional(),
      category: text(40).nullable().optional(),
      price: money,
      sale_price: money.nullable(),
      stock,
      variants: z
        .array(z.object({ size: text(40), color: text(40), price: money.nullable(), stock }))
        .max(LIMITS.variantsPerProduct)
        .optional(),
    }),
  )
  .min(1)
  .max(LIMITS.productsPerStore);

export type ImportResult = { external_id: string; id?: string; created?: boolean; error?: string; hasPhotos?: boolean };

async function myStore() {
  const session = await getSession();
  if (!session?.store) redirect("/login?next=/panel/productos/importar");
  return session.store;
}

/** Crea o actualiza los productos por su código. Cada uno se guarda o falla por separado. */
export async function importProducts(items: unknown): Promise<{ results: ImportResult[] } | { error: string }> {
  const store = await myStore();
  const parsed = itemsSchema.safeParse(items);
  if (!parsed.success) return { error: "Hay datos no válidos en el archivo. Vuelve a cargarlo." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("import_products", { p_items: parsed.data });
  if (error) return { error: error.code === "22023" ? `${error.message}.` : "No pudimos importar los productos." };
  const results = data as ImportResult[];

  const ids = results.flatMap((r) => (r.id ? [r.id] : []));
  const categories = parsed.data.flatMap((i) => {
    const id = results.find((r) => r.external_id === i.external_id)?.id;
    return id && i.category !== undefined ? [{ id, category: i.category }] : [];
  });
  if (categories.length) {
    const { error: e } = await supabase.rpc("set_product_categories", { p_items: categories });
    // Los productos ya quedaron guardados: la categoría se puede poner después.
    if (e) after(() => reportError("importar categorías", e));
  }
  const { data: photos } = await supabase.from("product_images").select("product_id").in("product_id", ids);
  const withPhotos = new Set((photos ?? []).map((p) => p.product_id));
  revalidatePath("/panel", "layout");
  revalidatePath(`/${store.slug}`, "layout");
  after(() => dispatchPending());
  return { results: results.map((r) => ({ ...r, hasPhotos: r.id ? withPhotos.has(r.id) : undefined })) };
}

/** Guarda las fotos ya subidas de un producto importado, solo si aún no tiene. */
export async function attachPhotos(productId: string, urls: string[]): Promise<{ ok: boolean }> {
  const store = await myStore();
  const list = z.array(z.string().max(500)).min(1).max(LIMITS.imagesPerProduct).safeParse(urls);
  if (!list.success || !list.data.every((u) => isOwnStorageUrl(u, store.id))) return { ok: false };
  const supabase = await createClient();
  const { data: product } = await supabase
    .from("products")
    .select("id, product_images(id)")
    .eq("id", productId)
    .eq("store_id", store.id)
    .maybeSingle();
  if (!product || product.product_images.length) return { ok: false };
  const { error } = await supabase
    .from("product_images")
    .insert(list.data.map((url, position) => ({ product_id: productId, url, position })));
  revalidatePath("/panel/productos");
  revalidatePath(`/${store.slug}`, "layout");
  return { ok: !error };
}
