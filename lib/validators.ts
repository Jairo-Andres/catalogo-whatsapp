import { z } from "zod";
import { cleanCode } from "./coupons";
import { bogotaToday } from "./format";
import { REPORT_REASONS } from "./reports";
import { parseSchedule } from "./schedule";
import { isValidSlug } from "./slug";
import { STORE_FONT_KEYS } from "./store-font-keys";
import { isValidWhatsapp, normalizeWhatsapp } from "./whatsapp";

/**
 * Largo en caracteres como lo cuenta Postgres (length() = puntos de código), no en unidades
 * UTF-16 como .length: así un emoji cuenta 1 (o pocos) y el límite coincide con la base.
 */
export const charCount = (v: string) => [...v].length;

const trimmed = (max: number) =>
  z
    .string()
    .trim()
    .refine((v) => charCount(v) <= max, `Máximo ${max} caracteres`);
/** Texto obligatorio con mínimo y máximo en caracteres. */
const required = (min: number, max: number, minMsg: string) => trimmed(max).refine((v) => charCount(v) >= min, minMsg);
const optionalText = (max: number) =>
  trimmed(max)
    .optional()
    .transform((v) => (v ? v : null));

export const signUpSchema = z.object({
  full_name: required(2, 80, "Escribe tu nombre"),
  email: z.string().trim().toLowerCase().email("Correo no válido"),
  password: z.string().min(8, "Mínimo 8 caracteres").max(72, "Máximo 72 caracteres"),
  habeas_data: z.literal("on", { error: "Debes autorizar el tratamiento de datos para registrarte" }),
});

export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().email("Correo no válido"),
  password: z.string().min(1, "Escribe tu contraseña"),
});

/** Misma regla de clave que el registro. */
const newPassword = z.string().min(8, "Mínimo 8 caracteres").max(72, "Máximo 72 caracteres");

export const emailOnlySchema = z.object({
  email: z.string().trim().toLowerCase().email("Correo no válido"),
});
export const changeEmailSchema = emailOnlySchema;

/** Contraseña nueva desde el enlace del correo: no se pide la actual. */
export const newPasswordSchema = z
  .object({ new_password: newPassword, confirm_password: z.string() })
  .refine((d) => d.new_password === d.confirm_password, {
    path: ["confirm_password"],
    message: "Las contraseñas no coinciden",
  });

export const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, "Escribe tu contraseña actual"),
    new_password: newPassword,
    confirm_password: z.string(),
  })
  .refine((d) => d.new_password === d.confirm_password, {
    path: ["confirm_password"],
    message: "Las contraseñas no coinciden",
  })
  .refine((d) => d.new_password !== d.current_password, {
    path: ["new_password"],
    message: "La nueva contraseña debe ser distinta de la actual",
  });

export const deleteAccountSchema = z.object({
  password: z.string().min(1, "Escribe tu contraseña"),
  confirm: z
    .string()
    .trim()
    .refine((v) => v.toUpperCase() === "ELIMINAR", "Escribe la palabra ELIMINAR"),
});

export const reportSchema = z
  .object({
    store_id: z.uuid(),
    product_id: z
      .uuid()
      .optional()
      .transform((v) => v ?? null),
    reason: z.enum(REPORT_REASONS, { error: "Elige un motivo" }),
    details: optionalText(500),
  })
  .refine((d) => d.reason !== "Otro motivo" || d.details, { path: ["details"], message: "Cuéntanos qué pasó" });

export type DeliveryZone = { name: string; price: number };

/** Zonas de domicilio: el formulario las manda como JSON. Mismas reglas que private.valid_delivery_zones. */
const deliveryZones = z
  .string()
  .max(4000)
  .default("[]")
  .transform((v, ctx) => {
    try {
      return JSON.parse(v) as unknown;
    } catch {
      ctx.addIssue({ code: "custom", message: "No pudimos leer las zonas. Recarga la página" });
      return z.NEVER;
    }
  })
  .pipe(
    z
      .array(
        z.object({
          name: required(2, 40, "Cada zona necesita un nombre de al menos 2 letras"),
          price: z
            .int("Escribe el valor de cada zona, sin decimales (0 si es gratis)")
            .min(0, "El valor de una zona no puede ser negativo")
            .max(999_999, "El valor de una zona es demasiado alto"),
        }),
      )
      .max(20, "Máximo 20 zonas")
      .refine((l) => new Set(l.map((x) => x.name.toLowerCase())).size === l.length, "Hay zonas repetidas"),
  );

