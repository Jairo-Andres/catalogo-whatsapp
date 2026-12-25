import { notFound } from "next/navigation";
import { PageShell } from "@/components/page-shell";
import { CartBar } from "@/components/store/cart-bar";
import { ReportStore } from "@/components/store/report-store";
import { getPublicProducts, getStoreBySlug } from "@/lib/public-store";
import { siteUrl } from "@/lib/site";
import { storeTheme } from "@/lib/store-theme";
import { cartCatalog } from "@/lib/variants";

export default async function StoreLayout({ children, params }: LayoutProps<"/[slug]">) {
  const { slug } = await params;
  const store = await getStoreBySlug(slug);
  if (!store) notFound();
  const products = await getPublicProducts(store.id);
  const catalog = cartCatalog(products);
  return (
    <PageShell>
      {store.status !== "activa" && (
        <p className="bg-status-warn-bg px-4 py-2 text-center text-sm font-bold text-status-warn" role="note">
          Vista previa: esta tienda está {store.status === "pendiente" ? "pendiente de aprobación" : "suspendida"} y los
          clientes aún no la ven.
        </p>
      )}
      <div className="mt-tienda" style={storeTheme(store.category_slug).style}>
        {children}
      </div>
      {store.status === "activa" && <ReportStore storeId={store.id} />}
      <div className="h-28" aria-hidden="true" />
      <CartBar
        store={{
          id: store.id,
          name: store.name,
          whatsapp: store.whatsapp,
          offers_delivery: store.offers_delivery,
          offers_pickup: store.offers_pickup,
          delivery_zones: store.delivery_zones,
          schedule: store.schedule,
          has_coupons: Boolean(store.has_coupons),
          status: store.status,
        }}
        storeUrl={`${siteUrl()}/${store.slug}`}
        catalog={catalog}
      />
    </PageShell>
  );
}
