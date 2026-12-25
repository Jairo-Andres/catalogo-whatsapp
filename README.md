# MiTiendaW

[![CI](https://github.com/Jairo-Andres/catalogo-whatsapp/actions/workflows/ci.yml/badge.svg)](https://github.com/Jairo-Andres/catalogo-whatsapp/actions/workflows/ci.yml)
[![Licencia MIT](https://img.shields.io/badge/licencia-MIT-1A7F37)](LICENSE)

**Un emprendimiento publica su catálogo con link propio y recibe los pedidos ya escritos en WhatsApp.** El cliente no se registra. El vendedor lleva pedidos, inventario y ventas en un panel.

[Ver el sitio](https://catalogo-whatsapp-sandy.vercel.app) · [Abrir una tienda](https://catalogo-whatsapp-sandy.vercel.app/urbana-studio) · [API](https://catalogo-whatsapp-sandy.vercel.app/api/docs) · [English](#english)

<img src="docs/capturas/inicio.png" alt="Portada de MiTiendaW: una cuadra de barrio ilustrada y un pedido nuevo que llega a la repostería">

| Tienda en el celular                                                                                                                        | Panel del vendedor                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| <img src="docs/capturas/tienda-celular.png" width="260" alt="Tienda de ejemplo en un celular, con productos, precios y botón para agregar"> | <img src="docs/capturas/panel.png" width="560" alt="Panel del vendedor con visitas, pedidos y ventas de los últimos días"> |

Más pantallas: [pedidos](docs/capturas/pedidos.png) · [productos](docs/capturas/productos.png) · [administración](docs/capturas/admin.png). Muestran la tienda de demostración, con datos inventados.

## Qué resuelve

| Para                   | Qué hace                                                                                                                                                        |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Cliente**            | Busca, elige talla o color, usa un cupón, ve el valor del domicilio y envía el pedido por WhatsApp, sin crear cuenta.                                           |
| **Vendedor**           | Crea la tienda en una pantalla, importa productos desde Shopify, WooCommerce o Excel, confirma pedidos con descuento de stock y ve de dónde llegan sus visitas. |
| **Otras herramientas** | API con permisos por clave, webhooks firmados, catálogo para Meta y Google, y cobro con links de Wompi.                                                         |
| **Administrador**      | Aprueba, suspende y destaca tiendas.                                                                                                                            |

Los pagos y los correos necesitan cuentas propias para activarse; el estado de cada parte está en la [hoja de ruta](docs/HOJA-DE-RUTA.md).

## Cómo está hecho

```mermaid
flowchart LR
  C[Cliente] --> N[Next.js en Vercel]
  V[Vendedor] --> N
  C -->|pedido escrito| W[WhatsApp]
  N -->|clave pública + RLS| P[(PostgreSQL en Supabase)]
  P -->|bandeja de salida| N
  N -->|webhooks firmados| X[n8n, Make, Sheets]
  Y[Wompi] -->|aviso firmado| N
```

| Parte           | Con qué                                                                  |
| --------------- | ------------------------------------------------------------------------ |
| App             | Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Zustand · Recharts |
| Datos           | PostgreSQL 17 en Supabase, con RLS en todas las tablas                   |
| API             | Zod · OpenAPI · webhooks firmados                                        |
| Calidad         | Vitest · Playwright · axe-core · Postman · ESLint · Prettier             |
| Infraestructura | Docker · GitHub Actions · Vercel                                         |

**Cuatro decisiones que explican el resto:**

1. **La seguridad vive en la base.** La app solo usa la clave pública. Cada tabla tiene políticas por fila y las pruebas atacan la base directamente, sin pasar por la interfaz.
2. **El precio nunca viene del navegador.** El pedido llega con productos y cantidades; los precios, el cupón y el domicilio salen de la base.
3. **Un aviso no se pierde.** El evento se guarda en la misma transacción que el cambio y se reintenta hasta 6 veces.
4. **Menos datos, menos riesgo.** No se guarda el nombre ni el teléfono del cliente: basta el código del pedido.

El porqué de otras decisiones: [hoja de ruta](docs/HOJA-DE-RUTA.md#decisiones-tomadas) y [operación](docs/OPERACION.md).

## Calidad

Todo corre en GitHub Actions en cada cambio. Cifras del 24 dic 2026:

| Nivel                                        | Pruebas                          |
| -------------------------------------------- | -------------------------------- |
| Unitarias y contrato de la API               | 210                              |
| Base de datos: permisos, pedidos, pagos      | 154, en PostgreSQL y en Supabase |
| API de datos por HTTP                        | 10                               |
| API pública con Postman, contra Docker       | 14                               |
| Fotos en un navegador real                   | 18                               |
| De punta a punta y accesibilidad WCAG 2.2 AA | 37                               |

- [Plan de pruebas](docs/calidad/PLAN-DE-PRUEBAS.md): riesgos, criterios de salida y **qué no está cubierto**.
- [Casos de prueba](docs/calidad/CASOS.md) ligados a lo que promete el producto.
- [Un error real de producción](docs/calidad/ERROR-001-visitas-sin-guardar.md): causa, por qué no se detectó y cómo se evita.

## Probarlo en tu equipo

Necesitas Node 22 y Docker. En Docker Desktop, activa _Settings → Resources → Network → Enable host networking_.

```bash
npm install
npm run demo
```

Levanta la base, carga una tienda con 30 días de pedidos inventados y abre la app en http://localhost:3000. Al terminar muestra las cuentas de vendedor y administrador para entrar.

Para programar, usa `npm run demo:datos` y luego `npm run dev`, con este `.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:24321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=la-que-muestra-npx-supabase-status
NEXT_PUBLIC_SUPABASE_SCHEMA=public
NEXT_PUBLIC_SUPABASE_BUCKET=catalogo
```

| Comando                 | Qué prueba                                                     |
| ----------------------- | -------------------------------------------------------------- |
| `npm test`              | Unitarias                                                      |
| `npm run test:db`       | Base de datos, con `TEST_DATABASE_URL`                         |
| `npm run test:contrato` | API con Postman, sobre la demostración                         |
| `npm run test:e2e`      | Navegador, después de `npx supabase db reset && npm run build` |

## Documentación

[API](docs/api/openapi.json) y [colección de Postman](docs/api/postman.json) · [Integraciones](docs/INTEGRACIONES.md) · [Pagos](docs/PAGOS.md) · [Correo](docs/CORREO.md) · [Sugerencias con foto](docs/IA.md) · [Operación](docs/OPERACION.md) · [Hoja de ruta](docs/HOJA-DE-RUTA.md)

---

## English

**Small businesses publish a catalog with their own link and get ready-written orders on WhatsApp.** Shoppers need no account. Sellers manage orders, stock and sales in a dashboard. The interface is in Spanish, for Colombia.

- **Stack:** Next.js 16, React 19, TypeScript, PostgreSQL 17 on Supabase, Tailwind CSS 4, Docker, GitHub Actions.
- **Security in the database:** row-level security on every table; the app only holds the public key. Prices, coupons and delivery fees are always read from the database, never from the browser.
- **Integrations:** REST API with scoped keys ([OpenAPI](docs/api/openapi.json)), signed webhooks with retries, product feed for Meta and Google, Wompi payment links.
- **Quality:** 210 unit, 154 database, 24 API, 18 photo and 37 browser tests, including WCAG 2.2 AA checks. See the [test plan](docs/calidad/PLAN-DE-PRUEBAS.md) and a [real production bug report](docs/calidad/ERROR-001-visitas-sin-guardar.md) (in Spanish).
- **Run it:** `npm install && npm run demo` (Node 22 and Docker), then open http://localhost:3000.

Hecho por / Built by [Jairo Sierra](https://www.linkedin.com/in/jairo-andres31-analyst) · [Portafolio](https://portafolio-jairo-sierra.vercel.app) · [MIT](LICENSE)
