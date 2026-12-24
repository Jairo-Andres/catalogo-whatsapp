import { Awning } from "./decor";
import { PageShell } from "./page-shell";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <PageShell>
      <div className="mt-wall">
        <Awning />
        <div className="mx-auto grid max-w-3xl gap-2 px-4 pb-10 pt-6 sm:pb-12 sm:pt-8">
          <h1 className="ja-display text-4xl sm:text-5xl">{title}</h1>
          <p className="mt-muted">Última actualización: {updated}</p>
        </div>
      </div>
      <article className="mx-auto grid max-w-3xl gap-4 px-4 py-10 text-[1.0625rem] leading-relaxed sm:py-14 [&_h2]:mt-6 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-black [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_p]:max-w-prose [&_ul]:grid [&_ul]:max-w-prose [&_ul]:gap-2">
        <p className="rounded-xl bg-[var(--mt-sun-soft)] p-4 text-[var(--mt-on-sun-soft)]">
          Borrador para un proyecto de portafolio. Antes de usarlo con vendedores reales debe revisarlo alguien con
          conocimiento legal.
        </p>
        {children}
      </article>
    </PageShell>
  );
}
