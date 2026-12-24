/**
 * Ilustraciones decorativas de productos de ejemplo (SVG en línea, sin peticiones).
 * Siempre aria-hidden: el texto vecino ya dice qué producto es.
 */

type ArtProps = { className?: string; x?: number; y?: number; width?: number; height?: number };

export function CakeIllustration(props: ArtProps) {
  return (
    <svg viewBox="0 0 120 90" aria-hidden="true" focusable="false" {...props}>
      {/* plato */}
      <ellipse cx="60" cy="78" rx="46" ry="8" fill="#e9b8c8" />
      <ellipse cx="60" cy="75" rx="44" ry="7" fill="#ffffff" />
      {/* torta: dos capas de chocolate con crema */}
      <rect x="28" y="36" width="64" height="38" rx="5" fill="#5a3324" />
      <rect x="28" y="36" width="64" height="12" rx="5" fill="#3f2219" />
      <rect x="28" y="52" width="64" height="5" fill="#f6e3cf" />
      <rect x="28" y="64" width="64" height="4" fill="#4a2a1e" opacity="0.6" />
      {/* cobertura que chorrea */}
      <path
        d="M28 41c0-3 2-5 5-5h54c3 0 5 2 5 5v3c-3 0-3 5-6 5s-3-4-6-4-3 6-6 6-3-5-6-5-3 4-6 4-3-6-6-6-3 5-6 5-3-4-6-4-3 5-6 5-3-5-6-5z"
        fill="#2c1610"
      />
      {/* cerezas */}
      {[42, 60, 78].map((x) => (
        <g key={x}>
          <path d={`M${x} 30c1-6 4-10 8-12`} stroke="#3b5d2a" strokeWidth="2" fill="none" strokeLinecap="round" />
          <circle cx={x} cy={31} r="6" fill="#c2185b" />
          <circle cx={x - 2} cy={29} r="1.8" fill="#ff8fb8" />
        </g>
      ))}
    </svg>
  );
}

export function CupcakesIllustration(props: ArtProps) {
  const cups = [
    { x: 28, cup: "#f2b705", stripe: "#d39e00" },
    { x: 60, cup: "#e2407f", stripe: "#c2185b" },
    { x: 92, cup: "#2f6be6", stripe: "#1959d1" },
  ];
  return (
    <svg viewBox="0 0 120 90" aria-hidden="true" focusable="false" {...props}>
      <ellipse cx="60" cy="80" rx="54" ry="7" fill="#b9cdf3" />
      <ellipse cx="60" cy="77" rx="52" ry="6" fill="#ffffff" />
      {cups.map(({ x, cup, stripe }) => (
        <g key={x}>
          {/* capacillo */}
          <path d={`M${x - 13} 48h26l-4 28h-18z`} fill={cup} />
          {[-7, 0, 7].map((dx) => (
            <path key={dx} d={`M${x + dx} 49l-0.8 26`} stroke={stripe} strokeWidth="2" />
          ))}
          {/* crema */}
          <path
            d={`M${x - 15} 49c-2-8 5-12 9-11 0-7 6-11 6-11s6 4 6 11c4-1 11 3 9 11z`}
            fill="#fff6ee"
            stroke="#f1dccb"
            strokeWidth="1.2"
          />
          {/* cereza */}
          <circle cx={x} cy={25} r="4.5" fill="#c2185b" />
          <circle cx={x - 1.5} cy={23.5} r="1.3" fill="#ff8fb8" />
        </g>
      ))}
    </svg>
  );
}

/** Etiqueta de precio colgada del estante. */
function Tag({ x, y, text }: { x: number; y: number; text: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M0-8V2" stroke="#7a431a" strokeWidth="1.5" />
      <rect x="-31" y="2" width="62" height="21" rx="4" fill="#fff" />
      <text y="17" textAnchor="middle" fontSize="13" fontWeight="800" fill="#1a1d21" fontFamily="var(--font-display)">
        {text}
      </text>
    </g>
  );
}

const Shelf = ({ y }: { y: number }) => (
  <g>
    <rect x="34" y={y + 12} width="492" height="16" fill="#d9a441" opacity="0.45" />
    <rect x="34" y={y} width="492" height="14" fill="#a85d28" />
    <rect x="34" y={y} width="492" height="4" fill="#c9783a" />
  </g>
);

/**
 * La vitrina de una tienda de barrio: estantes con productos de varios oficios, luz cálida
 * y el andén. `closed` baja la reja (página 404).
 */
