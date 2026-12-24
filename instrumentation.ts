import type { Instrumentation } from "next";

/** Errores no controlados del servidor: páginas, rutas y acciones. Solo se usa la ruta, nunca la URL visitada. */
export const onRequestError: Instrumentation.onRequestError = async (error, _request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { reportError } = await import("./lib/alerts");
  await reportError(`${context.routeType} ${context.routePath}`, error);
};
