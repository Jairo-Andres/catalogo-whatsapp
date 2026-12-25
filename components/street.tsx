import { CakeIllustration, CupcakesIllustration } from "./illustrations";

/**
 * La cuadra: ocho fachadas de barrio con balcones, tejas de barro y zócalos pintados.
 * Los colores son variables de `.mt-calle` (mitiendaw.css): la misma escena sirve de día y de noche,
 * y el cierre de la portada la repite con <use> sin duplicar el dibujo.
 */

export const G = 440; // línea del andén
export const k = (name: string) => `var(--k-${name})`;

type Box = { x: number; y: number; w: number };

/** Rayas con borde ondulado: una ruta por color. */
export function Toldo({ x, y, w, n = 8, h = 26, color }: Box & { n?: number; h?: number; color: string }) {
  const s = w / n;
  const stripe = (i: number) => `M${x + i * s} ${y}h${s}v${h}a${s / 2} ${s * 0.42} 0 0 1 ${-s} 0z`;
  const all = Array.from({ length: n }, (_, i) => i);
  return (
    <>
      <rect x={x} y={y + h} width={w} height={s * 0.7} fill="#0b1638" opacity="0.18" />
      <path
        d={all
          .filter((i) => i % 2 === 0)
          .map(stripe)
          .join("")}
        fill={k(color)}
      />
      <path
        d={all
          .filter((i) => i % 2)
          .map(stripe)
          .join("")}
        fill={k("blanco")}
      />
      <rect x={x - 3} y={y - 5} width={w + 6} height="7" rx="2" fill={k("madera")} />
    </>
  );
}

/** Dos hileras de tejas de barro. */
export function Tejas({ x, y, w }: Box) {
  const n = Math.round((w + 24) / 14);
  const s = (w + 24) / n;
  const row = (dy: number, off: number) =>
    Array.from(
      { length: n },
      (_, i) =>
        `M${(x - 12 + i * s + off).toFixed(1)} ${y + dy}h${s.toFixed(1)}v9a${(s / 2).toFixed(1)} 7 0 0 1 ${(-s).toFixed(1)} 0z`,
    ).join("");
  return (
    <>
      <path d={`M${x + 2} ${y - 14}h${w - 4}l14 16H${x - 12}z`} fill={k("teja2")} />
      <path d={row(-6, 0)} fill={k("teja2")} />
      <path d={row(2, 0)} fill={k("teja")} stroke={k("teja2")} strokeWidth="1.5" />
    </>
  );
}

export function Ventana({
  x,
  y,
  w,
  h = 54,
  frame = "blanco",
  off = false,
  flowers = false,
}: Box & { h?: number; frame?: string; off?: boolean; flowers?: boolean }) {
  return (
    <>
      <rect x={x - 5} y={y - 5} width={w + 10} height={h + 10} rx="2" fill={k(frame)} />
      <rect x={x} y={y} width={w} height={h} fill={off ? k("vidrio2") : k("vidrio")} />
      <path d={`M${x + w / 2} ${y}v${h}M${x} ${y + h * 0.4}h${w}`} stroke={k(frame)} strokeWidth="4" />
      <rect x={x - 9} y={y + h + 4} width={w + 18} height="6" rx="2" fill={k(frame)} />
      {flowers && (
        <>
          <path
            d={`M${x - 4} ${y + h + 3}q${w / 8}-16 ${w / 4 + 2} 0q${w / 8}-18 ${w / 4} 0q${w / 8}-16 ${w / 4} 0q${w / 8}-18 ${w / 4 + 6} 0z`}
            fill={k("verde")}
          />
          {[0.1, 0.36, 0.62, 0.9].map((t, i) => (
            <circle
              key={t}
              cx={x + w * t}
              cy={y + h - 5 + (i % 2) * 4}
              r="4.5"
              fill={i % 2 ? k("sol") : k("magenta")}
            />
          ))}
          <rect x={x - 6} y={y + h + 2} width={w + 12} height="13" rx="3" fill={k("madera")} />
        </>
      )}
    </>
  );
}

