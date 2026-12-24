"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, getSession } from "@/lib/supabase/server";
import { LIMITS } from "@/lib/site";
import { couponSchema, fieldErrors } from "@/lib/validators";
import type { FormState } from "./store";

const PATH = "/panel/cupones";

async function myStore() {
  const session = await getSession();
  if (!session?.store) redirect(`/login?next=${PATH}`);
  return session.store;
}

function refresh(slug: string) {
  revalidatePath(PATH);
  revalidatePath(`/${slug}`, "layout");
}

export async function createCoupon(_prev: FormState, fd: FormData): Promise<FormState> {
  const store = await myStore();
  const raw = Object.fromEntries(fd) as Record<string, string>;
  const parsed = couponSchema.safeParse(raw);
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values: raw };
  const supabase = await createClient();
  const { count } = await supabase
    .from("coupons")
    .select("id", { count: "exact", head: true })
    .eq("store_id", store.id);
  if ((count ?? 0) >= LIMITS.couponsPerStore) {
    return { error: `Máximo ${LIMITS.couponsPerStore} cupones. Borra uno que ya no uses.`, values: raw };
  }
  const { error } = await supabase.from("coupons").insert({ ...parsed.data, store_id: store.id });
  if (error) {
    return error.code === "23505"
      ? { fields: { code: "Ya tienes un cupón con ese código" }, values: raw }
      : { error: "No pudimos crear el cupón.", values: raw };
  }
  refresh(store.slug);
  return { success: `Cupón ${parsed.data.code} creado.` };
}

export async function couponAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const store = await myStore();
  const supabase = await createClient();
  const id = String(fd.get("id") ?? "");
  const op = fd.get("op");
  const { error } =
    op === "borrar"
      ? await supabase.from("coupons").delete().eq("id", id).eq("store_id", store.id)
      : await supabase
          .from("coupons")
          .update({ active: op === "activar" })
          .eq("id", id)
          .eq("store_id", store.id);
  if (error) return { error: "No pudimos guardar el cambio." };
  refresh(store.slug);
  return {};
}
