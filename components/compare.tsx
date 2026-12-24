import { ArrowRight, MessageCircle } from "lucide-react";
import { TileBand } from "./street";

/**
 * "De seis mensajes a uno": el mismo pedido por chat y con catálogo, sobre el mostrador de la tienda.
 * La conversación es texto real y está marcada como ejemplo; los objetos del mostrador son decorativos.
 */

const CHAT: [string, "in" | "out"][] = [
  ["Hola, ¿qué tienes?", "in"],
  ["¿Cuánto vale la de chocolate?", "in"],
  ["$ 48.000, ¿para cuándo?", "out"],
  ["¿Y tienes cupcakes?", "in"],
  ["Sí, la caja de 6 a $ 36.000", "out"],
  ["Listo, 2 tortas… no, espera", "in"],
];

const T = { fontFamily: "var(--font-display)", fontWeight: 900 } as const;

/** Cuaderno con la cuenta hecha a mano y tachada. */
function Cuaderno() {
  return (
    <svg viewBox="0 0 170 190" aria-hidden="true" focusable="false" className="mt-objeto right-0 w-32 rotate-3 sm:w-40">
      <rect x="8" y="6" width="156" height="182" rx="8" fill="#0b1638" opacity="0.18" />
      <rect x="4" y="2" width="156" height="182" rx="8" fill="#c2185b" />
      <rect x="18" y="8" width="136" height="170" rx="4" fill="#fffdf6" />
      <path d="M18 44h136M18 70h136M18 96h136M18 122h136M18 148h136" stroke="#cfe0fa" strokeWidth="2" />
      <path d="M42 8v170" stroke="#f3a9c2" strokeWidth="2" />
      {[24, 50, 76, 102, 128, 154].map((y) => (
        <path key={y} d={`M8 ${y}h18`} stroke="#d5d8dd" strokeWidth="5" strokeLinecap="round" />
      ))}
      <g fontSize="20" fill="#26407c" style={T}>
        <text x="52" y="40">
          2 x 48
        </text>
        <text x="52" y="66">
          + 36
        </text>
        <text x="52" y="93" fill="#8f98a3">
          122.000
        </text>
        <text x="52" y="119" fill="#8f98a3">
          130.000
        </text>
        <text x="52" y="146">
          132.000?
        </text>
      </g>
      <path
        d="M48 88q30-10 82-2M48 84q40 8 84 0M48 114q34-10 84-2M50 109q38 10 80 2"
        fill="none"
        stroke="#c2185b"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function Calculadora() {
  const keys = Array.from({ length: 12 }, (_, i) => i);
  return (
    <svg viewBox="0 0 100 140" aria-hidden="true" focusable="false" className="mt-objeto left-0 w-20 -rotate-6 sm:w-24">
      <rect x="4" y="4" width="92" height="134" rx="12" fill="#3b424d" />
      <rect x="14" y="14" width="72" height="30" rx="5" fill="#bfe3cd" />
      <text x="80" y="37" textAnchor="end" fontSize="20" fill="#14301f" style={T}>
        122
      </text>
      {keys.map((i) => (
        <rect
          key={i}
          x={14 + (i % 3) * 25}
          y={54 + Math.floor(i / 3) * 20}
          width="21"
          height="15"
          rx="4"
          fill={i === 11 ? "#f2b705" : i % 3 === 2 ? "#ef7350" : "#eef0f3"}
        />
      ))}
    </svg>
  );
}

/** Recibo con el pedido ya sumado y su sello. */
function Recibo() {
  return (
    <svg viewBox="0 0 170 220" aria-hidden="true" focusable="false" className="mt-objeto right-0 w-32 rotate-2 sm:w-40">
      <path
        d="M12 6h146v204l-12-9-12 9-12-9-13 9-12-9-12 9-12-9-12 9-12-9-13 9-12-9-12 9z"
        fill="#0b1638"
        opacity="0.16"
      />
      <path d="M8 2h146v204l-12-9-12 9-12-9-13 9-12-9-12 9-12-9-12 9-12-9-13 9-12-9-12 9z" fill="#ffffff" />
      <text x="81" y="32" textAnchor="middle" fontSize="19" fill="#1a1d21" style={T}>
        #7K3M9Q
      </text>
      <path d="M22 44h118M22 104h118" stroke="#8f98a3" strokeWidth="2" strokeDasharray="5 5" />
      <g fontSize="14" fontWeight="700" fill="#5c636b" fontFamily="var(--font-body)">
        <text x="22" y="68">
          2 tortas
        </text>
        <text x="140" y="68" textAnchor="end">
          96.000
        </text>
        <text x="22" y="92">
          1 caja
        </text>
        <text x="140" y="92" textAnchor="end">
          36.000
        </text>
      </g>
      <text x="81" y="133" textAnchor="middle" fontSize="25" fill="#1a1d21" style={T}>
        $ 132.000
      </text>
      <g transform="rotate(-9 81 166)">
        <rect x="22" y="149" width="118" height="32" rx="7" fill="none" stroke="#1a7f37" strokeWidth="3.5" />
        <text x="81" y="171" textAnchor="middle" fontSize="17" fill="#1a7f37" style={T}>
          Confirmado
        </text>
      </g>
    </svg>
  );
}

/** Caja de torta con moño, lista para entregar. */
function Caja() {
  return (
    <svg viewBox="0 0 150 130" aria-hidden="true" focusable="false" className="mt-objeto left-0 w-24 sm:w-36">
      <rect x="10" y="50" width="130" height="78" rx="5" fill="#f59bbd" />
      <rect x="10" y="108" width="130" height="20" rx="5" fill="#0b1638" opacity="0.1" />
      <rect x="3" y="38" width="144" height="24" rx="5" fill="#f9bcd3" />
      <path d="M65 38h20v90H65z" fill="#c2185b" />
      <path d="M75 38C40 40 34 8 52 8c14 0 22 16 23 30 1-14 9-30 23-30 18 0 12 32-23 30z" fill="#c2185b" />
      <circle cx="75" cy="36" r="8" fill="#8f0f41" />
      <rect x="92" y="76" width="38" height="24" rx="5" fill="#fff" />
      <path d="M99 85h24M99 92h15" stroke="#c2185b" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function Lado({
  titulo,
  texto,
  cuenta,
  bueno = false,
  objetos,
  children,
}: {
  titulo: string;
  texto: string;
  cuenta: string;
  bueno?: boolean;
  objetos: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <figure className={`mt-lado ${bueno ? "mt-lado--bueno" : ""}`}>
      <figcaption className="mt-cartel">
        <span className="font-display text-2xl font-black leading-tight">{titulo}</span>
        <span>{texto}</span>
      </figcaption>
      <div className="mt-escena">
        <div className="mt-celular">
          <p className="mt-celular__barra">
            <span className="mt-celular__foto" aria-hidden="true">
              C
            </span>
            <span className="flex-1">Cliente</span>
            <span className="mt-celular__cuenta">
              <MessageCircle aria-hidden="true" className="size-4" /> {cuenta}
            </span>
          </p>
          {children}
        </div>
        {objetos}
      </div>
      <div className="mt-tabla md:hidden" aria-hidden="true" />
    </figure>
  );
}

export function Compare({ titleClass }: { titleClass: string }) {
  return (
    <section aria-labelledby="comparar-titulo" className="mt-interior">
      <svg aria-hidden="true" focusable="false" className="block h-14 w-full">
        <defs>
          <pattern id="banderines" width="200" height="56" patternUnits="userSpaceOnUse">
            <path d="M0 6q100 30 200 0" fill="none" stroke="#7a431a" strokeWidth="2" />
            <path d="M12 9l26 6-15 24z" fill="#1959d1" />
            <path d="M50 17l26 3-14 24z" fill="#c2185b" />
            <path d="M88 21h26l-13 25z" fill="#1f9f83" />
            <path d="M125 20l26-3-12 26z" fill="#ef7350" />
            <path d="M163 15l26-6-11 28z" fill="#ffffff" />
          </pattern>
        </defs>
        <rect width="100%" height="56" fill="url(#banderines)" />
      </svg>
      <div className="mx-auto max-w-6xl px-4 pt-8 sm:pt-12">
        <div className="mb-10 grid justify-items-center gap-3 text-center sm:mb-12">
          <h2 id="comparar-titulo" className={titleClass}>
            De seis mensajes a uno
          </h2>
          <p className="max-w-xl text-lg">
            El mismo pedido de dos tortas y unos cupcakes, contado de dos formas. Conversación de ejemplo.
          </p>
        </div>
        <div className="mt-comparar">
          <Lado
            titulo="Vender solo por chat"
            texto="Respondes lo mismo muchas veces y armas la cuenta a mano."
            cuenta="6 mensajes"
            objetos={
              <>
                <Calculadora />
                <Cuaderno />
              </>
            }
          >
            <ul className="mt-chat">
              {CHAT.map(([text, side]) => (
                <li key={text} className={`mt-bubble mt-bubble--${side}`}>
                  <span className="sr-only">{side === "in" ? "Cliente: " : "Tú: "}</span>
                  {text}
                </li>
              ))}
            </ul>
          </Lado>
          <span aria-hidden="true" className="mt-flecha">
            <ArrowRight strokeWidth={3} className="size-8 max-md:rotate-90" />
          </span>
          <Lado
            bueno
            titulo="Con tu catálogo"
            texto="Llega completo. Confirmas en tu panel y el stock se descuenta."
            cuenta="1 mensaje"
            objetos={
              <>
                <Caja />
                <Recibo />
              </>
            }
          >
            <div className="mt-chat">
              <div className="mt-bubble mt-bubble--in mt-bubble--order p-4">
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
                  <strong>Total: $&nbsp;132.000</strong>
                </p>
                <p>
                  <strong>Entrega:</strong> Domicilio
                </p>
              </div>
              <p className="mt-bubble mt-bubble--out">
                <span className="sr-only">Tú: </span>¡Confirmado! 🙌
              </p>
            </div>
          </Lado>
        </div>
      </div>
      <div className="mt-tabla max-md:hidden" aria-hidden="true" />
      <TileBand id="baldosa-mostrador" />
    </section>
  );
}
