import Link from "next/link";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  FileSpreadsheet,
  MapPin,
  QrCode,
  Search,
  TicketPercent,
} from "lucide-react";
import { Awning } from "@/components/decor";
import {
  MiniShop,
  SceneConnect,
  SceneCreate,
  SceneOrders,
  SceneReceive,
  SceneSales,
  SceneShare,
  SceneStock,
  SceneVariants,
} from "@/components/home-scenes";
import { PageShell } from "@/components/page-shell";
import { StoreCard } from "@/components/store/store-card";
import { CounterCat, StreetAgain, StreetDay, TileBand } from "@/components/street";
import { Button, ButtonLink } from "@/components/ui/button";
import { getActiveStores, getCategories } from "@/lib/public-store";
import { LIMITS } from "@/lib/site";

const CHECKS = ["Gratis para empezar", "Sin comisiones", "Tus clientes no se registran"];

/** Cada paso es un local de la cuadra con su escena. Son decorativas; el texto dice lo mismo. */
const STEPS = [
  {
    title: "Crea tu tienda",
    text: "Sube tus productos con foto y precio, o tráelos de Shopify, WooCommerce o Excel.",
    tile: "mt-tile-3",
    tone: "q",
    scene: <SceneCreate />,
  },
  {
    title: "Comparte tu link",
    text: "Ponlo en Instagram y en tus estados, o imprime el código QR para el mostrador.",
    tile: "mt-tile-2",
    tone: undefined,
    scene: <SceneShare />,
  },
  {
    title: "Recibe el pedido armado",
    text: "Te llega a WhatsApp con productos, cantidades y total. Tú confirmas y acuerdas el pago.",
    tile: "mt-tile-6",
    tone: "b",
    scene: <SceneReceive />,
  },
] as const;

const EXTRAS = [
  { text: "Cupones de descuento", icon: TicketPercent },
  { text: "Horario de atención", icon: Clock },
  { text: "Domicilio por zonas", icon: MapPin },
  { text: "Código QR para imprimir", icon: QrCode },
  { text: "Ventas a Excel", icon: FileSpreadsheet },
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
    <div className="grid gap-x-12 gap-y-12 md:grid-cols-2">
      <figure className="grid grid-rows-[auto_1fr] gap-6">
        <figcaption className="grid gap-1">
          <span className="font-display text-2xl font-black">Vender solo por chat</span>
          <span>Respondes lo mismo muchas veces y armas la cuenta a mano.</span>
        </figcaption>
        <div className="mt-celular">
          <p className="mt-celular__barra">Cliente</p>
          <ul className="mt-chat">
            {chat.map(([text, side]) => (
              <li key={text} className={`mt-bubble mt-bubble--${side}`}>
                <span className="sr-only">{side === "in" ? "Cliente: " : "Tú: "}</span>
                {text}
              </li>
            ))}
          </ul>
        </div>
      </figure>
      <figure className="grid grid-rows-[auto_1fr] gap-6">
        <figcaption className="grid gap-1">
          <span className="font-display text-2xl font-black">Con tu catálogo</span>
          <span>Un mensaje completo. Confirmas en tu panel y el stock se descuenta.</span>
        </figcaption>
        <div className="mt-celular mt-celular--catalogo">
          <p className="mt-celular__barra">Cliente</p>
          <div className="mt-chat">
            <div className="mt-bubble mt-bubble--in mt-bubble--order p-4 sm:text-lg">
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
        </div>
      </figure>
    </div>
  );
}

/** Pieza del mosaico: título, una frase y su escena. */
function Tile({
  title,
  text,
  className,
  children,
}: {
  title: string;
  text: string;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <li className={`mt-pieza ${className}`}>
      <div className="grid content-start gap-1.5">
        <h3 className="font-display text-2xl font-black leading-tight">{title}</h3>
        <p className="max-w-md">{text}</p>
      </div>
      <div className="self-end">{children}</div>
    </li>
  );
}