const schedule = z
  .string()
  .max(1000)
  .default("")
  .transform((v, ctx) => {
    const parsed = parseSchedule(v);
    if (parsed !== undefined) return parsed;
    ctx.addIssue({ code: "custom", message: "Revisa el horario: cada día necesita hora de apertura y de cierre" });
    return z.NEVER;
  });

export const couponSchema = z.object({
  code: z
    .string()
    .transform(cleanCode)
    .refine((v) => v.length >= 3, "Escribe al menos 3 letras o números"),
  percent: z.coerce
    .number({ error: "Escribe un número" })
    .int("Sin decimales")
    .min(1, "Mínimo 1 %")
    .max(90, "Máximo 90 %"),
  min_total: z.coerce
    .number({ error: "Escribe un número sin puntos" })
    .int("Sin decimales")
    .min(0, "No puede ser negativo")
    .max(999_999_999, "Demasiado alto")
    .default(0),
  expires_on: z
    .union([z.literal(""), z.iso.date("Fecha no válida")])
    .default("")
    .transform((v) => v || null)
    .refine((v) => !v || v >= bogotaToday(), "Esa fecha ya pasó"),
});

export const storeSchema = z.object({
  name: required(2, 60, "Mínimo 2 caracteres"),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .refine(isValidSlug, "Usa de 3 a 40 letras minúsculas, números y guiones; algunas palabras están reservadas"),
  description: optionalText(500),
  city: optionalText(60),
  category_id: z
    .string()
    .uuid()
    .optional()
    .or(z.literal("").transform(() => undefined))
    .transform((v) => v ?? null),
  whatsapp: z
    .string()
    .transform((v) => normalizeWhatsapp(v))
    .refine(isValidWhatsapp, "Número no válido: usa el indicativo y de 10 a 15 dígitos (ej. 573001234567)"),
  logo_url: optionalText(500),
  banner_url: optionalText(500),
  font: z.enum(STORE_FONT_KEYS, { error: "Elige un tipo de letra de la lista" }).default("atkinson"),
  offers_delivery: z
    .literal("on")
    .optional()
    .transform((v) => v === "on"),
  offers_pickup: z
    .literal("on")
    .optional()
    .transform((v) => v === "on"),
  delivery_zones: deliveryZones,
  schedule,
  notify_orders: z
    .literal("on")
    .optional()
    .transform((v) => v === "on"),
  whatsapp_public_ok: z.literal("on", { error: "Confirma que el número se mostrará en tu tienda" }),
});

const money = (label: string) =>
  z.coerce
    .number({ error: `${label}: escribe un número` })
    .int(`${label}: sin decimales`)
    .min(0, `${label}: no puede ser negativo`)
    .max(999_999_999, `${label}: demasiado alto`);

export const productSchema = z
  .object({
    name: required(2, 80, "Mínimo 2 caracteres"),
    description: optionalText(1000),
    category: optionalText(40),
    price: money("Precio"),
    sale_price: z
      .union([z.literal(""), money("Precio de oferta")])
      .optional()
      .transform((v) => (v === "" || v === undefined ? null : v)),
    stock: z
      .union([
        z.literal(""),
        z.coerce.number().int("Stock: sin decimales").min(0, "Stock: no puede ser negativo").max(100000),
      ])
      .optional()
      .transform((v) => (v === "" || v === undefined ? null : v)),
    is_unique: z
      .literal("on")
      .optional()
      .transform((v) => v === "on"),
    status: z.enum(["disponible", "agotado", "vendido"]).default("disponible"),
    image_url: optionalText(500),
    image_url_2: optionalText(500),
    image_url_3: optionalText(500),
  })
  .refine((p) => p.sale_price === null || p.sale_price < p.price, {
    path: ["sale_price"],
    message: "El precio de oferta debe ser menor que el precio",
  });

export type FieldErrors = Partial<Record<string, string>>;

/** Primer error por campo, en el formato que usan los formularios. */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "_");
    out[key] ??= issue.message;
  }
  return out;
}

/** Solo rutas internas para ?next= (evita redirecciones abiertas). */
export function safeNext(next: unknown, fallback = "/panel"): string {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return fallback;
  }
  return next;
}
