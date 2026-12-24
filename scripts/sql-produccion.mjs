// Adapta migraciones del repo (public / private) al proyecto compartido de producción
// (mitiendaw / mitiendaw_private). Escribe un solo archivo, en una transacción.
// Uso: npm run sql:produccion
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const FILES = ["20261223000100_orders.sql", "20261223000200_integrations.sql"];
const OUT = "supabase/produccion/20261223_pedidos_e_integraciones.sql";

export const toProduction = (sql) =>
  sql.replace(/\bpublic\./g, "mitiendaw.").replace(/\bprivate\./g, "mitiendaw_private.");

const body = FILES.map((f) => toProduction(readFileSync(`supabase/migrations/${f}`, "utf8"))).join("\n");
mkdirSync("supabase/produccion", { recursive: true });
writeFileSync(
  OUT,
  `-- GENERADO por scripts/sql-produccion.mjs. No lo edites: cambia las migraciones y vuelve a generarlo.
-- Pégalo completo en el editor SQL del proyecto de producción. Si algo falla, no cambia nada.
begin;

${body}
commit;

notify pgrst, 'reload schema';
`,
);
console.log(OUT);
