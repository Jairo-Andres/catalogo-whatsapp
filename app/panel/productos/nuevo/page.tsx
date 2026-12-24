import { BackLink, PageHead } from "@/components/panel/page-head";
import { ProductForm } from "@/components/panel/product-form";
import { FormMessage } from "@/components/ui/field";
import { aiReady } from "@/lib/ai/config";
import { requireStore } from "@/lib/auth";
import { categoriesOf, getStoreProducts } from "@/lib/queries";

export const metadata = { title: "Nuevo producto" };

export default async function NuevoProductoPage({ searchParams }: PageProps<"/panel/productos/nuevo">) {
  const { store } = await requireStore("/panel/productos/nuevo");
  const welcome = (await searchParams).bienvenida === "1";
  const categories = categoriesOf(await getStoreProducts(store.id));
  return (
    <div className="grid grid-cols-1 gap-6">
      {welcome && <FormMessage success="¡Tu tienda quedó creada! Ahora sube tu primer producto." />}
      <BackLink href="/panel/productos">Productos</BackLink>
      <PageHead title="Nuevo producto" />
      <ProductForm storeId={store.id} categories={categories} canSuggest={aiReady()} />
    </div>
  );
}
