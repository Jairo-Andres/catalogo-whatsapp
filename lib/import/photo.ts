import { request } from "node:https";
import { publicUrlError, safeLookup } from "@/lib/webhooks/deliver";

const TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 3;
/** Vercel no deja responder más de 4,5 MB. */
export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;

/** Tipo real según los primeros bytes: no se confía en lo que diga el otro servidor. */
export function sniffImage(b: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && ascii(1, 4) === "PNG") return "image/png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

/** Shopify entrega la foto ya reducida si se le pide el ancho. */
export function photoSource(raw: string): string {
  const url = new URL(raw);
  if (url.hostname === "cdn.shopify.com") url.searchParams.set("width", "1600");
  return url.toString();
}

export type Photo = { type: string; bytes: Buffer<ArrayBuffer> };

/**
 * Trae una foto de otra tienda. Solo https a direcciones públicas: la IP se comprueba al conectar
 * en cada salto (safeLookup), así que ni una redirección ni un cambio de DNS llegan a redes internas.
 */
export async function downloadPhoto(raw: string, send: typeof request = request): Promise<Photo> {
  const signal = AbortSignal.timeout(TIMEOUT_MS); // para todos los saltos juntos
  let url = raw;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const invalid = publicUrlError(url);
    if (invalid) throw new Error(invalid);
    const r = await get(photoSource(url), signal, send);
    if ("bytes" in r) {
      const type = sniffImage(r.bytes);
      if (!type) throw new Error("No es una foto JPG, PNG o WebP");
      return { type, bytes: r.bytes };
    }
    url = new URL(r.location, url).toString();
  }
  throw new Error("La foto redirige demasiadas veces");
}

function get(url: string, signal: AbortSignal, send: typeof request) {
  return new Promise<{ location: string } | { bytes: Buffer<ArrayBuffer> }>((resolve, reject) => {
    const req = send(
      url,
      {
        lookup: safeLookup,
        agent: false,
        signal,
        headers: { Accept: "image/webp,image/jpeg,image/png", "User-Agent": "MiTiendaW-Import/1" },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.destroy();
          return resolve({ location: res.headers.location });
        }
        if (status !== 200) {
          res.destroy();
          return reject(new Error(`La otra tienda respondió HTTP ${status}`));
        }
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (c: Buffer) => {
          size += c.length;
          if (size > MAX_PHOTO_BYTES) {
            reject(new Error("La foto pesa más de 4 MB"));
            res.destroy();
          } else chunks.push(c);
        });
        res.on("end", () => resolve({ bytes: Buffer.concat(chunks) }));
        res.on("error", reject);
      },
    );
    req.on("error", (e) =>
      reject(e.name === "AbortError" || e.name === "TimeoutError" ? new Error("La foto tardó demasiado") : e),
    );
    req.end();
  });
}
