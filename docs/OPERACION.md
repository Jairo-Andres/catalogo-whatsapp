# Operación de MiTiendaW

Cómo publicarla, qué revisar si algo falla y por qué es como es. Para presentarla y probarla, empieza por el [README](../README.md).

- Activar pedidos, webhooks y API: [INTEGRACIONES.md](INTEGRACIONES.md)
- Correos y alertas: [CORREO.md](CORREO.md)
- Pagos con Wompi: [PAGOS.md](PAGOS.md)

## Despliegue (planes gratis)

1. **Supabase**: crea un proyecto **nuevo**, separado del de la API de datos abiertos (aquí hay datos personales de vendedores). Región sugerida: `us-east-1`.
2. **Migraciones**: `npx supabase login`, `npx supabase link --project-ref TU-REF` y `npx supabase db push`. O pega en el editor SQL, en orden, todos los archivos de `supabase/migrations/`. El bucket `catalogo` y sus políticas se crean ahí mismo. **Producción** vive en el proyecto compartido del portafolio (`nkmzjsdbjyeqllakfdnx`), en su propio esquema `mitiendaw` (agregado a _Settings → Data API → Exposed schemas_) y con el bucket `mitiendaw`; ahí las migraciones se aplicaron adaptadas a ese esquema, así que no corras `db push` sobre él. Las migraciones del repo crean `public` y el bucket `catalogo`, que es lo que usa el Supabase local: para eso define `NEXT_PUBLIC_SUPABASE_SCHEMA=public` y `NEXT_PUBLIC_SUPABASE_BUCKET=catalogo` (la CI ya lo hace).
3. **Auth → URL Configuration**: _Site URL_ = tu URL de Vercel; _Redirect URLs_ = `https://TU-APP.vercel.app/auth/callback` y `http://localhost:3000/**`.
4. **Auth → Email**: la confirmación de correo viene encendida. El correo integrado de Supabase tiene un límite bajo de envíos por hora (verificar el valor actual en el panel); para un piloto real configura un SMTP propio. El enlace de confirmación debe abrirse en el mismo navegador donde se hizo el registro.
5. **Vercel**: importa el repositorio (framework Next.js) y agrega `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` y `NEXT_PUBLIC_SITE_URL`. Cada push a la rama principal despliega solo.
6. **Admin**: regístrate en la web y corre el SQL de arriba en el editor SQL de Supabase.
7. **Tienda demo** para quien visite el portafolio: crea una cuenta de vendedor, sube 4 a 6 productos marcados como ejemplo y apruébala desde `/admin/tiendas`.
8. **Asesor**: en Supabase, _Advisors → Security_ y _Performance_. Queda un solo aviso esperado: `track_event` es `security definer` y la puede llamar un visitante anónimo a propósito, porque es la única vía para registrar visitas (valida tienda, producto, visitante y frecuencia). Las funciones de ayuda de la RLS viven en el esquema `private`, que la API no expone. El índice sin uso es informativo mientras la base esté vacía.

## Qué revisar si algo se cae

- **El admin dice que no pudo cargar el uso por tienda** (o una función nueva responde 400): en los logs de Vercel sale el código del error. Si la función se creó con SQL a mano, ejecuta `notify pgrst, 'reload schema';` en el editor SQL de Supabase para que la API la vea. La migración 6 corrige además el tipo de la columna de espacio (`::bigint`); sin eso Postgres responde 42804.

