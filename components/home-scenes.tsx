import { Camera, Copy, MessageCircle, QrCode } from "lucide-react";
import { Awning } from "./decor";
import { BrandMark } from "./site-header";
import { CakeIllustration, CupcakesIllustration } from "./illustrations";

/**
 * Escenas decorativas de la portada (siempre dentro de aria-hidden): el texto de al lado dice lo mismo.
 */

/** Marco de celular. Lo de adentro es siempre claro, como una pantalla. */
export function Phone({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`mt-phone ${className}`}>
      <div className="mt-phone__screen">{children}</div>
    </div>
  );
}

/** Un local pequeño: toldo, vidrio y andén, con la escena adentro. */
export function MiniShop({ tone, tile, children }: { tone?: "b" | "q"; tile: string; children: React.ReactNode }) {
  return (
    <div className="mt-local" aria-hidden="true">
      <Awning tone={tone} className="[--w:26px]" />
      <div className={`mt-local__vidrio ${tile}`}>{children}</div>
      <div className="mt-local__piso" />
    </div>
  );
}

export function SceneCreate() {
  return (
    <Phone className="self-end">
      <p className="px-3 pt-3 text-xs font-bold">Nuevo producto</p>
      <div className="relative mx-3 mt-2 grid h-28 place-items-center rounded-xl bg-[#f9d6e2]">
        <CakeIllustration className="h-24 w-auto" />
        <span className="absolute bottom-2 right-2 grid size-8 place-items-center rounded-full bg-[#1a1d21] text-white">
          <Camera className="size-4" />
        </span>
      </div>
      <div className="grid gap-2 p-3">
        <p className="rounded-lg border border-[#d5d8dd] px-2.5 py-1.5 text-xs font-bold">Torta de chocolate</p>
        <p className="mt-price rounded-lg border border-[#d5d8dd] px-2.5 py-1 text-sm">$ 48.000</p>
        <p className="rounded-lg bg-[#1959d1] py-2 text-center text-xs font-bold text-white">Publicar</p>
      </div>
    </Phone>
  );
}

export function SceneShare() {
  return (
    <div className="relative grid h-full w-full place-items-center">
      {/* habladores del mostrador */}
      <div className="mt-paper mb-10 grid w-44 -rotate-3 justify-items-center gap-2 border-t-8 border-[#c2185b] p-4 text-center">
        <p className="font-display text-base font-black leading-tight">Mira el catálogo aquí</p>
        <QrCode className="size-28" strokeWidth={1.5} />
        <p className="text-xs">tu-link/reposteria</p>
      </div>
      <p className="mt-paper absolute bottom-4 right-0 flex rotate-2 items-center gap-2 py-1.5 pl-3 pr-1.5 text-sm font-bold">
        Copiar link
        <span className="grid size-8 place-items-center rounded-lg bg-[#f2b705]">
          <Copy className="size-4" />
        </span>
      </p>
    </div>
  );
}

export function SceneReceive() {
  return (
    <Phone className="h-full self-end">
      <p className="flex items-center gap-2 bg-[#146c2e] px-3 py-2.5 text-xs font-bold text-white">
        <MessageCircle className="size-4" /> Pedido por WhatsApp
      </p>
      <div className="grid content-start gap-2 bg-[#efe9df] p-3 pb-24 text-xs">
        <div className="grid gap-1 rounded-xl rounded-tl-sm bg-white p-3">
          <p className="font-bold">Pedido #7K3M9Q</p>
          <p>2 x Torta de chocolate</p>
          <p>1 x Cupcakes x 6</p>
          <p className="mt-price mt-1 border-t border-[#d5d8dd] pt-1.5 text-base">$ 132.000</p>
        </div>
        <p className="w-fit justify-self-end rounded-xl rounded-br-sm bg-[#dcf3e6] px-3 py-2 font-bold text-[#0f5132]">
          ¡Confirmado!
        </p>
      </div>
    </Phone>
  );
}

const TEE = "M-22 20q22 14 44 0l30 14-10 24-14-5v50h-56V53l-14 5-10-24z";

