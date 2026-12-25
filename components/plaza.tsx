import { Aviso, Farol, G, k, Mochila, Tejas, Toldo, Ventana, Zocalo } from "./street";

/**
 * La plaza de mercado: entrada del directorio de tiendas. Usa las piezas y los colores de la cuadra
 * (`.mt-calle`), así que también anochece en modo oscuro.
 */

function Casa({
  x,
  y,
  w,
  color,
  frame = "blanco",
}: {
  x: number;
  y: number;
  w: number;
  color: string;
  frame?: string;
}) {
  return (
    <>
      <rect x={x} y={y} width={w} height={G - y} fill={k(color)} />
      <Tejas x={x} y={y - 4} w={w} />
      <Ventana x={x + w * 0.16} y={y + 26} w={32} h={40} frame={frame} flowers />
      <Ventana x={x + w * 0.62} y={y + 26} w={32} h={40} frame={frame} off />
    </>
  );
}

function Iglesia() {
  const torre = (x: number) => (
    <g key={x}>
      <rect x={x} y="222" width="72" height="218" fill={k("blanco")} />
      <path d={`M${x - 7} 222h86L${x + 36} 156z`} fill={k("teja")} />
      <path d={`M${x + 36} 156l43 66h-22z`} fill={k("teja2")} />
      <path d={`M${x + 36} 158v-30m-9 11h18`} stroke={k("noche")} strokeWidth="4" strokeLinecap="round" />
      <path d={`M${x + 19} 292v-32a17 17 0 0 1 34 0v32z`} fill={k("vidrio")} />
      <path d={`M${x + 26} 276q0-16 10-16t10 16l4 5H${x + 22}z`} fill={k("sol")} />
      <path d={`M${x - 5} 222h82v8h-82zM${x - 4} 300h80v7h-80z`} fill={k("sol")} />
      <rect x={x + 25} y="334" width="22" height="42" rx="11" fill={k("vidrio2")} />
    </g>
  );
  return (
    <>
      <path d="M706 440V256l94-62 94 62v184z" fill={k("crema")} />
      <path d="M700 260l100-66 100 66" fill="none" stroke={k("sol")} strokeWidth="9" />
      {torre(640)}
      {torre(888)}
      <circle cx="800" cy="246" r="20" fill={k("blanco")} stroke={k("madera")} strokeWidth="4" />
      <path d="M800 234v12l8 5" fill="none" stroke={k("noche")} strokeWidth="3" strokeLinecap="round" />
      <circle cx="800" cy="306" r="23" fill={k("vidrio")} stroke={k("sol")} strokeWidth="6" />
      <path d="M800 283v46M777 306h46M784 290l32 32M816 290l-32 32" stroke={k("sol")} strokeWidth="3" />
      <path d="M752 440v-56a48 48 0 0 1 96 0v56z" fill={k("sol")} />
      <path d="M761 440v-54a39 39 0 0 1 78 0v54z" fill={k("madera")} />
      <path d="M800 347v93" stroke={k("teja2")} strokeWidth="3" />
    </>
  );
}

/** Puesto de mercado: letrero, carpa, mostrador con zócalo y quien atiende. */
function Puesto({
  x,
  text,
  color,
  base,
  a,
  b,
  ropa,
  children,
}: {
  x: number;
  text: string;
  color: string;
  base: string;
  a: string;
  b: string;
  ropa: string;
  children: React.ReactNode;
}) {
  return (
    <g>
      <path d={`M${x + 58} 300v-20M${x + 132} 300v-20`} stroke={k("madera")} strokeWidth="6" />
      <Aviso x={x + 35} y={250} w={120} text={text} color={color} />
      <rect x={x + 4} y="322" width="182" height="74" fill="#0b1638" opacity="0.28" />
      <path d={`M${x + 8} 318v122M${x + 182} 318v122`} stroke={k("madera")} strokeWidth="7" />
      <path d={`M${x + 76} 396v-10q0-14 19-14t19 14v10z`} fill={k(ropa)} />
      <circle cx={x + 95} cy="361" r="12" fill={k("piel")} />
      <path d={`M${x + 82} 360q-1-15 13-15t13 15q-6-7-13-7t-13 7z`} fill={k("noche")} />
      {children}
      <Zocalo x={x} w={190} base={base} a={a} b={b} />
      <rect x={x - 5} y="393" width="200" height="11" rx="3" fill={k("madera")} />
      <path d={`M${x - 8} 318l22-24h162l22 24z`} fill={k(color)} />
      <Toldo x={x - 8} y={318} w={206} n={10} h={16} color={color} />
    </g>
  );
}

