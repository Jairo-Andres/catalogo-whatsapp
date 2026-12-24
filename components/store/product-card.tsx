import Image from "next/image";
import Link from "next/link";
import type { ProductRow } from "@/lib/queries";
import { effectivePrice } from "@/lib/format";
import { displayPrice } from "@/lib/variants";
import { PRODUCT_STATUS } from "@/components/ui/badge";
import { NoPhoto, tileClass } from "@/components/decor";
import { ButtonLink } from "@/components/ui/button";
import { AddToCart } from "./add-to-cart";
import { Price } from "./price";

export function ProductCard({
  product,
  storeId,
  slug,
  index,
  linkOnly,
}: {
  product: ProductRow;
  storeId: string;
  slug: string;
  index: number;
  /** Solo la foto, el nombre y el precio: en "Más de la tienda" no compite con el botón principal. */
  linkOnly?: boolean;
}) {
  const available = product.status === "disponible";
  const status = PRODUCT_STATUS[product.status];
  return (
    <li className="rise flex min-w-0 flex-col gap-3" style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}>
      <Link href={`/${slug}/${product.id}`} className="group grid gap-3 no-underline">
        <div
          className={`relative grid aspect-square place-items-center overflow-hidden rounded-[var(--radius-xl)] ${available ? tileClass(index) : "mt-tile-off"}`}
        >
          {product.image_url ? (
            <Image
              src={product.image_url}
              alt=""
              fill
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
              className={`object-cover ${available ? "transition-transform duration-[var(--duration-slow)] group-hover:scale-105" : "opacity-60 grayscale"}`}
              priority={index < 2}
            />
          ) : (
            <NoPhoto />
          )}
          {!available && (
            <span className={`mt-badge mt-badge--${status.tone} absolute left-2.5 top-2.5`}>{status.label}</span>
          )}
        </div>
        <h3 className="line-clamp-2 text-base font-bold leading-snug underline-offset-4 group-hover:underline sm:text-lg">
          {product.name}
        </h3>
      </Link>
      <div className="mt-auto grid gap-3">
        <Price {...displayPrice(product)} muted={!available} />
        {linkOnly ? null : available && product.variants.length > 0 ? (
          <ButtonLink href={`/${slug}/${product.id}`} variant="secondary" size="sm" className="w-full">
            Elegir opción<span className="sr-only"> de {product.name}</span>
          </ButtonLink>
        ) : available ? (
          <AddToCart
            storeId={storeId}
            productId={product.id}
            name={product.name}
            unitPrice={effectivePrice(product)}
            className="w-full"
          />
        ) : (
          <p className="flex min-h-11 items-center text-sm text-fg-muted">
            No disponible
            <span className="sr-only">
              : {product.status === "agotado" ? "sin unidades por ahora" : "ya se vendió"}
            </span>
          </p>
        )}
      </div>
    </li>
  );
}
