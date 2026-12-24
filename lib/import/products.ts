import { LIMITS } from "@/lib/site";
import { charCount } from "@/lib/validators";
import { htmlToText, parseCsv, parseMoney } from "./csv";

export type ImportSource = "shopify" | "woocommerce" | "propio";
export const SOURCE_LABEL: Record<ImportSource, string> = {
  shopify: "Shopify",
  woocommerce: "WooCommerce",
  propio: "MiTiendaW",
};

/** Producto listo para private.import_products. Lo que no trae el archivo no se envía. */
export type ImportItem = {
  external_id: string;
  name: string;
  description?: string | null;
  category?: string | null;
  price: number;
  sale_price: number | null;
  stock?: number | null;
  variants?: { size: string; color: string; price: number | null; stock?: number | null }[];
};

export type ImportRow = {
  /** Línea del archivo, como se ve en Excel (el encabezado es la 1). */
  line: number;
  name: string;
  item: ImportItem | null;
  images: string[];
  errors: string[];
  warnings: string[];
  /** No se importa, pero no es un error (borrador o tipo no compatible). */
  skipped?: string;
};

export type ImportFile = { source: ImportSource; rows: ImportRow[] } | { error: string };

// Encabezados aceptados, sin tildes ni mayúsculas. Shopify y WooCommerce cambian según versión e idioma.
const SHOPIFY = {
  handle: ["handle", "url handle"],
  title: ["title"],
  body: ["body (html)", "description"],
  // "Type" lo escribe el vendedor; "Product category" es el árbol largo de Shopify.
  category: ["type"],
  status: ["status"],
  published: ["published", "published on online store"],
  price: ["variant price", "price"],
  compare: ["variant compare at price", "compare-at price"],
  tracker: ["variant inventory tracker", "inventory tracker"],
  policy: ["variant inventory policy", "continue selling when out of stock"],
  qty: ["variant inventory qty", "inventory quantity"],
  image: ["image src", "product image url"],
  imagePosition: ["image position"],
  gift: ["gift card"],
};
const WOO = {
  id: ["id"],
  type: ["type", "tipo"],
  sku: ["sku"],
  name: ["name", "nombre"],
  published: ["published", "publicado"],
  short: ["short description", "descripcion corta"],
  body: ["description", "descripcion"],
  category: ["categories", "categorias"],
  inStock: ["in stock?", "¿existencias?", "¿en inventario?", "¿hay existencias?"],
  stock: ["stock", "inventario", "existencias"],
  sale: ["sale price", "precio rebajado"],
  regular: ["regular price", "precio normal"],
  images: ["images", "imagenes"],
  parent: ["parent", "superior", "principal"],
};
const OWN = {
  id: ["codigo", "sku", "id", "referencia"],
  name: ["nombre", "producto"],
  body: ["descripcion"],
  category: ["categoria"],
  price: ["precio"],
  sale: ["precio_oferta", "precio oferta", "oferta"],
  stock: ["stock", "cantidad", "unidades", "inventario"],
  size: ["talla", "tamano", "sabor"],
  color: ["color"],
  images: ["fotos", "foto", "imagen", "imagenes"],
};

export const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

type Has = (names: readonly string[]) => boolean;
type Line = { line: number; get: (names: readonly string[]) => string };

export function readImportFile(text: string): ImportFile {
  const rows = parseCsv(text);
  if (rows.length < 2) return { error: "El archivo está vacío o solo tiene el encabezado." };
  if (rows.length > 5000) return { error: "El archivo tiene demasiadas filas (máximo 5.000)." };
  const header = rows[0].map(normalize);
  const has = (names: readonly string[]) => names.some((n) => header.includes(n));
  const lines: Line[] = rows.slice(1).map((cells, i) => ({
    line: i + 2,
    get: (names) => {
      for (const n of names) {
        const v = cells[header.indexOf(n)]?.trim();
        if (header.includes(n) && v) return v;
      }
      return "";
    },
  }));

  if (has(SHOPIFY.handle) && has(SHOPIFY.title)) return { source: "shopify", rows: fromShopify(lines, has) };
  if (has(WOO.type) && has(WOO.regular)) return { source: "woocommerce", rows: fromWoo(lines, has) };
  if (has(OWN.name) && has(OWN.price)) return { source: "propio", rows: fromOwn(lines, has) };
  return {
    error: "No reconocemos las columnas. Usa la plantilla, o exporta los productos desde Shopify o WooCommerce.",
  };
}

