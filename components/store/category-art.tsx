/** Un dibujo por categoría de tienda. Decorativo: el nombre va siempre al lado. */

const C = {
  azul: "#1f57c4",
  cielo: "#cfe3fb",
  magenta: "#c2185b",
  rosa: "#f59bbd",
  sol: "#f7c325",
  teal: "#1f9f83",
  menta: "#8ed9b8",
  coral: "#ef7350",
  crema: "#fff1d6",
  madera: "#7a431a",
  noche: "#1a2036",
  blanco: "#ffffff",
};

const ART: Record<string, [string, React.ReactNode]> = {
  todas: [
    C.azul,
    <>
      <path d="M14 30h36v22H14z" fill={C.crema} />
      <path d="M36 36h9v16h-9z" fill={C.madera} />
      <path d="M18 36h13v10H18z" fill={C.cielo} />
      <path d="M11 16h42l3 12H8z" fill={C.sol} />
      <path
        d="M8 28h9.600a4.800 4.800 0 0 1-9.600 0zM27.200 28h9.600a4.800 4.800 0 0 1-9.600 0zM46.400 28H56a4.800 4.800 0 0 1-9.600 0z"
        fill={C.sol}
      />
      <path
        d="M17.600 28h9.600a4.800 4.800 0 0 1-9.600 0zM36.800 28h9.600a4.800 4.800 0 0 1-9.600 0z"
        fill={C.blanco}
      />
    </>,
  ],
  artesanias: [
    C.sol,
    <>
      <path d="M21 32q-3-20 11-21 14 1 11 21" fill="none" stroke={C.magenta} strokeWidth="4" />
      <path d="M14 28h36l3 16q-3 11-21 11T11 44z" fill={C.magenta} />
      <path d="M12 38l5-5 5 5 5-5 5 5 5-5 5 5 5-5 5 5v5l-5 5-5-5-5 5-5-5-5 5-5-5-5 5-5-5z" fill={C.teal} />
    </>,
  ],
  belleza: [
    C.rosa,
    <>
      <path d="M17 34h14v20H17z" fill={C.noche} />
      <path d="M19 26h10v8H19z" fill={C.sol} />
      <path d="M20 26V15l8-5v16z" fill={C.magenta} />
      <path d="M36 30h14q3 2 3 6v18H33V36q0-4 3-6z" fill={C.blanco} />
      <path d="M38 22h10v8H38z" fill={C.teal} />
      <path d="M43 37q5 6 0 11-5-5 0-11z" fill={C.teal} />
    </>,
  ],
  comida: [
    C.coral,
    <>
      <path
        d="M24 20q-4-4 0-9M32 20q-4-4 0-9M40 20q-4-4 0-9"
        stroke={C.blanco}
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <path d="M10 32h6v6h-6zM48 32h6v6h-6z" fill={C.noche} />
      <path d="M14 29h36v14q0 10-10 10H24q-10 0-10-10z" fill={C.noche} />
      <path d="M12 25h40v5H12z" fill={C.sol} />
      <path d="M20 42l4-4 4 4-4 4zM28 42l4-4 4 4-4 4zM36 42l4-4 4 4-4 4z" fill={C.sol} />
    </>,
  ],
  hogar: [
    C.menta,
    <>
      <path d="M26 10h12l7 17H19z" fill={C.sol} />
      <path d="M32 27v20" stroke={C.madera} strokeWidth="4" />
      <path d="M10 38q0-5 5-5t5 5v5h24v-5q0-5 5-5t5 5v13H10z" fill={C.azul} />
      <path d="M20 40h24v7H20z" fill={C.cielo} />
      <path d="M14 51h5v4h-5zM45 51h5v4h-5z" fill={C.madera} />
    </>,
  ],
  mascotas: [
    C.teal,
    <>
      <path d="M13 20l4-9 11 8h8l11-8 4 9q6 34-19 34T13 20z" fill={C.crema} />
      <path d="M13 20l4-9 11 8q-2 14-13 14-3-6-2-13z" fill={C.coral} />
      <circle cx="24" cy="32" r="2.600" fill={C.noche} />
      <circle cx="40" cy="32" r="2.600" fill={C.noche} />
      <path d="M28 38h8l-4 5z" fill={C.magenta} />
      <path d="M32 43q-3 5-7 2M32 43q3 5 7 2" stroke={C.noche} strokeWidth="2" fill="none" strokeLinecap="round" />
    </>,
  ],
  "reposteria-panaderia": [
    C.magenta,
    <>
      <path d="M19 36h26l-4 18H23z" fill={C.sol} />
      <path d="M25 37l1 17M32 37v17M39 37l-1 17" stroke={C.coral} strokeWidth="2.500" />
      <path d="M16 38q-3-9 6-11 0-8 10-12 10 4 10 12 9 2 6 11z" fill={C.crema} />
      <circle cx="32" cy="14" r="5" fill={C.coral} />
      <path d="M24 31h4M35 27h4M31 34h4" stroke={C.magenta} strokeWidth="2.500" strokeLinecap="round" />
    </>,
  ],
  "ropa-accesorios": [
    C.cielo,
    <>
      <path d="M32 18v-3a4 4 0 1 1 4-4" fill="none" stroke={C.madera} strokeWidth="3" strokeLinecap="round" />
      <path d="M24 17q8 6 16 0l14 8-6 11-5-3v21H21V33l-5 3-6-11z" fill={C.azul} />
      <path d="M21 38h22v6H21z" fill={C.sol} />
    </>,
  ],
  tecnologia: [
    C.noche,
    <>
      <path d="M15 38V31a17 17 0 0 1 34 0v7" fill="none" stroke={C.cielo} strokeWidth="5" />
      <rect x="9" y="34" width="12" height="18" rx="5" fill={C.coral} />
      <rect x="43" y="34" width="12" height="18" rx="5" fill={C.coral} />
      <path
        d="M32 30v10a4 4 0 1 1-3-3.900V26l10-2v10"
        fill="none"
        stroke={C.sol}
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </>,
  ],
  "tienda-de-barrio": [
    C.sol,
    <>
      <path d="M22 26q0-14 10-14t10 14" fill="none" stroke={C.madera} strokeWidth="3.500" />
      <circle cx="22" cy="28" r="7" fill={C.magenta} />
      <circle cx="42" cy="28" r="7" fill={C.coral} />
      <path d="M29 32V17q3-4 6 0v15z" fill={C.crema} />
      <path d="M10 31h44l-5 23H15z" fill={C.madera} />
      <path d="M13 38h38M14 46h36" stroke={C.coral} strokeWidth="3" />
    </>,
  ],
  otros: [
    C.azul,
    <>
      <path d="M12 26h40v27H12z" fill={C.coral} />
      <path d="M9 19h46v9H9z" fill={C.crema} />
      <path d="M28 19h8v34h-8z" fill={C.sol} />
      <path d="M32 19q-14-1-10-9 6-3 10 9 4-12 10-9 4 8-10 9z" fill={C.sol} />
    </>,
  ],
};

export function CategoryArt({ slug }: { slug?: string }) {
  const [bg, art] = ART[slug ?? "todas"] ?? ART.otros;
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="16" fill={bg} />
      {art}
    </svg>
  );
}
