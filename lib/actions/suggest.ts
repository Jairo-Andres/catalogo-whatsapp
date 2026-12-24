"use server";

import Anthropic from "@anthropic-ai/sdk";
import { redirect } from "next/navigation";
import { after } from "next/server";
import sharp from "sharp";
import { aiConfig } from "@/lib/ai/config";
import { askSuggestion, PHOTO_SIDE, reserveUsd, type Suggestion } from "@/lib/ai/photo-suggestion";
import { reportError } from "@/lib/alerts";
import { categoriesOf, getStoreProducts } from "@/lib/queries";
import { isOwnStorageUrl } from "@/lib/storage";
import { createClient, getSession } from "@/lib/supabase/server";

export type SuggestResult = { id: string; suggestion: Suggestion } | { error: string };

const BY_HAND = "Escribe los datos a mano o intenta de nuevo.";
const MAX_BYTES = 5 * 1024 * 1024;

/** Descarga la foto ya subida y la achica. Solo se llama con una URL de la carpeta de la tienda. */
async function readPhoto(url: string): Promise<Buffer> {
  const res = await fetch(url, { signal: AbortSignal.timeout(8000), redirect: "error", cache: "no-store" });
  if (!res.ok) throw new Error(`La foto respondió HTTP ${res.status}`);
  if (Number(res.headers.get("content-length") ?? 0) > MAX_BYTES) throw new Error("La foto pesa demasiado");
  return sharp(Buffer.from(await res.arrayBuffer()), { limitInputPixels: 30_000_000 })
    .rotate()
    .resize(PHOTO_SIDE, PHOTO_SIDE, { fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 80 })
    .toBuffer();
}

/** Propone nombre, descripción y categoría. No guarda nada en el producto: el vendedor revisa y publica. */
export async function suggestFromPhoto(url: string): Promise<SuggestResult> {
  const session = await getSession();
  if (!session?.store) redirect("/login?next=/panel/productos");
  const { store } = session;
  const config = aiConfig();
  if (!config) return { error: "Las sugerencias no están activadas en este sitio." };
  if (typeof url !== "string" || !url || !isOwnStorageUrl(url, store.id)) {
    return { error: "Sube primero la foto principal." };
  }

  let jpeg: Buffer;
  try {
    jpeg = await readPhoto(url);
  } catch (e) {
    after(() => reportError("leer foto para sugerencia", e));
    return { error: `No pudimos leer la foto. ${BY_HAND}` };
  }

  const categories = categoriesOf(await getStoreProducts(store.id));
  const supabase = await createClient();
  const reserve = reserveUsd(config.model);
  const { data: id, error } = await supabase.rpc("start_ai_suggestion", {
    p_secret: config.secret,
    p_model: config.model,
    p_reserve: reserve,
    p_budget: config.budget,
  });
  if (error || !id) {
    if (error?.code === "54000") return { error: "Ya usaste las 20 sugerencias de hoy. Vuelve mañana." };
    if (error?.code === "MT001") {
      after(() => reportError("sugerencias con IA", "Se alcanzó el tope de dinero del mes"));
      return { error: "Las sugerencias de este mes se acabaron. Escribe los datos a mano." };
    }
    after(() => reportError("apartar sugerencia", error));
    return { error: `No pudimos pedir la sugerencia. ${BY_HAND}` };
  }

  const finish = async (status: string, cost: number, input = 0, output = 0, suggestion: Suggestion | null = null) => {
    const { error } = await supabase.rpc("finish_ai_suggestion", {
      p_secret: config.secret,
      p_id: id,
      p_status: status,
      p_suggestion: suggestion,
      p_input: input,
      p_output: output,
      p_cost: cost,
    });
    if (error) after(() => reportError("cerrar sugerencia", error));
  };

  try {
    const client = new Anthropic({ apiKey: config.apiKey, timeout: 25_000, maxRetries: 1 });
    const answer = await askSuggestion(client, { model: config.model, jpeg, categories });
    if (answer.failure) {
      await finish("fallida", answer.cost, answer.input, answer.output);
      after(() => reportError("respuesta de la IA", answer.failure));
      return { error: `La IA no pudo describir esta foto. ${BY_HAND}` };
    }
    if (!answer.suggestion) {
      await finish("sin_producto", answer.cost, answer.input, answer.output);
      return { error: "No reconocimos un producto en la foto. Prueba con una más clara o escribe los datos a mano." };
    }
    await finish("lista", answer.cost, answer.input, answer.output, answer.suggestion);
    return { id, suggestion: answer.suggestion };
  } catch (e) {
    // Con un error HTTP no se cobra. Si se cortó la conexión no se sabe: se deja lo apartado.
    const rejected = e instanceof Anthropic.APIError && e.status !== undefined;
    await finish("fallida", rejected ? 0 : reserve);
    after(() => reportError("llamar a la IA", e));
    const busy = e instanceof Anthropic.RateLimitError || e instanceof Anthropic.InternalServerError;
    return { error: busy ? `La IA está ocupada. ${BY_HAND}` : `No pudimos pedir la sugerencia. ${BY_HAND}` };
  }
}
