"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient, getSession } from "@/lib/supabase/server";
import { moveInOrder, sortOrderChanges } from "@/lib/reorder";
import { LIMITS } from "@/lib/site";
import { BUCKET, isOwnStorageUrl, storagePath } from "@/lib/storage";
import { fieldErrors, productSchema } from "@/lib/validators";
import { parseVariants } from "@/lib/variants";
import type { FormState } from "./store";

async function myStore() {
  const session = await getSession();
  if (!session) redirect("/login?next=/panel/productos");
  if (!session.store) redirect("/panel/tienda");
  return session.store;
}

function revalidateStore(slug: string) {
  revalidatePath("/panel", "layout");
  revalidatePath(`/${slug}`, "layout");
}

export async function saveProduct(_prev: FormState, formData: FormData): Promise<FormState> {
  const store = await myStore();
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const productId = raw.id || null;
  const parsed = productSchema.safeParse(raw);
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values: raw };
  const { image_url, image_url_2, image_url_3, category, ...data } = parsed.data;
  // Hasta 3 fotos en orden, sin huecos ni repetidas.
  const images = [...new Set([image_url, image_url_2, image_url_3].filter((u): u is string => !!u))].slice(
    0,
    LIMITS.imagesPerProduct,
  );
  if (!images.every((u) => isOwnStorageUrl(u, store.id))) {
    return { error: "Una de las fotos no es válida. Súbela de nuevo.", values: raw };
  }
  if (data.is_unique && data.stock !== null && data.stock > 1) {
    return { fields: { stock: "Un producto único tiene stock 1 o vacío" }, values: raw };
  }

  const parsedVariants = parseVariants(raw.variants);
  if ("error" in parsedVariants) return { fields: { variants: parsedVariants.error }, values: raw };
  const { variants } = parsedVariants;
  if (data.is_unique && variants.length) {
    return { fields: { variants: "Un producto único no lleva tallas ni colores" }, values: raw };
  }
  // Con tallas o colores, el stock del producto lo suma la base.
  const { stock, ...withoutStock } = data;
  const row = variants.length ? withoutStock : { ...withoutStock, stock };

  const supabase = await createClient();
  let id = productId;
  if (id) {
    const { error, count } = await supabase
      .from("products")
      .update(row, { count: "exact" })
      .eq("id", id)
      .eq("store_id", store.id);
    if (error || count === 0) return { error: "No pudimos guardar el producto.", values: raw };
  } else {
    const { count } = await supabase
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("store_id", store.id);
    if ((count ?? 0) >= LIMITS.productsPerStore) {
      return { error: `Llegaste al límite de ${LIMITS.productsPerStore} productos del plan gratis.`, values: raw };
    }
    const { data: created, error } = await supabase
      .from("products")
      .insert({ ...row, store_id: store.id })
      .select("id")
      .single();
    if (error || !created) return { error: "No pudimos crear el producto.", values: raw };
    id = created.id;
  }

  if (productId || variants.length) {
    const { error } = await supabase.rpc("save_product_variants", { p_product_id: id, p_variants: variants });
    if (error) {
      const reason = error.code === "22023" ? `${error.message}.` : "No pudimos guardar las tallas y colores.";
      // Con el id, volver a enviar el formulario edita este producto en vez de crear otro.
      return { error: `El producto se guardó, pero faltan sus opciones. ${reason}`, values: { ...raw, id } };
    }
  }

  if (productId || category) {
    const { error } = await supabase.rpc("set_product_categories", { p_items: [{ id, category }] });
    if (error) {
      return { error: "El producto se guardó, pero no pudimos guardar la categoría.", values: { ...raw, id } };
    }
  }

  // ¿Publicó lo que propuso la IA tal cual? Es solo una medida: si falla, el producto ya está guardado.
  if (z.uuid().safeParse(raw.ai_suggestion).success) {
    await supabase.rpc("rate_ai_suggestion", { p_id: raw.ai_suggestion, p_product_id: id });
  }

  // Fotos: se reemplaza la lista solo si cambió (orden incluido); la posición 0 es la principal.
  const { data: oldRows } = await supabase
    .from("product_images")
    .select("url, position")
    .eq("product_id", id)
    .order("position");
  const oldImages = (oldRows ?? []).map((r) => r.url);
  if (oldImages.join("\n") !== images.join("\n")) {
    if (oldImages.length) await supabase.from("product_images").delete().eq("product_id", id);
    if (images.length) {
      const { error } = await supabase
        .from("product_images")
        .insert(images.map((url, position) => ({ product_id: id, url, position })));
      if (error) return { error: "El producto se guardó, pero no pudimos guardar las fotos.", values: { ...raw, id } };
    }
    // Borrar del Storage las fotos que ya no se usan, para no gastar espacio.
    const stale = oldImages.filter((u) => !images.includes(u) && isOwnStorageUrl(u, store.id));
    if (stale.length) await supabase.storage.from(BUCKET).remove(stale.map((u) => storagePath(u)!));
  }

  revalidateStore(store.slug);
  redirect(`/panel/productos?guardado=${productId ? "editado" : "nuevo"}`);
}

