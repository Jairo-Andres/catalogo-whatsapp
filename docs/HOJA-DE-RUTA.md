# Hoja de ruta de MiTiendaW

Control de avance. Marca `[x]` al terminar y anota la fecha. Una fase se cierra solo cuando cumple su **“Listo cuando”**.

## Lo que falta, en orden

Al 24 dic 2026 están construidas todas las funciones recomendadas para empezar. Lo pendiente es activar, probar con personas o esperar una necesidad real.

**1. Requiere tus cuentas o decisiones**

| Qué                                                | Para qué                                                                                                     | Guía                                                    |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------- |
| Piloto con 2 o 3 vendedores reales                 | Saber qué usan de verdad; es lo que más valor da al proyecto                                                 | [Evidencia](#evidencia-para-el-portafolio)              |
| Revisión legal de privacidad y términos            | Hacerla antes de invitar a personas que no conozcas                                                          | [Fases 1 a 3](#puesta-en-producción-de-las-fases-1-a-3) |
| `PAYMENTS_KEY` y una prueba en el sandbox de Wompi | Encender los links de pago                                                                                   | [PAGOS.md](PAGOS.md)                                    |
| Dominio, Resend, SMTP y `ALERT_EMAIL`              | Avisos de pedidos, de fallos y de reportes; recuperar contraseñas                                            | [CORREO.md](CORREO.md)                                  |
| Clave de Anthropic (aplazada)                      | Encender las sugerencias con foto                                                                            | [IA.md](IA.md)                                          |
| Vigilante externo                                  | Enterarte si el sitio se cae completo                                                                        | [Antes del piloto](#antes-del-piloto)                   |
| Copia de seguridad de la base de datos             | El plan gratis de Supabase no hace copias automáticas; sin una, un error borra los pedidos de los vendedores | [Antes del piloto](#antes-del-piloto)                   |

**2. Falta comprobar con servicios reales:** confirmar y cancelar los pedidos `#PRUEB2` y `#PRUEB3`, un webhook, el catálogo en Meta y Google, un CSV de Shopify y otro de WooCommerce, y los resultados enriquecidos de Google.

**3. Sin medir:** carga, Safari e iPhone, y lector de pantalla con una persona ([plan de pruebas](calidad/PLAN-DE-PRUEBAS.md#qué-no-está-cubierto)).

**4. No construir todavía**

| Qué                                        | Cuándo sí                                                  |
| ------------------------------------------ | ---------------------------------------------------------- |
| Conexión directa con Shopify o WooCommerce | Si al menos 3 vendedores ya las usan                       |
| Avisos por WhatsApp oficial                | Cuando el piloto los pida; cuestan y Meta debe aprobarlos  |
| Planes de pago                             | Después del piloto                                         |
| Servicio en .NET que reciba los webhooks   | Solo para aplicar a vacantes de .NET, como proyecto aparte |

## Fases

| Fase | Qué                                  | Estado                                      |
| ---- | ------------------------------------ | ------------------------------------------- |
| 1    | Pedidos con estado                   | En producción                               |
| 2    | Webhooks y API                       | En producción · falta probar uno real       |
| 3    | Catálogo para Meta y Google          | En producción · falta probarlo en ambos     |
| 3b   | Variantes, limpieza y portada nueva  | En producción                               |
| 4    | Pagos con Wompi                      | En producción · falta la llave y una prueba |
| 5a   | Importar CSV                         | En producción · falta un archivo real       |
| 5b   | Conexión directa Shopify/WooCommerce | Pendiente                                   |
| 6    | Avisos por WhatsApp oficial          | Pendiente                                   |

## Puesta en producción de las fases 1 a 3

- [x] CI en verde (`supabase-e2e` incluye el asesor de seguridad, la API real y el navegador) · 23 dic 2026
- [x] Aplicar el SQL, configurar `CRON_SECRET` y desplegar, en ese orden · 23 dic 2026
- [ ] Pedido de prueba completo: WhatsApp → panel → confirmar → cancelar (los pedidos `#PRUEB2` y `#PRUEB3` ya llegaron al panel de Repostería Demo; falta confirmarlos y cancelarlos)
- [ ] Webhook de prueba recibido con firma verificada
- [ ] Catálogo aceptado por Meta Commerce Manager y por Google Merchant Center
- [ ] Texto de privacidad revisado por alguien con conocimiento legal

## Puesta en producción de variantes, importador y portada

- [x] CI en verde, con las pruebas nuevas de base de datos y de navegador
- [x] Aplicar `supabase/produccion/20261224_variantes_importar_y_limpieza.sql` y **después** desplegar ([pasos](INTEGRACIONES.md#actualización-del-24-dic-2026-variantes-importador-y-limpieza)). Al revés, las tiendas se verían sin productos
- [ ] Importar un archivo real exportado de Shopify y otro de WooCommerce (hasta ahora, solo ejemplos escritos según su documentación)
- [ ] Revisar al día siguiente que la limpieza diaria corrió (registro de Vercel de `/api/webhooks/dispatch`)

## Antes del piloto

En producción desde el 24 dic 2026. El correo y los pagos esperan sus cuentas y llaves. Pasos y detalles en [CORREO.md](CORREO.md) y [PAGOS.md](PAGOS.md).

- [x] Recuperar la contraseña desde “Entrar”
- [x] Aviso de pedido nuevo por correo, con opción de apagarlo
- [x] Alertas de fallos y revisión diaria del registro de visitas
- [x] Domicilio con valor por zona, sumado al total
- [x] Código QR para descargar e imprimir
- [x] Buscar un pedido por su código
- [x] Categorías dentro de la tienda, también al importar y en el catálogo de Google
- [x] Cupones de porcentaje, con compra mínima y vencimiento
- [x] Horario de atención, con aviso de “cerrado” sin impedir el pedido
- [x] Precio y disponibilidad para los resultados de Google (JSON-LD)
- [x] De dónde llegan las visitas y los pedidos, con el QR aparte
- [x] CI en verde con las pruebas nuevas · 24 dic 2026
- [x] Aplicar `supabase/produccion/20261225_antes_del_piloto.sql` y **después** desplegar · 24 dic 2026
- [ ] Dominio, Resend y SMTP de Supabase configurados
- [ ] Prueba real: recuperar una contraseña y recibir el aviso de un pedido
- [ ] Comprobar una página de producto en la [prueba de resultados enriquecidos](https://search.google.com/test/rich-results) de Google
- [ ] Vigilante externo para caídas completas
- [ ] Copia de seguridad semanal de la base de datos y de las fotos, con una restauración de prueba

## Evidencia para el portafolio

- [x] API documentada (`/api/docs`), OpenAPI generado del código y colección de Postman en GitHub
- [x] Docker y tienda de demostración con `npm run demo`
- [x] [Plan de pruebas](calidad/PLAN-DE-PRUEBAS.md), casos ligados a pruebas e informe de un error real
- [x] README corto, capturas y licencia MIT
- [x] Rediseño de todas las pantallas, en claro y oscuro, revisado a 390 y 1280 px · 24 dic 2026
- [x] Portada ilustrada: una cuadra de barrio, de día arriba y de noche en el cierre, con escenas propias por sección · 24 dic 2026
- [x] Comparación "De seis mensajes a uno" sobre el mostrador, cabecera como letrero con menú en celular, y pie con el nombre en baldosas · 24 dic 2026
- [ ] Piloto con 2 o 3 vendedores reales: qué usaron, qué pidieron y qué cambió
- [x] Sugerir nombre, descripción y categoría a partir de la foto, con tope de gasto ([IA.md](IA.md))
- [x] Pruebas en verde en GitHub, con la IA simulada · 24 dic 2026
- [x] Aplicar `supabase/produccion/20261226_sugerir_con_foto.sql` y **después** desplegar · 24 dic 2026
- [ ] **Aplazado el 24 dic 2026:** clave de Anthropic, medir aciertos y costo con `scripts/evaluar-ia.mjs`, elegir modelo y poner la clave en Vercel ([pasos](IA.md#activar-en-este-orden)). Mientras tanto el botón no aparece

## Fase 4 · Pagos con Wompi

**Necesidad:** dejar de verificar pantallazos de transferencias. **Depende de:** fase 1 en producción.

**Decisión:** cada vendedor conecta su propia cuenta; MiTiendaW nunca recibe ni reparte dinero.

- [x] Guardar las llaves del vendedor cifradas (AES-256-GCM con una llave del servidor); nunca se devuelven al navegador
- [x] Botón “Crear link de pago” en un pedido confirmado (`POST /v1/payment_links`), con vencimiento y uso único
- [x] Ruta que recibe los eventos de Wompi: validar el checksum SHA-256 leyendo `signature.properties` de cada evento
- [x] Comprobar monto, moneda y pedido antes de pasar a `pagado`; ignorar eventos repetidos
- [x] Guardar el id de transacción (en la tabla `payments`, sin tocar `apply_order_status`)
- [x] Botón “Copiar mensaje con el link” para enviarlo por WhatsApp
- [ ] `PAYMENTS_KEY` en Vercel y una tienda conectada con llaves de prueba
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

En producción desde el 23 dic 2026:

- [x] Paginación en Pedidos: 20 por página
- [x] Limpieza automática: visitas a los 90 días y pedidos cerrados a los 12 meses; las ventas se conservan
- [x] Tallas y colores, con stock y precio propios (máximo 30 combinaciones)
- [x] Un webhook se pausa solo tras 5 envíos fallidos seguidos, con aviso en el panel
- [x] Portada nueva y buscador dentro de la tienda (desde 9 productos)

Las que seguían (categorías, cupones y horario) están construidas: ver [Antes del piloto](#antes-del-piloto).

Encontradas al revisar el proyecto completo el 24 dic 2026:

- [x] “Reportar esta tienda” en cada catálogo, sin cuenta y sin guardar quién reporta. Se revisan en `/admin/reportes`
- [x] Eliminar la cuenta y la tienda desde “Cuenta”, con la contraseña y sin dejar fotos
- [x] Aplicar `supabase/produccion/20261227_reportes_y_cuenta.sql` y **después** desplegar · 24 dic 2026
- [x] Directorio de tiendas ilustrado: cada tienda es un local aparte, con sus productos y precios, si está abierta y si hace domicilios
- [x] Página de cada tienda ilustrada: frente con su vitrina, productos en repisas, zonas y valores de domicilio, y ficha de producto con miniaturas

## Decisiones tomadas

| Fecha       | Decisión                                                | Por qué                                                                            |
| ----------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| 23 dic 2026 | No guardar nombre ni nota del cliente                   | El código del pedido basta para encontrarlo en WhatsApp; menos datos, menos riesgo |
| 23 dic 2026 | Código calculado en el navegador, no número consecutivo | El enlace a WhatsApp abre al instante y no revela cuántos pedidos tiene la tienda  |
| 23 dic 2026 | El stock se descuenta al confirmar, no al pedir         | Un pedido anónimo no debe poder bloquear el inventario                             |
| 23 dic 2026 | El stock del producto es la suma de sus variantes       | Panel, catálogo y avisos siguen usando un solo número                              |
| 23 dic 2026 | Importar no borra lo que el archivo no trae             | Un archivo parcial no debe vaciar descripciones, stock ni fotos                    |
| 24 dic 2026 | Cupones solo de porcentaje, restados en cada precio     | Las ventas, el Excel y la API cuadran sin tratar el descuento aparte               |
| 24 dic 2026 | Las categorías se crean al escribirlas en el producto   | El vendedor no administra otra lista; las vacías se borran solas                   |
| 24 dic 2026 | Links de pago de 24 horas y un solo uso                 | No encontramos cómo desactivar un link de Wompi; uno viejo no debe quedar vivo     |
| 24 dic 2026 | Los reportes no piden correo ni nombre                  | Quien avisa no debe temer represalias; menos datos que cuidar                      |
| 24 dic 2026 | Borrar la cuenta exige escribir la contraseña           | Una sesión abierta en un celular prestado no debe bastar                           |
| 23 dic 2026 | Sin `service_role`                                      | Se mantiene la regla del proyecto: privilegios mínimos                             |