const H2 = "ja-display text-[2.1rem] !leading-[1.05] sm:text-5xl";

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const category = String((await searchParams).categoria ?? "") || undefined;
  const [stores, categories] = await Promise.all([getActiveStores({ category, limit: 6 }), getCategories()]);
  const demo = stores[0]?.slug;

  return (
    <PageShell>
      <section className="mt-calle" aria-labelledby="hero-titulo">
        <Awning />
        <div className="relative z-[1] mx-auto grid max-w-5xl justify-items-center gap-4 px-4 pt-7 text-center sm:gap-5 sm:pt-8">
          <h1 id="hero-titulo" className="ja-display text-[clamp(2.6rem,4.4vw+1rem,5rem)] !leading-[0.98]">
            Crea tu catálogo y recibe pedidos por WhatsApp
          </h1>
          <p className="max-w-2xl text-lg sm:text-xl">
            Sube tus productos con una foto, comparte tu link y recibe el pedido armado: productos, cantidades y total.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <ButtonLink href="/registro" size="lg" variant="sun">
              Crear mi tienda gratis <ArrowRight aria-hidden="true" className="size-5" />
            </ButtonLink>
            <ButtonLink href={demo ? `/${demo}` : "/tiendas"} size="lg" variant="wall">
              Ver una tienda
            </ButtonLink>
          </div>
          <ul className="flex flex-wrap justify-center gap-x-5 gap-y-1.5">
            {CHECKS.map((c) => (
              <li key={c} className="flex items-center gap-1.5">
                <Check aria-hidden="true" className="size-5 text-[var(--mt-sun)]" />
                {c}
              </li>
            ))}
          </ul>
        </div>
        <StreetDay />
      </section>
      <TileBand id="baldosa-portada" />

      <section
        id="como-funciona"
        aria-labelledby="como-titulo"
        className="mx-auto max-w-6xl scroll-mt-4 px-4 py-16 sm:py-24"
      >
        <h2 id="como-titulo" className={`${H2} mb-10 max-w-3xl sm:mb-14`}>
          De tus productos al pedido, en tres pasos
        </h2>
        <ol className="mt-route">
          {STEPS.map(({ title, text, tile, tone, scene }, i) => (
            <li key={title}>
              <MiniShop tone={tone} tile={tile}>
                {scene}
              </MiniShop>
              <div className="grid grid-cols-[auto_1fr] gap-x-4">
                <span aria-hidden="true" className="mt-placa">
                  {i + 1}
                </span>
                <div className="grid gap-1.5">
                  <h3 className="font-display text-2xl font-black leading-tight">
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
        <div className="mx-auto grid max-w-6xl gap-10 overflow-hidden px-4 pt-16 sm:pt-24">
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

      <section aria-labelledby="incluye-titulo" className="bg-surface">
        <TileBand id="baldosa-incluye" />
        <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
          <h2 id="incluye-titulo" className={`${H2} mb-10 max-w-3xl sm:mb-14`}>
            Más que un catálogo: el orden de tu negocio
          </h2>
          <ul className="grid gap-4 md:grid-cols-6 md:gap-5">
            <Tile
              title="Pedidos con código y estado"
              text="El código que llega por WhatsApp es el mismo de tu panel: así sabes qué falta confirmar, cobrar o enviar."
              className="mt-wall md:col-span-6 lg:col-span-4"
            >
              <SceneOrders />
            </Tile>
            <Tile
              title="Stock que se descuenta solo"
              text="Al confirmar baja el inventario. Si cancelas, vuelve."
              className="mt-tile-4 md:col-span-3 lg:col-span-2"
            >
              <SceneStock />
            </Tile>
            <Tile
              title="Tallas y colores"
              text="Cada combinación con sus unidades y, si quieres, su precio."
              className="mt-tile-1 md:col-span-3 lg:col-span-2"
            >
              <SceneVariants />
            </Tile>
            <Tile
              title="Visitas y ventas claras"
              text="Qué miran más, qué piden más y cuánto vendiste este mes."
              className="mt-night md:col-span-3 lg:col-span-2"
            >
              <SceneSales />
            </Tile>
            <Tile
              title="Conectada con lo que ya usas"
              text="Un catálogo que leen Instagram y Google, y avisos automáticos a otras herramientas."
              className="mt-tile-3 md:col-span-3 lg:col-span-2"
            >
              <SceneConnect />
            </Tile>
          </ul>
          <h3 className="mb-3 mt-10 font-display text-xl font-black">También incluye</h3>
          <ul className="flex flex-wrap gap-2.5">
            {EXTRAS.map(({ text, icon: Icon }) => (
              <li key={text} className="mt-extra">
                <Icon aria-hidden="true" className="size-5 text-ink-b" /> {text}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="preguntas" aria-labelledby="preguntas-titulo">
        <div className="mx-auto grid max-w-6xl scroll-mt-4 gap-8 px-4 py-16 sm:py-24 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
          <div className="grid content-start gap-8">
            <h2 id="preguntas-titulo" className={H2}>
              Preguntas frecuentes
            </h2>
            <CounterCat className="w-full max-w-72 lg:max-w-sm" />
          </div>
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

      <section aria-labelledby="cierre-titulo" className="mt-calle mt-calle--noche">
        <div className="relative z-[1] mx-auto grid max-w-4xl justify-items-center gap-5 px-4 pt-16 text-center sm:pt-24">
          <h2 id="cierre-titulo" className="ja-display text-[clamp(2.3rem,4vw+1rem,4.25rem)] !leading-none">
            Tú bajas la reja, tu catálogo sigue abierto
          </h2>
          <p className="max-w-xl text-lg sm:text-xl">
            Tus clientes arman el pedido a cualquier hora y lo encuentras listo en tu WhatsApp.
          </p>
          <ButtonLink href="/registro" size="lg" variant="sun">
            Crear mi tienda gratis <ArrowRight aria-hidden="true" className="size-5" />
          </ButtonLink>
        </div>
        <StreetAgain />
      </section>
    </PageShell>
  );
}
