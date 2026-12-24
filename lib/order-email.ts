import { formatCOP } from "./format";
import type { Email } from "./email";

/** Forma de private.order_json: sin nombre, nota ni teléfono del cliente. */
export type OrderData = {
  referencia: string;
  entrega: "domicilio" | "recoger" | null;
  zona_entrega: string | null;
  valor_domicilio: number;
  cupon: string | null;
  /** Ya restado en los precios de los productos. */
  descuento: number;
  total: number;
  productos: { nombre: string; cantidad: number; precio_unitario: number }[];
};

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function orderEmail(to: string, storeName: string, o: OrderData, site: string): Email {
  const lines = o.productos.map(
    (p) => `${p.cantidad} x ${p.nombre}: ${formatCOP(p.cantidad * Number(p.precio_unitario))}`,
  );
  if (o.cupon) lines.push(`Cupón ${o.cupon}: ahorro de ${formatCOP(o.descuento)}, ya incluido`);
  if (o.entrega === "recoger") lines.push("Entrega: recoger en tienda");
  if (o.entrega === "domicilio") {
    lines.push(
      o.zona_entrega
        ? `Domicilio (${o.zona_entrega}): ${formatCOP(o.valor_domicilio)}`
        : "Entrega: domicilio, valor por acordar",
    );
  }
  const total = `Total: ${formatCOP(o.total)}`;
  const link = `${site}/panel/pedidos?codigo=${o.referencia}`;
  const intro = `Un cliente armó el pedido #${o.referencia} en ${storeName}.`;
  const advice = `Busca ${o.referencia} en tu WhatsApp. Si el mensaje no aparece, es posible que el cliente no lo haya enviado.`;
  const off = `Para no recibir estos avisos, desactívalos en ${site}/panel/tienda`;
  return {
    to,
    subject: `Pedido nuevo #${o.referencia} por ${formatCOP(o.total)}`,
    text: [intro, "", ...lines, total, "", advice, `Ver el pedido: ${link}`, "", off].join("\n"),
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#17191f;max-width:560px">
<p>${escapeHtml(intro)}</p>
<ul>${lines.map((l) => `<li>${escapeHtml(l)}</li>`).join("")}</ul>
<p><strong>${escapeHtml(total)}</strong></p>
<p>${escapeHtml(advice)}</p>
<p><a href="${escapeHtml(link)}">Ver el pedido en el panel</a></p>
<p style="font-size:13px;color:#555">${escapeHtml(off)}</p>
</div>`,
  };
}
