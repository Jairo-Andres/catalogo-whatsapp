import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/cn";

/** Vuelve a la pantalla de la que cuelga esta. Va justo encima de PageHead. */
export function BackLink({ href, children, className }: { href: string; children: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "-mb-4 inline-flex min-h-11 w-fit items-center gap-2 font-bold text-ink-b underline-offset-4 hover:underline",
        className,
      )}
    >
      <ArrowLeft aria-hidden="true" className="size-5" /> {children}
    </Link>
  );
}

/** Encabezado de cada pantalla del panel y de administración: título, explicación y acciones. */
export function PageHead({
  title,
  children,
  actions,
}: {
  title: string;
  children?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="grid min-w-0 max-w-2xl gap-1.5">
        <h1 className="ja-display text-3xl sm:text-4xl">{title}</h1>
        {children && <div className="text-fg-muted">{children}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** Sección de ajustes: qué es a la izquierda y los controles a la derecha. */
export function Setting({
  title,
  text,
  children,
  id,
}: {
  title: string;
  text?: React.ReactNode;
  children: React.ReactNode;
  id: string;
}) {
  return (
    <section aria-labelledby={id} className="mt-setting">
      <div className="grid content-start gap-1.5">
        <h2 id={id} className="scroll-mt-6 font-display text-xl font-black">
          {title}
        </h2>
        {text && <div className="text-sm text-fg-muted">{text}</div>}
      </div>
      <div className="grid min-w-0 content-start gap-4">{children}</div>
    </section>
  );
}

/** Botón de guardar siempre a la vista: en celular queda encima del menú inferior. */
export function SaveBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky bottom-[4.25rem] z-20 flex flex-col-reverse gap-3 rounded-[var(--radius-xl)] border border-border bg-[var(--mt-card-bg)] p-3 shadow-[var(--mt-lift)] sm:ml-auto sm:w-fit sm:flex-row sm:items-center md:bottom-4">
      {children}
    </div>
  );
}
