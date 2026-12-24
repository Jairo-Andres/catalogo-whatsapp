"use client";

import { useActionState, useState } from "react";
import { MessageCircle } from "lucide-react";
import { saveStore, type FormState } from "@/lib/actions/store";
import type { Database } from "@/lib/database.types";
import { slugify } from "@/lib/slug";
import { STORE_FONT_KEYS, type StoreFont } from "@/lib/store-font-keys";
import { STORE_FONTS, storeFont } from "@/lib/store-fonts";
import { normalizeWhatsapp, whatsappLink } from "@/lib/whatsapp";
import { Awning } from "@/components/decor";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input, Select, Textarea } from "@/components/ui/field";
import type { DeliveryZone } from "@/lib/validators";
import type { Schedule } from "@/lib/schedule";
import { DeliveryZones } from "./delivery-zones";
import { HoursEditor } from "./hours-editor";
import { ImageUpload } from "./image-upload";
import { SaveBar, Setting } from "./page-head";

type Store = Database["public"]["Tables"]["stores"]["Row"];
type Category = { id: string; name: string };

export function StoreForm({
  store,
  categories,
  siteUrl,
  emailReady,
}: {
  store: Store | null;
  categories: Category[];
  siteUrl: string;
  /** ¿El sitio ya puede enviar correos? */
  emailReady: boolean;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveStore, {});
  const v = state.values;
  const f = state.fields ?? {};
  const [name, setName] = useState(v?.name ?? store?.name ?? "");
  const [slug, setSlug] = useState(v?.slug ?? store?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(store));
  const [whatsapp, setWhatsapp] = useState(v?.whatsapp ?? (store ? `+${store.whatsapp}` : "+57 "));
  const host = siteUrl.replace(/^https?:\/\//, "");
  const waDigits = normalizeWhatsapp(whatsapp);
  const [description, setDescription] = useState(v?.description ?? store?.description ?? "");
  const [font, setFont] = useState<StoreFont>(
    ((v?.font ?? store?.font ?? "atkinson") as StoreFont) in STORE_FONTS
      ? ((v?.font ?? store?.font ?? "atkinson") as StoreFont)
      : "atkinson",
  );
  const look = storeFont(font);
  const [logo, setLogo] = useState(store?.logo_url ?? null);
  const [banner, setBanner] = useState(store?.banner_url ?? null);
  const [delivers, setDelivers] = useState(store?.offers_delivery ?? false);

  return (
    <form action={action} className="grid grid-cols-1 gap-8" noValidate>
      <Setting id="datos" title="Datos" text="Cómo te encuentran y a qué número te escriben.">
        <Field
          label="Nombre de la tienda"
          error={f.name}
          hint="Es el título que verán tus clientes. Puedes usar emojis."
        >
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              name="name"
              required
              value={name}
              aria-describedby={describedBy}
              aria-invalid={invalid}
              onChange={(e) => {
                setName(e.target.value);
                if (!slugTouched) setSlug(slugify(e.target.value));
              }}
            />
          )}
        </Field>

        <Field
          label="Dirección de tu tienda"
          error={f.slug}
          hint={
            <>
              Tu link quedará así:{" "}
              <strong className="break-all">
                {host}/{slug || "tu-tienda"}
              </strong>
            </>
          }
        >
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              name="slug"
              required
              maxLength={40}
              value={slug}
              aria-describedby={describedBy}
              aria-invalid={invalid}
              autoCapitalize="none"
              spellCheck={false}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value.toLowerCase());
              }}
            />
          )}
        </Field>

        <Field
          label="Número de WhatsApp"
          error={f.whatsapp}
          hint="Con indicativo del país. Si es un celular de Colombia basta con los 10 dígitos."
        >
          {({ id, describedBy, invalid }) => (
            <div className="flex flex-wrap gap-2">
              <Input
                id={id}
                name="whatsapp"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                className="min-w-0 flex-1"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                aria-describedby={describedBy}
                aria-invalid={invalid}
              />
              <a
                href={whatsappLink(waDigits, `Hola, esto es una prueba desde mi tienda en ${host} ✅`)}
                target="_blank"
                rel="noopener"
                className="ja-btn ja-btn--secondary ja-btn--sm"
                aria-disabled={waDigits.length < 10}
                onClick={(e) => waDigits.length < 10 && e.preventDefault()}
              >
                <MessageCircle aria-hidden="true" className="size-4" />
                Probar mensaje<span className="sr-only"> (abre WhatsApp)</span>
              </a>
            </div>
          )}
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Ciudad" error={f.city} optional>
            {({ id, describedBy, invalid }) => (
              <Input
                id={id}
                name="city"
                maxLength={60}
                defaultValue={v?.city ?? store?.city ?? ""}
                autoComplete="address-level2"
                aria-describedby={describedBy}
                aria-invalid={invalid}
              />
            )}
          </Field>
          <Field label="Categoría" error={f.category_id} optional>
            {({ id, describedBy, invalid }) => (
              <Select
                id={id}
                name="category_id"
                defaultValue={v?.category_id ?? store?.category_id ?? ""}
                aria-describedby={describedBy}
                aria-invalid={invalid}
              >
                <option value="">Sin categoría</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>

        <Field
          label="Descripción corta"
          error={f.description}
          optional
          hint={`${[...description].length} de 500 caracteres. Puedes usar emojis.`}
        >
          {({ id, describedBy, invalid }) => (
            <Textarea
              id={id}
              name="description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              aria-describedby={describedBy}
              aria-invalid={invalid}
            />
          )}
        </Field>
      </Setting>

      <Setting id="apariencia" title="Apariencia" text="Los cambios se ven aquí mientras editas.">
        <figure className="overflow-hidden rounded-[var(--radius-xl)] border border-border bg-bg">
          <div className={`relative isolate h-32 sm:h-40 ${banner ? "" : "mt-wall"}`}>
            {banner && (
              // eslint-disable-next-line @next/next/no-img-element -- vista previa de una foto recién subida
              <img src={banner} alt="" className="absolute inset-0 -z-10 size-full object-cover" />
            )}
            <Awning tone="b" className="[--w:24px]" />
          </div>
          <figcaption className="grid gap-2 px-5 pb-5">
            <span className="relative -mt-10 grid size-20 place-items-center overflow-hidden rounded-2xl bg-[var(--ja-q)] font-display text-2xl font-black text-[#fff] ring-4 ring-bg">
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element -- vista previa de una foto recién subida
                <img src={logo} alt="" className="size-full object-cover" />
              ) : (
                <span aria-hidden="true">{(name.trim()[0] ?? "T").toUpperCase()}</span>
              )}
            </span>
            <span className="text-sm text-fg-muted">Vista previa</span>
            <span aria-live="polite" className="grid gap-2">
              <span className="break-words text-3xl leading-tight" style={{ fontWeight: 900, ...look.title }}>
                {name || "Nombre de tu tienda"}
              </span>
              <span className="whitespace-pre-line break-words text-fg-muted" style={look.body}>
                {description || "Aquí va la descripción corta de tu tienda."}
              </span>
            </span>
          </figcaption>
        </figure>
        {store ? (
          <div className="grid gap-5 sm:grid-cols-2">
            <ImageUpload
              storeId={store.id}
              folder="marca"
              name="logo_url"
              label="Logo"
              defaultUrl={store.logo_url}
              maxSide={512}
              onUrlChange={setLogo}
            />
            <ImageUpload
              storeId={store.id}
              folder="marca"
              name="banner_url"
              label="Banner"
              defaultUrl={store.banner_url}
              aspect="wide"
              onUrlChange={setBanner}
            />
          </div>
        ) : (
          <p className="text-sm text-fg-muted">El logo y el banner los subes justo después de crear la tienda.</p>
        )}
        <fieldset className="grid gap-3">
          <legend className="mb-1.5 font-bold">
            Tipo de letra <span className="font-normal text-fg-muted">(nombre y descripción)</span>
          </legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {STORE_FONT_KEYS.map((key) => (
              <label
                key={key}
                className="flex min-h-16 cursor-pointer flex-col justify-center gap-0.5 rounded-xl border border-border-strong bg-[var(--mt-card-bg)] px-3 py-2 has-[:checked]:border-accent has-[:checked]:bg-[var(--mt-soft)] has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-[var(--color-focus)]"
              >
                <span className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="font"
                    value={key}
                    checked={font === key}
                    onChange={() => setFont(key)}
                    className="size-4 shrink-0 accent-[var(--color-accent)]"
                  />
                  <span className="text-sm font-bold">{STORE_FONTS[key].label}</span>
                </span>
                <span className="truncate text-lg" style={STORE_FONTS[key].title} aria-hidden="true">
                  {name || "Mi tienda"}
                </span>
              </label>
            ))}
          </div>
          {f.font && <p className="text-sm font-bold text-status-bad">{f.font}</p>}
        </fieldset>
      </Setting>

      <Setting id="entrega" title="Entrega" text="Tus clientes eligen entre lo que marques aquí.">
        <fieldset className="grid gap-3">
          <legend className="sr-only">Entrega</legend>
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              name="offers_pickup"
              defaultChecked={v ? v.offers_pickup === "on" : (store?.offers_pickup ?? true)}
              className="size-5 accent-[var(--color-accent)]"
            />
            Se puede recoger en la tienda
          </label>
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              name="offers_delivery"
              checked={delivers}
              onChange={(e) => setDelivers(e.target.checked)}
              className="size-5 accent-[var(--color-accent)]"
            />
            Hago domicilios
          </label>
          {/* Oculto, no desmontado: apagar los domicilios un rato no borra las zonas. */}
          <div hidden={!delivers && !f.delivery_zones}>
            <DeliveryZones zones={(store?.delivery_zones ?? []) as DeliveryZone[]} error={f.delivery_zones} />
          </div>
        </fieldset>
      </Setting>

      <Setting id="horario" title="Horario" text="Con horario, tu tienda muestra si estás abierta o cuándo abres.">
        <HoursEditor schedule={(store?.schedule ?? null) as Schedule | null} error={f.schedule} />
      </Setting>

      <Setting id="avisos" title="Avisos">
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            name="notify_orders"
            defaultChecked={v ? v.notify_orders === "on" : (store?.notify_orders ?? true)}
            className="mt-1 size-5 shrink-0 accent-[var(--color-accent)]"
          />
          <span>
            Avisarme por correo cuando llegue un pedido
            <span className="block text-sm text-fg-muted">
              {emailReady
                ? "Llega al correo con el que entras. Máximo 30 avisos al día."
                : "El envío de correos aún no está activado en este sitio."}
            </span>
          </span>
        </label>
      </Setting>

      <div className="grid gap-4 border-t border-border pt-6">
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            name="whatsapp_public_ok"
            required
            defaultChecked={Boolean(store)}
            className="mt-1 size-5 shrink-0 accent-[var(--color-accent)]"
            aria-invalid={Boolean(f.whatsapp_public_ok)}
          />
          <span className="text-sm">
            Entiendo que mi número de WhatsApp se mostrará en mi tienda para que los clientes me escriban.
            {f.whatsapp_public_ok && <span className="block font-bold text-status-bad">{f.whatsapp_public_ok}</span>}
          </span>
        </label>
      </div>

      <SaveBar>
        <FormMessage error={state.error} success={state.success} />
        <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">
          {pending ? "Guardando…" : store ? "Guardar cambios" : "Crear mi tienda"}
        </Button>
      </SaveBar>
    </form>
  );
}
