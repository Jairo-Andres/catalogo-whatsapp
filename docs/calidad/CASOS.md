# Casos de prueba

Los casos principales, ligados a lo que el producto promete. La última columna es el nombre exacto de la prueba automática: `tests/unit/casos.test.ts` falla si una deja de existir. Las cifras y los riesgos están en el [plan](PLAN-DE-PRUEBAS.md).

**Prioridad:** P1 detiene la publicación · P2 se corrige antes del siguiente cambio · P3 cuando se pueda.

## R1 · Cada vendedor ve y cambia solo lo suyo

| Caso  | Prioridad | Situación y acción                                        | Resultado esperado                   | Prueba                                                                      |
| ----- | --------- | --------------------------------------------------------- | ------------------------------------ | --------------------------------------------------------------------------- |
| CP-01 | P1        | Vendedor B pide por HTTP los productos de A, sin interfaz | No recibe, no cambia y no borra nada | `api`: B no puede leer, editar ni borrar productos de A                     |
| CP-02 | P1        | Un vendedor intenta volverse administrador                | La base lo rechaza                   | `api`: nadie puede volverse admin desde el navegador                        |
| CP-03 | P1        | Un vendedor cambia el estado de un pedido ajeno           | No lo ve ni lo cambia                | `db`: nadie ve ni cambia pedidos ajenos, ni los edita saltándose la función |
| CP-04 | P1        | Un vendedor sube una foto a la carpeta de otra tienda     | Se rechaza                           | `api`: cada vendedor sube solo en la carpeta de su tienda                   |
| CP-05 | P2        | Un vendedor aprueba su propia tienda                      | Sigue pendiente                      | `api`: un vendedor no puede activar su propia tienda                        |

## R2 · El cliente paga lo que vio

| Caso  | Prioridad | Situación y acción                                     | Resultado esperado                           | Prueba                                                                |
| ----- | --------- | ------------------------------------------------------ | -------------------------------------------- | --------------------------------------------------------------------- |
| CP-06 | P1        | El navegador manda un pedido con otro precio           | Se guarda con el precio de la base           | `db`: un anónimo crea el pedido con los precios de la base            |
| CP-07 | P1        | Pide a domicilio en una zona con valor                 | El total suma el valor guardado en la tienda | `db`: el pedido suma el valor guardado en la tienda                   |
| CP-08 | P1        | Usa un cupón vencido, inventado o sin llegar al mínimo | No se descuenta                              | `db`: rechaza uno vencido, inventado, pausado o por debajo del mínimo |
| CP-09 | P2        | Usa un cupón cuyo descuento da decimales               | El navegador y la base redondean igual       | `db`: redondea a pesos como el navegador                              |
| CP-10 | P2        | Toca “Pedir” dos veces                                 | Queda un solo pedido                         | `db`: repetir la misma referencia no duplica                          |

## R3 · No se vende lo que no hay

| Caso  | Prioridad | Situación y acción                                 | Resultado esperado                        | Prueba                                                                  |
| ----- | --------- | -------------------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------- |
| CP-11 | P1        | Confirma y luego cancela un pedido                 | El stock baja y vuelve; la venta se borra | `db`: confirmar descuenta stock y registra ventas; cancelar lo devuelve |
| CP-12 | P1        | Confirma un pedido de 2 productos y uno no alcanza | No se descuenta ninguno                   | `db`: si un producto no alcanza, no se confirma nada                    |
| CP-13 | P1        | Confirma una talla agotada; hay otras tallas       | No se confirma                            | `db`: no confirma si esa talla no alcanza, aunque el producto tenga más |
| CP-14 | P2        | Pasa un pedido de nuevo a entregado                | Se rechaza el salto                       | `db`: rechaza saltos no válidos y no reabre pedidos cerrados            |

## R4 · Un pago cuenta una vez, y solo si es auténtico

| Caso  | Prioridad | Situación y acción                              | Resultado esperado                     | Prueba                                                                      |
| ----- | --------- | ----------------------------------------------- | -------------------------------------- | --------------------------------------------------------------------------- |
| CP-15 | P1        | Llega un aviso con firma falsa o valor alterado | No llega a la base                     | `unit`: rechaza firma falsa, valor alterado y campos importantes sin firmar |
| CP-16 | P1        | Wompi repite el mismo aviso                     | El pedido se marca pagado una sola vez | `db`: un pago aprobado marca el pedido una sola vez                         |
| CP-17 | P1        | El cliente paga un pedido que ya se canceló     | Sigue cancelado y se avisa al vendedor | `db`: pagar un pedido cancelado no lo revive                                |
| CP-18 | P2        | La base falla al recibir el aviso               | Responde 500 para que Wompi lo repita  | `unit`: si la base falla responde 500, para que Wompi lo intente de nuevo   |

## R5 · Las integraciones no abren la puerta