/** Balcón de madera con puertas y macetas colgantes. */
function Balcon({ x, y, w, color = "madera", doors = 2 }: Box & { color?: string; doors?: number }) {
  const dw = 34;
  const gap = (w - doors * dw) / (doors + 1);
  const bars = Math.round(w / 11);
  return (
    <>
      {Array.from({ length: doors }, (_, i) => {
        const dx = x + gap + i * (dw + gap);
        return (
          <g key={i}>
            <rect x={dx - 5} y={y - 80} width={dw + 10} height="82" fill={k(color)} />
            <rect x={dx} y={y - 75} width={dw} height="77" fill={i % 2 ? k("vidrio2") : k("vidrio")} />
            <path d={`M${dx + dw / 2} ${y - 75}v77M${dx} ${y - 50}h${dw}`} stroke={k(color)} strokeWidth="3.5" />
          </g>
        );
      })}
      <path
        d={Array.from(
          { length: bars + 1 },
          (_, i) => `M${(x + 3 + (i * (w - 6)) / bars).toFixed(1)} ${y - 30}v32`,
        ).join("")}
        stroke={k(color)}
        strokeWidth="4"
      />
      <rect x={x - 4} y={y - 34} width={w + 8} height="6" rx="2" fill={k(color)} />
      <rect x={x - 8} y={y} width={w + 16} height="9" rx="2" fill={k(color)} />
      {[0.2, 0.5, 0.8].map((t, i) => (
        <g key={t} transform={`translate(${x + w * t} ${y - 30})`}>
          <path d="M-13 2q-4-14 6-13 2-9 9-6 10-3 10 7 7 6 1 12z" fill={k("verde")} />
          <circle cx="-5" cy="-4" r="4" fill={i % 2 ? k("sol") : k("magenta")} />
          <circle cx="6" cy="-6" r="4" fill={i % 2 ? k("blanco") : k("rosa")} />
        </g>
      ))}
    </>
  );
}

/** Zócalo pintado, como los de Guatapé: rombos sobre una franja. */
export function Zocalo({ x, w, base, a, b }: { x: number; w: number; base: string; a: string; b: string }) {
  const n = Math.max(2, Math.round(w / 30));
  const s = w / n;
  const y = G - 19;
  const diamond = (i: number, r: number) =>
    `M${(x + s * (i + 0.5)).toFixed(1)} ${y - r}l${(r * 0.95).toFixed(1)} ${r}l${(-r * 0.95).toFixed(1)} ${r}l${(-r * 0.95).toFixed(1)} ${-r}z`;
  const all = Array.from({ length: n }, (_, i) => i);
  return (
    <>
      <rect x={x} y={G - 38} width={w} height="38" fill={k(base)} />
      <path d={all.map((i) => diamond(i, 13)).join("")} fill={k(a)} />
      <path d={all.map((i) => diamond(i, 6)).join("")} fill={k(b)} />
      <rect x={x} y={G - 40} width={w} height="4" fill={k(a)} />
    </>
  );
}

function Puerta({ x, w = 46, color, h = 108 }: { x: number; w?: number; color: string; h?: number }) {
  return (
    <>
      <rect x={x - 6} y={G - h - 6} width={w + 12} height={h + 6} fill={k("blanco")} />
      <rect x={x} y={G - h} width={w} height={h} fill={k(color)} />
      <rect x={x + 7} y={G - h + 8} width={w - 14} height="34" fill={k("vidrio")} />
      <path d={`M${x + 7} ${G - h + 54}h${w - 14}v38h${14 - w}z`} fill="#0b1638" opacity="0.16" />
      <circle cx={x + w - 8} cy={G - h + 60} r="3" fill={k("sol")} />
      <rect x={x - 10} y={G - 6} width={w + 20} height="6" fill={k("gris")} />
    </>
  );
}

function Vitrina({ x, y, w, h = 78, children }: Box & { h?: number; children?: React.ReactNode }) {
  return (
    <>
      <rect x={x - 6} y={y - 6} width={w + 12} height={h + 12} rx="3" fill={k("blanco")} />
      <rect x={x} y={y} width={w} height={h} fill={k("vitrina")} />
      {children}
      <path
        d={`M${x + w * 0.12} ${y + h}L${x + w * 0.42} ${y}h${w * 0.12}L${x + w * 0.24} ${y + h}z`}
        fill="#fff"
        opacity="0.16"
      />
    </>
  );
}

