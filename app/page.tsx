import Link from "next/link";
import {
  ArrowRight,
  ChartNoAxesColumn,
  Check,
  ChevronDown,
  Copy,
  MessageCircle,
  PackageCheck,
  Plug,
  Search,
  Shirt,
} from "lucide-react";
import { Awning } from "@/components/decor";
import { CakeIllustration, ShopWindow } from "@/components/illustrations";
import { PageShell } from "@/components/page-shell";
import { StoreCard } from "@/components/store/store-card";
import { Button, ButtonLink } from "@/components/ui/button";
import { getActiveStores, getCategories } from "@/lib/public-store";
import { LIMITS } from "@/lib/site";

const CHECKS = ["Gratis para empezar", "Sin comisiones", "Tus clientes no se registran"];

/** Cada paso con su escena: lo que se ve en ese momento. Son decorativas; el texto dice lo mismo. */
const STEPS = [
  {
    title: "Crea tu tienda",
    text: "Sube tus productos con foto y precio, o tráelos de Shopify, WooCommerce o Excel.",
    tile: "mt-tile-1",
    scene: (
      <div className="mt-paper grid w-full max-w-52 gap-2 p-2.5">
        <div className="grid h-24 place-items-center rounded-lg bg-[#f9d6e2]">
          <CakeIllustration className="h-20 w-auto" />
        </div>
        <p className="px-1 text-sm font-bold leading-tight">Torta de chocolate</p>
        <p className="flex items-center justify-between px-1">
          <span className="mt-price text-base">$ 48.000</span>
          <span className="rounded-md bg-[#1959d1] px-2.5 py-1 text-xs font-bold text-[#fff]">Publicar</span>
        </p>
      </div>
    ),
  },
  {
    title: "Comparte tu link",
    text: "Ponlo en tu perfil de Instagram, en tus estados o en el mensaje de bienvenida.",
    tile: "mt-tile-3",
    scene: (
      <div className="grid w-full max-w-64 gap-3">
        <p className="mt-paper flex items-center justify-between gap-2 p-2 pl-4 text-sm font-bold">
          <span className="truncate">tu-link/reposteria</span>
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#f2b705]">
            <Copy className="size-4" />
          </span>
        </p>
        <p className="mt-paper w-fit justify-self-end rounded-br-sm px-4 py-2.5 text-sm">
          Mira mi catálogo <span className="font-bold text-[#1959d1] underline">reposteria</span>
        </p>
      </div>
    ),
  },
  {
    title: "Recibe el pedido armado",
    text: "Te llega a WhatsApp con productos, cantidades y total. Tú confirmas y acuerdas el pago.",
    tile: "mt-tile-6",
    scene: (
      <div className="mt-paper grid w-full max-w-60 gap-1 rounded-bl-sm p-4 text-sm">
        <p className="font-bold">Pedido #7K3M9Q</p>
        <p>2 x Torta de chocolate</p>
        <p>1 x Cupcakes x 6</p>
        <p className="mt-1 flex items-center justify-between border-t border-[#d5d8dd] pt-2">
          <span className="mt-price text-base">$ 132.000</span>
          <MessageCircle className="size-5 text-[#1a7f37]" />
        </p>
      </div>
    ),
  },
];

const ORDER_STEPS = ["Nuevo", "Confirmado", "Pagado", "Enviado", "Entregado"];

const FEATURES = [
  {
    title: "Stock que se descuenta solo",
    text: "Al confirmar baja el inventario. Si cancelas, vuelve.",
    icon: PackageCheck,
    tile: "mt-icon-tile--good",
  },
  {
    title: "Tallas y colores",
    text: "Cada combinación con sus unidades y, si quieres, su precio.",
    icon: Shirt,
    tile: "mt-icon-tile--q",
  },
  {
    title: "Visitas y ventas claras",
    text: "Qué miran más, qué piden más y cuánto vendiste este mes.",
    icon: ChartNoAxesColumn,
    tile: "mt-icon-tile--d",
  },
  {
    title: "Conectada con lo que ya usas",
    text: "Un catálogo que leen Instagram y Google, y avisos automáticos hacia Google Sheets, n8n o Make.",
    icon: Plug,
    tile: "mt-icon-tile--b",
  },
];

