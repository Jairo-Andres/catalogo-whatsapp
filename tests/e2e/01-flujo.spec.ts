import { createHash } from "node:crypto";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { login, MAIL_URL, PASSWORD, register, saveState, sql } from "./helpers";

/**
 * Recorrido completo del MVP (criterios de la sección 18 del documento):
 * vendedor se registra y crea su tienda → sube productos → admin aprueba →
 * cliente arma el carrito y pide por WhatsApp → vendedor marca ventas.
 */
const run = Date.now().toString(36);
const seller = `vendedora-${run}@example.test`;
const admin = `admin-${run}@example.test`;
const other = `otro-${run}@example.test`;
const storeName = `Dulces de prueba ${run}`;
const slug = `dulces-de-prueba-${run}`;
let productId = "";
let storeId = "";

test.describe.configure({ mode: "serial" });

test("sin sesión, /panel y /admin redirigen al login", async ({ page }) => {
  await page.goto("/panel");
  await expect(page).toHaveURL(/\/login\?next=%2Fpanel$/);
  await page.goto("/admin/tiendas");
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin%2Ftiendas$/);
});

test("el vendedor se registra y crea su tienda en una pantalla", async ({ page }) => {
  await register(page, "Vendedora de prueba", seller);
  await page.getByLabel("Nombre de la tienda").fill(storeName);
  await expect(page.getByLabel("Dirección de tu tienda")).toHaveValue(slug);

  // Número inválido: debe rechazarse en el servidor.
  await page.getByRole("textbox", { name: "Número de WhatsApp" }).fill("12345");
  await page.getByRole("checkbox", { name: /número de WhatsApp se mostrará/ }).check();
  await page.getByRole("button", { name: "Crear mi tienda" }).click();
  await expect(page.getByText(/Número no válido/)).toBeVisible();

  await page.getByRole("textbox", { name: "Número de WhatsApp" }).fill("300 123 4567");
  await page.getByLabel("Ciudad").fill("Bogotá");
  await page.getByLabel("Categoría").selectOption({ label: "Repostería y panadería" });
  await page.getByRole("checkbox", { name: "Hago domicilios" }).check();
  await page.getByRole("checkbox", { name: /número de WhatsApp se mostrará/ }).check();
  await page.getByRole("button", { name: "Crear mi tienda" }).click();
  await expect(page).toHaveURL(/\/panel\/productos\/nuevo\?bienvenida=1/);
  await expect(page.getByText("¡Tu tienda quedó creada!")).toBeVisible();
  await expect(page.getByText("Tu tienda está en revisión.")).toBeVisible();

  const [row] = await sql<{ id: string; whatsapp: string; status: string }>(
    "select id, whatsapp, status from public.stores where slug = $1",
    [slug],
  );
  expect(row).toMatchObject({ whatsapp: "573001234567", status: "pendiente" });
  storeId = row.id;
});

test("crea un producto con 3 fotos comprimidas y descuento", async ({ page }) => {
  await login(page, seller, "/panel/productos/nuevo");
  const files = page.locator('input[type="file"]:not([capture])');
  await expect(files).toHaveCount(1);
  const addPhoto = page.getByRole("button", { name: "Agregar otra foto" });
  await addPhoto.click();
  await addPhoto.click();
  await expect(addPhoto).toBeHidden();
  await expect(files).toHaveCount(3);
  await files.nth(0).setInputFiles(path.resolve(__dirname, ".fixtures/foto-pesada.jpg"));
  await expect(page.getByText(/Foto lista/)).toBeVisible({ timeout: 30_000 });
  const status = await page.getByText(/Foto lista/).textContent();
  const [after, before] = [...status!.matchAll(/(\d+) KB/g)].map((m) => Number(m[1]));
  expect(before).toBeGreaterThan(1000); // la original pesa más de 1 MB
  expect(after).toBeLessThanOrEqual(400); // objetivo ~300 KB
  await files.nth(1).setInputFiles(path.resolve(__dirname, ".fixtures/foto-2.png"));
  await files.nth(2).setInputFiles(path.resolve(__dirname, ".fixtures/foto-3.png"));
  await expect(page.getByText(/Foto lista/)).toHaveCount(3, { timeout: 30_000 });

  await page.getByLabel("Nombre").fill("Torta de chocolate");
  await page.getByLabel("Descripción").fill("Torta húmeda para 10 porciones.");
  await page.getByLabel("Precio (COP)").fill("30000");
  await page.locator("summary", { hasText: "Descuento" }).click(); // abre el bloque desplegable
  await page.getByLabel("Porcentaje").fill("20");
  await expect(page.getByLabel("Precio de oferta (COP)")).toHaveValue("24000");
  await page.getByLabel("Stock").fill("5");
  await page.getByRole("button", { name: "Publicar producto" }).click();
  await expect(page).toHaveURL(/\/panel\/productos\?guardado=nuevo/);
  await expect(page.getByRole("link", { name: "Editar Torta de chocolate" })).toBeVisible();

  const rows = await sql<{ id: string; sale_price: string; url: string; position: number }>(
    `select p.id, p.sale_price, i.url, i.position from public.products p join public.product_images i on i.product_id = p.id
     where p.store_id = $1 and p.name = 'Torta de chocolate' order by i.position`,
    [storeId],
  );
  expect(rows.map((r) => r.position)).toEqual([0, 1, 2]);
  const p = rows[0];
  expect(p.sale_price).toBe("24000");
  for (const r of rows) expect(r.url).toContain(`/storage/v1/object/public/catalogo/${storeId}/productos/`);
  productId = p.id;

  // Quitar la foto 2 al editar: quedan 2 fotos, en orden y sin huecos.
  await page.goto(`/panel/productos/${productId}`);
  await page.getByRole("button", { name: "Quitar" }).nth(1).click();
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page).toHaveURL(/guardado=editado/);
  const after2 = await sql<{ url: string }>(
    `select url from public.product_images where product_id = $1 order by position`,
    [productId],
  );
  expect(after2.map((r) => r.url)).toEqual([rows[0].url, rows[2].url]);
  // Y volver a 3 para el resto de pruebas.
  await page.goto(`/panel/productos/${productId}`);
  await page.getByRole("button", { name: "Agregar otra foto" }).click();
  await page
    .locator('input[type="file"]:not([capture])')
    .nth(2)
    .setInputFiles(path.resolve(__dirname, ".fixtures/foto-2.png"));
  await expect(page.getByText(/Foto lista/)).toHaveCount(1, { timeout: 30_000 });
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page).toHaveURL(/guardado=editado/);

  // Segundo producto agotado (sin foto).
  await page.goto("/panel/productos/nuevo");
  await page.getByLabel("Nombre").fill("Brownie");
  await page.getByLabel("Precio (COP)").fill("8000");
  await page.getByLabel("Estado").selectOption("agotado");
  await page.getByRole("button", { name: "Publicar producto" }).click();
  await expect(page).toHaveURL(/guardado=nuevo/);
});

