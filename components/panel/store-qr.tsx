"use client";

import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { encode } from "uqr";
import { Button } from "@/components/ui/button";

const W = 1200;

/** Parte el texto en renglones que quepan en el ancho. */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, maxLines: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/)) {
    const last = lines.at(-1);
    if (last !== undefined && ctx.measureText(`${last} ${word}`).width <= width) lines[lines.length - 1] += ` ${word}`;
    else lines.push(word);
  }
  return lines.slice(0, maxLines);
}

/** Código QR de la tienda. El enlace lleva ?src=qr: así la visita y el pedido quedan guardados con ese origen. */
export function StoreQr({ url, storeName }: { url: string; storeName: string }) {
  const [error, setError] = useState("");
  // "M" aguanta un 15 % de manchas o rayones; 4 módulos es el margen que pide la norma.
  const qr = useMemo(() => encode(`${url}?src=qr`, { ecc: "M", border: 4 }), [url]);
  const path = useMemo(
    () => qr.data.flatMap((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : ""))).join(""),
    [qr],
  );

  function download() {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    const ctx = canvas.getContext("2d");
    if (!ctx) return setError("Tu navegador no pudo crear la imagen. Prueba con otro.");
    const family = getComputedStyle(document.body).fontFamily || "sans-serif";
    const titleFont = `900 84px ${family}`;
    ctx.font = titleFont;
    const title = wrap(ctx, storeName, W - 160, 2);
    const cell = Math.floor(940 / qr.size); // celdas enteras: bordes nítidos al imprimir
    const side = cell * qr.size;
    const left = Math.floor((W - side) / 2);
    const top = 170 + (title.length - 1) * 92;
    canvas.height = top + side + 215; // cambiar el tamaño borra el lienzo y sus estilos
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, W, canvas.height);
    ctx.fillStyle = "#000";
    ctx.textAlign = "center";
    ctx.font = titleFont;
    title.forEach((line, i) => ctx.fillText(line, W / 2, 130 + i * 92, W - 100));
    qr.data.forEach((row, y) =>
      row.forEach((on, x) => on && ctx.fillRect(left + x * cell, top + y * cell, cell, cell)),
    );
    ctx.font = `700 52px ${family}`;
    ctx.fillText("Escanéame y pide por WhatsApp", W / 2, top + side + 60, W - 100);
    ctx.font = `400 40px ${family}`;
    ctx.fillText(url.replace(/^https?:\/\//, ""), W / 2, top + side + 125, W - 100);
    canvas.toBlob((blob) => {
      if (!blob) return setError("No pudimos crear la imagen. Intenta de nuevo.");
      setError("");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `qr-${url.split("/").pop()}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    }, "image/png");
  }

  return (
    <section aria-labelledby="qr-titulo" className="mt-card flex flex-wrap items-center gap-5">
      <svg
        viewBox={`0 0 ${qr.size} ${qr.size}`}
        role="img"
        aria-label={`Código QR que abre ${storeName}`}
        className="size-36 shrink-0 rounded-lg bg-white"
        shapeRendering="crispEdges"
      >
        <path d={path} fill="#000" />
      </svg>
      <div className="grid min-w-0 flex-1 basis-56 gap-3">
        <h2 id="qr-titulo" className="font-display text-xl font-black">
          Código QR para imprimir
        </h2>
        <p className="text-sm text-fg-muted">
          Ponlo en tu local, en los empaques o en tus tarjetas. Lleva directo a tu catálogo.
        </p>
        <Button variant="secondary" className="justify-self-start" onClick={download}>
          <Download aria-hidden="true" className="size-5" /> Descargar imagen
        </Button>
        {error && (
          <p role="alert" className="text-sm font-bold text-status-bad">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