const FAQ = [
  {
    q: "¿Cuánto cuesta?",
    a: `Nada: puedes publicar hasta ${LIMITS.productsPerStore} productos gratis y no cobramos comisión por tus ventas.`,
  },
  {
    q: "¿Cómo me pagan mis clientes?",
    a: "Como ya lo haces: acuerdas el pago por WhatsApp (transferencia, Nequi, efectivo). El dinero nunca pasa por nosotros.",
  },
  {
    q: "¿Mis clientes tienen que registrarse?",
    a: "No. Abren tu link, eligen y envían el pedido desde su WhatsApp. No guardamos su nombre ni su teléfono.",
  },
  {
    q: "¿Ya vendo en Shopify o WooCommerce, empiezo de cero?",
    a: "No. Exportas tus productos en un archivo CSV y lo subes. Si lo vuelves a subir, se actualizan sin duplicarse.",
  },
  {
    q: "¿Cuándo aparece mi tienda?",
    a: "La revisamos antes de publicarla. Mientras tanto puedes subir productos y verla en vista previa.",
  },
];

/** El mismo pedido, por chat y con catálogo. Texto real, marcado como ejemplo. */
function BeforeAfter() {
  const chat: [string, "in" | "out"][] = [
    ["Hola, ¿qué tienes?", "in"],
    ["¿Cuánto vale la de chocolate?", "in"],
    ["$ 48.000, ¿para cuándo?", "out"],
    ["¿Y tienes cupcakes?", "in"],
    ["Sí, la caja de 6 a $ 36.000", "out"],
    ["Listo, 2 tortas… no, espera", "in"],
  ];
  return (
    <div className="grid gap-x-12 gap-y-10 md:grid-cols-2">
      <figure className="grid content-start gap-4">
        <figcaption className="grid gap-1">
          <span className="font-display text-xl font-black">Vender solo por chat</span>
          <span>Respondes lo mismo muchas veces y armas la cuenta a mano.</span>
        </figcaption>
        <ul className="mt-chat">
          {chat.map(([text, side]) => (
            <li key={text} className={`mt-bubble mt-bubble--${side}`}>
              <span className="sr-only">{side === "in" ? "Cliente: " : "Tú: "}</span>
              {text}
            </li>
          ))}
        </ul>
      </figure>
      <figure className="grid content-start gap-4">
        <figcaption className="grid gap-1">
          <span className="font-display text-xl font-black">Con tu catálogo</span>
          <span>Un mensaje completo. Confirmas en tu panel y el stock se descuenta.</span>
        </figcaption>
        <div className="mt-chat">
          <div className="mt-bubble mt-bubble--in mt-bubble--order p-5 text-lg">
            <p>
              Hola, quiero hacer un pedido en <strong>Repostería Demo</strong> 🛍️
            </p>
            <p>
              <strong>Pedido #7K3M9Q:</strong>
            </p>
            <ul>
              <li>• 2 x Torta de chocolate — $&nbsp;96.000</li>
              <li>• 1 x Cupcakes x 6 — $&nbsp;36.000</li>
            </ul>
            <p>
              <strong>Total: $ 132.000</strong>
            </p>
            <p>
              <strong>Entrega:</strong> Domicilio
            </p>
          </div>
          <p className="mt-bubble mt-bubble--out">
            <span className="sr-only">Tú: </span>¡Confirmado! 🙌
          </p>
        </div>
      </figure>
    </div>
  );
}

/** La vitrina de la portada con un pedido que entra. Todo es de ejemplo y lo dice. */
function HeroPreview() {
  return (
    <div
      role="img"
      aria-label="Ilustración: la vitrina de una tienda con productos y precios, y un pedido nuevo que llega por WhatsApp. Datos de ejemplo."
      className="relative mx-auto w-full max-w-xl"
    >
      <ShopWindow className="w-full" />
      <div className="mt-paper absolute -bottom-6 left-0 w-56 rounded-2xl rounded-bl-sm p-4 sm:-bottom-8 sm:-left-8">
        <p className="flex items-center justify-between gap-2 text-sm">
          <span className="flex items-center gap-2 font-bold">
            <span className="grid size-7 place-items-center rounded-full bg-[#1a7f37] text-[#fff]">
              <MessageCircle className="size-4" />
            </span>
            Pedido nuevo
          </span>
          <span className="text-xs text-[#5c636b]">Ejemplo</span>
        </p>
        <p className="mt-2 text-sm">2 x Torta de chocolate</p>
        <p className="text-sm">1 x Cupcakes x 6</p>
        <p className="mt-price mt-2 text-xl">$ 132.000</p>
      </div>
    </div>
  );
}

