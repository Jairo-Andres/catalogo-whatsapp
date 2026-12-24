# ERROR-001 · Las visitas no se guardaban en producción

| Campo        | Valor                                                               |
| ------------ | ------------------------------------------------------------------- |
| Estado       | Cerrado                                                             |
| Severidad    | Alta: se perdieron datos que no se pueden recuperar                 |
| Ambiente     | Solo producción                                                     |
| Se introdujo | 18 dic 2026, commit `539680c` (mudanza a otro proyecto de Supabase) |
| Se detectó   | 23 dic 2026, al revisar la web después de otra publicación          |
| Se corrigió  | 23 dic 2026, commit `46d598c`                                       |

## Resumen

Desde la mudanza de la base, abrir una tienda o un producto no sumaba visitas ni clics. Los pedidos y las ventas no se afectaron.

## Pasos para reproducirlo (versión anterior a `46d598c`)

1. Abrir una tienda activa en producción, sin haber iniciado sesión.
2. Mirar en la red del navegador la petición a `/rest/v1/rpc/track_event`.
3. Consultar la última fila de la tabla de eventos.

**Esperado:** respuesta 204 y una visita nueva.
**Obtenido:** respuesta 404 y ninguna fila. La última visita guardada era del 17 de diciembre.

## Causa

En producción la app usa el esquema `mitiendaw`; en las pruebas, `public`. El cliente de Supabase recibe el esquema en su configuración, pero el registro de visitas llama a la API con `fetch` directo para que la petición sobreviva al cambio de página. Esa llamada no indicaba el esquema (`Content-Profile`), y la API buscaba la función en el que usa por defecto.

## Por qué no se detectó antes

- **Las pruebas usaban `public`**, el esquema por defecto: ahí la llamada incompleta funcionaba.
- **El error no se veía.** Una visita perdida no debe interrumpir a quien compra, así que se ignoraba sin dejar registro.
- **Nadie comprobó las visitas** después de la mudanza.

## Corrección y prevención

| Acción                                                                               | Dónde                                           |
| ------------------------------------------------------------------------------------ | ----------------------------------------------- |
| Indicar el esquema en la llamada                                                     | `lib/track-request.ts`                          |
| Prueba con un esquema distinto al de defecto                                         | `tests/unit/analytics.test.ts`                  |
| Revisión diaria en producción que usa la misma petición y avisa por correo si falla¹ | `lib/health.ts`                                 |
| Comprobar una visita guardada después de publicar                                    | [Plan de pruebas](PLAN-DE-PRUEBAS.md#criterios) |

¹ El aviso por correo necesita las variables de [CORREO.md](../CORREO.md).

## Comprobación

Se abrieron la tienda de ejemplo y uno de sus productos en producción, y las dos visitas quedaron en la base. Los datos del 18 al 23 de diciembre no se pueden recuperar.

## Aprendizaje

Una diferencia de configuración entre pruebas y producción es un riesgo que hay que probar por sí mismo. Y un error que se ignora a propósito necesita, al menos, quien lo cuente.
