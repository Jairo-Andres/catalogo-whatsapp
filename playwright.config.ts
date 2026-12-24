import { defineConfig, devices } from "@playwright/test";

/**
 * Pruebas de navegador contra la app compilada y un Supabase local:
 *   npx supabase start && npx supabase db reset && npm run build && npm run test:e2e
 * Los archivos corren en orden (01 crea los datos que usa 02).
 */
/** 01-flujo guarda su huella en la base antes de probar las sugerencias con foto. */
const E2E_SECRET = "secreto-solo-para-las-pruebas-de-navegador";

const executablePath = process.env.PW_CHROMIUM_PATH || undefined;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: [["list"], ["html", { open: "never" }]],
  globalSetup: "./tests/e2e/global-setup.ts",
  use: {
    baseURL: "http://localhost:3000",
    locale: "es-CO",
    timezoneId: "America/Bogota",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: { executablePath },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], launchOptions: { executablePath } } }],
  webServer: [
    { command: "node tests/ia/servidor-falso.mjs", url: "http://127.0.0.1:4320", reuseExistingServer: true },
    {
      command: "npx next start -p 3000",
      url: "http://localhost:3000",
      reuseExistingServer: true,
      timeout: 60_000,
      // La IA se simula: ni clave real ni costo. El secreto es solo de esta base de pruebas.
      env: {
        ANTHROPIC_API_KEY: "clave-de-prueba",
        ANTHROPIC_BASE_URL: "http://127.0.0.1:4320",
        CRON_SECRET: E2E_SECRET,
      },
    },
  ],
});
