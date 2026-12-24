declare global {
  interface Window {
    __suggestFails?: boolean;
  }
}

let n = 0;

/** Sugerencia falsa: cada llamada devuelve textos distintos. */
export async function suggestFromPhoto() {
  if (window.__suggestFails) return { error: "La IA está ocupada. Escribe los datos a mano o intenta de nuevo." };
  n++;
  return {
    id: "00000000-0000-4000-8000-000000000001",
    suggestion: { nombre: `Nombre ${n}`, descripcion: `Descripción ${n}`, categoria: `Categoría ${n}` },
  };
}
