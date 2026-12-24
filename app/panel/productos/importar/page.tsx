import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import { ProductImport } from "@/components/panel/product-import";
import { requireStore } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Importar productos" };

export default async function ImportarPage() {
  const { store } = await requireStore("/panel/productos/importar");
  const supabase = await createClient();
  const { data, error } = await supabase.from("products").select("name, external_id").eq("store_id", store.id);
  return (
    <div className="grid max-w-3xl gap-6">
      <div className="grid gap-2">
        <Link
          href="/panel/productos"
          className="inline-flex min-h-11 w-fit items-center gap-1 font-bold underline-offset-4 hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="size-4" /> Productos
        </Link>
        <h1 className="ja-display text-3xl">Importar productos</h1>
        <p className="text-fg-muted">
          Sube el archivo CSV que exportas de Shopify o WooCommerce, o el tuyo. Antes de guardar verás qué se crea, qué
          se actualiza y qué hay que corregir.
        </p>
      </div>
      <details className="ja-card">
        <summary className="min-h-11 cursor-pointer content-center font-bold">¿De dónde saco el archivo?</summary>
        <dl className="grid gap-3 pt-2">
          <div>
            <dt className="font-bold">Shopify</dt>
            <dd className="text-fg-muted">Productos → Exportar → CSV simple.</dd>
          </div>
          <div>
            <dt className="font-bold">WooCommerce</dt>
            <dd className="text-fg-muted">Productos → Exportar → Generar CSV, con todas las columnas.</dd>
          </div>
          <div>
            <dt className="font-bold">Excel o Google Sheets</dt>
            <dd className="grid gap-2 text-fg-muted">
              Llena la plantilla y guárdala como CSV. Repite el código en cada fila para poner varias tallas o colores.
              <a
                href="/plantilla-productos.csv"
                download
                className="inline-flex min-h-11 w-fit items-center gap-2 font-bold text-ink-b underline underline-offset-4"
              >
                <Download aria-hidden="true" className="size-4" /> Descargar plantilla
              </a>
            </dd>
          </div>
        </dl>
      </details>
      {error ? (
        <p role="alert" className="ja-card font-bold text-status-bad">
          No pudimos cargar tus productos. Intenta de nuevo en un momento.
        </p>
      ) : (
        <ProductImport storeId={store.id} existing={data} />
      )}
    </div>
  );
}