function Persona({
  x,
  y,
  camisa,
  falda,
  pelo = "noche",
  sombrero = false,
}: {
  x: number;
  y: number;
  camisa: string;
  falda?: string;
  pelo?: string;
  sombrero?: boolean;
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="0" cy="1" rx="25" ry="4" fill="#0b1638" opacity="0.25" />
      {falda ? (
        <>
          <path d="M-7-24V0M8-24V0" stroke={k("piel")} strokeWidth="7" strokeLinecap="round" />
          <path d="M-13-56h26l9 36h-44z" fill={k(falda)} />
        </>
      ) : (
        <path d="M-12-52h25l1 52H3L0-34-3 0h-11z" fill={k("noche")} />
      )}
      <path d="M-15-54q-2-34 15-34t15 34z" fill={k(camisa)} />
      <path d="M13-80q9 12 11 26" fill="none" stroke={k(camisa)} strokeWidth="9" strokeLinecap="round" />
      <circle cx="0" cy="-101" r="13" fill={k("piel")} />
      {sombrero ? (
        <>
          <path d="M-24-107h48q-4 7-24 7t-24-7z" fill={k("crema")} />
          <path d="M-12-107q1-16 12-16t12 16z" fill={k("crema")} />
          <path d="M-12-110h24" stroke={k("noche")} strokeWidth="4" />
        </>
      ) : (
        <path d="M-15-98q-3-20 15-20t15 20q0 12-5 18 1-14-4-20-9 3-15 1-2 10 1 20-7-6-7-19z" fill={k(pelo)} />
      )}
      {/* bolsa de compras */}
      <path d="M18-46a7 7 0 0 1 14 0" fill="none" stroke={k("noche")} strokeWidth="3" />
      <path d="M12-46h26l3 28H9z" fill={k(sombrero ? "magenta" : "sol")} />
    </g>
  );
}

function Arbol({ x, copa, flor }: { x: number; copa: string; flor: string }) {
  return (
    <g transform={`translate(${x} ${G})`}>
      <path d="M-9 4q6-60 0-104l-26-28 6-6 27 21 2-30h9l1 34 30-24 6 7-31 34q-5 50 3 96z" fill={k("madera")} />
      <path
        d="M-88-128q-12-36 24-44-2-36 38-34 14-28 46-12 36-8 38 28 36 8 24 44-4 26-36 22-20 20-48 4-26 18-50 2-30 8-36-10z"
        fill={k(copa)}
      />
      {[-66, -40, -18, 8, 30, 58, -52, -4, 44, 20].map((cx, i) => (
        <circle
          key={cx}
          cx={cx}
          cy={[-150, -184, -140, -200, -160, -150, -126, -168, -186, -132][i]}
          r="7"
          fill={k(flor)}
        />
      ))}
      <path d="M-46 4h92v12h-92z" fill={k("gris")} />
    </g>
  );
}

function Fuente() {
  return (
    <g transform="translate(800 494)">
      <ellipse cx="0" cy="2" rx="104" ry="9" fill="#0b1638" opacity="0.22" />
      <path
        d="M-4-72q-34-26-46 34M4-72q34-26 46 34M-2-76q-16-34-22 38M2-76q16-34 22 38"
        fill="none"
        stroke={k("vidrio")}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path d="M-8-74h16l5 50h-26z" fill={k("anden")} />
      <path d="M-40-46h80q-6 16-40 16t-40-16z" fill={k("gris")} />
      <ellipse cx="0" cy="-46" rx="40" ry="6" fill={k("vidrio2")} />
      <path d="M-92-26H92L82 0H-82z" fill={k("gris")} />
      <ellipse cx="0" cy="-26" rx="92" ry="10" fill={k("blanco")} />
      <ellipse cx="0" cy="-25" rx="82" ry="7" fill={k("vidrio2")} />
      {[-60, -30, 0, 30, 60].map((x) => (
        <path key={x} d={`M${x}-18l8 8-8 8-8-8z`} fill={k("azul")} />
      ))}
    </g>
  );
}

function Perro({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} fill={k("teja")}>
      <ellipse cx="0" cy="1" rx="26" ry="3" fill="#0b1638" opacity="0.25" />
      <path d="M-20-24h30l12-16 4 6h9l3 7-8 5-8 2-4 9V0H9v-12h-20V0h-8v-14z" />
      <path d="M-18-22q-12-4-10-16" fill="none" stroke={k("teja")} strokeWidth="5" strokeLinecap="round" />
      <path d="M20-38l-3 14 8-4z" fill={k("teja2")} />
      <circle cx="28" cy="-32" r="1.8" fill={k("noche")} />
    </g>
  );
}

const Paloma = ({ x, y }: { x: number; y: number }) => (
  <path
    d={`M${x} ${y}q-14 0-17-12l-9-3 10-3q2-7 9-6 9 2 11 11l12 6q-6 7-16 7zm-6 0v5m6-5v5`}
    fill={k("blanco")}
    stroke={k("anden")}
    strokeWidth="1.5"
  />
);

const frutas = (x: number, colors: string[]) =>
  [0, 18, 36, 9, 27, 18].map((dx, i) => (
    <circle key={i} cx={x + dx} cy={i < 3 ? 385 : i < 5 ? 371 : 358} r="9" fill={k(colors[i % colors.length])} />
  ));

