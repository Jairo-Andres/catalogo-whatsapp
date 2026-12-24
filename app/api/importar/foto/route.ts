import { z } from "zod";
import { apiError, readJson } from "@/lib/api";
import { downloadPhoto } from "@/lib/import/photo";
import { getSession } from "@/lib/supabase/server";

const schema = z.object({ url: z.url().max(2000) });

/**
 * Trae una foto de la tienda anterior del vendedor: el navegador no puede leerla por sí mismo (CORS).
 * Solo con sesión y tienda. La compresión y la subida las hace el navegador, como con cualquier foto.
 */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session?.store) return apiError(401, "Inicia sesión");
  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) return apiError(400, "Dirección no válida");
  try {
    const photo = await downloadPhoto(parsed.data.url);
    return new Response(photo.bytes, {
      headers: {
        "Content-Type": photo.type,
        "Cache-Control": "no-store",
        "Content-Disposition": "attachment",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    return apiError(422, code ? "No pudimos conectar con la otra tienda" : (e as Error).message);
  }
}