| Caso  | Prioridad | Situación y acción                                     | Resultado esperado              | Prueba                                                                     |
| ----- | --------- | ------------------------------------------------------ | ------------------------------- | -------------------------------------------------------------------------- |
| CP-19 | P1        | Registra un webhook cuyo nombre lleva a la red interna | Se rechaza en la misma conexión | `unit`: rechaza al conectar un nombre que resuelve a la red interna        |
| CP-20 | P1        | Usa una clave falsa, sin permiso, borrada o en exceso  | 401, 403 o 429, sin datos       | `db`: rechaza claves falsas, sin permiso, borradas o pasadas del límite    |
| CP-21 | P2        | Cambia una ruta de la API sin documentarla             | La prueba falla                 | `unit`: documenta todas las rutas de app/api/v1, y solo esas               |
| CP-22 | P2        | Importa dos veces el mismo archivo                     | Actualiza, no duplica           | `e2e`: importar dos veces el mismo CSV no duplica y el cliente elige talla |

## R6 · Cualquiera puede usarla, también desde un celular

| Caso  | Prioridad | Situación y acción                           | Resultado esperado                     | Prueba                                                                             |
| ----- | --------- | -------------------------------------------- | -------------------------------------- | ---------------------------------------------------------------------------------- |
| CP-23 | P1        | Un cliente sin cuenta arma el carrito y pide | Se abre WhatsApp con el pedido escrito | `e2e`: el cliente ve la tienda, arma el carrito y pide por WhatsApp                |
| CP-24 | P2        | Sube una foto de 12 MP                       | Queda en WebP de menos de 400 KB       | `fotos`: foto de cámara de 12 MP (4000x3000) → WebP de 1600x1200 y menos de 400 KB |
| CP-25 | P2        | Se corta la conexión al subir la foto        | Lo dice y deja intentar de nuevo       | `fotos`: si se corta la conexión al subir, lo dice y deja intentar de nuevo        |
| CP-26 | P2        | Olvida la contraseña                         | La cambia con el enlace del correo     | `e2e`: recuperar la contraseña con el enlace del correo                            |

## R7 · La IA ayuda sin gastar de más ni pisar lo escrito

| Caso  | Prioridad | Situación y acción                                     | Resultado esperado     | Prueba                                                                                   |
| ----- | --------- | ------------------------------------------------------ | ---------------------- | ---------------------------------------------------------------------------------------- |
| CP-27 | P1        | Alguien pide sugerencias sin el secreto del servidor   | Se rechaza y no cuesta | `db`: hace falta la sesión del vendedor y también el secreto del servidor                |
| CP-28 | P1        | Se llega al tope de dinero del mes                     | No se llama a la IA    | `db`: el tope de dinero del mes cuenta lo apartado y lo gastado, entre todas las tiendas |
| CP-29 | P1        | El vendedor ya escribió el nombre y pide la sugerencia | Su texto queda igual   | `fotos`: la sugerencia llena solo los campos vacíos y no borra lo escrito                |
| CP-30 | P2        | Se pide leer una foto de otra tienda o de otro sitio   | No se abre ni se envía | `unit`: no abre fotos de otra tienda ni de otro sitio                                    |

## R8 · Quien usa el sitio puede avisar de un problema e irse con sus datos

| Caso  | Prioridad | Situación y acción                                   | Resultado esperado                                    | Prueba                                                                       |
| ----- | --------- | ---------------------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------- |
| CP-31 | P1        | Un vendedor elimina su cuenta                        | Se borra todo lo suyo y nada de los demás             | `db`: borra la cuenta y todo lo de su tienda, y nada de las demás            |
| CP-32 | P1        | Alguien usa una sesión abierta para borrar la cuenta | Pide la contraseña otra vez                           | `db`: exige sesión y contraseña escrita hace menos de 10 minutos             |
| CP-33 | P1        | El vendedor que se fue intenta entrar                | No puede, y sus fotos ya no están                     | `e2e`: el vendedor elimina su cuenta: se van tienda, fotos y acceso          |
| CP-34 | P2        | Un visitante reporta un producto                     | Le llega al administrador, sin datos de quien reporta | `e2e`: un visitante reporta un producto y el administrador lo marca revisado |
| CP-35 | P2        | Alguien envía reportes en masa                       | Máximo 10 al día por tienda                           | `db`: máximo 10 al día por tienda, sin afectar a las demás                   |

## Contrato de la API pública

La [colección de Postman](../api/postman.json) trae 14 casos: 5 correctos y 9 de error. Cada uno revisa el código HTTP y que la respuesta cumpla el [contrato](../api/openapi.json).

## A mano, antes de publicar

- [ ] Pedir desde un celular real: WhatsApp abre con el mensaje completo.
- [ ] Abrir una tienda y comprobar que la visita quedó guardada ([ERROR-001](ERROR-001-visitas-sin-guardar.md)).
- [ ] Escanear el código QR impreso.
- [ ] Leer los textos nuevos en voz alta.