const balde = (x: number, colors: string[], i: number) => (
  <g key={x}>
    <path
      d={`M${x} 382v-20M${x - 6} 382l-6-16M${x + 6} 382l6-16`}
      stroke={k("verde")}
      strokeWidth="3"
      strokeLinecap="round"
    />
    {[-12, 0, 12].map((dx, j) => (
      <circle key={dx} cx={x + dx} cy={dx ? 364 : 358} r="7.500" fill={k(colors[(i + j) % colors.length])} />
    ))}
    <path d={`M${x - 12} 376h24l-3 17h-18z`} fill={k("azul")} />
  </g>
);

export function Plaza() {
  return (
    <svg
      viewBox="0 112 1600 410"
      preserveAspectRatio="xMidYMax slice"
      className="mt-plaza__svg"
      role="img"
      aria-label="Ilustración: una plaza de mercado con iglesia, fuente, árboles y puestos de frutas, flores, tejidos y café."
    >
      <g fill="#fff" opacity="var(--estrellas)">
        {[70, 210, 390, 520, 600, 1010, 1100, 1230, 1400, 1540].map((x, i) => (
          <circle key={x} cx={x} cy={130 + ((i * 47) % 70)} r={i % 3 ? 2 : 3} />
        ))}
      </g>
      <circle cx="1052" cy="196" r="50" fill={k("astro")} />
      <g fill="#fff" opacity="var(--nubes)">
        <path d="M150 186q4-26 30-22 10-24 36-16 26-6 29 18 26 0 24 20z" />
        <path d="M500 176q2-18 20-15 8-18 28-11 20-5 22 13 18 0 16 13z" />
        <path d="M1330 176q4-24 28-20 10-24 36-14 24-6 28 16 24 0 22 18z" />
      </g>
      <path
        d="M0 330 130 236l110 60 150-100 140 110 90-70 180 90 150-130 160 110 120-80 150 100 140-90 80 50v240H0z"
        fill={k("monte1")}
      />

      <Casa x={-14} y={306} w={156} color="rosa" />
      <Casa x={142} y={288} w={150} color="menta" />
      <Casa x={292} y={312} w={164} color="coral" />
      <Casa x={456} y={292} w={186} color="crema" frame="teal" />
      <Casa x={960} y={292} w={170} color="coral" />
      <Casa x={1130} y={312} w={160} color="crema" frame="azul" />
      <Casa x={1290} y={288} w={156} color="teal" />
      <Casa x={1446} y={306} w={170} color="rosa" />
      <Iglesia />

      {/* piso de la plaza */}
      <rect x="0" y={G} width="1600" height="90" fill="var(--baldosa-0)" />
      <path
        d="M0 456h1600M0 480h1600M0 508h1600M90 440l-50 82M290 440l-34 82M490 440l-20 82M690 440l-8 82M910 440l8 82M1110 440l20 82M1310 440l34 82M1510 440l50 82"
        stroke={k("teja")}
        strokeWidth="2"
        opacity="0.28"
      />

      <Arbol x={352} copa="sol" flor="blanco" />
      <Arbol x={1252} copa="verde" flor="rosa" />

      <Puesto x={62} text="Frutas" color="verde" base="sol" a="coral" b="blanco" ropa="magenta">
        {frutas(80, ["magenta", "coral"])}
        {frutas(194, ["sol", "verde"])}
      </Puesto>
      <Puesto x={440} text="Flores" color="magenta" base="teal" a="sol" b="magenta" ropa="azul">
        {[466, 498, 568, 602].map((x, i) => balde(x, ["magenta", "sol", "coral", "blanco"], i))}
      </Puesto>
      <Puesto x={970} text="Tejidos" color="azul" base="crema" a="azul" b="coral" ropa="sol">
        <Mochila x={1000} y={338} a="magenta" b="sol" />
        <Mochila x={1034} y={338} a="teal" b="blanco" />
        <Mochila x={1098} y={338} a="coral" b="azul" />
        <Mochila x={1132} y={338} a="sol" b="magenta" />
      </Puesto>
      <Puesto x={1348} text="Café" color="coral" base="magenta" a="rosa" b="sol" ropa="verde">
        {[1366, 1392].map((x) => (
          <path key={x} d={`M${x} 366h20v27h-20zM${x + 3} 360h14v6h-14z`} fill={k("madera")} />
        ))}
        {[1466, 1498].map((x) => (
          <g key={x}>
            <path d={`M${x} 376h20v8q0 8-7 8h-6q-7 0-7-8zM${x + 20} 379h4q5 0 5 5t-5 5h-4`} fill={k("blanco")} />
            <path d={`M${x + 7} 370q-4-4 0-8m7 8q-4-4 0-8`} stroke={k("blanco")} strokeWidth="2" fill="none" />
          </g>
        ))}
      </Puesto>

      <Farol x={646} />
      <Farol x={954} />
      <Persona x={690} y={482} camisa="coral" falda="azul" />
      <Persona x={908} y={476} camisa="blanco" sombrero />
      <Persona x={300} y={478} camisa="teal" falda="magenta" pelo="madera" />
      <Persona x={1210} y={480} camisa="sol" falda="teal" />
      <Perro x={968} y={488} />
      <Fuente />
      <Paloma x={612} y={492} />
      <Paloma x={580} y={504} />
      <Paloma x={1050} y={498} />
    </svg>
  );
}