export function Aviso({
  x,
  y,
  w,
  text,
  color = "madera",
  ink = "blanco",
}: Box & { text: string; color?: string; ink?: string }) {
  return (
    <>
      <rect x={x} y={y} width={w} height="32" rx="6" fill={k(color)} />
      <rect
        x={x + 3.5}
        y={y + 3.5}
        width={w - 7}
        height="25"
        rx="4"
        fill="none"
        stroke={k(ink)}
        strokeWidth="1.5"
        opacity="0.6"
      />
      <text
        x={x + w / 2}
        y={y + 23}
        textAnchor="middle"
        fontSize="19"
        fontWeight="900"
        fill={k(ink)}
        fontFamily="var(--font-display)"
      >
        {text}
      </text>
    </>
  );
}

const Camiseta = ({ x, y, color }: { x: number; y: number; color: string }) => (
  <path d={`M${x - 9} ${y}q9 6 18 0l13 7-5 11-6-3v25h-22V${y + 15}l-6 3-5-11z`} fill={k(color)} />
);

/** Mochila tejida, con su correa. */
export const Mochila = ({ x, y, a, b }: { x: number; y: number; a: string; b: string }) => (
  <>
    <path d={`M${x - 11} ${y + 20}q-3-34 11-36 14 2 11 36`} fill="none" stroke={k(a)} strokeWidth="4" />
    <path d={`M${x - 16} ${y + 16}h32l3 24q-3 13-19 13t-19-13z`} fill={k(a)} />
    <path
      d={`M${x - 17} ${y + 28}l5.7-6 5.7 6 5.6-6 5.7 6 5.6-6 5.7 6v6l-5.7 6-5.6-6-5.7 6-5.6-6-5.7 6-5.7-6z`}
      fill={k(b)}
    />
  </>
);

export const Farol = ({ x }: { x: number }) => (
  <>
    <circle cx={x} cy={G - 176} r="46" fill="#ffd97a" opacity="var(--luz)" />
    <path d={`M${x} ${G + 4}V${G - 152}`} stroke={k("noche")} strokeWidth="6" />
    <path d={`M${x - 10} ${G + 6}h20l-4-26h-12z`} fill={k("noche")} />
    <path d={`M${x - 13} ${G - 186}h26l-6 34h-14z`} fill={k("vidrio")} stroke={k("noche")} strokeWidth="4" />
    <path d={`M${x - 18} ${G - 186}l18-16 18 16z`} fill={k("noche")} />
  </>
);

function Domiciliario() {
  return (
    <g transform="translate(1010 488)">
      <g className="mt-moto">
        <ellipse cx="0" cy="3" rx="78" ry="6" fill="#0b1638" opacity="0.3" />
        {/* caja del pedido */}
        <rect x="-78" y="-98" width="52" height="46" rx="6" fill={k("sol")} />
        <path d="M-62-82h20l-2 19h-16z" fill="none" stroke={k("noche")} strokeWidth="3.5" strokeLinejoin="round" />
        <path d="M-57-82v-3a5 5 0 0 1 10 0v3" fill="none" stroke={k("noche")} strokeWidth="3.5" />
        {/* moto */}
        <path
          d="M-74-46q4-10 20-8l34 2 8 22h26l16-46 14 4-6 20 8 28H34q-6 8-16 8h-46q-6-20-24-18-14 0-18 10-6-10-4-22z"
          fill={k("magenta")}
        />
        <path d="M34-72l14-12h12" fill="none" stroke={k("noche")} strokeWidth="5" strokeLinecap="round" />
        <circle cx="46" cy="-62" r="6" fill={k("vidrio")} />
        <path d="M-50-56h44" stroke={k("noche")} strokeWidth="9" strokeLinecap="round" />
        {/* persona */}
        <path d="M-20-58q22-6 32 4l4 32h-13l-5-22-24 2z" fill={k("noche")} />
        <path d="M2-24h20v8H2z" fill={k("blanco")} />
        <path d="M-28-60q-4-40 16-44 18 0 18 24l-6 22z" fill={k("azul")} />
        <path
          d="M-6-92l22 20 22-6"
          fill="none"
          stroke={k("azul")}
          strokeWidth="11"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="38" cy="-78" r="6" fill={k("piel")} />
        <circle cx="-6" cy="-120" r="15" fill={k("piel")} />
        <path d="M-24-118q-2-22 18-23 20 0 20 19l-18 2q-2 8-10 9-9 0-10-7z" fill={k("blanco")} />
        <path d="M-22-128q34-6 36 4" fill="none" stroke={k("magenta")} strokeWidth="4" />
        {/* ruedas */}
        {[-50, 48].map((x) => (
          <g key={x}>
            <circle cx={x} cy="-16" r="17" fill={k("noche")} />
            <circle cx={x} cy="-16" r="7" fill={k("gris")} />
          </g>
        ))}
      </g>
    </g>
  );
}

