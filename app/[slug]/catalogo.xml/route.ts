import type { NextRequest } from "next/server";
import { buildProductFeed } from "@/lib/product-feed";
import { getFeedProducts, getStoreBySlug } from "@/lib/public-store";
import { siteUrl } from "@/lib/site";

/** Catálogo para Meta y Google. Con ?condicion=usado marca los productos como de segunda mano. */
export async function GET(request: NextRequest, { params }: RouteContext<"/[slug]/catalogo.xml">) {
  const store = await getStoreBySlug((await params).slug);
  // Con sesión, el dueño ve su tienda pendiente; el catálogo solo existe para tiendas activas.
  if (!store || store.status !== "activa") return new Response("No encontrado", { status: 404 });
  const condition = request.nextUrl.searchParams.get("condicion") === "usado" ? "used" : "new";
  const products = await getFeedProducts(store.id);
  // Con un error, Meta y Google conservan lo que ya tenían; con un catálogo vacío lo borrarían.
  if (!products) return new Response("Intenta más tarde", { status: 503, headers: { "Retry-After": "300" } });
  return new Response(buildProductFeed(store, products, siteUrl(), condition), {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=900",
    },
  });
}
