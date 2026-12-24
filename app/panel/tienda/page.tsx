import Link from "next/link";
import { CopyStoreLink } from "@/components/panel/copy-link";
import { StoreQr } from "@/components/panel/store-qr";
import { StoreForm } from "@/components/panel/store-form";
import { requireUser } from "@/lib/auth";
import { emailConfig } from "@/lib/email";
import { workerSecret } from "@/lib/webhooks/secret";
import { siteUrl } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Mi tienda" };

export default async function TiendaPage() {
  const session = await requireUser("/panel/tienda");
  const supabase = await createClient();
  const { data: categories } = await supabase.from("store_categories").select("id, name").order("name");
  return (
    <div className="grid max-w-2xl gap-6">
      <div className="grid gap-1">
        <h1 className="ja-display text-3xl">{session.store ? "Mi tienda" : "Crea tu tienda"}</h1>
        <p className="text-fg-muted">
          {session.store
            ? "Edita el título, la descripción, el WhatsApp y las imágenes."
            : "Solo una pantalla. Podrás cambiar todo después."}
        </p>
      </div>
      {session.store && <CopyStoreLink url={`${siteUrl()}/${session.store.slug}`} storeName={session.store.name} />}
      {session.store && <StoreQr url={`${siteUrl()}/${session.store.slug}`} storeName={session.store.name} />}
      {session.store && (
        <ul className="ja-card grid gap-3 md:hidden">
          <li>
            <Link href="/panel/cupones" className="font-bold underline underline-offset-4">
              Cupones
            </Link>
            <span className="block text-fg-muted">Códigos de descuento para tus clientes.</span>
          </li>
          <li>
            <Link href="/panel/integraciones" className="font-bold underline underline-offset-4">
              Integraciones
            </Link>
            <span className="block text-fg-muted">Pagos con Wompi, Instagram, Google, webhooks y API.</span>
          </li>
        </ul>
      )}
      <StoreForm
        store={session.store}
        categories={categories ?? []}
        siteUrl={siteUrl()}
        emailReady={Boolean(emailConfig() && workerSecret())}
      />
    </div>
  );
}
