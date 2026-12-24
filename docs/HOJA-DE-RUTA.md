# Hoja de ruta de MiTiendaW

Control de avance. Marca `[x]` al terminar y anota la fecha. Una fase se cierra solo cuando cumple su **“Listo cuando”**.

| Fase | Qué                                  | Estado                                     |
| ---- | ------------------------------------ | ------------------------------------------ |
| 1    | Pedidos con estado                   | Construida · falta activar en producción   |
| 2    | Webhooks y API                       | Construida · falta activar en producción   |
| 3    | Catálogo para Meta y Google          | Construida · falta probar en Meta y Google |
| 4    | Pagos con Wompi                      | Pendiente                                  |
| 5    | Importar CSV → Shopify / WooCommerce | Pendiente                                  |
| 6    | Avisos por WhatsApp oficial          | Pendiente                                  |

## Puesta en producción de las fases 1 a 3

- [ ] CI en verde (`supabase-e2e` incluye el asesor de seguridad, la API real y el navegador)
- [ ] Aplicar el SQL, configurar `CRON_SECRET` y desplegar, en ese orden ([pasos](INTEGRACIONES.md#activarlas-en-producción-una-vez-en-este-orden))
- [ ] Pedido de prueba completo: WhatsApp → panel → confirmar → cancelar
- [ ] Webhook de prueba recibido con firma verificada
- [ ] Catálogo aceptado por Meta Commerce Manager y por Google Merchant Center
- [ ] Texto de privacidad revisado por alguien con conocimiento legal

## Fase 4 · Pagos con Wompi

**Necesidad:** dejar de verificar pantallazos de transferencias. **Depende de:** fase 1 en producción.

**Decisión:** cada vendedor conecta su propia cuenta; MiTiendaW nunca recibe ni reparte dinero.

- [ ] Guardar las llaves del vendedor cifradas (AES-256-GCM con una llave del servidor); nunca se devuelven al navegador
- [ ] Botón “Crear link de pago” en un pedido confirmado (`POST /v1/payment_links`), con vencimiento y uso único
- [ ] Ruta que recibe los eventos de Wompi: validar el checksum SHA-256 leyendo `signature.properties` de cada evento
- [ ] Comprobar monto, moneda y pedido antes de pasar a `pagado`; ignorar eventos repetidos
- [ ] Ampliar `apply_order_status` con el origen del pago y su id de transacción
- [ ] Botón “Copiar mensaje con el link” para enviarlo por WhatsApp
- [ ] Pruebas en sandbox: aprobado, rechazado, vencido, monto alterado, evento repetido y firma falsa

**Listo cuando:** un pago aprobado en sandbox marca el pedido solo, y ninguno de los casos alterados lo hace.
**Riesgos:** pago recibido tras cancelar el pedido (avisar y no reactivar); devoluciones (al inicio, desde el panel de Wompi).
**Documentación:** [links de pago](https://docs.wompi.co/en/docs/colombia/links-de-pago/) · [eventos](https://docs.wompi.co/en/docs/colombia/eventos/)

## Fase 5 · Importar y sincronizar tiendas

**Necesidad:** no cargar productos dos veces ni vender lo mismo en dos canales. **Antes de 5b:** confirmar con al menos 3 vendedores que ya usan otra tienda.

### 5a · Importar CSV (hacer primero)

- [ ] Subir CSV propio o exportado de Shopify y WooCommerce, con vista previa y errores por fila
- [ ] Guardar el SKU o id externo para actualizar en vez de duplicar
- [ ] Definir el límite de 60 productos y qué hacer con las variantes (talla, color): hoy no existen en el modelo
- [ ] Fotos: descargarlas con la misma protección de redes internas de `lib/webhooks/deliver.ts` y comprimirlas

**Listo cuando:** importar dos veces el mismo archivo no duplica nada.

### 5b · Conexión directa

- [ ] Modelo `connections` (tienda, plataforma, credencial cifrada, estado) y `external_products` (id externo ↔ producto)
- [ ] WooCommerce: claves REST del vendedor y webhooks firmados
- [ ] Shopify: OAuth y API **GraphQL** ([obligatoria para apps públicas nuevas](https://shopify.dev/changelog/starting-april-2025-new-public-apps-submitted-to-shopify-app-store-must-use-graphql))
- [ ] Primero solo lectura (importar); después stock en ambos sentidos, con una plataforma como fuente de verdad
- [ ] Evitar bucles: ignorar cambios que originó MiTiendaW
- [ ] Conciliación diaria que compare stock y muestre diferencias

**Listo cuando:** una venta en cualquiera de los dos lados deja el mismo stock en ambos, incluso si un aviso se pierde.

## Fase 6 · Avisos por WhatsApp oficial

**Necesidad:** avisar pagos, envíos y poco stock sin escribir a mano.

- [ ] Revisar tarifas vigentes: hay información contradictoria sobre qué mensajes siguen siendo gratis ([precios de Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing))
- [ ] Empezar por avisos **al vendedor** (pedido nuevo, stock bajo): no requieren datos del cliente
- [ ] Avisos al cliente: exigen guardar su teléfono. Antes: autorización expresa, política actualizada, plazo de borrado y forma de darse de baja (Ley 1581)
- [ ] Plantillas aprobadas por Meta y tope de gasto mensual por tienda
- [ ] Registrar entregado, leído y fallido

**Listo cuando:** el vendedor recibe el aviso de un pedido nuevo en menos de un minuto y nunca se supera el tope de gasto.

## Mejoras pequeñas

- [ ] Paginación en Pedidos (hoy, los 50 más recientes por filtro)
- [ ] Borrado automático de pedidos y eventos antiguos
- [ ] Variantes de producto (necesarias para 5b)
- [ ] Pausar solo un webhook que falla de forma repetida

## Decisiones tomadas

| Fecha       | Decisión                                                | Por qué                                                                            |
| ----------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| 23 dic 2026 | No guardar nombre ni nota del cliente                   | El código del pedido basta para encontrarlo en WhatsApp; menos datos, menos riesgo |
| 23 dic 2026 | Código calculado en el navegador, no número consecutivo | El enlace a WhatsApp abre al instante y no revela cuántos pedidos tiene la tienda  |
| 23 dic 2026 | El stock se descuenta al confirmar, no al pedir         | Un pedido anónimo no debe poder bloquear el inventario                             |
| 23 dic 2026 | Sin `service_role`                                      | Se mantiene la regla del proyecto: privilegios mínimos                             |