const H2 = "ja-display text-3xl sm:text-[2.75rem]";

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const category = String((await searchParams).categoria ?? "") || undefined;
  const [stores, categories] = await Promise.all([getActiveStores({ category, limit: 6 }), getCategories()]);
  const demo = stores[0]?.slug;

  return (
    <PageShell>
      <section className="mt-wall" aria-labelledby="hero-titulo">
        <Awning />
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-14 pt-8 sm:pb-20 sm:pt-12 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
          <div className="grid gap-6">
            <h1 id="hero-titulo" className="ja-display text-[clamp(2.5rem,4.6vw+1rem,4.25rem)] !leading-[1.02]">
              Crea tu catálogo y recibe pedidos por WhatsApp
            </h1>
            <p className="mt-muted max-w-lg text-lg sm:text-xl">
              Sube tus productos con una foto, comparte tu link y recibe el pedido armado: productos, cantidades y
              total.
            </p>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/registro" size="lg" variant="sun">
                Crear mi tienda gratis <ArrowRight aria-hidden="true" className="size-5" />
              </ButtonLink>
              <ButtonLink href={demo ? `/${demo}` : "/tiendas"} size="lg" variant="wall">
                Ver una tienda
              </ButtonLink>
            </div>
            <ul className="flex flex-wrap gap-x-5 gap-y-2">
              {CHECKS.map((c) => (
                <li key={c} className="mt-muted flex items-center gap-1.5">
                  <Check aria-hidden="true" className="size-5 text-[var(--mt-sun)]" />
                  {c}
                </li>
              ))}
            </ul>
          </div>
          <HeroPreview />
        </div>
      </section>

      <section
        id="como-funciona"
        aria-labelledby="como-titulo"
        className="mx-auto max-w-6xl scroll-mt-4 px-4 py-16 sm:py-24"
      >
        <h2 id="como-titulo" className={`${H2} mb-10 max-w-2xl`}>
          De tus productos al pedido, en tres pasos
        </h2>
        <ol className="mt-route">
          {STEPS.map(({ title, text, tile, scene }, i) => (
            <li key={title}>
              <div className={`mt-route__scene ${tile}`} aria-hidden="true">
                {scene}
              </div>
              <div className="grid grid-cols-[auto_1fr] gap-x-3">
                <span aria-hidden="true" className="font-display text-3xl font-black leading-none text-ink-b">
                  {i + 1}
                </span>
                <div className="grid gap-1.5">
                  <h3 className="font-display text-xl font-black">
                    <span className="sr-only">Paso {i + 1}: </span>
                    {title}
                  </h3>
                  <p className="max-w-sm text-fg-muted">{text}</p>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="comparar-titulo" className="bg-[var(--mt-sun-soft)] text-[var(--mt-on-sun-soft)]">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:py-20">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="comparar-titulo" className={H2}>
              De seis mensajes a uno
            </h2>
            <span className="text-sm">Conversación de ejemplo</span>
          </div>
          <BeforeAfter />
        </div>
      </section>

      <section
        id="tiendas"
        aria-labelledby="tiendas-titulo"
        className="mx-auto max-w-6xl scroll-mt-4 px-4 py-16 sm:py-24"
      >
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <h2 id="tiendas-titulo" className={H2}>
            Tiendas activas
          </h2>
          <form action="/tiendas" role="search" className="flex w-full gap-2 sm:w-96">
            <label htmlFor="buscar-tienda" className="sr-only">
              Buscar tiendas por nombre o ciudad
            </label>
            <input
              id="buscar-tienda"
              name="q"
              type="search"
              maxLength={40}
              placeholder="Nombre o ciudad"
              className="field-input min-w-0"
            />
            <Button type="submit" variant="dark">
              <Search aria-hidden="true" className="size-5" /> Buscar
            </Button>
          </form>
        </div>
        <nav aria-label="Filtrar por categoría" className="mb-8">
          <ul className="mt-scroll-row">
            <li>
              <Link href="/#tiendas" aria-current={!category ? "true" : undefined} className="mt-filter">
                Todas
              </Link>
            </li>
            {categories.map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/?categoria=${c.slug}#tiendas`}
                  aria-current={category === c.slug ? "true" : undefined}
                  className="mt-filter"
                >
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {stores.length === 0 ? (
          <div className="mt-card grid gap-1">
            <p className="font-bold">
              {category ? "Todavía no hay tiendas en esta categoría." : "Todavía no hay tiendas publicadas."}
            </p>
            <p className="text-fg-muted">¿Vendes por WhatsApp? La tuya puede ser la primera.</p>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-3">
            {stores.map((s, i) => (
              <StoreCard key={s.slug} store={s} index={i} />
            ))}
          </ul>
        )}
        <p className="mt-10">
          <ButtonLink href="/tiendas" variant="secondary">
            Ver todas las tiendas <ArrowRight aria-hidden="true" className="size-5" />
          </ButtonLink>
        </p>
      </section>

      <section aria-labelledby="incluye-titulo" className="border-t border-border">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
          <h2 id="incluye-titulo" className={`${H2} mb-10 max-w-2xl`}>
            Más que un catálogo: el orden de tu negocio
          </h2>
          <div className="mt-wall grid gap-8 rounded-[var(--radius-2xl)] p-6 sm:p-10 lg:grid-cols-[1fr_1.4fr] lg:items-center">
            <div className="grid gap-2">
              <h3 className="font-display text-2xl font-black">Pedidos con código y estado</h3>
              <p className="mt-muted">
                Cada pedido trae un código que también ves en tu panel: nuevo, confirmado, pagado, enviado y entregado.
              </p>
            </div>
            <div aria-hidden="true" className="mt-paper grid gap-5 p-5 sm:p-6">
              <p className="flex items-baseline justify-between gap-3">
                <span className="font-display text-2xl font-black">#7K3M9Q</span>
                <span className="mt-price">$ 132.000</span>
              </p>
              <div className="grid grid-cols-5 gap-1.5">
                {ORDER_STEPS.map((s, i) => (
                  <span key={s} className="grid gap-2 text-[0.7rem] font-bold leading-none sm:text-sm">
                    <span className={`h-2 rounded-full ${i < 3 ? "bg-[#1959d1]" : "bg-[#e9ebef]"}`} />
                    <span className={i === 2 ? "text-[#1959d1]" : `max-sm:hidden ${i > 2 ? "text-[#5c636b]" : ""}`}>
                      {s}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </div>
          <ul className="mt-10 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(({ title, text, icon: Icon, tile }) => (
              <li key={title} className="flex gap-4 sm:grid sm:content-start sm:gap-3">
                <span className={`mt-icon-tile ${tile}`} aria-hidden="true">
                  <Icon className="size-5" />
                </span>
                <div className="grid gap-1">
                  <h3 className="font-display text-lg font-black leading-snug">{title}</h3>
                  <p className="text-fg-muted">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="preguntas" aria-labelledby="preguntas-titulo" className="border-t border-border">
        <div className="mx-auto grid max-w-6xl scroll-mt-4 gap-6 px-4 py-16 sm:py-24 lg:grid-cols-[1fr_2fr]">
          <h2 id="preguntas-titulo" className={H2}>
            Preguntas frecuentes
          </h2>
          <div className="border-t border-border">
            {FAQ.map(({ q, a }) => (
              <details key={q} className="group border-b border-border">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-3 py-3 text-lg font-bold hover:text-ink-b [&::-webkit-details-marker]:hidden">
                  {q}
                  <ChevronDown
                    aria-hidden="true"
                    className="size-5 shrink-0 transition-transform group-open:rotate-180"
                  />
                </summary>
                <p className="max-w-2xl pb-6 text-fg-muted">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="cierre-titulo" className="bg-[var(--mt-sun)] text-[var(--mt-on-sun)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-4 py-14 sm:py-16">
          <div className="grid gap-2">
            <h2 id="cierre-titulo" className={H2}>
              Abre tu tienda en minutos
            </h2>
            <p className="text-lg">Gratis, sin comisiones y sin instalar nada.</p>
          </div>
          <Link
            href="/registro"
            className="ja-btn ja-btn--lg bg-[#1a1d21] text-[#fff] outline-offset-4 hover:bg-[#33383f] focus-visible:outline-[#1a1d21]"
          >
            Crear mi tienda gratis <ArrowRight aria-hidden="true" className="size-5" />
          </Link>
        </div>
      </section>
    </PageShell>
  );
}
