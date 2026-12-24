"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CircleHelp, LogIn, Menu, Route, Store, X } from "lucide-react";
import { buttonClass } from "@/components/ui/button";

const LINKS = [
  { href: "/tiendas", label: "Tiendas", icon: Store },
  { href: "/#como-funciona", label: "Cómo funciona", icon: Route },
  { href: "/#preguntas", label: "Preguntas", icon: CircleHelp },
];

/** Enlaces de la cabecera. En celular van en un menú que se despliega debajo del letrero. */
export function SiteNav({ account }: { account: { href: string; label: string } | null }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const current = (href: string) => (path === href ? "page" : undefined);
  const items = account ? LINKS : [...LINKS, { href: "/login", label: "Entrar", icon: LogIn }];

  return (
    <nav aria-label="Principal" className="flex shrink-0 items-center gap-1">
      <ul className="hidden items-center gap-1 lg:flex">
        {items.map(({ href, label }) => (
          <li key={href}>
            <Link href={href} aria-current={current(href)} className="mt-letrero__link">
              {label}
            </Link>
          </li>
        ))}
      </ul>
      <Link
        href={account?.href ?? "/registro"}
        className={buttonClass("sun", "sm", "whitespace-nowrap lg:ml-3 lg:px-5")}
      >
        {account ? (
          account.label
        ) : (
          <span>
            Crear<span className="sr-only min-[420px]:not-sr-only"> mi tienda</span>
          </span>
        )}
      </Link>
      <button
        ref={toggle}
        type="button"
        aria-expanded={open}
        aria-controls="menu-principal"
        onClick={() => setOpen(!open)}
        className="mt-letrero__link ml-1 cursor-pointer px-2.5 lg:hidden"
      >
        {open ? <X aria-hidden="true" className="size-6" /> : <Menu aria-hidden="true" className="size-6" />}
        <span className="sr-only">Menú</span>
      </button>
      <ul id="menu-principal" hidden={!open} className="mt-letrero__menu lg:hidden">
        {items.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link href={href} aria-current={current(href)} onClick={() => setOpen(false)}>
              <Icon aria-hidden="true" className="size-5 text-[var(--mt-sun)]" /> {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