test("la tienda pendiente no es pública; el admin la aprueba", async ({ page, browser }) => {
  const anon = await browser.newContext();
  const res = await (await anon.newPage()).goto(`/${slug}`);
  expect(res?.status()).toBe(404);
  await anon.close();

  // El vendedor no entra a /admin (404, no revela la ruta).
  await login(page, seller, "/panel");
  const adminRes = await page.goto("/admin");
  expect(adminRes?.status()).toBe(404);
  await page.context().clearCookies();

  await register(page, "Admin de prueba", admin);
  await sql(`update public.profiles set role = 'admin' where id = (select id from auth.users where email = $1)`, [
    admin,
  ]);
  await page.goto("/admin/tiendas");
  // En escritorio la lista de tiendas es una tabla (en celular, tarjetas).
  const card = page.getByRole("row").filter({ hasText: storeName });
  await card.getByRole("button", { name: `Aprobar ${storeName}` }).click();
  await expect(card.getByText("Activa")).toBeVisible();
  // Uso por tienda: correo del vendedor y espacio frente al 1 GB del plan gratis.
  await expect(card.getByText(seller)).toBeVisible();
  await expect(page.getByRole("meter", { name: "Espacio usado en Storage" })).toBeVisible();
  await page.goto("/admin");
  await expect(page.getByText("Tiendas activas")).toBeVisible();
});