/** Tira de banderines entre dos puntos. */
function Banderines({ from, to, sag, n }: { from: [number, number]; to: [number, number]; sag: number; n: number }) {
  const [x1, y1] = from;
  const [x2, y2] = to;
  const at = (t: number) => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t + sag * 4 * t * (1 - t)];
  return (
    <>
      <path
        d={`M${x1} ${y1}Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + sag * 2} ${x2} ${y2}`}
        fill="none"
        stroke={k("noche")}
        strokeWidth="2"
      />
      {Array.from({ length: n }, (_, i) => {
        const [x, y] = at((i + 0.7) / (n + 0.4));
        return (
          <path
            key={i}
            d={`M${(x - 10).toFixed(1)} ${(y - 1).toFixed(1)}h20l-10 20z`}
            fill={k(["sol", "blanco", "magenta", "menta"][i % 4])}
          />
        );
      })}
    </>
  );
}

const STARS = "60 30 180 70 330 20 470 60 610 24 790 14 1010 40 1190 18 1330 56 1500 26 1570 90 250 110 900 78"
  .split(" ")
  .map(Number);

function Cuadra() {
  return (
    <g id="cuadra">
      {/* cielo: sol o luna, nubes, estrellas y montañas */}
      <g fill="#fff" opacity="var(--estrellas)">
        {STARS.filter((_, i) => i % 2 === 0).map((x, i) => (
          <circle key={x} cx={x} cy={STARS[i * 2 + 1]} r={i % 3 ? 2 : 3} />
        ))}
      </g>
      <circle cx="1120" cy="112" r="74" fill={k("astro")} />
      <g fill="#fff" opacity="var(--nubes)">
        <path d="M90 118q4-30 34-26 12-28 42-18 30-8 34 20 30 0 28 24z" />
        <path d="M1370 84q4-24 28-20 10-24 36-14 24-6 28 16 24 0 22 18z" />
        <path d="M470 60q2-18 20-15 8-18 28-11 20-5 22 13 18 0 16 13z" />
      </g>
      <path
        d="M0 260 150 150l90 70 150-140 130 120 110-80 170 130 150-150 140 120 120-90 190 140 110-70 90 60v240H0z"
        fill={k("monte1")}
      />
      <path
        d="M0 320 110 230l140 80 160-120 180 130 150-90 190 100 170-130 180 120 140-80 180 90v120H0z"
        fill={k("monte2")}
      />

      {/* 1 · Flores */}
      <rect x="-20" y="214" width="190" height="226" fill={k("menta")} />
      <path d="M-26 204h202v14H-26zM-20 194h190v10H-20z" fill={k("blanco")} />
      <Ventana x={14} y={240} w={40} frame="blanco" flowers />
      <Ventana x={98} y={240} w={40} frame="blanco" flowers off />
      <Zocalo x={-20} w={190} base="teal" a="sol" b="magenta" />
      <Vitrina x={12} y={346} w={80} h={56}>
        {[26, 50, 76].map((x, i) => (
          <g key={x}>
            <path d={`M${x} 402v-26m-7 2q7 2 7 10m7-10q-7 2-7 10`} stroke={k("verde")} strokeWidth="3" fill="none" />
            <circle cx={x} cy="370" r="9" fill={k(["magenta", "sol", "coral"][i])} />
            <circle cx={x} cy="370" r="3.5" fill={k("blanco")} />
          </g>
        ))}
      </Vitrina>
      <Puerta x={114} w={40} color="teal" h={96} />
      <Toldo x={0} y={312} w={160} n={8} h={18} color="magenta" />

      {/* 2 · Ropa */}
      <rect x="170" y="156" width="230" height="284" fill={k("coral")} />
      <Tejas x={170} y={150} w={230} />
      <Balcon x={192} y={266} w={186} doors={3} />
      <Zocalo x={170} w={230} base="crema" a="azul" b="sol" />
      <Vitrina x={192} y={336} w={118} h={66}>
        <path d="M196 346h110" stroke={k("madera")} strokeWidth="3" />
        <Camiseta x={218} y={350} color="azul" />
        <Camiseta x={251} y={350} color="sol" />
        <Camiseta x={284} y={350} color="magenta" />
      </Vitrina>
      <Puerta x={336} color="azul" h={104} />
      <Toldo x={182} y={302} w={206} n={10} h={18} color="azul" />

      {/* 3 · Casa alta con gato */}
      <rect x="400" y="112" width="160" height="328" fill={k("crema")} />
      <Tejas x={400} y={106} w={160} />
      <Ventana x={424} y={142} w={40} frame="teal" off />
      <Ventana x={498} y={142} w={40} frame="teal" />
      <Ventana x={424} y={240} w={40} frame="teal" flowers />
      <Ventana x={498} y={240} w={40} frame="teal" />
      <path d="M506 294q-3-20 7-25l-1-10 7 5h5l7-5-1 11q7 8 4 24z" fill={k("noche")} />
      <path d="M533 292q12 2 9-12" fill="none" stroke={k("noche")} strokeWidth="4" strokeLinecap="round" />
      <Zocalo x={400} w={160} base="teal" a="crema" b="coral" />
      <Puerta x={457} color="teal" h={104} />
      <rect x="518" y="352" width="30" height="20" rx="3" fill={k("azul")} />
      <text
        x="533"
        y="367"
        textAnchor="middle"
        fontSize="13"
        fontWeight="900"
        fill="#fff"
        fontFamily="var(--font-display)"
      >
        24
      </text>

      {/* 4 · Repostería, la del pedido */}
      <path d="M560 440V206h64q10-34 86-34t86 34h64v234z" fill={k("rosa")} />
      <path d="M554 198h68q14-36 88-36t88 36h68v14h-76q-10-32-80-32t-80 32h-76z" fill={k("blanco")} />
      <Aviso x={630} y={222} w={160} text="Repostería" color="magenta" />
      <Zocalo x={560} w={300} base="magenta" a="rosa" b="sol" />
      <Vitrina x={584} y={318} w={176} h={84}>
        <rect x="584" y="386" width="176" height="16" fill={k("madera")} />
        <CakeIllustration x={590} y={320} width={88} height={68} />
        <CupcakesIllustration x={670} y={322} width={88} height={66} />
      </Vitrina>
      <Puerta x={792} color="magenta" h={114} />
      <Toldo x={572} y={278} w={276} n={12} h={24} color="sol" />

      {/* 5 · Café */}
      <rect x="860" y="142" width="200" height="298" fill={k("teal")} />
      <Tejas x={860} y={136} w={200} />
      <Balcon x={884} y={252} w={152} color="crema" />
      <Zocalo x={860} w={200} base="sol" a="teal" b="blanco" />
      <Aviso x={908} y={272} w={104} text="Café" color="crema" ink="noche" />
      <Vitrina x={882} y={344} w={86} h={58}>
        <path d="M900 372h34v16q0 12-11 12h-12q-11 0-11-12zM934 377h7q9 0 9 8t-9 8h-7" fill={k("blanco")} />
        <path
          d="M911 364q-5-5 0-10M923 364q-5-5 0-10"
          stroke={k("madera")}
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
        />
      </Vitrina>
      <Puerta x={992} color="madera" h={100} />
      <Toldo x={872} y={314} w={176} n={8} h={16} color="coral" />

      {/* 6 · Artesanías */}
      <rect x="1060" y="200" width="230" height="240" fill={k("sol")} />
      <path d="M1054 186h242v16h-242zM1066 174h218v12h-218z" fill={k("blanco")} />
      <Aviso x={1096} y={222} w={158} text="Artesanías" color="azul" />
      <Zocalo x={1060} w={230} base="azul" a="blanco" b="coral" />
      <Vitrina x={1082} y={322} w={122} h={80}>
        <path d="M1086 334h114" stroke={k("madera")} strokeWidth="3" />
        <Mochila x={1106} y={338} a="magenta" b="sol" />
        <Mochila x={1143} y={338} a="teal" b="blanco" />
        <Mochila x={1180} y={338} a="coral" b="azul" />
      </Vitrina>
      <Puerta x={1228} w={44} color="azul" h={110} />
      <Toldo x={1072} y={280} w={206} n={10} h={22} color="teal" />

      {/* 7 · Casa blanca */}
      <rect x="1290" y="124" width="160" height="316" fill={k("blanco")} />
      <Tejas x={1290} y={118} w={160} />
      <Balcon x={1306} y={242} w={128} color="verde" />
      <Ventana x={1310} y={318} w={40} frame="verde" flowers />
      <Zocalo x={1290} w={160} base="verde" a="blanco" b="sol" />
      <Puerta x={1384} color="verde" h={118} />

      {/* 8 · Frutas */}
      <rect x="1450" y="206" width="170" height="234" fill={k("coral")} />
      <path d="M1444 194h180v14h-180z" fill={k("crema")} />
      <Aviso x={1482} y={228} w={100} text="Frutas" color="verde" />
      <Zocalo x={1450} w={170} base="sol" a="coral" b="blanco" />
      <Toldo x={1460} y={292} w={160} n={8} h={24} color="verde" />
      {[0, 1].map((r) => (
        <g key={r} transform={`translate(${1472 + r * 66} 392)`}>
          {[8, 24, 40, 16, 32].map((x, i) => (
            <circle key={i} cx={x + 4} cy={i < 3 ? 2 : -9} r="9" fill={k(r ? "sol" : i % 2 ? "magenta" : "verde")} />
          ))}
          <path d="M0 4h56l-5 44H5z" fill={k("madera")} />
          <path d="M3 18h50M5 32h46" stroke={k("teja")} strokeWidth="3" />
        </g>
      ))}

      <Banderines from={[860, 150]} to={[1290, 132]} sag={26} n={14} />
      <Banderines from={[170, 170]} to={[-40, 150]} sag={16} n={7} />

      {/* andén y calle */}
      <rect x="0" y={G} width="1600" height="14" fill={k("gris")} />
      <rect x="0" y={G + 14} width="1600" height="5" fill={k("anden")} />
      <rect x="0" y={G + 19} width="1600" height="70" fill={k("calle")} />
      <path d="M20 502h1580" stroke={k("sol")} strokeWidth="5" strokeDasharray="54 38" />
      <Farol x={570} />
      <Farol x={1290} />
      {/* mata del andén */}
      <path d="M873 440h26l5-26h-36z" fill={k("coral")} />
      <path d="M886 416q-26-8-22-34 20 4 22 26 0-34 14-38 12 18-6 40 8-18 22-14-2 20-30 20z" fill={k("verde")} />
      <Domiciliario />
    </g>
  );
}