/** Camisetas en un perchero: cada color con sus tallas. */
export function SceneVariants() {
  const tees = [
    ["#1959d1", "S"],
    ["#f2b705", "M"],
    ["#c2185b", "L"],
    ["#1f9f83", "XL"],
  ];
  return (
    <svg viewBox="0 0 400 170" aria-hidden="true" focusable="false" className="w-full">
      <path d="M6 16h388" stroke="#7a431a" strokeWidth="8" strokeLinecap="round" />
      {tees.map(([c, t], i) => (
        <g key={t} transform={`translate(${56 + i * 96} 24)${i % 2 ? " rotate(2)" : " rotate(-2)"}`}>
          <path d="M0 0c0-14 13-12 13-2 0 7-13 5-13 13L-34 26h68L0 11" fill="none" stroke="#1a1d21" strokeWidth="3" />
          <path d={TEE} fill={c} />
          <path d="M8 26l14-6 30 14-10 24-14-5v50H14z" fill="#000" opacity="0.12" />
          <rect x="-17" y="112" width="34" height="26" rx="7" fill="#fff" />
          <text
            y="130"
            textAnchor="middle"
            fontSize="15"
            fontWeight="900"
            fill="#1a1d21"
            fontFamily="var(--font-display)"
          >
            {t}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** Estante con cajas: una sale y el número baja. */
export function SceneStock() {
  const box = (x: number, y: number, c: string) => (
    <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
      <rect width="66" height="50" rx="4" fill={c} />
      <path d="M26 0h14v18l-7-5-7 5z" fill="#fff" opacity="0.75" />
      <path d="M0 40h66v6a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4z" fill="#000" opacity="0.1" />
    </g>
  );
  return (
    <svg viewBox="0 0 400 190" aria-hidden="true" focusable="false" className="w-full">
      <path d="M10 88h270v10H10zM10 174h270v10H10z" fill="#a85d28" />
      <path d="M22 10v180M268 10v180" stroke="#7a431a" strokeWidth="8" strokeLinecap="round" />
      {box(38, 38, "#ef7350")}
      {box(110, 38, "#2f6be6")}
      {box(182, 38, "#ef7350")}
      {box(38, 124, "#1f9f83")}
      {box(110, 124, "#f2b705")}
      <rect
        x="182"
        y="124"
        width="66"
        height="50"
        rx="4"
        fill="none"
        stroke="#1a7f37"
        strokeWidth="3"
        strokeDasharray="7 6"
      />
      <path
        d="M254 148q26 0 44-14"
        fill="none"
        stroke="#1a7f37"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray="2 9"
      />
      <g transform="rotate(8 340 110)">{box(308, 90, "#f2b705")}</g>
      <rect x="304" y="20" width="78" height="42" rx="12" fill="#fff" />
      <text
        x="343"
        y="49"
        textAnchor="middle"
        fontSize="23"
        fontWeight="900"
        fill="#1a7f37"
        fontFamily="var(--font-display)"
      >
        6 → 5
      </text>
    </svg>
  );
}

/** Ventas por mes como una cuadra que crece. */
export function SceneSales() {
  const bars = [58, 78, 70, 98, 120, 150];
  const colors = ["#7fb0ff", "#7fb0ff", "#7fb0ff", "#7fb0ff", "#7fb0ff", "#f2b705"];
  return (
    <svg viewBox="0 0 400 200" aria-hidden="true" focusable="false" className="w-full">
      {bars.map((h, i) => {
        const x = 12 + i * 64;
        const y = 188 - h;
        return (
          <g key={i}>
            <path d={`M${x - 4} ${y}l28-18 28 18z`} fill={i === 5 ? "#ffffff" : "#cddcfa"} />
            <rect x={x} y={y} width="48" height={h} fill={colors[i]} />
            {Array.from({ length: Math.floor((h - 22) / 26) }, (_, r) => (
              <path
                key={r}
                d={`M${x + 9} ${y + 12 + r * 26}h11v13h-11zM${x + 28} ${y + 12 + r * 26}h11v13h-11z`}
                fill="#0b1638"
                opacity="0.3"
              />
            ))}
          </g>
        );
      })}
      <path d="M0 190h400" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

/** La tienda en el centro y las herramientas alrededor. */
export function SceneConnect() {
  const nodes = [
    { t: "Instagram", x: 70, y: 32 },
    { t: "Google", x: 330, y: 32 },
    { t: "Google Sheets", x: 82, y: 168 },
    { t: "n8n y Make", x: 322, y: 168 },
  ];
  return (
    <div className="relative mx-auto w-full max-w-md">
      <svg viewBox="0 0 400 200" aria-hidden="true" focusable="false" className="w-full">
        {nodes.map(({ t, x, y }, i) => (
          <path
            key={t}
            d={`M200 100Q${(200 + x) / 2} ${y} ${x} ${y}`}
            fill="none"
            stroke={["#c2185b", "#1959d1", "#1a7f37", "#ef7350"][i]}
            strokeWidth="4"
            strokeDasharray="3 9"
            strokeLinecap="round"
          />
        ))}
        {nodes.map(({ t, x, y }) => (
          <g key={t}>
            <rect x={x - 68} y={y - 20} width="136" height="40" rx="20" fill="#fff" />
            <text
              x={x}
              y={y + 6}
              textAnchor="middle"
              fontSize="16"
              fontWeight="700"
              fill="#1a1d21"
              fontFamily="var(--font-body)"
            >
              {t}
            </text>
          </g>
        ))}
      </svg>
      <BrandMark className="absolute left-1/2 top-1/2 size-[18%] -translate-x-1/2 -translate-y-1/2" />
    </div>
  );
}

const STATES = ["Nuevo", "Confirmado", "Pagado", "Enviado", "Entregado"];

/** Tres pedidos apilados; el de adelante, con su recorrido. */
export function SceneOrders() {
  return (
    <div className="relative pt-10" aria-hidden="true">
      <div className="mt-paper absolute inset-x-10 top-0 h-24 bg-[#a9c4f7]" />
      <div className="mt-paper absolute inset-x-5 top-5 h-24 bg-[#dce7fd]" />
      <div className="mt-paper relative grid grid-cols-[minmax(0,1fr)] gap-5 p-4 sm:p-6">
        <div className="flex items-center gap-3">
          <span className="hidden size-14 shrink-0 place-items-center rounded-xl bg-[#d6e3fb] sm:grid">
            <CupcakesIllustration className="w-12" />
          </span>
          <p className="grid flex-1 leading-tight">
            <span className="font-display text-xl font-black sm:text-2xl">#7K3M9Q</span>
            <span className="text-sm text-[#5c636b]">3 productos</span>
          </p>
          <span className="mt-price">$ 132.000</span>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {STATES.map((s, i) => (
            <span key={s} className="grid gap-2 text-xs font-bold leading-none sm:text-sm">
              <span className={`h-2.5 rounded-full ${i < 3 ? "bg-[#1959d1]" : "bg-[#e9ebef]"}`} />
              <span className={i === 2 ? "text-[#1959d1]" : `max-sm:hidden ${i > 2 ? "text-[#5c636b]" : ""}`}>{s}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