| Síntoma                                               | Qué revisar                                                                                                                                                                                  |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| La web muestra "Algo salió mal" o tarda mucho         | ¿El proyecto de Supabase está **pausado**? En el plan gratis se pausa tras unos días sin actividad: entra al panel y dale _Restore_. Luego revisa _Logs → API_.                              |
| Error al arrancar: "Faltan NEXT_PUBLIC_SUPABASE_URL…" | Variables de entorno en Vercel (_Settings → Environment Variables_) y vuelve a desplegar.                                                                                                    |
| Las fotos no cargan                                   | `NEXT_PUBLIC_SUPABASE_URL` debe ser el mismo proyecto donde está el bucket `mitiendaw` (`next.config.ts` solo permite ese host y ese bucket). Revisa en _Storage_ que el bucket sea público. |
| El registro no envía el correo                        | Límite de correos del plan gratis o SMTP. _Auth → Logs_. Mientras tanto, desde el panel puedes confirmar al usuario a mano.                                                                  |
| El enlace del correo lleva a `/login?error=enlace`    | Falta la URL en _Redirect URLs_ o se abrió en otro navegador.                                                                                                                                |
| Un vendedor no ve su tienda en el home                | Está `pendiente`: apruébala en `/admin/tiendas`.                                                                                                                                             |
| Las estadísticas salen en cero                        | Las visitas solo cuentan en tiendas activas, una vez cada 30 min por visitante, y nunca las del dueño con sesión iniciada.                                                                   |
| `test:e2e` falla en local                             | ¿Corriste `npx supabase db reset` y `npm run build` antes?                                                                                                                                   |

## Decisiones del producto

Valores sugeridos por el documento, a confirmar:

1. **Nombre y dominio**: MiTiendaW (decidido por Jairo el 6 oct 2026); dominio de Vercel por ahora.
2. **Aprobación de tiendas**: manual por el admin (las tiendas nacen `pendiente`).
3. **Límites**: 60 productos por tienda, hasta 3 fotos por producto (pedido de Jairo; el documento sugería 1 en el MVP y 4 en fase 2), fotos de máximo 2 MB en el bucket (la app las comprime a ~300 KB y máximo 1600 px de lado; acepta fotos de cámara de muchos megapíxeles y HEIC).
4. **Una tienda por vendedor** (restricción `unique` en la base).
5. **Retención**: visitas, 90 días; pedidos entregados o cancelados, 12 meses; las ventas se conservan. Se borran en la pasada diaria.
6. **Monetización**: gratis.
7. **Categorías de tienda**: la lista inicial del documento.
8. **Login con Google**: después del MVP.
9. **Identidad visual**: la del portafolio, "Rutas + Cota", sin cambios (`app/tokens.css` y `app/components.css` son copias exactas). Encima va el diseño de MiTiendaW (`app/mitiendaw.css`): la tienda de barrio, con toldo a rayas, el azul de la marca como pared y el amarillo para la acción o lo que está pendiente. En el panel, el título de cada pantalla y las secciones de ajustes salen de `components/panel/page-head.tsx`.

## Cambios frente al documento inicial y por qué

- **Seguridad más estricta**: privilegios por rol además de RLS; una política por acción; slugs reservados validados en la base; el vendedor tampoco puede cambiar el dueño de la tienda; `track_event` exige que el producto sea de la misma tienda y limita a 120 eventos por visitante cada 10 minutos; `mark_product_sold` no vende dos veces un producto único; el bucket no permite listar archivos ajenos y solo acepta imágenes de hasta 2 MB; el formulario público de reportes queda para la fase 2 (sin él, nadie puede insertar reportes).
- **Componentes**: en vez de instalar shadcn/ui se usan componentes propios pequeños con las clases `ja-*` de la marca (mismo enfoque de copiar el código al proyecto, sin otra capa de estilos). **Animaciones** con CSS y los tokens de duración (que bajan a 0 con `prefers-reduced-motion`) en vez de Framer Motion.
- **Fase 1 sin**: QR, reportes de clientes (llegaron el 24 dic 2026, en `/admin/reportes`). Render no se usa.

## Privacidad

Del cliente no se guardan nombre, teléfono ni nota: solo viajan en el mensaje de WhatsApp. Del pedido se guardan código, productos, total, tipo de entrega y el ID aleatorio del navegador. La analítica usa un ID aleatorio del navegador, sin IP. Los textos legales son un borrador que debe revisar alguien con conocimiento legal antes de un piloto con vendedores reales (Ley 1581 de 2012).
