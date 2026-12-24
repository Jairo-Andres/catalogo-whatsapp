"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  ["/admin", "Métricas"],
  ["/admin/tiendas", "Tiendas"],
  ["/admin/reportes", "Reportes"],
  ["/panel/cuenta", "Cuenta"],
  ["/", "Sitio"],
] as const;

export function AdminNav() {
  const path = usePathname();
  return (
    <nav aria-label="Administración" className="max-sm:-mx-4 max-sm:w-[calc(100%+2rem)] max-sm:overflow-x-auto">
      <ul className="flex gap-0.5 max-sm:px-1 max-sm:pb-2">
        {ITEMS.map(([href, label]) => (
          <li key={href}>
            <Link href={href} aria-current={path === href ? "page" : undefined} className="mt-nav__link">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
