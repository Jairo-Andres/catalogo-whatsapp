# Sugerir los datos con la foto

En **Panel → Productos → Nuevo**, el botón “Llenar los datos con la foto” propone nombre, descripción y categoría a partir de la foto principal. El vendedor revisa, corrige y publica: la IA no guarda nada por su cuenta.

## Estado

En producción desde el 24 dic 2026, apagado hasta poner la clave. Probado con un servidor que imita a Anthropic. **Los aciertos reales no se han medido**: hace falta una clave y correr el [medidor](#medir-aciertos-y-costo).

## Activar (en este orden)

1. **Base de datos.** Pega `supabase/produccion/20261226_sugerir_con_foto.sql` en el editor SQL. La app anterior sigue funcionando con él. _Hecho el 24 dic 2026._
2. **Desplegar** la app. Sin clave, el botón no aparece. _Hecho el 24 dic 2026._
3. **Medir** y elegir modelo.
4. **Clave.** Créala en la [consola de Anthropic](https://platform.claude.com/settings/keys), con un límite de gasto en la misma consola. Guárdala en Vercel (Production, sensible) como `ANTHROPIC_API_KEY` y vuelve a desplegar. `CRON_SECRET` ya está puesto y también se necesita.

| Variable                | Para qué                                            | Por defecto       |
| ----------------------- | --------------------------------------------------- | ----------------- |
| `ANTHROPIC_API_KEY`     | Llamar a la IA. Sin ella no hay botón               | —                 |
| `AI_MODEL`              | `claude-opus-5-6`, `-sonnet-5-6` o `-haiku-5-5`     | `claude-opus-5-6` |
| `AI_MONTHLY_BUDGET_USD` | Tope de gasto al mes de todo el sitio. `0` lo apaga | `5`               |

## Medir aciertos y costo

`tests/ia/fotos.json` tiene 41 fotos de las tiendas de ejemplo, etiquetadas mirando **lo que se ve**, no lo que dice su ficha. El medidor suma dos imágenes vacías y una con un letrero que intenta darle órdenes a la IA.

```bash
node scripts/evaluar-ia.mjs
```

Así solo muestra el costo máximo. Para correrlo, con `ANTHROPIC_API_KEY` en el entorno (cobra a tu cuenta):

```bash
node scripts/evaluar-ia.mjs --gastar
```

Compara los tres modelos en nombre, categoría, datos que una foto no puede saber (medidas, materiales, “hecho a mano”), segundos y costo. Lista cada fallo para leerlo: la calificación busca palabras y puede equivocarse.

**Costo esperado, sin medir.** Con unos 1.700 tokens de entrada y 300 de salida, 100 sugerencias costarían cerca de US$ 1,30 con Opus, US$ 0,65 con Sonnet y US$ 0,03 con Haiku.

Con uso real, **Administración** muestra sugerencias, costo y qué parte se publicó sin cambios.

## Cómo está protegido

| Riesgo                                  | Qué se hace                                                                                                         |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Alguien gasta el dinero del sitio       | 20 sugerencias al día por tienda y un tope mensual. Se aparta el costo máximo **antes** de llamar, con un bloqueo   |
| Se usa el cupo desde el navegador       | La base exige la sesión del vendedor y el secreto del servidor                                                      |
| Se pide abrir una dirección ajena       | Solo se leen fotos de la carpeta de esa tienda                                                                      |
| La IA inventa marca, material o medidas | Las instrucciones lo prohíben, el medidor lo busca y el vendedor revisa                                             |
| Un letrero en la foto da órdenes        | Las instrucciones lo tratan como información. Lo peor posible es un texto raro que el vendedor ve antes de publicar |
| Se pierde lo que ya estaba escrito      | Solo se llenan campos vacíos, o los que llenó la sugerencia anterior y nadie tocó                                   |
| La IA falla o se demora                 | 25 segundos por intento y un reintento. Después, el formulario sigue igual                                          |

Si el modelo rechaza una foto, Anthropic la pasa a otro modelo en la misma petición (Opus y Sonnet; Haiku no lo ofrece). Ese costo se cuenta con el precio más alto.

## Datos personales

Se envían la foto principal, reducida a 768 px y sin metadatos, y los nombres de las categorías de la tienda. No se envían nombres, teléfonos ni pedidos. Anthropic borra lo recibido en un plazo de 30 días, salvo [excepciones](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data) como un uso prohibido. Opus 5.6 no se puede usar con retención cero.

Aquí se guarda 90 días qué se sugirió, cuánto costó y si se dejó igual. Está escrito en la [política de privacidad](../app/privacidad/page.tsx).