test("el cliente ve la tienda, arma el carrito y pide por WhatsApp", async ({ browser }) => {
  const ctx = await browser.newContext();
  await ctx.route(/wa\.me/, (r) => r.fulfill({ status: 200, body: "whatsapp" }));
  const page = await ctx.newPage();
  await page.goto(`/${slug}?src=instagram`);
  await expect(page.getByRole("heading", { level: 1, name: storeName })).toBeVisible();

  const torta = page.getByRole("listitem").filter({ hasText: "Torta de chocolate" });
  await expect(torta.getByText("-20%")).toBeVisible();
  await expect(torta.getByText("$ 24.000")).toBeVisible();
  const brownie = page.getByRole("listitem").filter({ hasText: "Brownie" });
  await expect(brownie.getByText("Agotado")).toBeVisible();
  await expect(brownie.getByRole("button", { name: /Agregar/ })).toHaveCount(0);

  await torta.getByRole("button", { name: /Agregar/ }).click();
  await torta.getByRole("button", { name: /Agregar/ }).click();
  await expect(page.locator(".mt-cartbar")).toContainText("2 productos"); // la cabecera del catálogo también dice "2 productos"
  await page.getByRole("button", { name: "Pedir por WhatsApp" }).click();
  const dialog = page.getByRole("dialog", { name: "Tu pedido" });
  await dialog.getByLabel(/Tu nombre/).fill("Ana");
  await dialog.getByRole("radio", { name: "Domicilio" }).check();
  await dialog.getByLabel(/Nota/).fill("Sin nueces");

  const link = dialog.getByRole("link", { name: /Pedir por WhatsApp/ });
  const href = (await link.getAttribute("href"))!;
  expect(href.startsWith("https://wa.me/573001234567?text=")).toBe(true);
  const text = decodeURIComponent(href.split("?text=")[1]);
  expect(text).toContain(`Hola, quiero hacer un pedido en *${storeName}*`);
  expect(text).toContain("• 2 x Torta de chocolate — $ 48.000");
  expect(text).toContain("*Total: $ 48.000*");
  expect(text).toContain("*Nombre:* Ana");
  expect(text).toContain("*Entrega:* Domicilio");
  expect(text).toContain(`Pedido desde http://localhost:3000/${slug}`);

  const popup = ctx.waitForEvent("page");
  await link.click();
  await (await popup).close();
  await expect(dialog.getByText("¿Ya enviaste el mensaje en WhatsApp?")).toBeVisible();

  // El pedido queda guardado con el código del mensaje y sin datos personales.
  const code = /\*Pedido #([2-9A-HJ-NP-Z]{6}):\*/.exec(text)![1];
  const orders = () =>
    sql<{ reference: string; status: string; total: string; delivery: string; source: string }>(
      "select reference, status, total, delivery, source from public.orders where store_id = $1",
      [storeId],
    );
  await expect
    .poll(orders)
    .toEqual([{ reference: code, status: "nuevo", total: "48000", delivery: "domicilio", source: "instagram" }]);

  // El carrito sobrevive a recargar la página (localStorage, por tienda).
  await page.reload();
  await expect(page.locator(".mt-cartbar")).toContainText("2 productos"); // la cabecera del catálogo también dice "2 productos"
  await page.goto(`/${slug}/${productId}`);
  await expect(page.getByRole("heading", { level: 1, name: "Torta de chocolate" })).toBeVisible();

  // Carrusel de 3 fotos: sin flechas encima de la foto; miniaturas, teclado y deslizar.
  const gallery = page.getByRole("region", { name: "Fotos de Torta de chocolate" });
  await expect(gallery.getByRole("img")).toHaveCount(3);
  await expect(gallery.getByRole("button", { name: "Ver foto 1 de 3" })).toHaveAttribute("aria-current", "true");
  await expect(gallery.getByRole("button", { name: /Foto (anterior|siguiente)/ })).toHaveCount(0);
  await gallery.getByRole("button", { name: "Ver foto 2 de 3" }).click();
  await expect(gallery.getByRole("button", { name: "Ver foto 2 de 3" })).toHaveAttribute("aria-current", "true");
  await gallery.getByRole("list").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(gallery.getByRole("button", { name: "Ver foto 1 de 3" })).toHaveAttribute("aria-current", "true");
  await gallery.getByRole("list").evaluate((el) => el.scrollTo({ left: el.clientWidth * 2 }));
  await expect(gallery.getByRole("button", { name: "Ver foto 3 de 3" })).toHaveAttribute("aria-current", "true");

  await expect
    .poll(async () =>
      sql<{ type: string; source: string; n: number }>(
        `select type, source, count(*)::int as n from public.events where store_id = $1 group by type, source order by type`,
        [storeId],
      ),
    )
    .toEqual([
      { type: "visita_tienda", source: "instagram", n: 1 },
      { type: "visita_producto", source: "instagram", n: 1 },
      { type: "clic_pedir", source: "instagram", n: 1 },
      { type: "producto_en_pedido", source: "instagram", n: 1 },
    ]);
  await ctx.close();
});

test("una visita repetida en 30 minutos no se cuenta y el dueño no cuenta", async ({ page, browser }) => {
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await p.goto(`/${slug}`);
  await p.reload();
  await p.goto(`/${slug}`);
  await ctx.close();
  await login(page, seller, "/panel");
  await page.goto(`/${slug}`);
  await page.waitForLoadState("networkidle");
  await expect
    .poll(
      async () =>
        (
          await sql<{ n: number }>(
            `select count(*)::int as n from public.events where store_id = $1 and type = 'visita_tienda'`,
            [storeId],
          )
        )[0].n,
    )
    .toBe(2); // el cliente anterior + este visitante nuevo; ni la recarga ni el dueño suman
});

test("el vendedor marca ventas y el stock se descuenta", async ({ page }) => {
  await login(page, seller, "/panel/productos");
  const row = page.getByRole("listitem").filter({ hasText: "Torta de chocolate" });
  await row.getByRole("button", { name: "Marcar vendido" }).click();
  const dialog = page.getByRole("dialog", { name: "Registrar venta" });
  await dialog.getByLabel("Cantidad vendida").fill("2");
  await dialog.getByRole("button", { name: "Registrar venta" }).click();
  await expect(page.getByText("Venta registrada (2).")).toBeVisible();
  await expect(row.getByText("Stock 3")).toBeVisible();

  await row.getByRole("button", { name: "Marcar vendido" }).click();
  await dialog.getByLabel("Cantidad vendida").fill("4");
  await dialog.getByRole("button", { name: "Registrar venta" }).click();
  // El navegador bloquea más unidades que el stock (max); la base también lo rechaza (pruebas de db/api).
  await expect(dialog).toBeVisible();
  expect(
    await dialog.getByLabel("Cantidad vendida").evaluate((el: HTMLInputElement) => el.validity.rangeOverflow),
  ).toBe(true);
  await expect(row.getByText("Stock 3")).toBeVisible();
  await dialog.getByRole("button", { name: "Cancelar" }).click();

  await page.goto("/panel/ventas");
  await expect(page.getByRole("cell", { name: "Torta de chocolate" })).toBeVisible();
  await page.goto("/panel");
  const card = page.locator(".ja-kpi").filter({ hasText: "Vendido este mes" });
  await expect(card).toContainText("$ 48.000");
  await expect(page.locator(".ja-kpi").filter({ hasText: "Clics en Pedir" })).toContainText("1");
});

test("pedidos: confirmar descuenta stock y crea la venta; cancelar lo devuelve", async ({ page }) => {
  await login(page, seller, "/panel/pedidos");
  const stock = async () =>
    (await sql<{ stock: number }>("select stock from public.products where id = $1", [productId]))[0].stock;
  expect(await stock()).toBe(3);
  await page.getByRole("button", { name: /^Confirmar/ }).click();
  await expect(page.getByRole("button", { name: /^Marcar pagado/ })).toBeVisible();
  expect(await stock()).toBe(1);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: /^Cancelar pedido/ }).click();
  await expect(page.getByRole("button", { name: /^Cancelar pedido/ })).toHaveCount(0);
  expect(await stock()).toBe(3);
});

