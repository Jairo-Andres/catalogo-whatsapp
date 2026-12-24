import Link from "next/link";
import { FileUp, PackagePlus, Pencil, Plus } from "lucide-react";
import { Meter } from "@/components/panel/bars";
import { MoveButtons } from "@/components/panel/move-buttons";
import { PageHead } from "@/components/panel/page-head";
import { MarkSold, StatusSelect } from "@/components/panel/product-row-actions";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/field";
import { requireStore } from "@/lib/auth";
import { formatCOP } from "@/lib/format";
import { getStoreProducts } from "@/lib/queries";
import { LIMITS } from "@/lib/site";
import { ProductThumb } from "@/components/store/product-image";

export const metadata = { title: "Productos" };

const SAVED: Record<string, string> = {
  nuevo: "Producto publicado.",
  editado: "Cambios guardados.",
  eliminado: "Producto eliminado.",
};

export default async function ProductosPage({ searchParams }: PageProps<"/panel/productos">) {
  const { store } = await requireStore("/panel/productos");
  const products = await getStoreProducts(store.id);
  const saved = SAVED[String((await searchParams).guardado ?? "")];

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHead
        title="Productos"
        actions={
          <>
            <ButtonLink href="/panel/productos/importar" variant="secondary">
              <FileUp aria-hidden="true" className="size-5" /> Importar
            </ButtonLink>
            <ButtonLink href="/panel/productos/nuevo">
              <Plus aria-hidden="true" className="size-5" /> Nuevo producto
            </ButtonLink>
          </>
        }
      >
        {products.length} de {LIMITS.productsPerStore} del plan gratis.
        <Meter share={products.length / LIMITS.productsPerStore} />
      </PageHead>
      {saved && <FormMessage success={saved} />}

      {products.length === 0 ? (
        <div className="ja-card place-items-center py-16 text-center">
          <PackagePlus aria-hidden="true" strokeWidth={1.4} className="size-16 text-ink-b" />
          <p className="font-display text-2xl font-black">Aún no tienes productos</p>
          <p className="text-fg-muted">Sube el primero: toma menos de un minuto.</p>
          <Link href="/panel/productos/nuevo" className={buttonClass("primary")}>
            Subir mi primer producto
          </Link>
          <Link href="/panel/productos/importar" className="min-h-11 content-center font-bold underline">
            Ya los tengo en Shopify, WooCommerce o Excel
          </Link>
        </div>
      ) : (
        <>
          <p className="text-sm text-fg-muted">
            Usa las flechas para decidir qué productos salen primero en tu tienda. Los agotados y vendidos siempre van
            al final.
          </p>
          <ol className="ja-card gap-0 overflow-hidden p-0">
            {products.map((p, i) => (
              <li
                key={p.id}
                className="grid grid-cols-[4rem_1fr_auto] items-center gap-x-3 gap-y-3 border-b border-border p-3 last:border-0 sm:gap-x-4 sm:px-4 xl:grid-cols-[auto_4.5rem_1fr_auto]"
              >
                <ProductThumb
                  url={p.image_url}
                  className={`size-16 rounded-xl xl:order-2 xl:size-18 ${p.status === "disponible" ? "" : "opacity-60 grayscale"}`}
                />
                <div className="min-w-0 xl:order-3">
                  <p className="line-clamp-2 font-bold leading-snug sm:text-lg">{p.name}</p>
                  <p className="whitespace-nowrap">
                    {p.sale_price != null ? (
                      <>
                        <strong>{formatCOP(p.sale_price)}</strong>{" "}
                        <s className="text-sm text-fg-muted">{formatCOP(p.price)}</s>
                      </>
                    ) : (
                      <strong>{formatCOP(p.price)}</strong>
                    )}
                  </p>
                  <p className="flex flex-wrap gap-x-3 text-sm text-fg-muted">
                    {p.stock !== null && (
                      <span className={p.stock <= 2 ? "font-bold text-status-warn" : ""}>Stock {p.stock}</span>
                    )}
                    {p.variants.length > 0 && (
                      <span>
                        {p.variants.length} {p.variants.length === 1 ? "opción" : "opciones"}
                      </span>
                    )}
                    {p.category && <span>{p.category}</span>}
                    {p.is_unique && <span>Único</span>}
                  </p>
                </div>
                <div className="xl:order-1">
                  <MoveButtons id={p.id} name={p.name} isFirst={i === 0} isLast={i === products.length - 1} />
                </div>
                <div className="col-span-3 grid grid-cols-[1fr_1fr_auto] items-center gap-2 sm:flex sm:flex-wrap xl:order-4 xl:col-span-1 xl:justify-end">
                  <StatusSelect id={p.id} status={p.status} name={p.name} />
                  <MarkSold
                    id={p.id}
                    name={p.name}
                    stock={p.stock}
                    isUnique={p.is_unique}
                    variants={p.variants}
                    sold={p.status === "vendido"}
                    disabled={p.stock !== null && p.stock === 0}
                  />
                  <Link
                    href={`/panel/productos/${p.id}`}
                    className={buttonClass("soft", "sm", "max-sm:w-11 max-sm:px-0")}
                  >
                    <Pencil aria-hidden="true" className="size-4" />
                    <span className="max-sm:sr-only">Editar</span>
                    <span className="sr-only"> {p.name}</span>
                  </Link>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
