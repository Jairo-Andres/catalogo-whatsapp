import { createHmac } from "node:crypto";
import { lookup as dnsLookup } from "node:dns";
import { request } from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";

const TIMEOUT_MS = 8000;

const blocked = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16], // incluye los metadatos de la nube
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  blocked.addSubnet(net, bits, "ipv4");
}
// En IPv6 solo se permite el espacio público (2000::/3), menos los rangos que envuelven IPv4 o son de prueba.
const publicV6 = new BlockList();
publicV6.addSubnet("2000::", 3, "ipv6");
blocked.addSubnet("2001::", 23, "ipv6");
blocked.addSubnet("2001:db8::", 32, "ipv6");
blocked.addSubnet("2002::", 16, "ipv6");
blocked.addSubnet("3fff::", 20, "ipv6");

/** ¿La IP es de internet y no de una red interna? */
export function isPublicIp(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) return !blocked.check(ip, "ipv4");
  if (version === 6) return publicV6.check(ip, "ipv6") && !blocked.check(ip, "ipv6");
  return false;
}

/** Valida la forma de la URL. La IP se comprueba al conectar (ver safeLookup). */
export function webhookUrlError(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return "Escribe una dirección completa, por ejemplo https://…";
  }
  if (url.protocol !== "https:") return "La dirección debe empezar por https://";
  if (raw.length > 500) return "La dirección es demasiado larga";
  if (url.username || url.password) return "La dirección no puede llevar usuario ni contraseña";
  if (url.port) return "Usa el puerto normal de https (443)";
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host) ? !isPublicIp(host) : !host.includes(".") || /\.(local|localhost|internal)\.?$/i.test(host)) {
    return "La dirección debe ser pública en internet";
  }
  return null;
}

/**
 * Resolución DNS que rechaza redes internas. Va dentro de la misma conexión: la IP comprobada
 * es la IP usada, así que cambiar el DNS entre medias (DNS rebinding) no sirve.
 */
export const safeLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, "", 0);
    if (!addresses.length || !addresses.every((a) => isPublicIp(a.address))) {
      return callback(new Error("La dirección apunta a una red interna"), "", 0);
    }
    if (options.all) return callback(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
};

/** Firma: HMAC-SHA256 de "timestamp.cuerpo". El timestamp permite rechazar repeticiones viejas. */
export function signature(secret: string, timestamp: number, body: string): string {
  const v1 = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
  return `t=${timestamp},v1=${v1}`;
}

export type Delivery = { id: string; url: string; secret: string; event_type: string; payload: unknown };
export type DeliveryResult = { ok: boolean; status: number | null; error: string | null };

export function deliver(d: Delivery, send: typeof request = request): Promise<DeliveryResult> {
  const invalid = webhookUrlError(d.url);
  if (invalid) return Promise.resolve({ ok: false, status: null, error: invalid });
  const body = JSON.stringify(d.payload);
  return new Promise((resolve) => {
    const fail = (error: string) => resolve({ ok: false, status: null, error });
    const req = send(
      d.url,
      {
        method: "POST",
        lookup: safeLookup,
        agent: false,
        signal: AbortSignal.timeout(TIMEOUT_MS), // tope total, no solo de inactividad
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
          "User-Agent": "MiTiendaW-Webhooks/1",
          "X-MiTiendaW-Event": d.event_type,
          "X-MiTiendaW-Delivery": d.id,
          "X-MiTiendaW-Signature": signature(d.secret, Math.floor(Date.now() / 1000), body),
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        res.destroy(); // la respuesta no se lee; las redirecciones no se siguen
        const ok = status >= 200 && status < 300;
        resolve({ ok, status, error: ok ? null : `El destino respondió HTTP ${status}` });
      },
    );
    req.on("error", (e: NodeJS.ErrnoException) => {
      if (e.name === "AbortError" || e.name === "TimeoutError") fail("El destino tardó más de 8 segundos");
      else if (e.code === "ENOTFOUND") fail("Esa dirección no existe: revisa que esté bien escrita");
      else if (e.code === "ECONNREFUSED") fail("El destino no aceptó la conexión");
      else fail(e.message);
    });
    req.end(body);
  });
}
