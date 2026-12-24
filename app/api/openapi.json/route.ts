import { NextResponse } from "next/server";
import { openApiDocument } from "@/lib/openapi";
import { siteUrl } from "@/lib/site";

export const dynamic = "force-static";

/** GET /api/openapi.json: para importar en Postman, Insomnia o un generador de clientes. */
export function GET() {
  return NextResponse.json(openApiDocument(siteUrl()), { headers: { "Access-Control-Allow-Origin": "*" } });
}
