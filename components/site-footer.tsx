import Link from "next/link";
import { ArrowRight, Compass, Scale, Store } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { AUTHOR_LINKEDIN, AUTHOR_NAME, SITE_NAME } from "@/lib/site";
import { BrandMark } from "./site-header";
import { TileBand } from "./street";

const LINKS = [
  {
    title: "Explorar",
    icon: Compass,
    tile: "mt-icon-tile--d",
    items: [
      ["/tiendas", "Tiendas"],
      ["/#como-funciona", "Cómo funciona"],
      ["/#preguntas", "Preguntas frecuentes"],
    ],
  },
  {
    title: "Vender",
    icon: Store,
    tile: "mt-icon-tile--b",
    items: [
      ["/registro", "Crear mi tienda"],
      ["/login", "Entrar"],
      ["/api/docs", "API para conectar"],
    ],
  },
  {
    title: "Legal",
    icon: Scale,
    tile: "mt-icon-tile--q",
    items: [
      ["/terminos", "Términos"],
      ["/privacidad", "Privacidad"],
    ],
  },
] as const;

const COLORS = [
  ["#1959d1", "#7fb0ff"],
  ["#c2185b", "#f59bbd"],
  ["#1f9f83", "#8ed9b8"],
  ["#e25f3a", "#ffd9a0"],
];

/** El nombre del sitio en baldosas, una por letra. */
function TileWordmark() {
  const letters = [...SITE_NAME];
  return (
    <svg viewBox={`0 0 ${letters.length * 100} 100`} aria-hidden="true" focusable="false" className="block w-full">
      {letters.map((l, i) => {
        const [base, corner] = COLORS[i % COLORS.length];
        return (
          <g key={i} transform={`translate(${i * 100} 0)`}>
            <rect x="2" y="2" width="96" height="96" rx="6" fill={base} />
            <path
              d="M8 2h22A28 28 0 0 1 2 30V8a6 6 0 0 1 6-6zM92 98H70a28 28 0 0 1 28-28v22a6 6 0 0 1-6 6z"
              fill={corner}
            />
            <path
              d="M98 8v22A28 28 0 0 1 70 2h22a6 6 0 0 1 6 6zM2 92V70a28 28 0 0 1 28 28H8a6 6 0 0 1-6-6z"
              fill="#f2b705"
            />
            <text
              x="50"
              y="75"
              textAnchor="middle"
              fontSize="70"
              fontWeight="900"
              fill="#fff"
              fontFamily="var(--font-display)"
            >
              {l}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-pie mt-auto">
      <TileBand id="baldosa-pie" />
      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-14 sm:py-16 lg:grid-cols-[1.1fr_1.7fr] lg:gap-16">
        <div className="grid content-start justify-items-start gap-5">
          <p className="flex items-center gap-3 font-display text-2xl font-black">
            <BrandMark className="size-12" /> {SITE_NAME}
          </p>
          <p className="mt-muted max-w-xs text-lg">Hecho para emprendimientos y tiendas de barrio.</p>
          <ButtonLink href="/tiendas" variant="sun">
            Visitar las tiendas <ArrowRight aria-hidden="true" className="size-5" />
          </ButtonLink>
        </div>
        <div className="grid gap-x-6 gap-y-10 min-[380px]:grid-cols-2 sm:grid-cols-3">
          {LINKS.map(({ title, icon: Icon, tile, items }) => (
            <nav key={title} aria-label={title}>
              <p className="mb-3 flex items-center gap-3 font-display text-xl font-black">
                <span className={`mt-icon-tile ${tile}`} aria-hidden="true">
                  <Icon className="size-5" />
                </span>
                {title}
              </p>
              <ul>
                {items.map(([href, label]) => (
                  <li key={href}>
                    <Link href={href} className="mt-pie__link">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4">
        <TileWordmark />
      </div>
      <p className="mt-muted mx-auto max-w-6xl px-4 py-6 text-sm">
        Proyecto de portafolio de{" "}
        <a
          href={AUTHOR_LINKEDIN}
          className="font-bold text-white underline underline-offset-4"
          rel="noopener"
          target="_blank"
        >
          {AUTHOR_NAME}
          <span className="sr-only"> (LinkedIn, abre en otra pestaña)</span>
        </a>
      </p>
    </footer>
  );
}
