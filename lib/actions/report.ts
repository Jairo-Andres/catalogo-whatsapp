"use server";

import { after } from "next/server";
import { notifyAdmin, reportError } from "@/lib/alerts";
import { siteUrl } from "@/lib/site";
import { createAnonClient } from "@/lib/supabase/anon";
import { fieldErrors, reportSchema } from "@/lib/validators";
import type { AuthState } from "./auth";

/** Reporte de un visitante. Va sin sesión a propósito: no se guarda quién reporta. */
export async function reportStore(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const values = { reason: raw.reason ?? "", details: raw.details ?? "" };
  const parsed = reportSchema.safeParse(raw);
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values };

  const { store_id, product_id, reason, details } = parsed.data;
  const { error } = await createAnonClient().rpc("report_store", {
    p_store_id: store_id,
    p_product_id: product_id,
    p_reason: reason,
    p_details: details,
  });
  if (error?.code === "54000") {
    return { error: "Hoy ya recibimos varios reportes y los estamos revisando. Intenta mañana.", values };
  }
  if (error) {
    after(() => reportError("reportar una tienda", error));
    return { error: "No pudimos enviar tu reporte. Intenta de nuevo en unos minutos.", values };
  }
  after(() =>
    notifyAdmin("reporte de tienda", "MiTiendaW: reportaron una tienda", [
      `Motivo: ${reason}`,
      `Revísalo en ${siteUrl()}/admin/reportes`,
      "",
      "Si llegan más, no recibirás otro aviso durante 6 horas.",
    ]),
  );
  return { success: "Gracias. Recibimos tu reporte y lo vamos a revisar." };
}
