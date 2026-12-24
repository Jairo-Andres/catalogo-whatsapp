import { readFileSync } from "node:fs";
import { EventEmitter } from "node:events";
import type { request } from "node:https";
import { describe, expect, it, vi } from "vitest";
import { decodeCsv, htmlToText, parseCsv, parseMoney } from "@/lib/import/csv";
import { downloadPhoto, photoSource, sniffImage } from "@/lib/import/photo";
import { planImport } from "@/lib/import/plan";
import { readImportFile } from "@/lib/import/products";
import { safeLookup } from "@/lib/webhooks/deliver";

const rowsOf = (csv: string) => {
  const f = readImportFile(csv);
  if ("error" in f) throw new Error(f.error);
  return f.rows;
};

describe("leer CSV", () => {
  it("respeta comillas, saltos de línea, BOM y separador", () => {
    expect(parseCsv('\uFEFFa;b\r\n"x;1";"dice ""hola""\nadiós"\r\n;\r\n')).toEqual([
      ["a", "b"],
      ["x;1", 'dice "hola"\nadiós'],
    ]);
    expect(parseCsv("a,b\n1,2")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });
  it("lee archivos de Excel en Windows-1252", () => {
    expect(decodeCsv(new Uint8Array([0x54, 0x65, 0xf1, 0x69, 0x72]).buffer)).toBe("Teñir");
    expect(decodeCsv(new TextEncoder().encode("Teñir").buffer as ArrayBuffer)).toBe("Teñir");
  });
  it("entiende precios con miles y decimales", () => {
    const ok: [string, number][] = [
      ["60000", 60000],
      ["60000.00", 60000],
      ["$ 60.000", 60000],
      ["60,000.00", 60000],
      ["1.250.000,50", 1250001],
      ["1.000.000", 1000000],
      ["0", 0],
    ];
    for (const [raw, n] of ok) expect(parseMoney(raw), raw).toBe(n);
    for (const raw of ["", "gratis", "-5", "1.00.0", "99999999999"]) expect(parseMoney(raw), raw).toBeNull();
  });
  it("pasa HTML a texto sin dejar scripts", () => {
    expect(htmlToText("<p>Pan &amp; queso</p><script>alert(1)</script><ul><li>Uno</li><li>Dos</li></ul>")).toBe(
      "Pan & queso\n• Uno\n• Dos",
    );
  });
});

describe("Shopify", () => {
  const csv = [
    "Handle,Title,Body (HTML),Option1 Name,Option1 Value,Option2 Name,Option2 Value,Variant Inventory Tracker,Variant Inventory Qty,Variant Inventory Policy,Variant Price,Variant Compare At Price,Image Src,Image Position,Status",
    "buzo,Buzo,<p>Gris</p>,Size,M,Color,Rojo,shopify,3,deny,60000.00,80000.00,https://cdn.shopify.com/b.jpg,2,active",
    "buzo,,,,L,,Rojo,shopify,-1,deny,65000.00,,https://cdn.shopify.com/a.jpg,1,",
    "gorra,Gorra,,Title,Default Title,,,,,,25000,,,,active",
    "viejo,Viejo,,Title,Default Title,,,,,,1000,,,,draft",
  ].join("\n");

  it("agrupa variantes, separa talla y color, y ordena las fotos", () => {
    const [buzo, gorra, viejo] = rowsOf(csv);
    expect(buzo.item).toEqual({
      external_id: "shopify:buzo",
      name: "Buzo",
      description: "Gris",
      price: 60000,
      sale_price: null,
      variants: [
        { size: "M", color: "Rojo", price: 60000, stock: 3 },
        { size: "L", color: "Rojo", price: 65000, stock: 0 },
      ],
    });
    expect(buzo.images).toEqual(["https://cdn.shopify.com/a.jpg", "https://cdn.shopify.com/b.jpg"]);
    expect(gorra.item).toMatchObject({ price: 25000, sale_price: null, stock: null });
    expect(gorra.item!.variants).toBeUndefined();
    expect(viejo).toMatchObject({ item: null, skipped: "No está activo en Shopify" });
  });
  it("acepta los encabezados nuevos y el descuento", () => {
    const [p] = rowsOf(
      "Title,URL handle,Price,Compare-at price,Inventory quantity,Product image URL\nTaza,taza,20000,25000,4,https://x.test/t.png",
    );
    expect(p.item).toMatchObject({ price: 25000, sale_price: 20000, stock: 4 });
  });
  it("sin columna de stock no lo toca", () => {
    const [p] = rowsOf("Handle,Title,Variant Price,Option1 Name,Option1 Value\nx,Xícara,1000,Size,M\nx,,1000,,L");
    expect(p.item!.variants).toEqual([
      { size: "M", color: "", price: null },
      { size: "L", color: "", price: null },
    ]);
  });
});

describe("WooCommerce", () => {
  it("une variaciones por SKU o por id del padre, en español o inglés", () => {
    const rows = rowsOf(
      [
        "ID,Tipo,SKU,Nombre,Publicado,Descripción,¿Existencias?,Inventario,Precio rebajado,Precio normal,Imágenes,Superior,Nombre del atributo 1,Valor(es) del atributo 1",
        '10,variable,CAM,Camiseta,1,Linda\\nSuave,1,,,,"https://x.test/1.jpg, https://x.test/2.jpg",,Talla,"S, M"',
        "11,variation,,Camiseta - S,1,,1,2,,30000,,CAM,Talla,S",
        "12,variation,,Camiseta - M,1,,0,,,30000,,id:10,Talla,M",
        "13,simple,,Oculto,0,,1,,,1000,,,,",
        "14,variation,,Suelta,1,,1,,,1000,,id:99,Talla,M",
      ].join("\n"),
    );
    expect(rows[0].item).toEqual({
      external_id: "woo:10",
      name: "Camiseta",
      description: "Linda\nSuave",
      price: 30000,
      sale_price: null,
      variants: [
        { size: "S", color: "", price: null, stock: 2 },
        { size: "M", color: "", price: null, stock: 0 },
      ],
    });
    expect(rows[0].images).toHaveLength(2);
    expect(rows[1].skipped).toContain("No está publicado");
    expect(rows[2].errors[0]).toContain("producto principal (id:99)");
  });
});

describe("archivo propio", () => {
  it("la plantilla que se descarga se importa sin errores", () => {
    const rows = rowsOf(readFileSync("public/plantilla-productos.csv", "utf8"));
    expect(rows.map((r) => r.errors)).toEqual([[], []]);
    expect(rows[0].item).toMatchObject({
      external_id: "CAM-01",
      price: 40000,
      sale_price: 32000,
      variants: [
        { size: "M", color: "Negro", price: null, stock: 5 },
        { size: "L", color: "Negro", price: null, stock: 3 },
      ],
    });
    expect(rows[1].item).toMatchObject({ price: 48000, variants: [] });
  });
  it("señala cada error con su línea", () => {
    const rows = rowsOf(
      "codigo,nombre,precio,precio_oferta,stock,talla\n1,Pan,abc,,,\n2,Queso,5000,6000,dos,\n3,,1000,,,\n4,Jean,90000,,1,M\n4,,,,1,m",
    );
    expect(rows[0].errors).toEqual(["Precio no válido: “abc”"]);
    expect(rows[1].errors).toEqual(["Stock no válido: “dos”"]);
    expect(rows[1].line).toBe(3);
    expect(rows[2].errors).toContain("Falta el nombre");
    expect(rows[3].errors).toContain("Hay combinaciones de talla y color repetidas");
  });
  it("rechaza archivos vacíos o con otras columnas", () => {
    expect(readImportFile("nombre,precio")).toHaveProperty("error");
    expect(readImportFile("a,b\n1,2")).toHaveProperty("error");
  });
});

describe("vista previa", () => {
  it("distingue nuevos, repetidos y los que no caben", () => {
    const existing = Array.from({ length: 59 }, (_, i) => ({ name: `P${i}`, external_id: i ? `c${i}` : null }));
    const plan = planImport("codigo,nombre,precio\nc1,Uno,1000\nx1,P0,1000\nx2,Dos,1000\nx3,,1", existing);
    if ("error" in plan) throw new Error(plan.error);
    const kind = Object.fromEntries(plan.rows.map((r) => [r.line, r.kind]));
    expect(kind).toEqual({ 2: "actualiza", 3: "nuevo", 4: "omitido", 5: "error" });
    expect(plan.rows[0].kind).toBe("error"); // lo que hay que corregir va primero
    expect(plan.rows.find((r) => r.line === 3)!.warnings.join()).toContain("Ya tienes un producto");
  });
});

describe("traer fotos", () => {
  const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
  type Reply = { status: number; location?: string; body?: Buffer };
  const fake = (replies: Reply[]) => {
    const urls: string[] = [];
    const fn = vi.fn((url: string, options: { lookup: unknown }, cb: (r: unknown) => void) => {
      const reply = replies[urls.length];
      urls.push(url);
      expect(options.lookup).toBe(safeLookup);
      const req = Object.assign(new EventEmitter(), {
        end() {
          const res = Object.assign(new EventEmitter(), {
            statusCode: reply.status,
            headers: { location: reply.location },
            destroy: vi.fn(),
          });
          cb(res);
          if (reply.body) res.emit("data", reply.body);
          res.emit("end");
        },
      });
      return req;
    });
    return { urls, send: fn as unknown as typeof request };
  };

  it("reconoce el tipo por el contenido", () => {
    expect(sniffImage(JPEG)).toBe("image/jpeg");
    expect(sniffImage(Buffer.from("<svg onload=alert(1)>"))).toBeNull();
  });
  it("sigue una redirección pública y pide a Shopify la foto reducida", async () => {
    const { urls, send } = fake([
      { status: 302, location: "https://cdn.shopify.com/a.jpg?v=1" },
      { status: 200, body: JPEG },
    ]);
    expect((await downloadPhoto("https://tienda.example/a.jpg", send)).type).toBe("image/jpeg");
    expect(urls[1]).toBe("https://cdn.shopify.com/a.jpg?v=1&width=1600");
    expect(photoSource("https://otra.example/a.jpg")).toBe("https://otra.example/a.jpg");
  });
  it("no llega a redes internas, ni por redirección", async () => {
    const { urls, send } = fake([{ status: 302, location: "https://169.254.169.254/latest" }]);
    await expect(downloadPhoto("https://10.0.0.1/a.jpg", send)).rejects.toThrow("pública");
    expect(urls).toHaveLength(0);
    await expect(downloadPhoto("https://tienda.example/a.jpg", send)).rejects.toThrow("pública");
    expect(urls).toHaveLength(1);
  });
  it("rechaza lo que no es foto, lo muy pesado y los errores del servidor", async () => {
    const url = "https://tienda.example/a";
    await expect(downloadPhoto(url, fake([{ status: 200, body: Buffer.from("hola") }]).send)).rejects.toThrow("JPG");
    await expect(
      downloadPhoto(url, fake([{ status: 200, body: Buffer.alloc(4 * 1024 * 1024 + 1) }]).send),
    ).rejects.toThrow("4 MB");
    await expect(downloadPhoto(url, fake([{ status: 404 }]).send)).rejects.toThrow("404");
  });
});
