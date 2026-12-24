# Hoja de ruta de MiTiendaW

Control de avance. Marca `[x]` al terminar y anota la fecha. Una fase se cierra solo cuando cumple su **“Listo cuando”**.

| Fase | Qué                                  | Estado                                  |
| ---- | ------------------------------------ | --------------------------------------- |
| 1    | Pedidos con estado                   | En producción                           |
| 2    | Webhooks y API                       | En producción · falta probar uno real   |
| 3    | Catálogo para Meta y Google          | En producción · falta probarlo en ambos |
| 3b   | Variantes, limpieza y portada nueva  | Construida · falta CI y activar         |
| 4    | Pagos con Wompi                      | Pendiente                               |
| 5a   | Importar CSV                         | Construida · falta CI y activar         |
| 5b   | Conexión directa Shopify/WooCommerce | Pendiente                               |
| 6    | Avisos por WhatsApp oficial          | Pendiente                               |

## Puesta en producción de las fases 1 a 3

- [x] CI en verde (`supabase-e2e` incluye el asesor de seguridad, la API real y el navegador) · 23 dic 2026
- [x] Aplicar el SQL, configurar `CRON_SECRET` y desplegar, en ese orden · 23 dic 2026
- [ ] Pedido de prueba completo: WhatsApp → panel → confirmar → cancelar (los pedidos `#PRUEB2` y `#PRUEB3` ya llegaron al panel de Repostería Demo; falta confirmarlos y cancelarlos)
- [ ] Webhook de prueba recibido con firma verificada
- [ ] Catálogo aceptado por Meta Commerce Manager y por Google Merchant Center
- [ ] Texto de privacidad revisado por alguien con conocimiento legal

## Puesta en producción de variantes, importador y portada

- [ ] CI en verde, con las pruebas nuevas de base de datos y de navegador
- [ ] Aplicar `supabase/produccion/20261224_variantes_importar_y_limpieza.sql` y **después** desplegar ([pasos](INTEGRACIONES.md#actualización-del-24-dic-2026-variantes-importador-y-limpieza)). Al revés, las tiendas se verían sin productos
- [ ] Importar un archivo real exportado de Shopify y otro de WooCommerce (hasta ahora, solo ejemplos escritos según su documentación)
- [ ] Revisar al día siguiente que la limpieza diaria corrió (registro de Vercel de `/api/webhooks/dispatch`)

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

- [x] Subir CSV propio o exportado de Shopify y WooCommerce, con vista previa y errores por fila
- [x] Guardar el código o id externo para actualizar en vez de duplicar
- [x] Límite de 60 productos (lo que no cabe se avisa) y variantes: el color va aparte y las demás opciones se unen en “talla”
- [x] Fotos: descargarlas con la misma protección de redes internas de `lib/webhooks/deliver.ts` y comprimirlas

**Listo cuando:** importar dos veces el mismo archivo no duplica nada. La prueba está escrita (`tests/db/variants.test.ts` y `tests/e2e/01-flujo.spec.ts`) y corre en CI.

Las fotos solo se traen a productos que aún no tienen, para no borrar las que el vendedor cambió aquí.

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

Construidas el 23 dic 2026 (falta activarlas):

- [x] Paginación en Pedidos: 20 por página
- [x] Limpieza automática: visitas a los 90 días y pedidos cerrados a los 12 meses; las ventas se conservan
- [x] Tallas y colores, con stock y precio propios (máximo 30 combinaciones)
- [x] Un webhook se pausa solo tras 5 envíos fallidos seguidos, con aviso en el panel
- [x] Portada nueva y buscador dentro de la tienda (desde 9 productos)

Siguientes, de mayor a menor valor:

- [ ] Buscar un pedido por su código en el panel
- [ ] Domicilio con valor por zona, sumado al total
- [ ] Categorías dentro de la tienda, para catálogos grandes
- [ ] Código QR de la tienda para imprimir
- [ ] Cupones de descuento
- [ ] Horario de atención y mensaje de “cerrado”
- [ ] Correo propio (SMTP) antes de un piloto: el de Supabase tiene un límite bajo

## Decisiones tomadas

| Fecha       | Decisión                                                | Por qué                                                                            |
| ----------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| 23 dic 2026 | No guardar nombre ni nota del cliente                   | El código del pedido basta para encontrarlo en WhatsApp; menos datos, menos riesgo |
| 23 dic 2026 | Código calculado en el navegador, no número consecutivo | El enlace a WhatsApp abre al instante y no revela cuántos pedidos tiene la tienda  |
| 23 dic 2026 | El stock se descuenta al confirmar, no al pedir         | Un pedido anónimo no debe poder bloquear el inventario                             |
| 23 dic 2026 | El stock del producto es la suma de sus variantes       | Panel, catálogo y avisos siguen usando un solo número                              |
| 23 dic 2026 | Importar no borra lo que el archivo no trae             | Un archivo parcial no debe vaciar descripciones, stock ni fotos                    |
| 23 dic 2026 | Sin `service_role`                                      | Se mantiene la regla del proyecto: privilegios mínimos                             |
