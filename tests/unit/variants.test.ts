import { describe, expect, it } from "vitest";
import { buildProductFeed } from "@/lib/product-feed";
import type { ProductRow } from "@/lib/queries";
import { matchesSearch } from "@/lib/search";
import { cartCatalog, combineVariants, displayPrice, optionState, parseVariants, type Variant } from "@/lib/variants";

const v = (id: string, size: string, color: string, price: number | null, stock: number | null): Variant => ({
  id,
  size,
  color,
  price,
  stock,
});
const product = (variants: Variant[]): ProductRow => ({
  id: "p1",
  name: "Camiseta",
  description: null,
  category: null,
  price: 40000,
  sale_price: 30000,
  stock: null,
  is_unique: false,
  status: "disponible",
  image_url: "https://x.test/1.webp",
  images: ["https://x.test/1.webp"],
  variants,
});

describe("tallas y colores", () => {
  it("el carrito usa el precio y las unidades de cada opción", () => {
    const image = "https://x.test/1.webp";
    const c = cartCatalog([product([v("a", "M", "Rojo", null, 2), v("b", "L", "Rojo", 35000, 0)])]);
    expect(c).toEqual({
      "p1:a": { name: "Camiseta (M / Rojo)", unitPrice: 30000, available: true, image },
      "p1:b": { name: "Camiseta (L / Rojo)", unitPrice: 35000, available: false, image },
    });
    expect(Object.keys(cartCatalog([product([])]))).toEqual(["p1"]);
  });
  it("muestra “Desde” solo si los precios cambian", () => {
    expect(displayPrice(product([v("a", "M", "", null, 1)]))).toEqual({ price: 40000, salePrice: 30000, from: false });
    expect(displayPrice(product([v("a", "M", "", null, 1), v("b", "L", "", 35000, 1)]))).toEqual({
      price: 30000,
      salePrice: null,
      from: true,
    });
  });
  it("desactiva lo que no tiene unidades y encuentra la opción elegida", () => {
    const list = [v("a", "M", "Rojo", null, 0), v("b", "M", "Azul", null, 1), v("c", "L", "Rojo", null, null)];
    expect(optionState(list, null, null).sizes).toEqual([
      { value: "M", available: true },
      { value: "L", available: true },
    ]);
    expect(optionState(list, "M", null).colors).toEqual([
      { value: "Rojo", available: false },
      { value: "Azul", available: true },
    ]);
    expect(optionState(list, "M", "Rojo").selected).toBeUndefined();
    expect(optionState(list, "L", "Rojo").selected?.id).toBe("c");
  });
  it("crea combinaciones sin repetir las que ya están", () => {
    const first = combineVariants([], "S, M", "Rojo");
    expect(first.map((r) => `${r.size}/${r.color}`)).toEqual(["S/Rojo", "M/Rojo"]);
    expect(combineVariants(first, "m, L", "rojo")).toHaveLength(3);
    expect(combineVariants([], " , ", "")).toEqual([]);
  });
  it("valida lo que llega del formulario", () => {
    const row = { size: "M", color: "", price: "", stock: "3" };
    expect(parseVariants(JSON.stringify([row]))).toEqual({
      variants: [{ size: "M", color: "", price: null, stock: 3 }],
    });
    expect(parseVariants("")).toEqual({ variants: [] });
    for (const bad of [[row, { ...row, size: "m" }], [{ ...row, size: " " }], [{ ...row, stock: "-1" }], "x"]) {
      expect(parseVariants(JSON.stringify(bad)), JSON.stringify(bad)).toHaveProperty("error");
    }
    expect(parseVariants("{mal")).toHaveProperty("error");
  });
  it("el catálogo publica cada opción agrupada con su producto", () => {
    const out = buildProductFeed(
      { name: "Ropa", slug: "ropa", description: null },
      [product([v("a", "M", "Rojo", null, 2), v("b", "L", "", 35000, 0)])],
      "https://sitio.test",
    );
    expect(out.match(/<item>/g)).toHaveLength(2);
    expect(out.match(/<g:item_group_id>p1</g)).toHaveLength(2);
    expect(out).toContain("<g:size>M</g:size>");
    expect(out).toContain("<g:color>Rojo</g:color>");
    expect(out).toContain("<g:sale_price>30000 COP</g:sale_price>");
    expect(out).toContain("<g:price>35000 COP</g:price>");
    expect(out.match(/out_of_stock/g)).toHaveLength(1);
  });
});

describe("buscar en la tienda", () => {
  it("ignora tildes, mayúsculas y orden de las palabras", () => {
    expect(matchesSearch("Pantalón Azul clásico", "azul PANTALON")).toBe(true);
    expect(matchesSearch("Pantalón Azul", "rojo")).toBe(false);
    expect(matchesSearch("Lo que sea", "")).toBe(true);
  });
});
