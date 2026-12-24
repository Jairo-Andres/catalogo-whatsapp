import { imageExtension } from "@/lib/images";
import { BUCKET } from "@/lib/storage";
import { createClient } from "@/lib/supabase/client";

/** Sube una foto ya comprimida a la carpeta de la tienda y devuelve su URL pública. */
export async function uploadPhoto(storeId: string, folder: "productos" | "marca", image: File): Promise<string> {
  // randomUUID solo existe en https/localhost; en otro caso basta un nombre aleatorio.
  const fileId =
    typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const path = `${storeId}/${folder}/${fileId}.${imageExtension(image.type)}`;
  const supabase = createClient();
  const upload = () =>
    supabase.storage
      .from(BUCKET)
      .upload(path, image, { contentType: image.type, cacheControl: "31536000", upsert: false });
  let { error } = await upload();
  if (error && /fetch|network/i.test(error.message)) {
    await new Promise((r) => setTimeout(r, 1000));
    ({ error } = await upload());
  }
  if (error) throw error;
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}
