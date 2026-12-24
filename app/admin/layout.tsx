import type { Metadata } from "next";
import { AdminNav } from "@/components/admin/admin-nav";
import { BrandLink } from "@/components/site-header";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Administración", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await requireAdmin();
  return (
    <div className="mt-panel">
      <header className="mt-bar">
        <div className="mt-nav mx-auto max-w-7xl flex-wrap gap-y-0 px-4 max-sm:pt-2 sm:px-6">
          <BrandLink label="Administración" href="/admin" />
          <AdminNav />
        </div>
      </header>
      <main id="contenido" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>
    </div>
  );
}