test("integraciones: webhook, clave de API y catálogo", async ({ page, request }) => {
  await login(page, seller, "/panel/integraciones");
  await page.getByLabel("Dirección que recibirá los avisos").fill("https://127.0.0.1/hook");
  await page.getByRole("button", { name: "Crear webhook" }).click();
  await expect(page.getByText("La dirección debe ser pública en internet")).toBeVisible();
  await page.getByLabel("Dirección que recibirá los avisos").fill("https://example.com/hook");
  await page.getByRole("button", { name: "Crear webhook" }).click();
  await expect(page.getByLabel(/Secreto de firma/)).toHaveValue(/^whsec_/);

  await page.getByLabel("Nombre de la clave").fill("Prueba");
  await page.getByRole("button", { name: "Crear clave" }).click();
  const key = await page.getByLabel(/Clave de API/).inputValue();
  const ok = await request.get("/api/v1/pedidos", { headers: { Authorization: `Bearer ${key}` } });
  expect(ok.status()).toBe(200);
  expect((await ok.json()).datos).toHaveLength(1);
  const denied = await request.get("/api/v1/productos", { headers: { Authorization: `Bearer ${key}` } });
  expect(denied.status()).toBe(403);
  expect((await request.get("/api/v1/pedidos")).status()).toBe(401);

  const feed = await request.get(`/${slug}/catalogo.xml`);
  expect(feed.headers()["content-type"]).toContain("application/xml");
  expect(await feed.text()).toContain("<g:title>Torta de chocolate</g:title>");
});

test("cambio rápido de estado desde la lista", async ({ page }) => {
  await login(page, seller, "/panel/productos");
  const row = page.getByRole("listitem").filter({ hasText: "Brownie" });
  await row.getByLabel("Estado de Brownie").selectOption("disponible");
  await expect
    .poll(
      async () =>
        (
          await sql<{ status: string }>(`select status from public.products where store_id = $1 and name = 'Brownie'`, [
            storeId,
          ])
        )[0].status,
    )
    .toBe("disponible");
});

test("otro vendedor no puede abrir ni editar productos ajenos", async ({ page }) => {
  await register(page, "Otro vendedor", other);
  await page.getByLabel("Nombre de la tienda").fill(`Otra tienda ${run}`);
  await page.getByRole("textbox", { name: "Número de WhatsApp" }).fill("3109876543");
  await page.getByRole("checkbox", { name: /número de WhatsApp se mostrará/ }).check();
  await page.getByRole("button", { name: "Crear mi tienda" }).click();
  await expect(page).toHaveURL(/bienvenida=1/);
  const res = await page.goto(`/panel/productos/${productId}`);
  expect(res?.status()).toBe(404);
  saveState({ slug, productId, seller, admin, other });
});

test("mi cuenta: cambiar la contraseña (y volver a la original) y pedir cambio de correo", async ({ page }) => {
  await login(page, other, "/panel/cuenta");
  await expect(page.getByRole("heading", { level: 1, name: "Mi cuenta" })).toBeVisible();
  await expect(page.getByText(other).first()).toBeVisible();

  const changePassword = async (current: string, next: string) => {
    await page.getByLabel("Contraseña actual").fill(current);
    await page.getByLabel("Contraseña nueva", { exact: true }).fill(next);
    await page.getByLabel("Repite la contraseña nueva").fill(next);
    await page.getByRole("button", { name: "Cambiar contraseña" }).click();
  };

  // Clave actual equivocada: error en el campo y no cambia nada.
  await changePassword("no-es-esta-123", "Otra-clave-segura-456");
  await expect(page.getByText("La contraseña actual no es correcta")).toBeVisible();

  // No coinciden.
  await page.getByLabel("Contraseña actual").fill(PASSWORD);
  await page.getByLabel("Contraseña nueva", { exact: true }).fill("Otra-clave-segura-456");
  await page.getByLabel("Repite la contraseña nueva").fill("Distinta-789");
  await page.getByRole("button", { name: "Cambiar contraseña" }).click();
  await expect(page.getByText("Las contraseñas no coinciden")).toBeVisible();

  // Mostrar contraseñas cambia el tipo de los campos.
  await page.getByRole("button", { name: "Mostrar contraseñas" }).click();
  await expect(page.getByLabel("Contraseña nueva", { exact: true })).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Ocultar contraseñas" }).click();

  await changePassword(PASSWORD, "Otra-clave-segura-456");
  await expect(page.getByText("tu contraseña quedó cambiada")).toBeVisible();
  // Volver a la original para no afectar a 02-accesibilidad.
  await changePassword("Otra-clave-segura-456", PASSWORD);
  await expect(page.getByText("tu contraseña quedó cambiada")).toBeVisible();

  // Correo: el mismo de siempre se rechaza; uno nuevo pide confirmación.
  await page.getByLabel("Correo nuevo").fill(other);
  await page.getByRole("button", { name: "Cambiar correo" }).click();
  await expect(page.getByText("Ese ya es tu correo actual")).toBeVisible();
  await page.getByLabel("Correo nuevo").fill(`nuevo-${other}`);
  await page.getByRole("button", { name: "Cambiar correo" }).click();
  await expect(page.getByText(/Te enviamos un enlace para confirmar el cambio/)).toBeVisible();
});

