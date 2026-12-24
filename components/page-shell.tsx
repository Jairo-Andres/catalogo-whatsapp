import { Check } from "lucide-react";
import { Awning } from "./decor";
import { ShopWindow } from "./illustrations";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

/** Encabezado + contenido + pie para las páginas públicas. */
export function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main id="contenido" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </>
  );
}

const PERKS = ["Hasta 60 productos gratis", "Sin comisiones por tus ventas", "Tus clientes no se registran"];

/** Entrar, registrarse y recuperar la contraseña: la vitrina a un lado y el formulario al otro. */
export function AuthShell({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  return (
    <PageShell>
      <div className="mt-wall">
        <Awning />
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-12 pt-6 sm:pb-16 sm:pt-10 lg:grid-cols-[1fr_27rem] lg:gap-16">
          <div className="order-last hidden gap-6 lg:order-none lg:grid">
            <ShopWindow className="w-full max-w-lg" />
            <ul className="flex flex-wrap gap-x-6 gap-y-2">
              {PERKS.map((p) => (
                <li key={p} className="mt-muted flex items-center gap-2">
                  <Check aria-hidden="true" className="size-5 text-[var(--mt-sun)]" /> {p}
                </li>
              ))}
            </ul>
          </div>
          <div className="mx-auto w-full max-w-md rounded-[var(--radius-2xl)] bg-[var(--mt-card-bg)] p-5 text-fg shadow-[var(--mt-lift)] sm:p-8 [&_:focus-visible]:outline-[var(--color-focus)]">
            <div className="mb-6 grid gap-2">
              <h1 className="ja-display text-3xl sm:text-4xl">{title}</h1>
              <p className="text-fg-muted">{intro}</p>
            </div>
            {children}
          </div>
        </div>
      </div>
    </PageShell>
  );
}
