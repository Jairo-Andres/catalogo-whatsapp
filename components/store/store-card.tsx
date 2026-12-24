import Image from "next/image";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { Awning, tileClass } from "@/components/decor";
import { storeFont } from "@/lib/store-fonts";

export type StoreCardData = {
  slug: string;
  name: string;
  city: string | null;
  logo_url: string | null;
  banner_url?: string | null;
  font?: string | null;
  category: string | null;
  featured?: boolean;
};

const TONES = [undefined, "b", "q"] as const;

/** Tarjeta de tienda: su foto bajo el toldo y, debajo, logo, nombre, categoría y ciudad. */
export function StoreCard({ store, index = 0 }: { store: StoreCardData; index?: number }) {
  const initials = store.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <li className="rise min-w-0" style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}>
      <Link href={`/${store.slug}`} className="group grid gap-3 no-underline">
        <div
          className={`relative isolate aspect-[4/3] overflow-hidden rounded-[var(--radius-xl)] sm:aspect-[3/2] ${store.banner_url ? "bg-surface-2" : tileClass(index)}`}
        >
          {store.banner_url && (
            <Image
              src={store.banner_url}
              alt=""
              fill
              sizes="(min-width: 1024px) 33vw, 50vw"
              className="-z-10 object-cover transition-transform duration-[var(--duration-slow)] group-hover:scale-105"
            />
          )}
          {/* Cada tienda con su toldo: el color rota. */}
          <Awning tone={TONES[index % 3]} className="[--w:18px] sm:[--w:24px]" />
          {store.featured && (
            <span className="absolute bottom-2.5 right-2.5 flex items-center gap-1 rounded-full bg-[var(--mt-sun)] px-2.5 py-1 text-xs font-bold text-[var(--mt-on-sun)]">
              <Sparkles aria-hidden="true" className="size-3.5" /> Destacada
            </span>
          )}
        </div>
        <div className="grid grid-cols-[auto_1fr] items-center gap-x-3">
          <div className="size-10 overflow-hidden rounded-xl bg-bg sm:size-14">
            {store.logo_url ? (
              <Image src={store.logo_url} alt="" width={56} height={56} className="size-full object-cover" />
            ) : (
              <span
                aria-hidden="true"
                className="mt-icon-tile mt-icon-tile--b size-full rounded-none font-display text-base font-black sm:text-xl"
              >
                {initials}
              </span>
            )}
          </div>
          <div className="min-w-0">
            <p
              className="line-clamp-2 font-display text-base font-black leading-snug underline-offset-4 group-hover:underline sm:text-xl"
              style={storeFont(store.font).title}
            >
              {store.name}
            </p>
            <p className="line-clamp-2 text-sm text-fg-muted">
              {[store.category ?? "Tienda", store.city].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>
      </Link>
    </li>
  );
}
