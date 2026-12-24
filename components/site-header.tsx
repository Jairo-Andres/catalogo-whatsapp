import Link from "next/link";
import { getSession } from "@/lib/supabase/server";
import { SITE_NAME } from "@/lib/site";
import { SiteNav } from "./site-nav";

export function BrandMark({ className = "" }: { className?: string }) {
  // Bolsa con la línea de ruta (azul, amarillo y rosa) en un cuadrado oscuro redondeado.
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className} width="32" height="32">
      <rect
        x="1"
        y="1"
        width="30"
        height="30"
        rx="9"
        fill="var(--ja-graphite)"
        stroke="var(--color-border-strong)"
        strokeOpacity="0.5"
      />
      <path d="M10 12.5h12l-1.2 10.5H11.2z" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M13 12.5v-1.3a3 3 0 0 1 6 0v1.3" fill="none" stroke="#fff" strokeWidth="2.2" />
      <rect x="9" y="25.5" width="5" height="2" rx="1" fill="var(--ja-b)" />
      <rect x="14" y="25.5" width="5" height="2" rx="1" fill="var(--ja-d)" />
      <rect x="19" y="25.5" width="5" height="2" rx="1" fill="var(--ja-q)" />
    </svg>
  );
}

/** Logo + nombre. Se reutiliza en el panel y en admin. */
export function BrandLink({ label = SITE_NAME, href = "/" }: { label?: string; href?: string }) {
  return (
    <Link
      href={href}
      className="flex min-h-11 min-w-0 items-center gap-2.5 font-display text-lg font-black no-underline sm:text-xl"
    >
      <BrandMark className="size-9 shrink-0" />
      <span className="truncate">{label}</span>
    </Link>
  );
}

/** El letrero de la tienda. El toldo de cada página cuelga de él. */
export async function SiteHeader() {
  const session = await getSession();
  const account = session
    ? session.role === "admin"
      ? { href: "/admin", label: "Admin" }
      : { href: "/panel", label: "Mi panel" }
    : null;
  return (
    <header className="mt-letrero">
      <div className="mx-auto flex min-h-[4.5rem] max-w-6xl items-center justify-between gap-3 px-4">
        <Link href="/" className="flex min-h-11 min-w-0 items-center gap-2 no-underline min-[380px]:gap-3">
          <BrandMark className="size-9 shrink-0 min-[380px]:size-11" />
          <span className="grid min-w-0 leading-tight">
            <span className="truncate font-display text-lg font-black min-[380px]:text-xl sm:text-2xl">
              {SITE_NAME}
            </span>
            <span className="mt-letrero__lema max-[379px]:hidden">Pedidos por WhatsApp</span>
          </span>
        </Link>
        <SiteNav account={account} />
      </div>
    </header>
  );
}
