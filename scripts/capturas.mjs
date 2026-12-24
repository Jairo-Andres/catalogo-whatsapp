// Capturas del README, tomadas de la tienda de demostración local (npm run demo). GitHub Actions las guarda
// como artefacto "capturas". Falla si alguna página no abre, así que también prueba el contenedor.
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const BASE = "http://localhost:3000";
const OUT = "docs/capturas";
const PASSWORD = "Demo-local-2026";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined });
async function session(size, email) {
  const context = await browser.newContext({
    viewport: size,
    deviceScaleFactor: 2,
    locale: "es-CO",
    timezoneId: "America/Bogota",
    colorScheme: "light",
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  if (email) {
    await page.goto(`${BASE}/login`);
    await page.getByLabel("Correo").fill(email);
    await page.getByLabel("Contraseña").fill(PASSWORD);
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.waitForURL(/\/(panel|admin)/);
  }
  return page;
}
async function shot(page, path, name, from) {
  const response = await page.goto(BASE + path, { waitUntil: "networkidle" });
  if (!response?.ok()) throw new Error(`${path} respondió ${response?.status()}`);
  await page.evaluate(() => document.fonts.ready);
  if (from) {
    await page
      .locator(from)
      .first()
      .evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - 90));
    await page.waitForLoadState("networkidle");
  }
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log(name);
}
const desktop = { width: 1280, height: 860 };
const phone = { width: 390, height: 844 };

const visitor = await session(phone);
await shot(visitor, "/cafe-la-cumbre-demo", "tienda-celular", 'h2:has-text("Productos")');
const wide = await session(desktop);
await shot(wide, "/cafe-la-cumbre-demo", "tienda");
await shot(await session({ width: 1280, height: 980 }), "/", "inicio");
await shot(wide, "/api/docs", "api");
const seller = await session(desktop, "vendedor@demo.test");
await shot(seller, "/panel", "panel");
await shot(seller, "/panel/pedidos", "pedidos");
await shot(seller, "/panel/productos", "productos");
const admin = await session(desktop, "admin@demo.test");
await shot(admin, "/admin", "admin");
await browser.close();
