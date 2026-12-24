import "server-only";
import { after, NextResponse } from "next/server";
import { reportError } from "@/lib/alerts";

const NO_STORE = { "Cache-Control": "no-store" };

export function apiError(status: number, mensaje: string) {
  return NextResponse.json(
    { error: mensaje },
    { status, headers: status === 429 ? { ...NO_STORE, "Retry-After": "60" } : NO_STORE },
  );
}

export function apiOk(datos: unknown) {
  return NextResponse.json({ datos }, { headers: NO_STORE });
}

/** Clave de "Authorization: Bearer mtw_…", o null. */
export function bearer(request: Request): string | null {
  return /^Bearer (mtw_[0-9a-f]{64})$/.exec(request.headers.get("authorization") ?? "")?.[1] ?? null;
}

/** Traduce los códigos de la base a HTTP. Los desconocidos no revelan detalles. */
export function dbError(e: { code?: string; message: string }) {
  switch (e.code) {
    case "MT401":
      return apiError(401, e.message);
    case "MT403":
      return apiError(403, e.message);
    case "MT429":
      return apiError(429, e.message);
    case "P0002":
      return apiError(404, e.message);
    case "22023":
      return apiError(409, e.message);
    case "23514":
      return apiError(422, "Los valores no cumplen las reglas del producto (por ejemplo, oferta menor que el precio)");
    default:
      after(() => reportError("api v1", e));
      return apiError(500, "Error interno");
  }
}

export async function readJson(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.length > 20_000) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
