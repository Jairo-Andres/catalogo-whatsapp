import type { CSSProperties } from "react";

/** Colores del local según la categoría: pared, toldo y dibujo del zócalo (1 a 5, ver components/store/zocalo). */
const THEMES: Record<string, [muro: string, toldo: string, zocalo: number]> = {
  artesanias: ["sol", "magenta", 2],
  belleza: ["rosa", "teal", 4],
  comida: ["coral", "verde", 1],
  hogar: ["teal", "coral", 5],
  mascotas: ["menta", "coral", 2],
  "reposteria-panaderia": ["rosa", "magenta", 4],
  "ropa-accesorios": ["sol", "azul", 3],
  tecnologia: ["menta", "azul", 3],
  "tienda-de-barrio": ["coral", "azul", 1],
  otros: ["coral", "teal", 5],
};

export function storeTheme(categorySlug: string | null) {
  const [muro, toldo, zocalo] = THEMES[categorySlug ?? ""] ?? THEMES.otros;
  return { style: { "--muro": `var(--k-${muro})`, "--toldo": `var(--k-${toldo})` } as CSSProperties, zocalo };
}