type RawVariant = {
  line: number;
  size: string;
  color: string;
  price: string;
  /** Precio de oferta; vacío si no hay. */
  sale: string;
  /** undefined = el archivo no lo trae; null = sin control. */
  stock: number | null | undefined;
  badStock?: string;
};
type RawProduct = {
  line: number;
  externalId: string;
  name: string;
  description?: string;
  category?: string;
  images: string[];
  variants: RawVariant[];
  hasOptions: boolean;
  skipped?: string;
};

/** Une las filas de un producto, valida y deja precio, oferta, stock y variantes como los guarda la base. */
function assemble(p: RawProduct): ImportRow {
  const errors: string[] = [];
  const warnings: string[] = [];
  const out: ImportRow = { line: p.line, name: p.name || p.externalId, item: null, images: [], errors, warnings };
  if (p.skipped) return { ...out, skipped: p.skipped };

  if (charCount(p.name) < 2) errors.push("Falta el nombre");
  if (charCount(p.externalId) > 120) errors.push("El código es demasiado largo");
  let name = p.name;
  if (charCount(name) > 80) {
    name = [...name].slice(0, 80).join("").trim();
    warnings.push("El nombre se corta a 80 letras");
  }
  let description = p.description;
  if (description && charCount(description) > 1000) {
    description = [...description].slice(0, 999).join("") + "…";
    warnings.push("La descripción se corta a 1.000 letras");
  }
  if (!p.variants.length) errors.push("El producto no tiene precio");
  if (p.variants.length > LIMITS.variantsPerProduct) {
    errors.push(`Tiene ${p.variants.length} opciones y el máximo es ${LIMITS.variantsPerProduct}`);
  }

  const priced = p.variants.map((v) => {
    const at = p.variants.length > 1 ? ` (línea ${v.line})` : "";
    const price = parseMoney(v.price);
    const sale = v.sale ? parseMoney(v.sale) : null;
    if (price === null) errors.push(v.price ? `Precio no válido: “${v.price}”${at}` : `Falta el precio${at}`);
    if (v.sale && sale === null) errors.push(`Precio de oferta no válido: “${v.sale}”${at}`);
    if (v.badStock) errors.push(`Stock no válido: “${v.badStock}”${at}`);
    if (typeof v.stock === "number" && v.stock > 100_000) errors.push(`Stock demasiado alto${at}`);
    if (charCount(v.size) > 40 || charCount(v.color) > 40) errors.push(`Talla o color de más de 40 letras${at}`);
    if (p.hasOptions && !v.size && !v.color) errors.push(`Falta la talla o el color${at}`);
    if (price !== null && sale !== null && sale >= price) {
      warnings.push(`La oferta no es menor que el precio y se ignora${at}`);
      return { ...v, price, sale: null };
    }
    return { ...v, price: price ?? 0, sale };
  });
  const seen = new Set(priced.map((v) => normalize(`${v.size}\n${v.color}`)));
  if (p.hasOptions && seen.size < priced.length) errors.push("Hay combinaciones de talla y color repetidas");
  if (errors.length) return { ...out, name };

  const first = priced[0];
  if (priced.some((v) => v.price > 0 && v.price < 500)) {
    warnings.push("Precio muy bajo: confirma que esté en pesos colombianos");
  }
  const same = priced.every((v) => v.price === first.price && v.sale === first.sale);
  const item: ImportItem = {
    external_id: p.externalId,
    name,
    // Con precios distintos, el producto lleva el más bajo y cada opción el suyo.
    price: same ? first.price : Math.min(...priced.map((v) => v.sale ?? v.price)),
    sale_price: same ? first.sale : null,
  };
  if (description !== undefined) item.description = description || null;
  if (p.category !== undefined) item.category = [...p.category].slice(0, 40).join("").trim() || null;
  if (p.hasOptions) {
    item.variants = priced.map((v) => ({
      size: v.size,
      color: v.color,
      price: same ? null : (v.sale ?? v.price),
      ...(v.stock !== undefined && { stock: v.stock }),
    }));
  } else {
    if (first.stock !== undefined) item.stock = first.stock;
  }
  const images: string[] = [];
  for (const url of new Set(p.images)) {
    if (/^https:\/\//i.test(url) && url.length <= 2000) images.push(url);
    else warnings.push("Una foto no se puede traer: su dirección debe empezar por https://");
  }
  if (images.length > LIMITS.imagesPerProduct) {
    warnings.push(`Tiene ${images.length} fotos: se traen las primeras ${LIMITS.imagesPerProduct}`);
  }
  return { ...out, name, item, images: images.slice(0, LIMITS.imagesPerProduct) };
}

/** Reparte las opciones de la otra tienda: el color va aparte y lo demás se une en "talla". */
function toSizeColor(options: { name: string; value: string }[]): { size: string; color: string } {
  const used = options.filter((o) => o.value && normalize(o.value) !== "default title");
  const isColor = (o: { name: string }) => /^colou?r(es|s)?$/.test(normalize(o.name));
  return {
    color: used.find(isColor)?.value ?? "",
    size: used
      .filter((o) => !isColor(o))
      .map((o) => o.value)
      .join(" / "),
  };
}

function group(lines: Line[], keyOf: (l: Line) => string): Map<string, Line[]> {
  const out = new Map<string, Line[]>();
  for (const l of lines) {
    const k = keyOf(l);
    out.set(k, [...(out.get(k) ?? []), l]);
  }
  return out;
}

function fromShopify(lines: Line[], has: Has): ImportRow[] {
  const hasTracker = has(SHOPIFY.tracker);
  return [...group(lines, (l) => l.get(SHOPIFY.handle))].map(([handle, ls]) => {
    const head = ls.find((l) => l.get(SHOPIFY.title)) ?? ls[0];
    const name = head.get(SHOPIFY.title);
    // El nombre de la opción solo viene en la primera fila del producto.
    const names = [1, 2, 3].map((n) => head.get([`option${n} name`]));
    const priced = ls.filter((l) => l.get(SHOPIFY.price));
    const variants = priced.map((l): RawVariant => {
      const price = l.get(SHOPIFY.price);
      const compare = l.get(SHOPIFY.compare);
      const onSale = compare !== "" && (parseMoney(compare) ?? 0) > (parseMoney(price) ?? 0);
      const qty = l.get(SHOPIFY.qty);
      const keepsSelling = ["continue", "true"].includes(normalize(l.get(SHOPIFY.policy)));
      const tracked = !keepsSelling && qty !== "" && (!hasTracker || l.get(SHOPIFY.tracker) !== "");
      return {
        line: l.line,
        ...toSizeColor(names.map((n, i) => ({ name: n, value: l.get([`option${i + 1} value`]) }))),
        price: onSale ? compare : price,
        sale: onSale ? price : "",
        ...readStock(tracked ? qty : "", has(SHOPIFY.qty)),
      };
    });
    const images = ls
      .filter((l) => l.get(SHOPIFY.image))
      .sort((a, b) => Number(a.get(SHOPIFY.imagePosition)) - Number(b.get(SHOPIFY.imagePosition)))
      .map((l) => l.get(SHOPIFY.image));
    const status = normalize(head.get(SHOPIFY.status));
    return assemble({
      line: head.line,
      externalId: `shopify:${handle}`,
      name,
      category: has(SHOPIFY.category) ? head.get(SHOPIFY.category) : undefined,
      description: has(SHOPIFY.body) ? htmlToText(head.get(SHOPIFY.body)) : undefined,
      images,
      variants,
      hasOptions: variants.length > 1 || variants.some((v) => v.size !== "" || v.color !== ""),
      skipped: !handle
        ? "La fila no tiene Handle"
        : normalize(head.get(SHOPIFY.gift)) === "true"
          ? "Es una tarjeta de regalo"
          : status === "draft" || status === "archived" || status === "unlisted"
            ? "No está activo en Shopify"
            : undefined,
    });
  });
}

function fromWoo(lines: Line[], has: Has): ImportRow[] {
  const isVariation = (l: Line) => /^variation|^variacion/.test(normalize(l.get(WOO.type)));
  const attributes = (l: Line) =>
    [1, 2, 3, 4].map((n) => ({
      name: l.get([`attribute ${n} name`, `nombre del atributo ${n}`]),
      value: l.get([`attribute ${n} value(s)`, `valor(es) del atributo ${n}`]),
    }));
  // "Parent" trae el SKU del padre o "id:123".
  const children = group(lines.filter(isVariation), (l) => normalize(l.get(WOO.parent)));
  const toVariant = (l: Line, withOptions: boolean): RawVariant => {
    const out = ["0", "no", "false"].includes(normalize(l.get(WOO.inStock)));
    return {
      line: l.line,
      ...(withOptions ? toSizeColor(attributes(l)) : { size: "", color: "" }),
      price: l.get(WOO.regular),
      sale: l.get(WOO.sale),
      ...readStock(l.get(WOO.stock) || (out ? "0" : ""), has(WOO.stock)),
    };
  };
  const used = new Set<Line>();
  const rows = lines
    .filter((l) => !isVariation(l))
    .map((l) => {
      const id = l.get(WOO.id);
      const sku = l.get(WOO.sku);
      const type = normalize(l.get(WOO.type));
      const kids = [
        ...new Set([
          ...(id ? (children.get(`id:${id}`) ?? []) : []),
          ...(sku ? (children.get(normalize(sku)) ?? []) : []),
        ]),
      ].sort((a, b) => a.line - b.line);
      kids.forEach((k) => used.add(k));
      const variable = type.startsWith("variable");
      const published = normalize(l.get(WOO.published));
      return assemble({
        line: l.line,
        externalId: id ? `woo:${id}` : `woo:${sku || normalize(l.get(WOO.name))}`,
        name: l.get(WOO.name),
        // "Ropa > Camisetas, Ofertas": la primera, y de ella lo más específico.
        category: has(WOO.category) ? (l.get(WOO.category).split(",")[0].split(">").at(-1) ?? "").trim() : undefined,
        description: has(WOO.body) || has(WOO.short) ? htmlToText(l.get(WOO.body) || l.get(WOO.short)) : undefined,
        images: l.get(WOO.images).split(/,\s*/).filter(Boolean),
        variants: variable ? kids.map((k) => toVariant(k, true)) : [toVariant(l, false)],
        hasOptions: variable,
        skipped: /grouped|external|agrupado|externo|afiliado/.test(type)
          ? "Producto agrupado o externo: no se puede vender aquí"
          : published && published !== "1" && published !== "true"
            ? "No está publicado en WooCommerce"
            : undefined,
      });
    });
  const orphans = lines
    .filter((l) => isVariation(l) && !used.has(l))
    .map((l) => ({
      line: l.line,
      name: l.get(WOO.name) || "Variación",
      item: null,
      images: [],
      warnings: [],
      errors: [`Falta en el archivo el producto principal (${l.get(WOO.parent) || "sin código"})`],
    }));
  return [...rows, ...orphans];
}

function fromOwn(lines: Line[], has: Has): ImportRow[] {
  const code = (l: Line) => l.get(OWN.id) || `nombre:${normalize(l.get(OWN.name))}`;
  const optionColumns = has(OWN.size) || has(OWN.color);
  return [...group(lines, code)].map(([externalId, ls]) => {
    const head = ls.find((l) => l.get(OWN.name)) ?? ls[0];
    const variants = ls.map((l) => ({
      line: l.line,
      size: l.get(OWN.size),
      color: l.get(OWN.color),
      // En las filas de opciones basta escribir lo que cambia.
      price: l.get(OWN.price) || head.get(OWN.price),
      sale: l.get(OWN.sale) || (l.get(OWN.price) ? "" : head.get(OWN.sale)),
      ...readStock(l.get(OWN.stock), has(OWN.stock)),
    }));
    const row = assemble({
      line: head.line,
      externalId,
      name: head.get(OWN.name),
      category: has(OWN.category) ? head.get(OWN.category) : undefined,
      description: has(OWN.body) ? htmlToText(head.get(OWN.body)) : undefined,
      images: ls.flatMap((l) => l.get(OWN.images).split(/[\s|]+/)).filter(Boolean),
      variants,
      hasOptions: ls.length > 1 || variants.some((v) => v.size !== "" || v.color !== ""),
    });
    // Un archivo con columnas de talla y color que vienen vacías significa "sin opciones".
    if (row.item && optionColumns && !row.item.variants) row.item.variants = [];
    return row;
  });
}

function readStock(raw: string, present: boolean): { stock: number | null | undefined; badStock?: string } {
  if (raw === "") return { stock: present ? null : undefined };
  const n = Number(raw.replace(",", "."));
  if (!Number.isFinite(n)) return { stock: null, badStock: raw };
  return { stock: Math.max(0, Math.trunc(n)) }; // las tiendas exportan negativos cuando sobrevenden
}
