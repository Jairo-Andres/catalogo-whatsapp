import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/** Llave de cifrado del servidor: 32 bytes en hexadecimal (openssl rand -hex 32). */
export function paymentsKey(raw = process.env.PAYMENTS_KEY): Buffer | null {
  const s = raw?.trim() ?? "";
  return /^[0-9a-f]{64}$/i.test(s) ? Buffer.from(s, "hex") : null;
}

/** AES-256-GCM. "owner" (la tienda) queda atado al texto: no sirve copiado a otra tienda. */
export function seal(text: string, owner: string, key: Buffer): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  c.setAAD(Buffer.from(owner));
  const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return ["v1", iv, c.getAuthTag(), body].map((x) => (typeof x === "string" ? x : x.toString("base64url"))).join(".");
}

/** null si la llave cambió o el texto fue alterado. */
export function unseal(sealed: string, owner: string, key: Buffer): string | null {
  const [version, iv, tag, body] = sealed.split(".");
  if (version !== "v1" || !iv || !tag || !body) return null;
  try {
    const d = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"), { authTagLength: 16 });
    d.setAAD(Buffer.from(owner));
    d.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([d.update(Buffer.from(body, "base64url")), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}