export async function setProductStatus(formData: FormData) {
  const store = await myStore();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!["disponible", "agotado", "vendido"].includes(status)) return;
  const supabase = await createClient();
  await supabase
    .from("products")
    .update({ status: status as "disponible" | "agotado" | "vendido" })
    .eq("id", id)
    .eq("store_id", store.id);
  revalidateStore(store.slug);
}

export type SoldState = { error?: string; success?: string };

export async function markSold(_prev: SoldState, formData: FormData): Promise<SoldState> {
  const store = await myStore();
  const id = String(formData.get("id") ?? "");
  const quantity = Number(formData.get("quantity") ?? 1);
  if (!Number.isInteger(quantity) || quantity < 1)
    return { error: "La cantidad debe ser un número entero mayor que 0." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_product_sold", {
    p_product_id: id,
    p_quantity: quantity,
    p_variant_id: String(formData.get("variant") ?? "") || undefined,
  });
  if (error) {
    const known = ["supera el stock", "ya está vendido", "se vende de a 1", "entre 1 y 10000", "Elige la talla"];
    return { error: known.some((k) => error.message.includes(k)) ? error.message : "No pudimos registrar la venta." };
  }
  revalidateStore(store.slug);
  return { success: `Venta registrada (${quantity}).` };
}

export async function deleteProduct(formData: FormData) {
  const store = await myStore();
  const id = String(formData.get("id") ?? "");
  const supabase = await createClient();
  const { data: images } = await supabase.from("product_images").select("url").eq("product_id", id);
  const { error } = await supabase.from("products").delete().eq("id", id).eq("store_id", store.id);
  if (!error && images?.length) {
    const paths = images.filter((i) => isOwnStorageUrl(i.url, store.id)).map((i) => storagePath(i.url)!);
    if (paths.length) await supabase.storage.from(BUCKET).remove(paths);
  }
  revalidateStore(store.slug);
  redirect("/panel/productos?guardado=eliminado");
}

/**
 * Sube o baja un producto en el orden de la tienda (sort_order 0, 1, 2…).
 * Solo toca productos de la tienda de quien está en sesión; la RLS lo vuelve a comprobar.
 */
export async function moveProduct(formData: FormData) {
  const store = await myStore();
  const id = String(formData.get("id") ?? "");
  const direction = String(formData.get("direction") ?? "");
  if (direction !== "subir" && direction !== "bajar") return;
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select("id, sort_order")
    .eq("store_id", store.id)
    .order("sort_order")
    .order("created_at", { ascending: false });
  const current = data ?? [];
  const next = moveInOrder(
    current.map((p) => p.id),
    id,
    direction,
  );
  if (!next) return;
  await Promise.all(
    sortOrderChanges(current, next).map((c) =>
      supabase.from("products").update({ sort_order: c.sort_order }).eq("id", c.id).eq("store_id", store.id),
    ),
  );
  revalidateStore(store.slug);
}