export function ShopWindow({ className, closed = false }: { className?: string; closed?: boolean }) {
  return (
    <svg viewBox="0 0 560 470" aria-hidden="true" focusable="false" className={className}>
      <defs>
        <linearGradient id="vitrina-luz" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe3a0" />
          <stop offset="1" stopColor="#ffd16a" />
        </linearGradient>
        <clipPath id="vitrina-vidrio">
          <rect x="34" y="24" width="492" height="386" rx="10" />
        </clipPath>
      </defs>
      {/* marco y andén */}
      <rect x="18" y="8" width="524" height="418" rx="20" fill="#0d2f78" />
      <rect x="22" y="8" width="516" height="412" rx="18" fill="#ffffff" />
      <rect x="0" y="426" width="560" height="22" rx="6" fill="#0d2f78" opacity="0.55" />
      <rect x="6" y="416" width="548" height="18" rx="6" fill="#e9ebef" />
      <g clipPath="url(#vitrina-vidrio)">
        <rect x="34" y="24" width="492" height="386" fill="url(#vitrina-luz)" />
        {closed ? (
          <>
            {Array.from({ length: 16 }, (_, i) => (
              <g key={i}>
                <rect x="34" y={24 + i * 25} width="492" height="25" fill={i % 2 ? "#b9c0c9" : "#c9cfd6"} />
                <rect x="34" y={46 + i * 25} width="492" height="3" fill="#8f98a3" />
              </g>
            ))}
            <g transform="translate(280 200)">
              <path d="M-70-36 0-96 70-36" fill="none" stroke="#1a1d21" strokeWidth="3" />
              <circle cy="-97" r="6" fill="#1a1d21" />
              <rect x="-118" y="-36" width="236" height="86" rx="14" fill="#c2185b" />
              <rect x="-110" y="-28" width="220" height="70" rx="9" fill="none" stroke="#fff" strokeWidth="2.5" />
              <text
                y="22"
                textAnchor="middle"
                fontSize="44"
                fontWeight="900"
                fill="#fff"
                fontFamily="var(--font-display)"
              >
                Cerrado
              </text>
            </g>
          </>
        ) : (
          <>
            {/* banderines */}
            <path d="M34 34q246 62 492 0" fill="none" stroke="#7a431a" strokeWidth="2" />
            {Array.from({ length: 11 }, (_, i) => {
              const x = 62 + i * 43.6;
              const t = (x - 34) / 492;
              const y = 34 + 124 * t * (1 - t);
              return (
                <path key={i} d={`M${x - 13} ${y - 1}h26l-13 26z`} fill={["#1959d1", "#ffffff", "#c2185b"][i % 3]} />
              );
            })}
            <Shelf y={212} />
            <Shelf y={384} />
            {/* estante de arriba: torta, camiseta en gancho y mata */}
            <CakeIllustration x={56} y={104} width={150} height={113} />
            <g transform="translate(278 108)">
              <path
                d="M0 0c0-10 12-10 12-2 0 6-12 5-12 14L-34 26h68L0 12"
                fill="none"
                stroke="#1a1d21"
                strokeWidth="3"
              />
              <path d="M-22 20q22 14 44 0l30 14-10 24-14-5v50h-56V53l-14 5-10-24z" fill="#1959d1" />
              <path d="M-22 20q22 14 44 0l-6-2q-16 10-32 0z" fill="#0d3f9e" />
              <path d="M8 26l14-6 30 14-10 24-14-5v50H14z" fill="#0d3f9e" opacity="0.35" />
              <circle cx="0" cy="66" r="11" fill="#f2b705" />
            </g>
            <g transform="translate(442 214)">
              <path d="M0-46C-6-84-36-92-46-88c2 24 22 40 46 42z" fill="#2f8f4a" />
              <path d="M0-46C4-92 34-104 48-98c0 28-22 50-48 52z" fill="#3aa85a" />
              <path d="M0-44C-12-74-6-108 6-116c12 18 10 52-6 72z" fill="#256f39" />
              <path d="M-30-46h60l-7 46h-46z" fill="#c2185b" />
              <path d="M8-46h22L23 0H6z" fill="#8f0f41" opacity="0.45" />
              <rect x="-34" y="-52" width="68" height="12" rx="4" fill="#dd3a78" />
            </g>
            {/* estante de abajo: tenis, cupcakes y pocillo */}
            <g transform="translate(120 384)">
              <path d="M-62-10V-50c10 6 22 4 28-4l10 4C-12-38 8-26 34-24c20 2 28 8 28 16z" fill="#ffffff" />
              <path d="M-62-24c22 8 60 10 124 8v8H-62z" fill="#e6e9ee" />
              <path d="M-62-12h126c2 8-2 12-8 12H-54c-6 0-9-4-8-12z" fill="#c2185b" />
              <path d="M-20-46l-8 10m18-4-8 10m19-4-7 9" stroke="#1959d1" strokeWidth="4" strokeLinecap="round" />
              <path d="M-62-50c10 6 22 4 28-4l-4 14c-8 5-16 5-24 3z" fill="#1959d1" />
            </g>
            <CupcakesIllustration x={208} y={278} width={150} height={113} />
            <g transform="translate(446 384)">
              <path d="M30-52h12c20 0 20 34 0 34H28" fill="none" stroke="#148069" strokeWidth="9" />
              <path d="M-36-62h70v50c0 8-6 12-12 12h-46c-6 0-12-4-12-12z" fill="#1f9f83" />
              <path d="M12-62h22v50c0 8-6 12-12 12H8z" fill="#0f6a57" opacity="0.45" />
              <path d="M-36-44h70" stroke="#ffd34d" strokeWidth="7" />
              <path
                d="M-14-74q-8-9 0-18t0-18M8-74q-8-9 0-18t0-18"
                stroke="#fff"
                strokeWidth="4"
                fill="none"
                strokeLinecap="round"
              />
            </g>
            <Tag x={131} y={226} text="$ 48.000" />
            <Tag x={278} y={226} text="$ 45.000" />
            <Tag x={442} y={226} text="$ 32.000" />
            {/* reflejo del vidrio */}
            <path d="M34 300 330 24h70L34 366z" fill="#fff" opacity="0.13" />
          </>
        )}
      </g>
    </svg>
  );
}
