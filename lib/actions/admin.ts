"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { reportError } from "@/lib/alerts";
import { deleteStoreFiles } from "@/lib/storage";
import { createClient, getSession } from "@/lib/supabase/server";

async function assertAdmin() {
  const session = await getSession();
  if (session?.role !== "admin") notFound();
}

export async function updateStoreStatus(formData: FormData) {
  await assertAdmin();
  const id = String(formData.get("id") ?? "");
  const op = String(formData.get("op") ?? "");
  const supabase = await createClient();
  if (op === "aprobar" || op === "reactivar") await supabase.from("stores").update({ status: "activa" }).eq("id", id);
  else if (op === "suspender") await supabase.from("stores").update({ status: "suspendida" }).eq("id", id);
  else if (op === "destacar") await supabase.from("stores").update({ featured: true }).eq("id", id);
  else if (op === "quitar-destacado") await supabase.from("stores").update({ featured: false }).eq("id", id);
  else if (op === "eliminar") {
    // La tienda borra en cascada productos, eventos y ventas; sus fotos se borran aparte.
    const { error } = await supabase.from("stores").delete().eq("id", id);
    if (!error) {
      const failure = await deleteStoreFiles(supabase, id);
      if (failure) after(() => reportError("fotos de una tienda eliminada", failure));
    }
  }
  revalidatePath("/", "layout");
}

export async function setReportResolved(formData: FormData) {
  await assertAdmin();
  const supabase = await createClient();
  const { error } = await supabase
    .from("reports")
    .update({ resolved: formData.get("resolved") === "true" })
    .eq("id", String(formData.get("id") ?? ""));
  if (error) after(() => reportError("marcar un reporte", error));
  revalidatePath("/admin", "layout");
}
