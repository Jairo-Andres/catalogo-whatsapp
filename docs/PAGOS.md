# Pagos con Wompi

Cada vendedor conecta **su propia** cuenta de Wompi. El dinero va del cliente al vendedor: MiTiendaW no lo recibe, no lo reparte ni cobra comisión. Wompi sí cobra la suya, según el contrato de cada vendedor.

## Activar en el sitio (una vez)

1. **Base de datos.** Va en el mismo archivo que el correo: `supabase/produccion/20261225_antes_del_piloto.sql` ([orden de activación](CORREO.md#activación-en-este-orden)).
2. **Llave de cifrado.** Genera una y guárdala en Vercel como `PAYMENTS_KEY` (Production, marcada como sensible). `CRON_SECRET` ya está puesto y también se necesita.

   ```bash
   openssl rand -hex 32
   ```

   Guarda una copia en tu gestor de contraseñas. Si se pierde o cambia, nada se daña, pero cada vendedor tendrá que volver a conectar Wompi.

3. **Desplegar** de nuevo.

## Conectar una tienda (cada vendedor)

En **Panel → Integraciones → Pagos con Wompi**. Las llaves están en el panel de Wompi, en la sección para desarrolladores.

1. Copiar la URL de eventos de MiTiendaW y pegarla en Wompi. Pruebas y producción se configuran por separado.
2. Pegar la llave pública, la llave privada y el secreto de **eventos** (no el de integridad). Las tres del mismo ambiente.

Conviene empezar con las llaves de prueba (`pub_test_…`): el panel dice “modo de prueba” y no se mueve dinero.

## Cobrar un pedido

1. Confirmar el pedido. El valor sugerido es el total; se puede cambiar, por ejemplo para sumar un domicilio acordado.
2. **Crear link de pago** y enviarlo por WhatsApp. Es de un solo uso y vence a las 24 horas.
3. Cuando el cliente paga, el pedido pasa solo a **Pagado** y sale el webhook `pedido.pagado`.

| Caso                                 | Qué pasa                                                             |
| ------------------------------------ | -------------------------------------------------------------------- |
| Pago rechazado                       | Nada: el cliente puede intentarlo de nuevo con el mismo link         |
| Valor, moneda o ambiente distintos   | El pedido no cambia y el panel pide revisarlo                        |
| Pago de un pedido cancelado          | No lo revive; el panel pide hablar con el cliente o devolver el pago |
| Dos links pagados del mismo pedido   | El segundo queda marcado para devolverlo                             |
| Pago anulado en Wompi                | El panel lo avisa; el estado del pedido lo decide el vendedor        |
| El pedido ya iba enviado o entregado | Se registra el pago y el estado no retrocede                         |
| Mismo aviso repetido                 | No cambia nada                                                       |
| MiTiendaW no responde                | Wompi reintenta a los 30 min, 3 h y 24 h                             |

**Límites.** No encontramos en la documentación de Wompi cómo desactivar un link: por eso vencen en 24 horas y, si cancelas el pedido, el panel recuerda que el link aún se puede pagar. Las devoluciones se hacen desde el panel de Wompi.

## Seguridad

- La llave privada y el secreto se cifran en el servidor (AES-256-GCM) antes de guardarse, atados a la tienda. Quien lea la base no puede usarlos, y nunca vuelven al navegador.
- Un aviso solo se acepta con la firma SHA-256 correcta, y si la firma cubre el id, el estado y el valor de la transacción.
- La base compara tienda, link, valor exacto, moneda y ambiente antes de marcar el pedido, bloqueando la fila para que dos avisos a la vez no se crucen.
- Del pago se guarda el id de la transacción, el valor, el estado y la fecha. Ningún dato del pagador.

## Falta probar

- [ ] Pago aprobado y rechazado en el ambiente de pruebas real de Wompi, con la URL de eventos puesta
- [ ] Que el link abra bien en celular desde WhatsApp y regrese a la tienda
