"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, Home, Package, Plug, Receipt, Store, TicketPercent, UserRound } from "lucide-react";
import { cn } from "@/lib/cn";

const ITEMS = [
  { href: "/panel", label: "Resumen", icon: Home },
  { href: "/panel/productos", label: "Productos", icon: Package },
  { href: "/panel/pedidos", label: "Pedidos", icon: ClipboardList },
  { href: "/panel/ventas", label: "Ventas", icon: Receipt },
  { href: "/panel/tienda", label: "Tienda", icon: Store },
  { href: "/panel/cupones", label: "Cupones", icon: TicketPercent, desktopOnly: true },
  { href: "/panel/integraciones", label: "Integraciones", icon: Plug, desktopOnly: true },
  { href: "/panel/cuenta", label: "Cuenta", icon: UserRound },
] satisfies { href: string; label: string; icon: typeof Home; desktopOnly?: boolean }[];

/** Barra inferior en celular y lateral en escritorio. La activa lleva barra o fondo, no solo color. */
/* Cupones e Integraciones no caben en celular: allí se entra desde Tienda. */
export function PanelNav() {
  const path = usePathname();
  const active = (href: string) => (href === "/panel" ? path === "/panel" : path.startsWith(href));
  return (
    <nav
      aria-label="Panel"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-[var(--mt-card-bg)] md:sticky md:inset-x-auto md:bottom-auto md:top-6 md:border-0 md:bg-transparent"
    >
      <ul className="mx-auto grid max-w-xl grid-cols-6 md:max-w-none md:grid-cols-1 md:gap-1">
        {ITEMS.map((item) => {
          const { href, label, icon: Icon } = item;
          const on = active(href);
          // En celular, Cupones e Integraciones cuentan como parte de Tienda.
          const inside = href === "/panel/tienda" && ITEMS.some((i) => i.desktopOnly && active(i.href));
          return (
            <li key={href} className={item.desktopOnly ? "hidden md:block" : undefined}>
              <Link
                href={href}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "relative flex min-h-14 flex-col items-center justify-center gap-0.5 px-0.5 text-[0.7rem] font-bold md:min-h-11 md:flex-row md:justify-start md:gap-3 md:rounded-xl md:px-3 md:text-base md:before:hidden",
                  // Barra de la pestaña activa en celular; en escritorio va el fondo completo.
                  "before:absolute before:rounded-full before:bg-accent before:content-['']",
                  "before:inset-x-3 before:top-0 before:h-1",
                  on
                    ? "text-ink-b before:block md:bg-[var(--mt-soft)]"
                    : inside
                      ? "text-ink-b before:block md:text-fg-muted md:hover:bg-surface-2 md:hover:text-fg"
                      : "text-fg-muted before:hidden hover:text-fg md:hover:bg-surface-2",
                )}
              >
                <Icon aria-hidden="true" className="size-5" />
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
