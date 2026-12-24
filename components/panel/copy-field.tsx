"use client";

import { useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Dirección de solo lectura con su botón Copiar, para pegarla en otra herramienta. */
export function CopyField({ id, value, about }: { id: string; value: string; about: string }) {
  const [msg, setMsg] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setMsg("Copiada");
      window.setTimeout(() => setMsg(""), 2500);
    } catch {
      // Sin permiso para el portapapeles: queda seleccionada para copiarla a mano.
      inputRef.current?.focus();
      inputRef.current?.select();
      setMsg("Quedó seleccionada: mantén presionado y elige Copiar.");
    }
  }

  return (
    <div className="grid gap-1.5">
      <div className="flex gap-2">
        <input
          ref={inputRef}
          id={id}
          readOnly
          value={value}
          className="field-input min-w-0 flex-1 font-mono text-sm"
          onFocus={(e) => e.currentTarget.select()}
        />
        <Button variant="secondary" className="shrink-0" onClick={copy}>
          {msg === "Copiada" ? (
            <Check aria-hidden="true" className="size-4" />
          ) : (
            <Copy aria-hidden="true" className="size-4" />
          )}
          Copiar<span className="sr-only"> {about}</span>
        </Button>
      </div>
      <p role="status" className="text-sm font-bold text-status-good empty:hidden">
        {msg}
      </p>
    </div>
  );
}
