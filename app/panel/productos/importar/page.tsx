import { Download } from "lucide-react";
import { BackLink, PageHead } from "@/components/panel/page-head";
import { ProductImport } from "@/components/panel/product-import";
import { requireStore } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Importar productos" };

export default async function ImportarPage() {
  const { store } = await requireStore("/panel/productos/importar");
  const supabase = await createClient();
  const { data, error } = await supabase.from("products").select("name, external_id").eq("store_id", store.id);
  return (
    <div className="grid grid-cols-1 gap-6">
      <BackLink href="/panel/productos">Productos</BackLink>
      <PageHead title="Importar productos">
        Sube el archivo CSV que exportas de Shopify o WooCommerce, o el tuyo. Antes de guardar verás qué se crea, qué se
        actualiza y qué hay que corregir.
      </PageHead>
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[1.5fr_1fr]">
        {error ? (
          <p role="alert" className="ja-card font-bold text-status-bad">
            No pudimos cargar tus productos. Intenta de nuevo en un momento.
          </p>
        ) : (
          <ProductImport storeId={store.id} existing={data} />
        )}
        <section aria-labelledby="origen-csv" className="ja-card gap-4 bg-[var(--mt-soft)]">
          <h2 id="origen-csv" className="font-display text-xl font-black">
            ¿De dónde saco el archivo?
          </h2>
          <dl className="grid gap-3 pt-2">
            <div>
              <dt className="font-bold">Shopify</dt>
              <dd>Productos → Exportar → CSV simple.</dd>
            </div>
            <div>
              <dt className="font-bold">WooCommerce</dt>
              <dd>Productos → Exportar → Generar CSV, con todas las columnas.</dd>
            </div>
            <div>
              <dt className="font-bold">Excel o Google Sheets</dt>
              <dd className="grid gap-2">
                Llena la plantilla y guárdala como CSV. Repite el código en cada fila para poner varias tallas o
                colores.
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
        </section>
      </div>
    </div>
  );
}
