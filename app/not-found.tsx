import { Awning } from "@/components/decor";
import { ShopWindow } from "@/components/illustrations";
import { PageShell } from "@/components/page-shell";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <PageShell>
      <div className="mt-wall">
        <Awning tone="q" />
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-8 sm:pt-12 lg:grid-cols-2 lg:gap-16">
          <div className="grid justify-items-start gap-4">
            <h1 className="ja-display text-4xl sm:text-6xl">No encontramos esta página</h1>
            <p className="mt-muted max-w-md text-lg">
              Puede que la tienda haya cambiado de dirección o ya no esté publicada.
            </p>
            <div className="mt-2 flex flex-wrap gap-3">
              <ButtonLink href="/tiendas" variant="sun" size="lg">
                Ver tiendas
              </ButtonLink>
              <ButtonLink href="/" variant="wall" size="lg">
                Ir al inicio
              </ButtonLink>
            </div>
          </div>
          <ShopWindow closed className="mx-auto w-full max-w-md" />
        </div>
      </div>
    </PageShell>
  );
}
