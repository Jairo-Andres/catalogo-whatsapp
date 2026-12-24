# Integraciones de MiTiendaW

Se configuran en **Panel → Integraciones** (en celular, desde **Tienda**).

## Activarlas en producción (una vez, en este orden)

La base va primero: si se despliega el código sin las tablas, los clientes siguen pidiendo por WhatsApp, pero los pedidos no se guardan.

1. **Base de datos.** Corre `npm run sql:produccion` y pega completo `supabase/produccion/20261223_pedidos_e_integraciones.sql` en el editor SQL de `portafolio-apis`. Va en una transacción: si falla, no cambia nada.
2. **Secreto.** Genera uno con `openssl rand -hex 32`. Ponlo en Vercel como `CRON_SECRET` (Production) y guarda su huella en la base:

   ```sql
   insert into mitiendaw_private.worker_config (secret_hash)
   values (encode(sha256(convert_to('PEGA-AQUI-EL-SECRETO', 'UTF8')), 'hex'))
   on conflict (id) do update set secret_hash = excluded.secret_hash;
   ```

3. **Despliega** el código.
4. **Comprueba**: haz un pedido de prueba, confírmalo en Pedidos y usa **Enviar prueba** en un webhook (sirve una dirección temporal de n8n o Make).

### Actualización del 24 dic 2026: variantes, importador y limpieza

1. **Base de datos primero.** Pega completo `supabase/produccion/20261224_variantes_importar_y_limpieza.sql` en el editor SQL de `portafolio-apis`. La versión anterior de la app sigue funcionando con él.
2. **Después, despliega.** Al revés, las tiendas se verían sin productos: el código nuevo consulta tablas que aún no existen.
3. **Comprueba**: crea un producto con dos tallas, haz un pedido de una y confírmalo. Debe bajar solo el stock de esa talla.

No hay secretos nuevos.

**Reintentos y limpieza.** Cada pedido o cambio dispara el envío de todo lo pendiente. Además, `vercel.json` programa una pasada diaria, compatible con el plan gratis de Vercel. Esa pasada también borra visitas de más de 90 días y pedidos entregados o cancelados hace más de 12 meses; las ventas se conservan. Si necesitas reintentos puntuales, llama cada 5 minutos a `GET /api/webhooks/dispatch` con `Authorization: Bearer CRON_SECRET` desde otro programador.

## Pedidos

`nuevo → confirmado → pagado → enviado → entregado`, con saltos hacia adelante desde _confirmado_ y `cancelado` antes de entregar.

- El cliente envía el pedido por WhatsApp con un código (`#7K3M9Q`) y el mismo código aparece en el panel.
- **Confirmar** descuenta stock y registra la venta. **Cancelar** devuelve el stock y borra esas ventas.
- No uses además “Marcar vendido” para un pedido confirmado: contaría dos veces. Ese botón es para ventas por fuera de la web.
- Topes: 10 pedidos por visitante y 60 por tienda cada 10 minutos. Pasado el tope, el pedido llega por WhatsApp pero no al panel.

## Webhooks

Petición `POST` con JSON. Eventos: `pedido.creado`, `pedido.confirmado`, `pedido.pagado`, `pedido.enviado`, `pedido.entregado`, `pedido.cancelado`, `stock.bajo` (3 o menos), `producto.agotado` y `prueba`.

```json
{
  "id": "0b0e…",
  "tipo": "pedido.creado",
  "creado_en": "2026-12-23T15:04:05Z",
  "tienda": { "id": "…", "slug": "dulces-marta", "nombre": "Dulces Marta" },
  "datos": {
    "referencia": "7K3M9Q",
    "estado": "nuevo",
    "entrega": "domicilio",
    "zona_entrega": "Chapinero",
    "valor_domicilio": 5000,
    "cupon": "NAVIDAD10",
    "descuento": 4800,
    "total": 48200,
    "moneda": "COP",
    "origen": "instagram",
    "productos": [
      { "producto_id": "…", "variante_id": null, "nombre": "Torta", "cantidad": 2, "precio_unitario": 21600 }
    ]
  }
}
```

`precio_unitario` ya trae el cupón restado: el total es la suma de los productos más `valor_domicilio`. Sin cupón, `cupon` es `null` y `descuento` es 0.

`variante_id` trae el id de la talla o color elegido; el nombre ya lo incluye: `Camiseta (M / Rojo)`.

| Cabecera                | Uso                                                                        |
| ----------------------- | -------------------------------------------------------------------------- |
| `X-MiTiendaW-Event`     | Tipo de evento                                                             |
| `X-MiTiendaW-Delivery`  | Id del envío. Se repite en los reintentos: guárdalo para no procesar doble |
| `X-MiTiendaW-Signature` | `t=<segundos>,v1=<HMAC-SHA256 de "t.cuerpo">` con el secreto `whsec_…`     |

Verificar la firma en Node, con el cuerpo **tal como llegó**:

