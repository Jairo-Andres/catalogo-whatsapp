import Link from "next/link";
import { AUTHOR_LINKEDIN, AUTHOR_NAME, SITE_NAME } from "@/lib/site";
import { BrandMark } from "./site-header";

const LINKS = [
  {
    title: "Explorar",
    items: [
      ["/tiendas", "Tiendas"],
      ["/#como-funciona", "Cómo funciona"],
      ["/#preguntas", "Preguntas frecuentes"],
    ],
  },
  {
    title: "Vender",
    items: [
      ["/registro", "Crear mi tienda"],
      ["/login", "Entrar"],
      ["/api/docs", "API para conectar"],
    ],
  },
  {
    title: "Legal",
    items: [
      ["/terminos", "Términos"],
      ["/privacidad", "Privacidad"],
    ],
  },
] as const;

export function SiteFooter() {
  return (
    <footer className="mt-night mt-auto">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 md:grid-cols-[1.4fr_2fr]">
        <div className="grid content-start gap-3">
          <p className="flex items-center gap-2 font-display text-xl font-black">
            <BrandMark className="size-9" /> {SITE_NAME}
          </p>
          <p className="mt-muted max-w-xs">Hecho para emprendimientos y tiendas de barrio.</p>
        </div>
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
          {LINKS.map(({ title, items }) => (
            <nav key={title} aria-label={title}>
              <p className="mb-1 font-bold">{title}</p>
              <ul>
                {items.map(([href, label]) => (
                  <li key={href}>
                    <Link
                      href={href}
                      className="mt-muted inline-flex min-h-11 items-center underline-offset-4 hover:underline"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
      <div className="border-t border-[rgb(255_255_255/0.14)]">
        <p className="mt-muted mx-auto max-w-6xl px-4 py-5 text-sm">
          Proyecto de portafolio de{" "}
          <a
            href={AUTHOR_LINKEDIN}
            className="font-bold text-[var(--mt-on-night)] underline underline-offset-4"
            rel="noopener"
            target="_blank"
          >
            {AUTHOR_NAME}
            <span className="sr-only"> (LinkedIn, abre en otra pestaña)</span>
          </a>
        </p>
      </div>
    </footer>
  );
}
