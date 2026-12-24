// Adapta migraciones del repo (public / private) al proyecto compartido de producción
// (mitiendaw / mitiendaw_private). Escribe un archivo por entrega, en una transacción.
// Uso: npm run sql:produccion
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

// Un archivo por entrega. Los ya aplicados en producción no se cambian: agrega otro.
const BUNDLES = {
  "supabase/produccion/20261223_pedidos_e_integraciones.sql": [
    "20261223000100_orders.sql",
    "20261223000200_integrations.sql",
  ],
  "supabase/produccion/20261224_variantes_importar_y_limpieza.sql": ["20261224000100_variants_import_cleanup.sql"],
  "supabase/produccion/20261225_antes_del_piloto.sql": [
    "20261224000200_before_pilot.sql",
    "20261224000300_payments.sql",
  ],
  "supabase/produccion/20261226_sugerir_con_foto.sql": ["20261224000400_ai_suggestions.sql"],
  "supabase/produccion/20261227_reportes_y_cuenta.sql": ["20261224000500_reports_and_account.sql"],
};

export const toProduction = (sql) =>
  sql.replace(/\bpublic\./g, "mitiendaw.").replace(/\bprivate\./g, "mitiendaw_private.");

mkdirSync("supabase/produccion", { recursive: true });
for (const [out, files] of Object.entries(BUNDLES)) {
  const body = files.map((f) => toProduction(readFileSync(`supabase/migrations/${f}`, "utf8"))).join("\n");
  writeFileSync(
    out,
    `-- GENERADO por scripts/sql-produccion.mjs. No lo edites: cambia las migraciones y vuelve a generarlo.
-- Pégalo completo en el editor SQL del proyecto de producción. Si algo falla, no cambia nada.
begin;

${body}
commit;

notify pgrst, 'reload schema';
`,
  );
  console.log(out);
}