/** Aviso del pedido que sale de la repostería. Dato de ejemplo; el texto de al lado lo explica. */
function Globo() {
  return (
    <g className="mt-globo">
      <path
        d="M600 32h226a18 18 0 0 1 18 18v68a18 18 0 0 1-18 18h-84l-26 26 2-26H600a18 18 0 0 1-18-18V50a18 18 0 0 1 18-18z"
        fill="#ffffff"
      />
      <circle cx="618" cy="84" r="22" fill="#1a7f37" />
      <path
        d="M608 84a10 10 0 1 1 5 8.600l-6 1.800 1.900-5.500a10 10 0 0 1-.9-4.900z"
        fill="none"
        stroke="#fff"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <text x="652" y="76" fontSize="19" fontWeight="700" fill="#5c636b" fontFamily="var(--font-body)">
        Pedido nuevo
      </text>
      <text x="652" y="108" fontSize="29" fontWeight="900" fill="#1a1d21" fontFamily="var(--font-display)">
        $ 132.000
      </text>
    </g>
  );
}

export function StreetDay() {
  return (
    <svg
      viewBox="0 0 1600 528"
      preserveAspectRatio="xMidYMax slice"
      className="mt-calle__svg"
      role="img"
      aria-label="Ilustración: una cuadra de barrio con flores, ropa, repostería, café, artesanías y frutas. A la repostería le llega un pedido nuevo de ejemplo."
    >
      <Cuadra />
      <Globo />
    </svg>
  );
}

