import Link from "next/link";
import { Plug, TicketPercent } from "lucide-react";
import { CopyStoreLink } from "@/components/panel/copy-link";
import { PageHead, Setting } from "@/components/panel/page-head";
import { StoreQr } from "@/components/panel/store-qr";
import { StoreForm } from "@/components/panel/store-form";
import { requireUser } from "@/lib/auth";
import { emailConfig } from "@/lib/email";
import { workerSecret } from "@/lib/webhooks/secret";
import { siteUrl } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Mi tienda" };

const SECTIONS = [
  ["compartir", "Compartir"],
  ["datos", "Datos"],
  ["apariencia", "Apariencia"],
  ["entrega", "Entrega"],
  ["horario", "Horario"],
  ["avisos", "Avisos"],
] as const;

export default async function TiendaPage() {
  const session = await requireUser("/panel/tienda");
  const supabase = await createClient();
  const { data: categories } = await supabase.from("store_categories").select("id, name").order("name");
  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHead title={session.store ? "Mi tienda" : "Crea tu tienda"}>
        {session.store
          ? "Lo que ven tus clientes: nombre, fotos, entregas y horario."
          : "Solo una pantalla. Podrás cambiar todo después."}
      </PageHead>
      {session.store && (
        <>
          <nav aria-label="Secciones" className="-mt-2">
            <ul className="mt-scroll-row">
              {SECTIONS.map(([id, label]) => (
                <li key={id}>
                  <a href={`#${id}`} className="mt-filter">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <ul className="grid gap-3 min-[480px]:grid-cols-2 md:hidden">
            {[
              {
                href: "/panel/cupones",
                label: "Cupones",
                text: "Códigos de descuento para tus clientes.",
                icon: TicketPercent,
                tile: "mt-icon-tile--d",
              },
              {
                href: "/panel/integraciones",
                label: "Integraciones",
                text: "Pagos con Wompi, Instagram, Google, webhooks y API.",
                icon: Plug,
                tile: "mt-icon-tile--b",
              },
            ].map(({ href, label, text, icon: Icon, tile }) => (
              <li key={href}>
                <Link href={href} className="mt-card flex h-full items-center gap-4 p-4">
                  <span className={`mt-icon-tile ${tile}`} aria-hidden="true">
                    <Icon className="size-5" />
                  </span>
                  <span>
                    <span className="block font-bold">{label}</span>
                    <span className="block text-sm text-fg-muted">{text}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Setting id="compartir" title="Comparte tu tienda" text="Tu link y un código QR listos para usar.">
            <CopyStoreLink url={`${siteUrl()}/${session.store.slug}`} storeName={session.store.name} />
            <StoreQr url={`${siteUrl()}/${session.store.slug}`} storeName={session.store.name} />
          </Setting>
        </>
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
