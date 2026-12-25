const ZOCALOS = [
  ["crema", "azul", "sol"],
  ["teal", "sol", "magenta"],
  ["azul", "blanco", "coral"],
  ["magenta", "rosa", "sol"],
  ["sol", "teal", "blanco"],
];

/** Los rombos de los zócalos. Una sola vez por página, dentro de `.mt-fachadas` o `.mt-tienda`. */
export function ZocaloDefs() {
  return (
    <svg aria-hidden="true" focusable="false" className="absolute size-0">
      <defs>
        {ZOCALOS.map(([base, a, b], i) => (
          <pattern key={i} id={`zocalo-${i + 1}`} width="30" height="36" patternUnits="userSpaceOnUse">
            <path d="M0 0h30v36H0z" fill={`var(--k-${base})`} />
            <path d="M0 0h30v4H0zM15 7l12 13-12 13L3 20z" fill={`var(--k-${a})`} />
            <path d="M15 14l6 6-6 6-6-6z" fill={`var(--k-${b})`} />
          </pattern>
        ))}
      </defs>
    </svg>
  );
}

/** Franja pintada al pie de la pared (1 a 5). */
export function Zocalo({ n, className }: { n: number; className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" className={className}>
      {/* Desde el centro, para que los rombos se corten igual a los dos lados. */}
      <svg x="50%" overflow="visible">
        <rect x="-3000" width="6000" height="36" fill={`url(#zocalo-${n})`} />
      </svg>
    </svg>
  );
}