/** La misma cuadra, con los colores que tenga su contenedor. Necesita StreetDay en la página. */
export function StreetAgain() {
  return (
    <svg
      viewBox="0 0 1600 528"
      preserveAspectRatio="xMidYMax slice"
      className="mt-calle__svg"
      aria-hidden="true"
      focusable="false"
    >
      <use href="#cuadra" />
    </svg>
  );
}

/** Franja de baldosas de cemento, como el piso de una tienda de barrio. */
export function TileBand({ id, className = "" }: { id: string; className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" className={`block h-16 w-full ${className}`}>
      <defs>
        <pattern id={id} width="64" height="64" patternUnits="userSpaceOnUse">
          <rect width="64" height="64" fill="var(--baldosa-0)" />
          <path
            d="M0 0h22A22 22 0 0 1 0 22zM64 0v22A22 22 0 0 1 42 0zM64 64H42a22 22 0 0 1 22-22zM0 64V42a22 22 0 0 1 22 22z"
            fill="var(--baldosa-1)"
          />
          <path
            d="M0 0h10A10 10 0 0 1 0 10zM64 0v10A10 10 0 0 1 54 0zM64 64H54a10 10 0 0 1 10-10zM0 64V54a10 10 0 0 1 10 10z"
            fill="var(--baldosa-2)"
          />
          <path d="M32 6l7 19 19 7-19 7-7 19-7-19-19-7 19-7z" fill="var(--baldosa-3)" />
          <path d="M32 21l11 11-11 11-11-11z" fill="var(--baldosa-2)" />
          <circle cx="32" cy="32" r="4" fill="var(--baldosa-0)" />
          <path d="M0 0h64v64H0z" fill="none" stroke="#0b1638" strokeOpacity="0.14" />
        </pattern>
      </defs>
      <rect width="100%" height="64" fill={`url(#${id})`} />
    </svg>
  );
}