```js
import { createHmac, timingSafeEqual } from "node:crypto";

export function esValida(cuerpo, cabecera, secreto) {
  const m = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(cabecera ?? "");
  if (!m || Math.abs(Date.now() / 1000 - Number(m[1])) > 300) return false;
  const esperado = createHmac("sha256", secreto).update(`${m[1]}.${cuerpo}`).digest();
  return timingSafeEqual(esperado, Buffer.from(m[2], "hex"));
}
```

Responde con un 2xx en menos de 8 segundos. Si no, se reintenta tras 1 min, 5 min, 30 min, 2 h y 12 h (esperas mínimas; dependen de la siguiente pasada). Tras 6 intentos queda **Fallido** y se puede reenviar. No se siguen redirecciones ni se envía a redes internas. El orden de llegada no está garantizado. El historial dura 30 días.

Con 5 envíos **Fallidos** seguidos, el webhook se pausa y el panel lo avisa. Un envío correcto o volver a activarlo reinicia la cuenta. Las pruebas no cuentan.

### Recetas

- **Pedidos a Google Sheets (n8n):** nodo _Webhook_ (POST) → _Google Sheets: Append row_ con `body.datos.referencia`, `body.datos.total` y `body.creado_en`.
- **Aviso en Telegram (Make):** _Custom webhook_ → _Telegram: Send a message_ con “Pedido #{{datos.referencia}} por {{datos.total}}”.
- **Reposición:** evento `stock.bajo` → tarea en Trello o Notion con `datos.nombre` y `datos.stock`.

## API

Referencia completa en `/api/docs` de tu sitio, [OpenAPI](api/openapi.json) y [colección de Postman](api/postman.json).

`Authorization: Bearer mtw_…`. Responde `{ "datos": … }` o `{ "error": "…" }`. Límite: 120 peticiones por minuto por clave.

| Método y ruta                    | Permiso              | Cuerpo o filtros                                                 |
| -------------------------------- | -------------------- | ---------------------------------------------------------------- |
| `GET /api/v1/pedidos`            | `pedidos:leer`       | `estado`, `limite` (1–100), `antes_de` (fecha ISO, para paginar) |
| `PATCH /api/v1/pedidos/{código}` | `pedidos:escribir`   | `{"estado":"confirmado"}`                                        |
| `GET /api/v1/productos`          | `productos:leer`     |                                                                  |
| `PATCH /api/v1/productos/{id}`   | `productos:escribir` | `precio`, `precio_oferta`, `stock`, `estado` (solo lo enviado)   |

Un producto con tallas o colores trae `variantes` (`id`, `talla`, `color`, `precio`, `stock`). Su stock se cambia por variante, y el del producto es la suma:

```json
{ "variantes": [{ "id": "…", "stock": 4 }] }
```

Errores: 400 datos mal formados, 401 clave, 403 permiso, 404 no existe, 409 cambio no permitido (por ejemplo, sin stock), 422 reglas del producto, 429 límite.

## Catálogo para Meta y Google

`https://TU-SITIO/{tienda}/catalogo.xml` (RSS 2.0 con campos `g:`). Incluye productos con foto, no vendidos. Cada talla o color va como un artículo propio, agrupado con `g:item_group_id`. Con `?condicion=usado` los marca como de segunda mano. Si la base falla responde 503, para que Meta y Google conserven lo que ya tenían en vez de borrarlo.

## Importar productos desde un CSV

**Panel → Productos → Importar.** Acepta el CSV de Shopify, el de WooCommerce y el de la [plantilla](../public/plantilla-productos.csv). El archivo se lee en el navegador y nada se guarda hasta confirmar la vista previa.

- Cada producto se reconoce por su código (Shopify: _Handle_; WooCommerce: _ID_; plantilla: `codigo`, o el nombre si falta). Volver a importar actualiza, no duplica.
- Si el archivo no trae una columna (por ejemplo, stock), ese dato no cambia.
- La categoría sale de _Type_ en Shopify, de la primera de _Categories_ en WooCommerce y de `categoria` en la plantilla.
- Borradores, tarjetas de regalo y productos agrupados se omiten y se dice por qué.
- Máximo 60 productos por tienda, 30 combinaciones por producto y 3 fotos.
- Las fotos pasan por el servidor con las mismas reglas de los webhooks (https, IP pública) y hasta 4 MB. Solo se traen a productos que aún no tienen.

## Diseño de seguridad

- Sin `service_role`: el envío se identifica con `CRON_SECRET`; la base solo guarda su SHA-256.
- El evento se guarda en la misma transacción que el cambio (_outbox_): no se pierde si el envío falla.
- Las claves de API se guardan como SHA-256. El secreto de firma está en un esquema que la Data API no expone, en texto claro porque hace falta para firmar.
- Las URL solo pueden ser https, puerto 443 e IP pública; la IP se comprueba dentro de la misma conexión.
- El precio y el nombre del pedido salen de la base, nunca del navegador.
