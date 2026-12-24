import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";

/**
 * Wompi Colombia. https://docs.wompi.co/en/docs/colombia/links-de-pago/ y /eventos/
 * El ambiente sale del prefijo de las llaves: pub_test_ (pruebas) o pub_prod_ (dinero real).
 */
export type WompiKeys = { publicKey: string; privateKey: string; eventsSecret: string };

export const isLive = (publicKey: string) => publicKey.startsWith("pub_prod_");
const api = (live: boolean) => `https://${live ? "production" : "sandbox"}.wompi.co/v1`;
export const checkoutUrl = (linkId: string) => `https://checkout.wompi.co/l/${linkId}`;

const KEY = {
  public_key: [/^pub_(test|prod)_[A-Za-z0-9]{8,80}$/, "Debe empezar por pub_prod_ (o pub_test_ para pruebas)"],
  private_key: [/^prv_(test|prod)_[A-Za-z0-9]{8,80}$/, "Debe empezar por prv_prod_ (o prv_test_ para pruebas)"],
  events_secret: [
    /^(test|prod)_events_[A-Za-z0-9]{8,80}$/,
    "Debe empezar por prod_events_ (o test_events_ para pruebas)",
  ],
} as const;

/** Las tres llaves deben ser del mismo ambiente. */
export function readKeys(raw: Record<string, unknown>): { keys: WompiKeys } | { fields: Record<string, string> } {
  const fields: Record<string, string> = {};
  const modes = new Set<string>();
  const read = (name: keyof typeof KEY) => {
    const value = String(raw[name] ?? "").trim();
    const mode = KEY[name][0].exec(value)?.[1];
    if (mode) modes.add(mode);
    else fields[name] = KEY[name][1];
    return value;
  };
  const keys = {
    publicKey: read("public_key"),
    privateKey: read("private_key"),
    eventsSecret: read("events_secret"),
  };
  if (!Object.keys(fields).length && modes.size > 1) {
    fields.public_key = "Mezclaste llaves de pruebas y de producción: las tres deben ser del mismo ambiente";
  }
  return Object.keys(fields).length ? { fields } : { keys };
}

type Result<T> = { ok: true; data: T } | { ok: false; status: number };

async function call(url: string, init: RequestInit = {}): Promise<Result<Record<string, unknown>>> {
  try {
    const r = await fetch(url, { ...init, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000) });
    if (!r.ok) return { ok: false, status: r.status };
    const body = (await r.json()) as { data?: Record<string, unknown> };
    return body.data ? { ok: true, data: body.data } : { ok: false, status: 502 };
  } catch {
    return { ok: false, status: 0 }; // sin respuesta
  }
}

/** ¿Existe el comercio de esta llave pública? */
export const findMerchant = (publicKey: string) => call(`${api(isLive(publicKey))}/merchants/${publicKey}`);

/** Link de un solo uso por un valor exacto. Wompi pide la fecha en UTC, "AAAA-MM-DD HH:MM:SS". */
export async function createPaymentLink(
  keys: Pick<WompiKeys, "publicKey" | "privateKey">,
  p: { name: string; description: string; amount: number; expiresAt: Date; redirectUrl?: string },
): Promise<Result<{ id: string }>> {
  const r = await call(`${api(isLive(keys.publicKey))}/payment_links`, {
    method: "POST",
    headers: { Authorization: `Bearer ${keys.privateKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      name: p.name,
      description: p.description,
      single_use: true,
      collect_shipping: false,
      currency: "COP",
      amount_in_cents: p.amount * 100,
      expires_at: p.expiresAt.toISOString().slice(0, 19).replace("T", " "),
      ...(p.redirectUrl && { redirect_url: p.redirectUrl }),
    }),
  });
  if (!r.ok) return r;
  const { id, merchant_public_key: owner, amount_in_cents: cents } = r.data;
  // La llave privada es de otro comercio: sus avisos no nos llegarían.
  if (owner !== undefined && owner !== keys.publicKey) return { ok: false, status: 401 };
  if (typeof id !== "string" || (cents !== undefined && cents !== p.amount * 100)) return { ok: false, status: 502 };
  return { ok: true, data: { id } };
}

const eventSchema = z.object({
  event: z.string(),
  data: z.record(z.string(), z.unknown()),
  signature: z.object({ properties: z.array(z.string().max(80)).max(20), checksum: z.string() }),
  timestamp: z.int(),
});
const transactionSchema = z.object({
  id: z.string().min(1).max(80),
  status: z.string(),
  amount_in_cents: z.int().min(0),
  currency: z.string(),
  payment_link_id: z.string().nullish(),
});
export type WompiTransaction = z.output<typeof transactionSchema>;

/** Lo que decide si un pedido queda pagado tiene que venir firmado. */
const MUST_SIGN = ["transaction.id", "transaction.status", "transaction.amount_in_cents"];

/**
 * Comprueba la firma: SHA-256 de los campos que diga el aviso, en su orden, más timestamp y secreto.
 * "invalido": firma falsa o incompleta. "otro": aviso auténtico que no es de una transacción.
 */
export function readEvent(
  body: unknown,
  eventsSecret: string,
): { transaction: WompiTransaction } | { error: "invalido" | "otro" } {
  const e = eventSchema.safeParse(body);
  if (!e.success) return { error: "invalido" };
  const { event, data, signature, timestamp } = e.data;
  let signed = "";
  for (const path of signature.properties) {
    let v: unknown = data;
    for (const k of path.split(".")) {
      v = v !== null && typeof v === "object" && Object.hasOwn(v, k) ? (v as Record<string, unknown>)[k] : undefined;
    }
    if (typeof v !== "string" && typeof v !== "number") return { error: "invalido" };
    signed += v;
  }
  const expected = createHash("sha256").update(`${signed}${timestamp}${eventsSecret}`).digest();
  const received = Buffer.from(signature.checksum, "hex");
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return { error: "invalido" };
  if (event !== "transaction.updated") return { error: "otro" };
  if (!MUST_SIGN.every((p) => signature.properties.includes(p))) return { error: "invalido" };
  const t = transactionSchema.safeParse(data.transaction);
  return t.success ? { transaction: t.data } : { error: "invalido" };
}