/** El mostrador con el gato de la tienda, para las preguntas. */
export function CounterCat({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 360 250" aria-hidden="true" focusable="false" className={className}>
      <rect x="18" y="142" width="324" height="104" rx="6" fill="#a85d28" />
      <path d="M36 160h84v68H36zM138 160h84v68h-84zM240 160h84v68h-84z" fill="#c9783a" />
      <path d="M78 170l24 24-24 24-24-24zM180 170l24 24-24 24-24-24zM282 170l24 24-24 24-24-24z" fill="#f2b705" />
      <path d="M78 183l11 11-11 11-11-11zM180 183l11 11-11 11-11-11zM282 183l11 11-11 11-11-11z" fill="#c2185b" />
      <rect x="4" y="126" width="352" height="20" rx="6" fill="#7a431a" />
      {/* frasco de dulces */}
      <rect x="38" y="70" width="56" height="56" rx="10" fill="#d6e3fb" />
      <rect x="44" y="58" width="44" height="14" rx="4" fill="#c2185b" />
      {[
        [52, 114, "#c2185b"],
        [66, 114, "#f2b705"],
        [80, 114, "#1f9f83"],
        [59, 101, "#1959d1"],
        [74, 101, "#ef7350"],
        [66, 89, "#c2185b"],
      ].map(([x, y, c]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="7" fill={String(c)} />
      ))}
      {/* gato */}
      <path d="M136 126q-6-52 44-56 58-4 74 34 6 14 0 22z" fill="#ef9a3c" />
      <path d="M252 116q34 8 36-18 0-12-10-10" fill="none" stroke="#ef9a3c" strokeWidth="13" strokeLinecap="round" />
      <path
        d="M200 71q2 14-4 22M222 77q2 14-4 22M240 90q0 10-6 16"
        stroke="#c9701c"
        strokeWidth="6"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M116 84l2-30 18 13h18l18-13 2 30q4 36-28 38-32-2-30-38z" fill="#ef9a3c" />
      <path d="M145 68v14M135 69v9M155 69v9" stroke="#c9701c" strokeWidth="5" strokeLinecap="round" />
      <path d="M126 92q6 6 12 0M152 92q6 6 12 0" stroke="#1a1d21" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M141 101h8l-4 5z" fill="#c2185b" />
      <path
        d="M145 106q-5 7-10 2M145 106q5 7 10 2"
        stroke="#1a1d21"
        strokeWidth="2.500"
        fill="none"
        strokeLinecap="round"
      />
      <path d="M150 126q0-14 14-14t14 14z" fill="#fff1d6" />
      {/* matera */}
      <path d="M306 126h34l4-34h-42z" fill="#1959d1" />
      <path d="M323 92q-30-10-26-42 24 6 26 32-2-42 16-46 14 20-6 48 10-20 24-14-2 24-34 22z" fill="#2f8f4a" />
    </svg>
  );
}
