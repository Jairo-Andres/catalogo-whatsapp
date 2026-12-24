"use client";

import { RotateCw } from "lucide-react";
import { Awning } from "@/components/decor";
import { Button, ButtonLink } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="contenido" className="mt-wall flex-1">
      <Awning tone="q" />
      <div className="mx-auto grid max-w-2xl justify-items-start gap-4 px-4 py-16 sm:py-24">
        <h1 className="ja-display text-4xl sm:text-6xl">Algo salió mal</h1>
        <p className="mt-muted max-w-md text-lg">
          Puede ser un problema de conexión con la base de datos. Intenta de nuevo en unos segundos.
        </p>
        <div className="mt-2 flex flex-wrap gap-3">
          <Button onClick={reset} variant="sun" size="lg">
            <RotateCw aria-hidden="true" className="size-5" /> Reintentar
          </Button>
          <ButtonLink href="/" variant="wall" size="lg">
            Ir al inicio
          </ButtonLink>
        </div>
      </div>
    </main>
  );
}
