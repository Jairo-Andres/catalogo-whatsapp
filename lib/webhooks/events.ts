export const WEBHOOK_EVENTS = [
  { id: "pedido.creado", label: "Pedido nuevo" },
  { id: "pedido.confirmado", label: "Pedido confirmado" },
  { id: "pedido.pagado", label: "Pedido pagado" },
  { id: "pedido.enviado", label: "Pedido enviado" },
  { id: "pedido.entregado", label: "Pedido entregado" },
  { id: "pedido.cancelado", label: "Pedido cancelado" },
  { id: "stock.bajo", label: "Quedan 3 o menos" },
  { id: "producto.agotado", label: "Producto agotado" },
] as const;

export const API_SCOPES = [
  { id: "pedidos:leer", label: "Leer pedidos" },
  { id: "pedidos:escribir", label: "Cambiar el estado de pedidos" },
  { id: "productos:leer", label: "Leer productos" },
  { id: "productos:escribir", label: "Cambiar precio, stock y estado" },
] as const;
