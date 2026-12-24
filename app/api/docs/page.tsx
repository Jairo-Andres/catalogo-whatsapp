import type { Metadata } from "next";
import { Awning } from "@/components/decor";
import { PageShell } from "@/components/page-shell";
import { openApiDocument } from "@/lib/openapi";
import { SITE_NAME, siteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Documentación de la API",
  description: `Lee y actualiza pedidos y productos de tu tienda ${SITE_NAME} desde otras herramientas.`,
  alternates: { canonical: "/api/docs" },
};

type Schema = {
  $ref?: string;
  type?: string;
  format?: string;
  enum?: string[];
  const?: string;
  anyOf?: Schema[];
  items?: Schema;
  properties?: Record<string, Schema>;
  description?: string;
  default?: unknown;
  minimum?: number;
  maximum?: number;
};
type Param = { name: string; in: string; required: boolean; description?: string; schema: Schema };
type Operation = {
  operationId: string;
  summary: string;
  description: string;
  parameters?: Param[];
  requestBody?: { content: { "application/json": { schema: Schema; example?: unknown } } };
  responses: Record<string, { description: string }>;
};

const TYPES: Record<string, string> = {
  string: "texto",
  number: "número",
  integer: "entero",
  boolean: "sí o no",
  null: "null",
};
const FORMATS: Record<string, string> = { uuid: "id (UUID)", "date-time": "fecha ISO" };

function typeName(s: Schema): string {
  if (s.anyOf) return s.anyOf.map(typeName).join(" o ");
  if (s.type === "array") return `lista de ${s.items?.properties ? "objetos" : typeName(s.items ?? {})}`;
  if (s.enum) return s.enum.join(" · ");
  if (s.const) return s.const;
  return FORMATS[s.format ?? ""] ?? TYPES[s.type ?? ""] ?? "objeto";
}

/** Las descripciones usan `código` como en Markdown. */
function Text({ children }: { children: string }) {
  return children.split("`").map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part));
}

function Fields({ caption, rows }: { caption: string; rows: [string, Schema, string?][] }) {
  return (
    <div className="ja-table-wrap" role="region" aria-label={caption} tabIndex={0}>
      <table className="ja-table">
        <caption className="p-3 text-left font-bold">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Campo</th>
            <th scope="col">Tipo</th>
            <th scope="col">Detalle</th>
          </tr>
        </thead>
        <tbody>
          {rows.flatMap(([name, schema, note]) => [
            <tr key={name}>
              <th scope="row" className="font-mono">
                {name}
              </th>
              <td>{typeName(schema)}</td>
              <td>
                <Text>{note ?? schema.description ?? "—"}</Text>
              </td>
            </tr>,
            ...Object.entries(schema.items?.properties ?? {}).map(([child, s]) => (
              <tr key={`${name}.${child}`}>
                <th scope="row" className="font-mono">
                  {name}[].{child}
                </th>
                <td>{typeName(s)}</td>
                <td>
                  <Text>{s.description ?? "—"}</Text>
                </td>
              </tr>
            )),
          ])}
        </tbody>
      </table>
    </div>
  );
}

function Code({ label, children }: { label: string; children: string }) {
  return (
    <pre
      role="region"
      aria-label={label}
      tabIndex={0}
      className="overflow-x-auto rounded-xl bg-[var(--mt-night)] p-4 font-mono text-[var(--mt-on-night)] text-sm"
    >
      <code className="bg-transparent p-0 text-inherit">{children}</code>
    </pre>
  );
}

