"use client";

import { useRef, useState, useTransition, type RefObject } from "react";
import { Sparkles } from "lucide-react";
import { suggestFromPhoto } from "@/lib/actions/suggest";
import { Button } from "@/components/ui/button";

const FIELDS = [
  ["name", "nombre"],
  ["description", "descripcion"],
  ["category", "categoria"],
] as const;

/**
 * Propone nombre, descripción y categoría a partir de la foto principal. Solo llena lo que está
 * vacío (o lo que llenó la sugerencia anterior y nadie tocó): nunca borra lo que escribió el vendedor.
 */
export function PhotoSuggest({
  formRef,
  photoUrl,
  onFilled,
}: {
  formRef: RefObject<HTMLFormElement | null>;
  photoUrl: string | null;
  onFilled: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [suggestionId, setSuggestionId] = useState("");
  const filled = useRef<Record<string, string>>({});

  const field = (name: string) =>
    formRef.current?.elements.namedItem(name) as HTMLInputElement | HTMLTextAreaElement | null;

  function suggest() {
    if (!photoUrl || pending) return;
    setError("");
    setMessage("Mirando la foto… tarda unos segundos.");
    startTransition(async () => {
      let result: Awaited<ReturnType<typeof suggestFromPhoto>>;
      try {
        result = await suggestFromPhoto(photoUrl);
      } catch {
        result = { error: "No hay conexión. Escribe los datos a mano o intenta de nuevo." };
      }
      if ("error" in result) {
        setMessage("");
        setError(result.error);
        return;
      }
      let changed = 0;
      let kept = 0;
      for (const [name, key] of FIELDS) {
        const input = field(name);
        const value = result.suggestion[key];
        if (!input || !value) continue;
        if (input.value.trim() !== "" && input.value !== filled.current[name]) {
          kept++;
          continue;
        }
        input.value = value;
        filled.current[name] = value;
        changed++;
      }
      // Solo se mide si la sugerencia llegó completa al formulario.
      setSuggestionId(kept === 0 ? result.id : "");
      setMessage(
        changed === 0
          ? "No cambiamos nada: ya tenías esos datos escritos. Borra un campo si quieres que lo llenemos."
          : `Listo. Revisa los datos antes de publicar: la IA puede equivocarse.${kept ? " Dejamos igual lo que ya habías escrito." : ""}`,
      );
      if (changed) onFilled();
    });
  }

  return (
    <div className="grid gap-2">
      <input type="hidden" name="ai_suggestion" value={suggestionId} />
      <Button
        variant="secondary"
        size="sm"
        className="justify-self-start"
        onClick={suggest}
        disabled={!photoUrl || pending}
        aria-describedby="sugerir-ayuda"
      >
        <Sparkles aria-hidden="true" className="size-4" />
        {pending ? "Mirando la foto…" : "Llenar los datos con la foto"}
      </Button>
      <p id="sugerir-ayuda" className="text-sm text-fg-muted">
        {photoUrl
          ? "Proponemos nombre, descripción y categoría. Para eso, la foto principal se envía a Anthropic, un servicio de inteligencia artificial."
          : "Sube la foto principal y te proponemos nombre, descripción y categoría."}
      </p>
      <p role="status" aria-live="polite" className="text-sm empty:hidden">
        {message}
      </p>
      {error && (
        <p role="alert" className="text-sm font-bold text-status-bad">
          {error}
        </p>
      )}
    </div>
  );
}
