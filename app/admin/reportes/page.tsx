import Link from "next/link";
import { setReportResolved } from "@/lib/actions/admin";
import { STORE_STATUS, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Reportes (admin)" };

export default async function AdminReportesPage() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reports")
    .select("id, reason, details, resolved, created_at, stores(name, slug, status), products(id, name)")
    .order("resolved")
    .order("created_at", { ascending: false })
    .limit(100);
  return (
    <div className="grid gap-6">
      <div className="grid gap-1">
        <p className="ja-label">Administración</p>
        <h1 className="ja-display text-3xl sm:text-4xl">Reportes</h1>
        <p className="text-fg-muted">
          Los pendientes aparecen primero. Para suspender una tienda, ve a{" "}
          <Link href="/admin/tiendas" className="font-bold underline underline-offset-4">
            Tiendas
          </Link>
          . Los revisados se borran a los 90 días.
        </p>
      </div>
      {error ? (
        <p role="alert" className="font-bold text-status-bad">
          No se pudieron cargar los reportes.
        </p>
      ) : data.length === 0 ? (
        <p className="mt-card text-fg-muted">Nadie ha reportado una tienda.</p>
      ) : (
        <ul className="grid gap-3">
          {data.map((r) => (
            <li key={r.id} className="mt-card grid gap-3">
              <div className="grid gap-1">
                <h2 className="flex flex-wrap items-center gap-2 font-display text-lg font-black">
                  {r.reason}
                  <StatusBadge tone={r.resolved ? "good" : "warn"}>{r.resolved ? "Revisado" : "Pendiente"}</StatusBadge>
                </h2>
                <p className="text-sm">
                  <Link href={`/${r.stores.slug}`} className="font-bold underline underline-offset-4">
                    {r.stores.name}
                  </Link>{" "}
                  ({STORE_STATUS[r.stores.status].label})
                  {r.products && (
                    <>
                      {" · "}
                      <Link href={`/${r.stores.slug}/${r.products.id}`} className="underline underline-offset-4">
                        {r.products.name}
                      </Link>
                    </>
                  )}
                </p>
                <p className="text-sm text-fg-muted">{formatDateTime(r.created_at)}</p>
              </div>
              {r.details && <p className="whitespace-pre-line break-words">{r.details}</p>}
              <form action={setReportResolved}>
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="resolved" value={String(!r.resolved)} />
                <Button type="submit" variant={r.resolved ? "ghost" : "secondary"} size="sm">
                  {r.resolved ? "Volver a pendiente" : "Marcar revisado"}
                  <span className="sr-only">
                    : {r.reason}, {r.stores.name}
                  </span>
                </Button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