test("ordenar productos con Subir y Bajar; la tienda pública respeta el orden", async ({ page }) => {
  await login(page, seller, "/panel/productos");
  const list = page.locator("ol > li");
  await expect(list.first()).toContainText("Brownie"); // el más nuevo va primero
  await expect(page.getByRole("button", { name: "Subir Brownie" })).toBeDisabled();
  await page.getByRole("button", { name: "Subir Torta de chocolate" }).click();
  await expect(list.first()).toContainText("Torta de chocolate");
  await expect(page.getByRole("button", { name: "Subir Torta de chocolate" })).toBeDisabled();

  const rows = await sql<{ name: string; sort_order: number }>(
    `select name, sort_order from public.products where store_id = $1 order by sort_order`,
    [storeId],
  );
  expect(rows.map((r) => r.name)).toEqual(["Torta de chocolate", "Brownie"]);

  await page.goto(`/${slug}`);
  const cards = page.getByRole("region", { name: "Productos" }).getByRole("listitem");
  await expect(cards.first()).toContainText("Torta de chocolate");
});

test("resumen: productos más vistos; tienda: copiar el link", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await login(page, seller, "/panel");
  const top = page.getByRole("region", { name: "Productos más vistos (30 días)" });
  // El cliente abrió la página de la torta en una prueba anterior.
  await expect(top.getByRole("row", { name: /Torta de chocolate/ })).toBeVisible();

  await page.goto("/panel/tienda");
  await page.getByRole("button", { name: "Copiar link" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Link copiado" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`http://localhost:3000/${slug}`);
});

test("cerrar sesión está en Cuenta (no en la barra) y pide confirmación", async ({ page }) => {
  await login(page, seller, "/panel");
  await expect(page.getByRole("button", { name: /Salir|Cerrar sesión/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Ver mi tienda/ })).toBeVisible();
  await page.getByRole("navigation", { name: "Panel" }).getByRole("link", { name: "Cuenta" }).click();
  // Si cancela, sigue con sesión.
  page.once("dialog", (d) => d.dismiss());
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL(/\/panel\/cuenta/);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL("http://localhost:3000/");
  await page.goto("/panel");
  await expect(page).toHaveURL(/\/login/);
});

test("resumen reúne las estadísticas; /panel/estadisticas lleva a Resumen", async ({ page }) => {
  // La ruta vieja redirige en el servidor: el navegador nunca ve /panel/estadisticas.
  await login(page, seller, "/panel/estadisticas", /\/panel$/);
  await expect(page.getByRole("navigation", { name: "Panel" }).getByRole("link", { name: "Estadísticas" })).toHaveCount(
    0,
  );
  await expect(page.getByRole("region", { name: "Cifras principales" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Ventas por mes" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Más incluidos en pedidos" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Productos más vistos (30 días)" })).toBeVisible();
});

test("ventas: exportar a Excel descarga un .xlsx con las filas y el total", async ({ page }) => {
  await login(page, seller, "/panel/ventas");
  const rows = await page.locator("tbody tr").count();
  expect(rows).toBeGreaterThan(0);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar a Excel" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(new RegExp(String.raw`^ventas-${slug}-\d{4}-\d{2}-\d{2}\.xlsx$`));
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(await file.path());
  const ws = wb.getWorksheet("Ventas")!;
  expect(ws.getCell("A1").value).toBe("Fecha");
  expect(ws.rowCount).toBe(rows + 2); // encabezado + filas + total
  expect(ws.getCell(`B${rows + 2}`).value).toBe("Total");
});

test("tienda: elegir tipo de letra y usar emojis; la tienda pública los muestra", async ({ page }) => {
  await login(page, seller, "/panel/tienda");
  await page.getByRole("radio", { name: /Manuscrita/ }).check();
  await expect(page.getByText("Vista previa")).toBeVisible();
  await page.getByLabel("Descripción corta").fill("Postres hechos en casa 🍰✨");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByText("Cambios guardados.")).toBeVisible();
  const [row] = await sql<{ font: string; description: string }>(
    "select font, description from public.stores where slug = $1",
    [slug],
  );
  expect(row).toEqual({ font: "manuscrita", description: "Postres hechos en casa 🍰✨" });
  await page.goto(`/${slug}`);
  const title = page.getByRole("heading", { level: 1, name: storeName });
  expect(await title.evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/pacifico/i);
  await expect(page.getByText("Postres hechos en casa 🍰✨")).toBeVisible();
});

// Va al final: agrega un producto y las pruebas de arriba cuentan los que hay.
test("importar dos veces el mismo CSV no duplica y el cliente elige talla", async ({ page, browser }) => {
  await login(page, seller, "/panel/productos/importar");
  const csv =
    "codigo;nombre;precio;stock;talla;color\nV1;Vestido;80.000;2;S;Azul\nV1;;95.000;1;M;Azul\nV2;Malo;abc;;;\n";
  const upload = async () => {
    await page.goto("/panel/productos/importar");
    await page
      .getByLabel("Archivo CSV")
      .setInputFiles({ name: "productos.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
    await expect(page.getByText("Precio no válido: “abc”")).toBeVisible();
    await page.getByRole("button", { name: "Importar 1 producto" }).click();
  };
  await upload();
  await expect(page.getByText("Creados: 1. Actualizados: 0.")).toBeVisible();
  await upload();
  await expect(page.getByText("Creados: 0. Actualizados: 1.")).toBeVisible();
  const variants = () =>
    sql<{ id: string; size: string; stock: number }>(
      `select p.id, v.size, v.stock from public.products p join public.product_variants v on v.product_id = p.id
       where p.store_id = $1 and p.name = 'Vestido' order by v.position`,
      [storeId],
    );
  const rows = await variants();
  expect(rows.map((r) => [r.size, r.stock])).toEqual([
    ["S", 2],
    ["M", 1],
  ]);

  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await p.goto(`/${slug}/${rows[0].id}`);
  await p.getByRole("button", { name: /^Agregar/ }).click();
  await expect(p.getByText("Elige talla y color para agregarlo.")).toBeVisible(); // sin elegir no se agrega
  await p.locator(".mt-option", { hasText: /^M$/ }).click();
  await p.locator(".mt-option", { hasText: "Azul" }).click();
  await p.getByRole("button", { name: /^Agregar/ }).click();
  await p.getByRole("button", { name: "Pedir por WhatsApp" }).click();
  await expect(p.getByRole("dialog", { name: "Tu pedido" })).toContainText("Vestido (M / Azul)");
  await expect(p.getByRole("dialog", { name: "Tu pedido" })).toContainText("$ 95.000");
  await ctx.close();
});

test("domicilio por zona: el vendedor la crea y el cliente la ve sumada", async ({ page, browser }) => {
  await login(page, seller, "/panel/tienda");
  await expect(page.getByRole("img", { name: /Código QR/ })).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Descargar imagen" }).click();
  expect((await download).suggestedFilename()).toBe(`qr-${slug}.png`);

  await page.getByRole("button", { name: "Agregar zona" }).click();
  await page.getByLabel("Zona 1", { exact: true }).fill("Chapinero");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByText(/Escribe el valor de cada zona/)).toBeVisible(); // vacío no es gratis
  await page.getByLabel("Valor de la zona 1").fill("5000");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByText("Cambios guardados.")).toBeVisible();

  const ctx = await browser.newContext();
  await ctx.route(/wa\.me/, (r) => r.fulfill({ status: 200, body: "whatsapp" }));
  const p = await ctx.newPage();
  await p.goto(`/${slug}`);
  await p.getByRole("button", { name: /Agregar Torta/ }).click();
  await p.getByRole("button", { name: "Pedir por WhatsApp" }).click();
  const dialog = p.getByRole("dialog", { name: "Tu pedido" });
  await dialog.getByRole("radio", { name: "Domicilio" }).check();
  await expect(dialog.getByText("Por acordar", { exact: true })).toBeVisible();
  await dialog.getByLabel("Zona del domicilio").selectOption("Chapinero");
  await expect(dialog.getByText("$ 29.000")).toBeVisible();
  const link = dialog.getByRole("link", { name: /Pedir por WhatsApp/ });
  const text = decodeURIComponent((await link.getAttribute("href"))!.split("?text=")[1]);
  expect(text).toContain("• Domicilio a Chapinero: $ 5.000");
  expect(text).toContain("*Total: $ 29.000*");
  const code = /\*Pedido #([2-9A-HJ-NP-Z]{6}):\*/.exec(text)![1];
  const popup = ctx.waitForEvent("page");
  await link.click();
  await (await popup).close();
  await expect
    .poll(() =>
      sql("select delivery_zone, delivery_fee, total from public.orders where store_id = $1 and reference = $2", [
        storeId,
        code,
      ]),
    )
    .toEqual([{ delivery_zone: "Chapinero", delivery_fee: "5000", total: "29000" }]);
  await ctx.close();

  // El vendedor lo encuentra por el código, aunque lo pegue con # y en minúsculas.
  await page.goto("/panel/pedidos");
  await page.getByLabel("Buscar por código").fill(`#${code.toLowerCase()}`);
  await page.getByRole("button", { name: "Buscar" }).click();
  await expect(page.getByRole("heading", { name: `#${code}` })).toBeVisible();
  await expect(page.getByText("Domicilio a Chapinero")).toBeVisible();
});

test("recuperar la contraseña con el enlace del correo", async ({ page, browser }) => {
  const email = `olvido-${run}@example.test`;
  const nueva = "Otra-clave-456";
  await register(page, "Vendedor olvidadizo", email);

  // Con la sesión abierta no se puede saltar la contraseña actual.
  await page.goto("/login/nueva-clave");
  await expect(page).toHaveURL(/\/login\/recuperar\?error=enlace/);

  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await p.goto("/login");
  await p.getByRole("link", { name: "¿Olvidaste tu contraseña?" }).click();
  await expect(p.getByRole("heading", { name: "Recupera tu contraseña" })).toBeVisible();
  // Misma respuesta para un correo sin cuenta.
  await p.getByLabel("Correo").fill(`nadie-${run}@example.test`);
  await p.getByRole("button", { name: "Enviar enlace" }).click();
  await expect(p.getByText(/tiene una cuenta, en unos minutos/)).toBeVisible();
  await p.goto("/login/recuperar");
  await p.getByLabel("Correo").fill(email);
  await p.getByRole("button", { name: "Enviar enlace" }).click();
  await expect(p.getByText(/tiene una cuenta, en unos minutos/)).toBeVisible();

  const link = async () => {
    const list = await p.request.get(`${MAIL_URL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
    const id = (await list.json()).messages?.[0]?.ID;
    if (!id) return null;
    const mail = await (await p.request.get(`${MAIL_URL}/api/v1/message/${id}`)).json();
    return /href="([^"]+verify[^"]+)"/.exec(mail.HTML)?.[1].replaceAll("&amp;", "&") ?? null;
  };
  await expect.poll(link).not.toBeNull();
  const href = (await link())!;
  await p.goto(href);
  await expect(p).toHaveURL(/\/login\/nueva-clave$/);
  await p.getByLabel("Contraseña nueva", { exact: true }).fill(nueva);
  await p.getByLabel("Repite la contraseña nueva").fill("otra-cosa-1");
  await p.getByRole("button", { name: "Guardar y entrar" }).click();
  await expect(p.getByText("Las contraseñas no coinciden")).toBeVisible();
  await p.getByLabel("Contraseña nueva", { exact: true }).fill(nueva);
  await p.getByLabel("Repite la contraseña nueva").fill(nueva);
  await p.getByRole("button", { name: "Guardar y entrar" }).click();
  await expect(p).toHaveURL(/\/panel/);
  // El enlace y el permiso ya se gastaron.
  await p.goto("/login/nueva-clave");
  await expect(p).toHaveURL(/\/login\/recuperar\?error=enlace/);
  await ctx.close();

  const again = await browser.newContext();
  const q = await again.newPage();
  await q.goto("/login");
  await q.getByLabel("Correo").fill(email);
  await q.getByLabel("Contraseña").fill(PASSWORD);
  await q.getByRole("button", { name: "Entrar" }).click();
  await expect(q.getByText("Correo o contraseña incorrectos.")).toBeVisible();
  await q.getByLabel("Contraseña").fill(nueva);
  await q.getByRole("button", { name: "Entrar" }).click();
  await expect(q).toHaveURL(/\/panel/);
  await again.close();
});

test("categoría, cupón y horario: el cliente filtra y paga con descuento", async ({ page, browser }) => {
  await login(page, seller, `/panel/productos/${productId}`);
  await page.getByLabel(/^Categoría/).fill("Postres");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page).toHaveURL(/guardado=editado/);

  await page.goto("/panel/cupones");
  await page.getByLabel("Código").fill("diez 10");
  await page.getByLabel("Descuento (%)").fill("10");
  await page.getByRole("button", { name: "Crear cupón" }).click();
  await expect(page.getByText("Cupón DIEZ10 creado.")).toBeVisible();

  await page.goto("/panel/tienda");
  await page.getByRole("checkbox", { name: /Mostrar mi horario/ }).check();
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByText("Cambios guardados.")).toBeVisible();

  const ctx = await browser.newContext();
  await ctx.route(/wa\.me/, (r) => r.fulfill({ status: 200, body: "whatsapp" }));
  const p = await ctx.newPage();
  await p.goto(`/${slug}`);
  await expect(p.getByText(/^(Abierto hasta|Cerrado\. Abre)/)).toBeVisible();
  await p.getByRole("navigation", { name: "Categorías" }).getByRole("link", { name: "Postres" }).click();
  await expect(p.getByText("1 producto en Postres")).toBeVisible();
  await p.getByRole("button", { name: /Agregar Torta/ }).click();
  await p.getByRole("button", { name: "Pedir por WhatsApp" }).click();
  const dialog = p.getByRole("dialog", { name: "Tu pedido" });
  await dialog.getByLabel("Cupón").fill("NOEXISTE");
  await dialog.getByRole("button", { name: "Aplicar" }).click();
  await expect(dialog.getByText(/no existe o ya venció/)).toBeVisible();
  await dialog.getByLabel("Cupón").fill("diez10");
  await dialog.getByRole("button", { name: "Aplicar" }).click();
  await expect(dialog.getByText("$ 21.600")).toBeVisible();
  const link = dialog.getByRole("link", { name: /Pedir por WhatsApp/ });
  const text = decodeURIComponent((await link.getAttribute("href"))!.split("?text=")[1]);
  expect(text).toContain("• Cupón DIEZ10 (10 %): -$ 2.400");
  const code = /\*Pedido #([2-9A-HJ-NP-Z]{6}):\*/.exec(text)![1];
  const popup = ctx.waitForEvent("page");
  await link.click();
  await (await popup).close();
  await expect
    .poll(() =>
      sql("select coupon_code, discount, total from public.orders where store_id = $1 and reference = $2", [
        storeId,
        code,
      ]),
    )
    .toEqual([{ coupon_code: "DIEZ10", discount: "2400", total: "21600" }]);
  await ctx.close();
});

test("la foto llena nombre, descripción y categoría, y queda medido si se publicó igual", async ({ page, browser }) => {
  const hash = createHash("sha256").update("secreto-solo-para-las-pruebas-de-navegador").digest("hex");
  await sql(
    `insert into private.worker_config (secret_hash) values ($1)
     on conflict (id) do update set secret_hash = excluded.secret_hash`,
    [hash],
  );
  await login(page, seller, "/panel/productos/nuevo");
  await page
    .locator('input[type="file"]:not([capture])')
    .setInputFiles(path.resolve(__dirname, ".fixtures/foto-2.png"));
  await expect(page.getByText(/Foto lista/)).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Llenar los datos con la foto" }).click();
  await expect(page.getByLabel("Nombre")).toHaveValue("Torta rosada sugerida", { timeout: 20_000 });
  await expect(page.getByLabel("Descripción")).toHaveValue("Torta redonda de color rosado.");
  await expect(page.getByLabel(/^Categoría/)).toHaveValue("Tortas");
  await page.screenshot({ path: "test-results/capturas/sugerencia-con-foto.png", fullPage: true });
  await page.getByLabel("Descripción").fill("La cambié antes de publicar.");
  await page.getByLabel("Precio (COP)").fill("45000");
  await page.getByRole("button", { name: "Publicar producto" }).click();
  await expect(page).toHaveURL(/guardado=nuevo/);

  const rows = await sql(
    `select status, kept_name, kept_description, kept_category from private.ai_suggestions where store_id = $1`,
    [storeId],
  );
  expect(rows).toEqual([{ status: "lista", kept_name: true, kept_description: false, kept_category: true }]);

  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await login(p, admin, "/admin");
  await expect(p.getByRole("region", { name: "Sugerencias con IA, 30 días" })).toContainText("US$ 0,01");
  await ctx.close();
  // Las pruebas de accesibilidad que siguen esperan el catálogo como estaba.
  await sql("delete from public.products where store_id = $1 and name = 'Torta rosada sugerida'", [storeId]);
});

test("un visitante reporta un producto y el administrador lo marca revisado", async ({ page, browser }) => {
  await page.goto(`/${slug}/${productId}`);
  await page.getByText("Reportar esta tienda").click();
  await page.getByLabel("Motivo").selectOption("Otro motivo");
  await page.getByRole("button", { name: "Enviar reporte" }).click();
  await expect(page.getByText("Cuéntanos qué pasó")).toBeVisible();
  await expect(page.getByLabel("Motivo")).toHaveValue("Otro motivo");
  await page.screenshot({ path: "test-results/capturas/reportar-tienda.png", fullPage: true });
  await page.getByLabel(/^Qué pasó/).fill("Reporte de prueba");
  await page.getByRole("button", { name: "Enviar reporte" }).click();
  await expect(page.getByText(/Recibimos tu reporte/)).toBeVisible();

  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await login(p, admin, "/admin/reportes");
  const item = p.getByRole("main").getByRole("listitem").filter({ hasText: "Reporte de prueba" });
  await expect(item.getByRole("link", { name: storeName })).toBeVisible();
  await expect(item.getByText("Pendiente", { exact: true })).toBeVisible();
  await p.screenshot({ path: "test-results/capturas/admin-reportes.png", fullPage: true });
  await item.getByRole("button", { name: /Marcar revisado/ }).click();
  await expect(item.getByText("Revisado", { exact: true })).toBeVisible();
  await ctx.close();
});

test("el vendedor elimina su cuenta: se van tienda, fotos y acceso", async ({ page }) => {
  const leaving = `se-va-${run}@example.test`;
  const leavingSlug = `se-va-${run}`;
  await register(page, "Se va", leaving);
  await page.getByLabel("Nombre de la tienda").fill(`Se va ${run}`);
  await expect(page.getByLabel("Dirección de tu tienda")).toHaveValue(leavingSlug);
  await page.getByRole("textbox", { name: "Número de WhatsApp" }).fill("300 123 4567");
  await page.getByRole("checkbox", { name: /número de WhatsApp se mostrará/ }).check();
  await page.getByRole("button", { name: "Crear mi tienda" }).click();
  await expect(page).toHaveURL(/\/panel\/productos\/nuevo/);
  await page
    .locator('input[type="file"]:not([capture])')
    .setInputFiles(path.resolve(__dirname, ".fixtures/foto-2.png"));
  await expect(page.getByText(/Foto lista/)).toBeVisible({ timeout: 30_000 });
  await page.getByLabel("Nombre").fill("Producto que se va");
  await page.getByLabel("Precio (COP)").fill("1000");
  await page.getByRole("button", { name: "Publicar producto" }).click();
  await expect(page).toHaveURL(/guardado=nuevo/);
  const [store] = await sql<{ id: string }>("select id from public.stores where slug = $1", [leavingSlug]);
  const files = () => sql("select name from storage.objects where name like $1", [`${store.id}/%`]);
  expect(await files()).toHaveLength(1);

  await page.goto("/panel/cuenta");
  const section = page.getByRole("region", { name: "Eliminar mi cuenta" });
  const submit = async (password: string) => {
    await section.getByLabel("Tu contraseña").fill(password);
    await section.getByLabel(/Escribe ELIMINAR/).fill("ELIMINAR");
    await section.getByRole("button", { name: "Eliminar mi cuenta" }).click();
  };
  await submit("no-es-esta-123");
  await expect(section.getByText("La contraseña no es correcta")).toBeVisible();
  await page.screenshot({ path: "test-results/capturas/eliminar-cuenta.png", fullPage: true });
  await submit(PASSWORD);
  await expect(page).toHaveURL(/\/login\?cuenta=eliminada/);
  await expect(page.getByText("Tu cuenta y tu tienda quedaron eliminadas.")).toBeVisible();

  expect(await files()).toEqual([]);
  expect(await sql("select id from auth.users where email = $1", [leaving])).toEqual([]);
  expect(await sql("select id from public.stores where id = $1", [store.id])).toEqual([]);
  await page.getByLabel("Correo").fill(leaving);
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("Correo o contraseña incorrectos.")).toBeVisible();
});
