import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseBaseUrl } from "./supabase/env";

/** Bucket público de las fotos. "catalogo" en el Supabase local de las pruebas (ver CI). */
export const BUCKET = process.env.NEXT_PUBLIC_SUPABASE_BUCKET?.trim() || "mitiendaw";

const PUBLIC_PREFIX = `/storage/v1/object/public/${BUCKET}/`;

/** URL pública de un archivo del bucket. */
export function publicUrl(path: string): string {
  return `${supabaseBaseUrl()}${PUBLIC_PREFIX}${path}`;
}

/**
 * Ruta dentro del bucket ("{store_id}/productos/x.webp") de una URL pública nuestra, o null.
 * Compara por origen y ruta, no como texto, para que no importe si la variable de entorno
 * trae "/" al final, espacios o mayúsculas en el dominio.
 */
export function storagePath(url: string | null): string | null {
  if (!url) return null;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.origin !== new URL(supabaseBaseUrl()).origin || parsed.search || parsed.hash) return null;
  if (!parsed.pathname.startsWith(PUBLIC_PREFIX)) return null;
  const path = decodeURIComponent(parsed.pathname.slice(PUBLIC_PREFIX.length));
  if (path.split("/").some((part) => part === "" || part === "." || part === "..")) return null;
  return path;
}

/** ¿La URL es un archivo de la carpeta de esta tienda en nuestro bucket? (el servidor no acepta otras) */
export function isOwnStorageUrl(url: string | null, storeId: string): boolean {
  if (url === null) return true;
  return storagePath(url)?.startsWith(`${storeId}/`) ?? false;
}

/** Borra todos los archivos de una tienda, por tandas. Devuelve el fallo, o null si no quedó ninguno. */
export async function deleteStoreFiles(supabase: Pick<SupabaseClient, "storage">, storeId: string) {
  const bucket = supabase.storage.from(BUCKET);
  for (const folder of ["productos", "marca"]) {
    for (let round = 0; ; round++) {
      const { data, error } = await bucket.list(`${storeId}/${folder}`, { limit: 100 });
      if (error) return error;
      if (!data.length) break;
      // Un borrado sin permiso no da error: solo deja los archivos donde estaban.
      if (round === 50) return new Error("Quedaron archivos sin borrar");
      const removed = await bucket.remove(data.map((f) => `${storeId}/${folder}/${f.name}`));
      if (removed.error) return removed.error;
    }
  }
  return null;
}
