# Plan de pruebas de MiTiendaW

Escrito el 24 dic 2026, cuando el producto ya tenía pruebas automáticas: ordena lo que existe y dice qué falta. Los casos están en [CASOS.md](CASOS.md) y un error real, de principio a fin, en [ERROR-001](ERROR-001-visitas-sin-guardar.md).

## Qué se protege

Los riesgos se ordenaron por daño y probabilidad. Cada nivel de prueba existe por uno de ellos.

| Riesgo                                                                                    | Daño  | Dónde se prueba                                                     |
| ----------------------------------------------------------------------------------------- | ----- | ------------------------------------------------------------------- |
| Un vendedor ve o cambia datos de otro                                                     | Alto  | Base de datos con RLS y API HTTP real, sin pasar por la interfaz    |
| Un cobro se marca pagado sin estarlo, o dos veces                                         | Alto  | Base de datos y ruta de avisos de Wompi, con firmas alteradas       |
| El cliente paga un precio distinto al publicado                                           | Alto  | Base de datos: el precio sale de la tabla, nunca del navegador      |
| Se vende más de lo que hay                                                                | Medio | Base de datos: confirmar, cancelar y agotar, por producto y talla   |
| Un webhook sirve para entrar a redes internas                                             | Alto  | Unitarias de destinos: solo https, puerto 443 e IP pública          |
| Una integración ajena se rompe por un cambio en la API                                    | Medio | Contrato: OpenAPI generado del código y colección de Postman        |
| Alguien no puede comprar por usar teclado, lector o celular                               | Medio | axe WCAG 2.2 A/AA a 390 y 1280 px, en claro y oscuro                |
| La IA gasta sin control o pisa lo que escribió el vendedor                                | Medio | Base de datos: cupo y tope; navegador: solo campos vacíos           |
| Borrar una cuenta toca datos ajenos o deja restos                                         | Alto  | Base de datos con dos vendedores; navegador: fotos y acceso         |
| La foto del celular no sube                                                               | Medio | Navegador real con fotos de 12 y 50 MP, giradas y con cortes de red |
| Producción difiere del entorno de pruebas ([ERROR-001](ERROR-001-visitas-sin-guardar.md)) | Alto  | Revisión diaria en producción y lista de salida                     |

## Niveles

| Nivel         | Herramienta             | Qué comprueba                                                     | Cuándo corre                |
| ------------- | ----------------------- | ----------------------------------------------------------------- | --------------------------- |
| Unitarias     | Vitest                  | Precios, textos, importador, firmas, validaciones y contrato      | En cada cambio y en GitHub  |
| Base de datos | Vitest + PostgreSQL     | RLS, disparadores y funciones con dos vendedores, admin y anónimo | GitHub: Postgres y Supabase |
| API de datos  | Vitest + Supabase local | Lo mismo, por HTTP con Auth y Storage reales                      | GitHub                      |
| API pública   | Postman + Newman        | Códigos HTTP y forma de cada respuesta                            | GitHub, contra Docker       |
| Punta a punta | Playwright              | De registrarse a cobrar, como lo haría una persona                | GitHub                      |
| Accesibilidad | axe-core                | Todas las pantallas públicas y privadas                           | GitHub                      |
| Exploratoria  | A mano                  | Lo que nadie escribió: textos, orden, celular real                | Antes de publicar           |

## Criterios

**Entrada:** el cambio compila, tiene su migración y dice qué necesita en producción.

**Salida para publicar:**

1. Todo en verde en GitHub. No hay reintentos automáticos: una prueba inestable se arregla.
2. El asesor de seguridad de Supabase no muestra avisos.
3. El SQL de producción coincide con las migraciones; GitHub lo compara.
4. Orden: primero la base, después la app.
5. Después de publicar: abrir una tienda y un producto, y comprobar en la base que la visita quedó guardada.

**Se detiene la publicación** si falla una prueba de aislamiento entre vendedores, de pagos o de precios, aunque el resto pase.

## Severidad de los errores

| Nivel   | Significa                                               | Ejemplo                                |
| ------- | ------------------------------------------------------- | -------------------------------------- |
| Crítica | Expone datos ajenos, cobra mal o impide pedir           | Un vendedor lee ventas de otro         |
| Alta    | Se pierden datos o una función principal deja de servir | Las visitas no se guardan              |
| Media   | Hay otra forma de lograrlo                              | No abre el filtro, pero sí el buscador |
| Baja    | Molesta, sin impedir nada                               | Un punto repetido en el horario        |

## Qué no está cubierto

- **Un pago real en el ambiente de pruebas de Wompi.** Hoy se simula su servidor.
- **Aciertos de la IA.** El medidor está listo ([IA.md](../IA.md)), pero falta una clave para correrlo.
- **Correos con un dominio real.** Se comprueban contra un buzón local.
- **Archivos reales de Shopify y WooCommerce.** Los ejemplos siguen su documentación.
- **Meta Commerce Manager y Google Merchant Center** leyendo el catálogo.
- **Carga.** No hay medición de cuántas personas soporta a la vez.
- **Safari e iPhone.** Playwright corre solo en Chromium.
- **Lector de pantalla con una persona.** axe no detecta todos los problemas.