export default function ApiDocsPage() {
  const doc = openApiDocument(siteUrl());
  const schemas = doc.components.schemas as unknown as Record<string, Schema>;
  const resolve = (s: Schema) => (s.$ref ? schemas[s.$ref.split("/").pop()!] : s);
  const operations = Object.entries(doc.paths).flatMap(([path, methods]) =>
    Object.entries(methods).map(([method, op]) => ({ path, method, op: op as unknown as Operation })),
  );

  return (
    <PageShell>
      <div className="mt-wall">
        <Awning />
        <header className="mx-auto grid max-w-6xl justify-items-start gap-4 px-4 pb-12 pt-6 sm:pt-8">
          <h1 className="ja-display text-4xl sm:text-5xl">Documentación de la API</h1>
          <p className="mt-muted max-w-2xl text-lg">{doc.info.description}</p>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <a className="ja-btn ja-btn--sun" href="/api/openapi.json">
              Descargar openapi.json
            </a>
            <span className="mt-muted">Para Postman, Insomnia o un generador de clientes.</span>
          </p>
        </header>
      </div>
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 py-10 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-12">
        <nav aria-label="En esta página" className="lg:sticky lg:top-24 lg:self-start">
          <ul className="mt-scroll-row lg:m-0 lg:grid lg:gap-0 lg:p-0">
            {[
              ["empezar", "Primera petición"],
              ...operations.map(({ op }) => [op.operationId, op.summary]),
              ["dato-Pedido", "Pedido"],
              ["dato-Producto", "Producto"],
            ].map(([id, label]) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  className="mt-filter lg:w-full lg:rounded-xl lg:border-0 lg:bg-transparent lg:text-base lg:whitespace-normal lg:hover:bg-surface-2"
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="grid min-w-0 grid-cols-1 gap-10 [&>*]:min-w-0">
          <section aria-labelledby="empezar" className="grid gap-3">
            <h2 id="empezar" className="scroll-mt-6 font-display text-2xl font-black">
              Primera petición
            </h2>
            <Code label="Ejemplo con curl">{`curl "${siteUrl()}/api/v1/pedidos?estado=nuevo" \\
  -H "Authorization: Bearer mtw_TU-CLAVE"`}</Code>
            <p className="max-w-prose">
              Las respuestas correctas llegan en <code>datos</code> y las fallidas traen un mensaje en{" "}
              <code>error</code>. Cada clave admite 120 peticiones por minuto. Úsala desde un servidor, nunca en una
              página web.
            </p>
          </section>

          {operations.map(({ path, method, op }) => (
            <section
              key={op.operationId}
              aria-labelledby={op.operationId}
              className="grid grid-cols-1 gap-4 border-t border-border pt-8 [&>*]:min-w-0"
            >
              <div className="grid gap-1">
                <h2 id={op.operationId} className="scroll-mt-6 font-display text-2xl font-black">
                  {op.summary}
                </h2>
                <p className="flex flex-wrap items-center gap-2 font-mono text-sm">
                  <strong
                    className={`rounded-lg px-2 py-1 ${method === "get" ? "bg-[var(--mt-soft)] text-ink-b" : "bg-[var(--mt-sun)] text-[var(--mt-on-sun)]"}`}
                  >
                    {method.toUpperCase()}
                  </strong>
                  <span className="break-all">{path}</span>
                </p>
                <p>
                  <Text>{op.description}</Text>
                </p>
              </div>
              {op.parameters && (
                <Fields
                  caption="Parámetros"
                  rows={op.parameters.map((p) => [
                    p.name,
                    p.schema,
                    [
                      p.description,
                      p.schema.minimum !== undefined && `De ${p.schema.minimum} a ${p.schema.maximum}.`,
                      p.schema.default !== undefined && `Por defecto, ${p.schema.default}.`,
                    ]
                      .filter(Boolean)
                      .join(". ")
                      .replace("..", ".") || undefined,
                  ])}
                />
              )}
              {op.requestBody && (
                <>
                  <Fields
                    caption="Cuerpo (JSON)"
                    rows={Object.entries(resolve(op.requestBody.content["application/json"].schema).properties ?? {})}
                  />
                  <Code label="Ejemplo de cuerpo">
                    {JSON.stringify(op.requestBody.content["application/json"].example, null, 2)}
                  </Code>
                </>
              )}
              <dl className="grid gap-1 text-sm">
                {Object.entries(op.responses).map(([code, r]) => (
                  <div key={code} className="flex gap-3">
                    <dt className="font-mono font-bold">{code}</dt>
                    <dd>
                      <Text>{r.description}</Text>
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}

          {["Pedido", "Producto"].map((name) => (
            <section key={name} aria-labelledby={`dato-${name}`} className="grid gap-3 [&>*]:min-w-0">
              <h2 id={`dato-${name}`} className="scroll-mt-6 font-display text-2xl font-black">
                {name}
              </h2>
              <Fields
                caption={`Campos de ${name.toLowerCase()}`}
                rows={Object.entries(schemas[name].properties ?? {})}
              />
            </section>
          ))}
        </div>
      </div>
    </PageShell>
  );
}
