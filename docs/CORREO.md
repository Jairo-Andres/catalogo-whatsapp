# Correo, avisos y alertas

Tres cosas dependen del correo: **recuperar la contraseña** (lo envía Supabase), **avisar pedidos nuevos** y **alertar de fallos** (los envía la app). Las tres pueden usar la misma cuenta de [Resend](https://resend.com).

## Activación, en este orden

1. **Base de datos.** Pega completo `supabase/produccion/20261225_antes_del_piloto.sql` en el editor SQL de `portafolio-apis`. La versión anterior de la app sigue funcionando con él. Al revés no: la app nueva sin este SQL no muestra las tiendas. Este archivo también trae cupones, categorías, horario y [pagos con Wompi](PAGOS.md).
2. **Desplegar** la app.
3. **Dominio.** En Resend, agrega un dominio tuyo y crea en tu proveedor de dominio los registros DNS que te muestre. Un subdominio como `correo.tu-dominio.com` sirve. Sin dominio propio, Resend solo deja enviar a tu propio correo.
4. **Clave.** En Resend, crea una clave con permiso solo de envío.
5. **Variables en Vercel** (entorno Production) y volver a desplegar:

   | Variable         | Valor                                      |
   | ---------------- | ------------------------------------------ |
   | `RESEND_API_KEY` | la clave de Resend (márcala como sensible) |
   | `EMAIL_FROM`     | `MiTiendaW <avisos@correo.tu-dominio.com>` |
   | `ALERT_EMAIL`    | el correo donde quieres recibir los fallos |

   Para los pagos agrega también `PAYMENTS_KEY` ([cómo generarla](PAGOS.md)).

   `CRON_SECRET` ya está puesto y también se necesita.

6. **Correos de Supabase.** En `portafolio-apis` → Authentication → Emails → SMTP Settings: servidor `smtp.resend.com`, puerto `465`, usuario `resend` y como contraseña la clave de Resend. **Ojo:** ese proyecto lo comparten otras apps; el remitente cambia para todas.
7. **Dirección de regreso.** En Authentication → URL Configuration, comprueba que `https://catalogo-whatsapp-sandy.vercel.app/**` esté en Redirect URLs. Sin ella, el enlace del correo no llega a la pantalla de contraseña nueva.

## Cómo funciona

- **Recuperar contraseña.** `/login/recuperar` responde lo mismo exista o no la cuenta. El enlace debe abrirse en el mismo navegador donde se pidió. Al guardar la contraseña nueva se cierran las demás sesiones.
- **Pedido nuevo.** El aviso se guarda en la misma transacción que el pedido, así no se pierde si el correo falla. Lleva código, productos, domicilio y total; nunca datos del cliente. Máximo 30 al día por tienda y 5 intentos por pedido. Un intento fallido se repite con el siguiente pedido o en la pasada diaria, y no salen avisos de más de 24 horas.
- **Alertas.** Avisan de errores del servidor, webhooks o correos que fallan al procesarse y de la revisión diaria. La misma alerta sale una vez cada 6 horas, máximo 20 al día. No llevan correos, teléfonos ni claves.
- **Revisión diaria** (6:00 a. m. de Colombia, en `/api/webhooks/dispatch`). Hace la misma llamada con la que el navegador registra una visita, sin guardar nada, y comprueba que haya tiendas visibles. El 18 dic 2026 las visitas dejaron de guardarse y nadie lo supo hasta el 23: esto lo habría avisado al día siguiente.

**Lo que no cubre:** si Vercel o la tarea diaria se caen por completo, no sale ninguna alerta. Para eso hace falta un vigilante externo, como UptimeRobot, que abra una tienda cada pocos minutos.
