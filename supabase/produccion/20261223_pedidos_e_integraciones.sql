-- GENERADO por scripts/sql-produccion.mjs. No lo edites: cambia las migraciones y vuelve a generarlo.
-- Pégalo completo en el editor SQL del proyecto de producción. Si algo falla, no cambia nada.
begin;

-- =============================================================================
-- MiTiendaW · Pedidos con estado
--   * El navegador del cliente crea el pedido con un código corto (reference) que
--     también va en el mensaje de WhatsApp. Precios y nombres salen de la base.
--   * NO se guardan el nombre ni la nota del cliente: solo viajan por WhatsApp.
--   * El stock y las ventas se mueven al confirmar (y se devuelven al cancelar).
--   * Patrón de seguridad: función "invoker" en public + lógica "security definer"
--     en private, que la API no expone.
-- Para producción (esquema mitiendaw) usa: npm run sql:produccion
-- =============================================================================

create type mitiendaw.order_status as enum
  ('nuevo', 'confirmado', 'pagado', 'enviado', 'entregado', 'cancelado');

create table mitiendaw.orders (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references mitiendaw.stores(id) on delete cascade,
  reference text not null check (reference ~ '^[2-9A-HJ-NP-Z]{6}$'),
  status mitiendaw.order_status not null default 'nuevo',
  delivery text check (delivery in ('domicilio', 'recoger')),
  total numeric(14,0) not null check (total >= 0),
  source text not null default 'directo',
  visitor_id text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, reference)
);
create index orders_store_date_idx on mitiendaw.orders (store_id, created_at desc);
create index orders_visitor_idx on mitiendaw.orders (visitor_id, created_at);
create trigger orders_updated_at before update on mitiendaw.orders
for each row execute function mitiendaw.set_updated_at();

create table mitiendaw.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references mitiendaw.orders(id) on delete cascade,
  product_id uuid references mitiendaw.products(id) on delete set null,
  product_name text not null,
  quantity integer not null check (quantity between 1 and 99),
  unit_price numeric(12,0) not null check (unit_price >= 0),
  position int not null default 0,
  stock_taken boolean not null default false  -- ¿al confirmar se descontó stock?
);
create index order_items_order_idx on mitiendaw.order_items (order_id, position);
create index order_items_product_idx on mitiendaw.order_items (product_id);

alter table mitiendaw.sales add column order_id uuid references mitiendaw.orders(id) on delete set null;
create index sales_order_idx on mitiendaw.sales (order_id);

alter table mitiendaw.orders enable row level security;
alter table mitiendaw.order_items enable row level security;
revoke all on mitiendaw.orders, mitiendaw.order_items from anon, authenticated;
grant select on mitiendaw.orders, mitiendaw.order_items to authenticated;

create policy "pedido: leer los de mi tienda o admin" on mitiendaw.orders
  for select to authenticated using (mitiendaw_private.owns_store(store_id));
create policy "línea de pedido: leer las de mi tienda o admin" on mitiendaw.order_items
  for select to authenticated
  using (exists (select 1 from mitiendaw.orders o
                 where o.id = order_items.order_id and mitiendaw_private.owns_store(o.store_id)));

-- ¿El usuario actual es el dueño? (sin la excepción de admin de owns_store)
create function mitiendaw_private.is_store_owner(p_store_id uuid)
returns boolean language sql security definer stable set search_path = '' as $$
  select exists (select 1 from mitiendaw.stores s
                 where s.id = p_store_id and s.owner_id = (select auth.uid()));
$$;

-- Forma pública de un pedido (API y webhooks). Sin visitor_id.
create function mitiendaw_private.order_json(p_order_id uuid)
returns jsonb language sql security definer stable set search_path = '' as $$
  select jsonb_build_object(
    'referencia', o.reference, 'estado', o.status, 'entrega', o.delivery,
    'total', o.total, 'moneda', 'COP', 'origen', o.source,
    'creado_en', o.created_at, 'actualizado_en', o.updated_at,
    'productos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'producto_id', i.product_id, 'nombre', i.product_name,
        'cantidad', i.quantity, 'precio_unitario', i.unit_price) order by i.position)
      from mitiendaw.order_items i where i.order_id = o.id), '[]'::jsonb))
  from mitiendaw.orders o where o.id = p_order_id;
$$;

-- La migración de webhooks reemplaza el cuerpo; aquí no hace nada.
create function mitiendaw_private.enqueue_event(p_store_id uuid, p_type text, p_data jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  return;
end;
$$;

-- ===== Crear pedido (anónimo) =====
create function mitiendaw_private.create_order(
  p_store_id uuid, p_reference text, p_items jsonb,
  p_delivery text, p_visitor_id text, p_source text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_order uuid;
  v_n int;
  v_total numeric;
begin
  if not exists (select 1 from mitiendaw.stores where id = p_store_id and status = 'activa') then
    raise exception 'La tienda no recibe pedidos' using errcode = '22023';
  end if;
  if p_reference is null or p_reference !~ '^[2-9A-HJ-NP-Z]{6}$'
     or p_visitor_id is null or p_visitor_id !~ '^[A-Za-z0-9_-]{8,64}$'
     or (p_delivery is not null and p_delivery not in ('domicilio', 'recoger')) then
    raise exception 'Pedido no válido' using errcode = '22023';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) not between 1 and 30 then
    raise exception 'El pedido debe tener entre 1 y 30 productos' using errcode = '22023';
  end if;

  -- Repetir el envío (doble clic, reintento) no duplica el pedido.
  if exists (select 1 from mitiendaw.orders where store_id = p_store_id and reference = p_reference) then
    return false;
  end if;

  -- Topes contra abuso. Si se alcanzan, el pedido igual llega por WhatsApp.
  if (select count(*) from mitiendaw.orders
      where visitor_id = p_visitor_id and created_at > now() - interval '10 minutes') >= 10
     or (select count(*) from mitiendaw.orders
         where store_id = p_store_id and created_at > now() - interval '10 minutes') >= 60 then
    raise exception 'Demasiados pedidos seguidos' using errcode = '54000';
  end if;

  insert into mitiendaw.orders (store_id, reference, delivery, total, source, visitor_id)
  values (p_store_id, p_reference, p_delivery, 0,
          case when p_source in ('whatsapp', 'instagram', 'facebook', 'qr') then p_source else 'directo' end,
          p_visitor_id)
  on conflict (store_id, reference) do nothing
  returning id into v_order;
  if v_order is null then return false; end if;

  -- Nombre y precio salen de la base: los del navegador no son confiables.
  insert into mitiendaw.order_items (order_id, product_id, product_name, quantity, unit_price, position)
  select v_order, p.id, p.name, x.quantity, coalesce(p.sale_price, p.price), x.ord
  from (
    select (e.value->>'product_id')::uuid as product_id,
           (e.value->>'quantity')::int as quantity, e.ordinality::int - 1 as ord
    from jsonb_array_elements(p_items) with ordinality e
  ) x
  join mitiendaw.products p on p.id = x.product_id and p.store_id = p_store_id;
  get diagnostics v_n = row_count;

  if v_n <> jsonb_array_length(p_items)
     or (select count(distinct product_id) from mitiendaw.order_items where order_id = v_order) <> v_n then
    raise exception 'Hay productos no válidos en el pedido' using errcode = '22023';
  end if;

  select sum(quantity * unit_price) into v_total from mitiendaw.order_items where order_id = v_order;
  update mitiendaw.orders set total = v_total where id = v_order;
  perform mitiendaw_private.enqueue_event(p_store_id, 'pedido.creado', mitiendaw_private.order_json(v_order));
  return true;
end;
$$;

-- ===== Cambiar estado (panel y API comparten esta lógica) =====
create function mitiendaw_private.apply_order_status(p_order_id uuid, p_status mitiendaw.order_status)
returns void language plpgsql security definer set search_path = '' as $$
declare
  o mitiendaw.orders%rowtype;
  i record;
  p mitiendaw.products%rowtype;
begin
  select * into o from mitiendaw.orders where id = p_order_id for update;
  if not found then raise exception 'Pedido no encontrado' using errcode = 'P0002'; end if;
  if o.status = p_status then return; end if;

  if not (case o.status
      when 'nuevo'      then p_status in ('confirmado', 'cancelado')
      when 'confirmado' then p_status in ('pagado', 'enviado', 'entregado', 'cancelado')
      when 'pagado'     then p_status in ('enviado', 'entregado', 'cancelado')
      when 'enviado'    then p_status in ('entregado', 'cancelado')
      else false end) then
    raise exception 'Un pedido % no puede pasar a %', o.status, p_status using errcode = '22023';
  end if;

  if p_status = 'confirmado' then
    -- Orden fijo por producto para que dos confirmaciones no se bloqueen entre sí.
    for i in select * from mitiendaw.order_items where order_id = o.id order by product_id loop
      if i.product_id is not null then
        select * into p from mitiendaw.products where id = i.product_id for update;
        if p.status <> 'disponible' then
          raise exception '"%" ya no está disponible', p.name using errcode = '22023';
        end if;
        if p.is_unique and i.quantity <> 1 then
          raise exception '"%" es único: solo se vende de a 1', p.name using errcode = '22023';
        end if;
        if p.stock is not null and i.quantity > p.stock then
          raise exception 'No hay stock suficiente de "%": quedan %', p.name, p.stock using errcode = '22023';
        end if;
        if p.is_unique then
          update mitiendaw.products set status = 'vendido', stock = 0 where id = p.id;
          update mitiendaw.order_items set stock_taken = true where id = i.id;
        elsif p.stock is not null then
          update mitiendaw.products
          set stock = p.stock - i.quantity,
              status = case when p.stock = i.quantity then 'agotado'::mitiendaw.product_status else p.status end
          where id = p.id;
          update mitiendaw.order_items set stock_taken = true where id = i.id;
        end if;
      end if;
      insert into mitiendaw.sales (store_id, product_id, product_name, quantity, unit_price, order_id)
      values (o.store_id, i.product_id, i.product_name, i.quantity, i.unit_price, o.id);
    end loop;
  elsif p_status = 'cancelado' and o.status <> 'nuevo' then
    for i in select * from mitiendaw.order_items
             where order_id = o.id and stock_taken and product_id is not null order by product_id loop
      update mitiendaw.products
      set stock = coalesce(stock, 0) + i.quantity,
          status = case when status = 'agotado' or (is_unique and status = 'vendido')
                        then 'disponible'::mitiendaw.product_status else status end
      where id = i.product_id;
    end loop;
    update mitiendaw.order_items set stock_taken = false where order_id = o.id;
    delete from mitiendaw.sales where order_id = o.id and store_id = o.store_id;
  end if;

  update mitiendaw.orders set status = p_status where id = o.id;
  perform mitiendaw_private.enqueue_event(o.store_id, 'pedido.' || p_status, mitiendaw_private.order_json(o.id));
end;
$$;

create function mitiendaw_private.set_order_status(p_order_id uuid, p_status mitiendaw.order_status)
returns void language plpgsql security definer set search_path = '' as $$
begin
  -- Misma respuesta si no existe o es de otra tienda.
  if not exists (select 1 from mitiendaw.orders o
                 where o.id = p_order_id and mitiendaw_private.is_store_owner(o.store_id)) then
    raise exception 'Pedido no encontrado' using errcode = 'P0002';
  end if;
  perform mitiendaw_private.apply_order_status(p_order_id, p_status);
end;
$$;

-- ===== Entradas públicas =====
create function mitiendaw.create_order(
  p_store_id uuid, p_reference text, p_items jsonb, p_visitor_id text,
  p_delivery text default null, p_source text default 'directo')
returns boolean language sql security invoker set search_path = '' as $$
  select mitiendaw_private.create_order(p_store_id, p_reference, p_items, p_delivery, p_visitor_id, p_source);
$$;
create function mitiendaw.set_order_status(p_order_id uuid, p_status mitiendaw.order_status)
returns void language sql security invoker set search_path = '' as $$
  select mitiendaw_private.set_order_status(p_order_id, p_status);
$$;

revoke execute on function
  mitiendaw_private.is_store_owner(uuid), mitiendaw_private.order_json(uuid), mitiendaw_private.enqueue_event(uuid, text, jsonb),
  mitiendaw_private.create_order(uuid, text, jsonb, text, text, text),
  mitiendaw_private.apply_order_status(uuid, mitiendaw.order_status),
  mitiendaw_private.set_order_status(uuid, mitiendaw.order_status),
  mitiendaw.create_order(uuid, text, jsonb, text, text, text),
  mitiendaw.set_order_status(uuid, mitiendaw.order_status)
from public, anon, authenticated;
grant execute on function mitiendaw_private.create_order(uuid, text, jsonb, text, text, text),
  mitiendaw.create_order(uuid, text, jsonb, text, text, text) to anon, authenticated;
grant execute on function mitiendaw_private.is_store_owner(uuid),
  mitiendaw_private.set_order_status(uuid, mitiendaw.order_status),
  mitiendaw.set_order_status(uuid, mitiendaw.order_status) to authenticated;

-- =============================================================================
-- MiTiendaW · Webhooks salientes y API por tienda
--   * Bandeja de salida: el evento se guarda en la MISMA transacción que el cambio,
--     así no se pierde aunque el envío falle. La app los envía y reintenta.
--   * La app no usa service_role: el proceso de envío se identifica con un secreto
--     (CRON_SECRET) y aquí solo se guarda su SHA-256.
--   * El secreto de firma vive en private: ni su dueño lo vuelve a leer por la API.
-- =============================================================================

create type mitiendaw.webhook_delivery_status as enum ('pendiente', 'enviando', 'entregado', 'fallido');

create table mitiendaw.webhook_endpoints (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references mitiendaw.stores(id) on delete cascade,
  url text not null check (url ~ '^https://[^\s]+$' and length(url) <= 500),
  events text[] not null check (
    cardinality(events) between 1 and 8 and
    events <@ array['pedido.creado', 'pedido.confirmado', 'pedido.pagado', 'pedido.enviado',
                    'pedido.entregado', 'pedido.cancelado', 'producto.agotado', 'stock.bajo']::text[]),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index webhook_endpoints_store_idx on mitiendaw.webhook_endpoints (store_id);

create table mitiendaw_private.webhook_secrets (
  endpoint_id uuid primary key references mitiendaw.webhook_endpoints(id) on delete cascade,
  secret text not null
);

create table mitiendaw.webhook_deliveries (
  id uuid primary key default gen_random_uuid(),
  endpoint_id uuid not null references mitiendaw.webhook_endpoints(id) on delete cascade,
  store_id uuid not null references mitiendaw.stores(id) on delete cascade,
  event_type text not null,
  payload jsonb not null,
  status mitiendaw.webhook_delivery_status not null default 'pendiente',
  attempts int not null default 0,
  next_attempt_at timestamptz not null default now(),
  claimed_at timestamptz,
  response_status int,
  last_error text,
  created_at timestamptz not null default now(),
  delivered_at timestamptz
);
create index webhook_deliveries_endpoint_idx on mitiendaw.webhook_deliveries (endpoint_id);
create index webhook_deliveries_store_idx on mitiendaw.webhook_deliveries (store_id, created_at desc);
create index webhook_deliveries_queue_idx on mitiendaw.webhook_deliveries (next_attempt_at)
  where status in ('pendiente', 'enviando');

create table mitiendaw.api_keys (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references mitiendaw.stores(id) on delete cascade,
  name text not null check (length(name) between 2 and 40),
  prefix text not null,
  key_hash text not null unique,
  scopes text[] not null check (
    cardinality(scopes) between 1 and 4 and
    scopes <@ array['pedidos:leer', 'pedidos:escribir', 'productos:leer', 'productos:escribir']::text[]),
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  window_start timestamptz not null default now(),
  window_count int not null default 0
);
create index api_keys_store_idx on mitiendaw.api_keys (store_id);

-- Una sola fila: hash del CRON_SECRET de la app.
create table mitiendaw_private.worker_config (
  id boolean primary key default true check (id),
  secret_hash text not null
);

-- ===== Privilegios y RLS (solo el dueño; el admin no ve integraciones ajenas) =====
alter table mitiendaw.webhook_endpoints enable row level security;
alter table mitiendaw.webhook_deliveries enable row level security;
alter table mitiendaw.api_keys enable row level security;
alter table mitiendaw_private.webhook_secrets enable row level security;
alter table mitiendaw_private.worker_config enable row level security;
revoke all on mitiendaw.webhook_endpoints, mitiendaw.webhook_deliveries, mitiendaw.api_keys,
  mitiendaw_private.webhook_secrets, mitiendaw_private.worker_config from public, anon, authenticated;
grant select, delete on mitiendaw.webhook_endpoints to authenticated;
grant update (active) on mitiendaw.webhook_endpoints to authenticated;
grant select on mitiendaw.webhook_deliveries to authenticated;
grant select (id, store_id, name, prefix, scopes, created_at, last_used_at) on mitiendaw.api_keys to authenticated;
grant delete on mitiendaw.api_keys to authenticated;

create policy "webhook: leer los míos" on mitiendaw.webhook_endpoints
  for select to authenticated using (mitiendaw_private.is_store_owner(store_id));
create policy "webhook: pausar los míos" on mitiendaw.webhook_endpoints
  for update to authenticated
  using (mitiendaw_private.is_store_owner(store_id)) with check (mitiendaw_private.is_store_owner(store_id));
create policy "webhook: borrar los míos" on mitiendaw.webhook_endpoints
  for delete to authenticated using (mitiendaw_private.is_store_owner(store_id));
create policy "envío: leer los míos" on mitiendaw.webhook_deliveries
  for select to authenticated using (mitiendaw_private.is_store_owner(store_id));
create policy "clave: leer las mías" on mitiendaw.api_keys
  for select to authenticated using (mitiendaw_private.is_store_owner(store_id));
create policy "clave: borrar las mías" on mitiendaw.api_keys
  for delete to authenticated using (mitiendaw_private.is_store_owner(store_id));

-- ===== Encolar eventos =====
create function mitiendaw_private.event_payload(p_store_id uuid, p_type text, p_data jsonb)
returns jsonb language sql security definer stable set search_path = '' as $$
  select jsonb_build_object(
    'id', gen_random_uuid(), 'tipo', p_type, 'creado_en', now(),
    'tienda', jsonb_build_object('id', s.id, 'slug', s.slug, 'nombre', s.name),
    'datos', p_data)
  from mitiendaw.stores s where s.id = p_store_id;
$$;

create or replace function mitiendaw_private.enqueue_event(p_store_id uuid, p_type text, p_data jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_payload jsonb := mitiendaw_private.event_payload(p_store_id, p_type, p_data);
begin
  insert into mitiendaw.webhook_deliveries (endpoint_id, store_id, event_type, payload)
  select w.id, w.store_id, p_type, v_payload
  from mitiendaw.webhook_endpoints w
  where w.store_id = p_store_id and w.active and p_type = any (w.events);
end;
$$;

create function mitiendaw_private.product_events()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_type text;
begin
  if new.status = 'agotado' and old.status <> 'agotado' then
    v_type := 'producto.agotado';
  elsif new.stock between 1 and 3 and (old.stock is null or old.stock > 3) then
    v_type := 'stock.bajo';
  else
    return null;
  end if;
  perform mitiendaw_private.enqueue_event(new.store_id, v_type, jsonb_build_object(
    'producto_id', new.id, 'nombre', new.name, 'stock', new.stock, 'estado', new.status));
  return null;
end;
$$;
create trigger products_events_trg after update of stock, status on mitiendaw.products
for each row execute function mitiendaw_private.product_events();

-- ===== Gestión desde el panel =====
create function mitiendaw_private.my_store()
returns uuid language plpgsql security definer stable set search_path = '' as $$
declare
  v uuid;
begin
  select id into v from mitiendaw.stores where owner_id = (select auth.uid());
  if v is null then raise exception 'No autorizado' using errcode = '42501'; end if;
  return v;
end;
$$;

create function mitiendaw_private.create_webhook(p_url text, p_events text[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_store uuid := mitiendaw_private.my_store();
  v_id uuid;
  v_secret text := 'whsec_' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  perform 1 from mitiendaw.stores where id = v_store for update;  -- el tope no se salta con dos pestañas
  if (select count(*) from mitiendaw.webhook_endpoints where store_id = v_store) >= 3 then
    raise exception 'Máximo 3 webhooks por tienda' using errcode = '22023';
  end if;
  insert into mitiendaw.webhook_endpoints (store_id, url, events) values (v_store, p_url, p_events)
  returning id into v_id;
  insert into mitiendaw_private.webhook_secrets (endpoint_id, secret) values (v_id, v_secret);
  return jsonb_build_object('id', v_id, 'secret', v_secret);
end;
$$;

create function mitiendaw_private.test_webhook(p_endpoint_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_store uuid := mitiendaw_private.my_store();
begin
  if not exists (select 1 from mitiendaw.webhook_endpoints where id = p_endpoint_id and store_id = v_store) then
    raise exception 'Webhook no encontrado' using errcode = 'P0002';
  end if;
  if (select count(*) from mitiendaw.webhook_deliveries
      where endpoint_id = p_endpoint_id and event_type = 'prueba'
        and created_at > now() - interval '10 minutes') >= 5 then
    raise exception 'Espera unos minutos antes de enviar otra prueba' using errcode = '54000';
  end if;
  insert into mitiendaw.webhook_deliveries (endpoint_id, store_id, event_type, payload)
  values (p_endpoint_id, v_store, 'prueba',
          mitiendaw_private.event_payload(v_store, 'prueba', jsonb_build_object('mensaje', 'Tu webhook funciona')));
end;
$$;

create function mitiendaw_private.retry_webhook_delivery(p_delivery_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update mitiendaw.webhook_deliveries
  set status = 'pendiente', attempts = 0, next_attempt_at = now(), last_error = null
  where id = p_delivery_id and store_id = mitiendaw_private.my_store() and status = 'fallido'
    and (claimed_at is null or claimed_at < now() - interval '30 seconds');
  if not found then
    raise exception 'Solo se reenvían envíos fallidos (espera 30 segundos entre intentos)' using errcode = '22023';
  end if;
end;
$$;

create function mitiendaw_private.create_api_key(p_name text, p_scopes text[])
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_store uuid := mitiendaw_private.my_store();
  v_key text := 'mtw_' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  perform 1 from mitiendaw.stores where id = v_store for update;
  if (select count(*) from mitiendaw.api_keys where store_id = v_store) >= 3 then
    raise exception 'Máximo 3 claves por tienda' using errcode = '22023';
  end if;
  insert into mitiendaw.api_keys (store_id, name, prefix, key_hash, scopes)
  values (v_store, p_name, left(v_key, 10), encode(sha256(convert_to(v_key, 'UTF8')), 'hex'), p_scopes);
  return v_key;
end;
$$;

-- ===== Proceso de envío =====
create function mitiendaw_private.check_worker(p_secret text)
returns void language plpgsql security definer stable set search_path = '' as $$
begin
  if p_secret is null or length(p_secret) < 32 or not exists (
    select 1 from mitiendaw_private.worker_config
    where secret_hash = encode(sha256(convert_to(p_secret, 'UTF8')), 'hex')) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
end;
$$;

create function mitiendaw_private.claim_webhook_deliveries(p_secret text, p_limit int)
returns table (id uuid, url text, secret text, event_type text, payload jsonb)
language plpgsql security definer set search_path = '' as $$
begin
  perform mitiendaw_private.check_worker(p_secret);
  delete from mitiendaw.webhook_deliveries d where d.created_at < now() - interval '30 days';
  return query
    with due as (
      select d.id from mitiendaw.webhook_deliveries d
      join mitiendaw.webhook_endpoints w on w.id = d.endpoint_id
      where (w.active or d.event_type = 'prueba')
        and ((d.status = 'pendiente' and d.next_attempt_at <= now())
          or (d.status = 'enviando' and d.claimed_at < now() - interval '5 minutes'))
      order by d.next_attempt_at
      limit least(greatest(p_limit, 1), 50)
      for update of d skip locked
    ), taken as (
      update mitiendaw.webhook_deliveries d
      set status = 'enviando', claimed_at = now(), attempts = d.attempts + 1
      from due where d.id = due.id
      returning d.id, d.endpoint_id, d.event_type, d.payload
    )
    select t.id, w.url, s.secret, t.event_type, t.payload
    from taken t
    join mitiendaw.webhook_endpoints w on w.id = t.endpoint_id
    join mitiendaw_private.webhook_secrets s on s.endpoint_id = t.endpoint_id;
end;
$$;

create function mitiendaw_private.finish_webhook_delivery(
  p_secret text, p_id uuid, p_ok boolean, p_response_status int, p_error text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform mitiendaw_private.check_worker(p_secret);
  update mitiendaw.webhook_deliveries d
  set response_status = p_response_status,
      last_error = case when p_ok then null else left(p_error, 200) end,
      delivered_at = case when p_ok then now() end,
      status = case when p_ok then 'entregado'::mitiendaw.webhook_delivery_status
                    when d.attempts >= 6 then 'fallido'::mitiendaw.webhook_delivery_status
                    else 'pendiente'::mitiendaw.webhook_delivery_status end,
      -- Esperas: 1 min, 5 min, 30 min, 2 h y 12 h.
      next_attempt_at = now() + (array['1 minute', '5 minutes', '30 minutes', '2 hours', '12 hours'])
                                 [least(d.attempts, 5)]::interval
  where d.id = p_id and d.status = 'enviando';
end;
$$;

-- ===== API por tienda =====
-- Valida clave, permiso y límite (120 por minuto). Los códigos MT4xx los traduce la app a HTTP.
create function mitiendaw_private.api_store(p_key text, p_scope text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  k mitiendaw.api_keys%rowtype;
begin
  select * into k from mitiendaw.api_keys
  where key_hash = encode(sha256(convert_to(coalesce(p_key, ''), 'UTF8')), 'hex') for update;
  if not found then raise exception 'Clave no válida' using errcode = 'MT401'; end if;
  if not p_scope = any (k.scopes) then
    raise exception 'La clave no tiene el permiso %', p_scope using errcode = 'MT403';
  end if;
  if exists (select 1 from mitiendaw.stores where id = k.store_id and status = 'suspendida') then
    raise exception 'La tienda está suspendida' using errcode = 'MT403';
  end if;
  if k.window_start < now() - interval '1 minute' then
    k.window_start := now();
    k.window_count := 0;
  end if;
  if k.window_count >= 120 then
    raise exception 'Límite de 120 peticiones por minuto' using errcode = 'MT429';
  end if;
  update mitiendaw.api_keys
  set window_start = k.window_start, window_count = k.window_count + 1, last_used_at = now()
  where id = k.id;
  return k.store_id;
end;
$$;

create function mitiendaw_private.api_list_orders(p_key text, p_status mitiendaw.order_status, p_before timestamptz, p_limit int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_store uuid := mitiendaw_private.api_store(p_key, 'pedidos:leer');
begin
  return coalesce((
    select jsonb_agg(mitiendaw_private.order_json(o.id) order by o.created_at desc)
    from (select id, created_at from mitiendaw.orders
          where store_id = v_store and (p_status is null or status = p_status)
            and (p_before is null or created_at < p_before)
          order by created_at desc limit least(greatest(p_limit, 1), 100)) o), '[]'::jsonb);
end;
$$;

create function mitiendaw_private.api_set_order_status(p_key text, p_reference text, p_status mitiendaw.order_status)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_store uuid := mitiendaw_private.api_store(p_key, 'pedidos:escribir');
  v_order uuid;
begin
  select id into v_order from mitiendaw.orders where store_id = v_store and reference = upper(p_reference);
  if v_order is null then raise exception 'Pedido no encontrado' using errcode = 'P0002'; end if;
  perform mitiendaw_private.apply_order_status(v_order, p_status);
  return mitiendaw_private.order_json(v_order);
end;
$$;

create function mitiendaw_private.product_json(p mitiendaw.products)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'nombre', p.name, 'descripcion', p.description,
    'precio', p.price, 'precio_oferta', p.sale_price, 'stock', p.stock, 'unico', p.is_unique,
    'estado', p.status, 'actualizado_en', p.updated_at);
$$;

create function mitiendaw_private.api_list_products(p_key text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_store uuid := mitiendaw_private.api_store(p_key, 'productos:leer');
begin
  return coalesce((select jsonb_agg(mitiendaw_private.product_json(p) order by p.sort_order, p.created_at desc)
                   from mitiendaw.products p where p.store_id = v_store), '[]'::jsonb);
end;
$$;

-- p_patch: solo cambia las llaves presentes (precio, precio_oferta, stock, estado).
create function mitiendaw_private.api_update_product(p_key text, p_product_id uuid, p_patch jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_store uuid := mitiendaw_private.api_store(p_key, 'productos:escribir');
  p mitiendaw.products;
begin
  update mitiendaw.products x
  set price = case when p_patch ? 'precio' then (p_patch->>'precio')::numeric else x.price end,
      sale_price = case when p_patch ? 'precio_oferta' then (p_patch->>'precio_oferta')::numeric else x.sale_price end,
      stock = case when p_patch ? 'stock' then (p_patch->>'stock')::int else x.stock end,
      status = case when p_patch ? 'estado' then (p_patch->>'estado')::mitiendaw.product_status else x.status end
  where x.id = p_product_id and x.store_id = v_store
  returning x.* into p;
  if p.id is null then raise exception 'Producto no encontrado' using errcode = 'P0002'; end if;
  return mitiendaw_private.product_json(p);
end;
$$;

-- ===== Entradas públicas (invoker) =====
create function mitiendaw.create_webhook(p_url text, p_events text[])
returns jsonb language sql security invoker set search_path = '' as $$
  select mitiendaw_private.create_webhook(p_url, p_events); $$;
create function mitiendaw.test_webhook(p_endpoint_id uuid)
returns void language sql security invoker set search_path = '' as $$
  select mitiendaw_private.test_webhook(p_endpoint_id); $$;
create function mitiendaw.retry_webhook_delivery(p_delivery_id uuid)
returns void language sql security invoker set search_path = '' as $$
  select mitiendaw_private.retry_webhook_delivery(p_delivery_id); $$;
create function mitiendaw.create_api_key(p_name text, p_scopes text[])
returns text language sql security invoker set search_path = '' as $$
  select mitiendaw_private.create_api_key(p_name, p_scopes); $$;
create function mitiendaw.claim_webhook_deliveries(p_secret text, p_limit int default 20)
returns table (id uuid, url text, secret text, event_type text, payload jsonb)
language sql security invoker set search_path = '' as $$
  select * from mitiendaw_private.claim_webhook_deliveries(p_secret, p_limit); $$;
create function mitiendaw.finish_webhook_delivery(
  p_secret text, p_id uuid, p_ok boolean, p_response_status int default null, p_error text default null)
returns void language sql security invoker set search_path = '' as $$
  select mitiendaw_private.finish_webhook_delivery(p_secret, p_id, p_ok, p_response_status, p_error); $$;
create function mitiendaw.api_list_orders(
  p_key text, p_status mitiendaw.order_status default null, p_before timestamptz default null, p_limit int default 50)
returns jsonb language sql security invoker set search_path = '' as $$
  select mitiendaw_private.api_list_orders(p_key, p_status, p_before, p_limit); $$;
create function mitiendaw.api_set_order_status(p_key text, p_reference text, p_status mitiendaw.order_status)
returns jsonb language sql security invoker set search_path = '' as $$
  select mitiendaw_private.api_set_order_status(p_key, p_reference, p_status); $$;
create function mitiendaw.api_list_products(p_key text)
returns jsonb language sql security invoker set search_path = '' as $$
  select mitiendaw_private.api_list_products(p_key); $$;
create function mitiendaw.api_update_product(p_key text, p_product_id uuid, p_patch jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select mitiendaw_private.api_update_product(p_key, p_product_id, p_patch); $$;

revoke execute on function
  mitiendaw_private.event_payload(uuid, text, jsonb), mitiendaw_private.enqueue_event(uuid, text, jsonb), mitiendaw_private.product_events(),
  mitiendaw_private.my_store(), mitiendaw_private.check_worker(text), mitiendaw_private.api_store(text, text), mitiendaw_private.product_json(mitiendaw.products),
  mitiendaw_private.create_webhook(text, text[]), mitiendaw_private.test_webhook(uuid), mitiendaw_private.retry_webhook_delivery(uuid),
  mitiendaw_private.create_api_key(text, text[]), mitiendaw_private.claim_webhook_deliveries(text, int),
  mitiendaw_private.finish_webhook_delivery(text, uuid, boolean, int, text),
  mitiendaw_private.api_list_orders(text, mitiendaw.order_status, timestamptz, int),
  mitiendaw_private.api_set_order_status(text, text, mitiendaw.order_status),
  mitiendaw_private.api_list_products(text), mitiendaw_private.api_update_product(text, uuid, jsonb),
  mitiendaw.create_webhook(text, text[]), mitiendaw.test_webhook(uuid), mitiendaw.retry_webhook_delivery(uuid),
  mitiendaw.create_api_key(text, text[]), mitiendaw.claim_webhook_deliveries(text, int),
  mitiendaw.finish_webhook_delivery(text, uuid, boolean, int, text),
  mitiendaw.api_list_orders(text, mitiendaw.order_status, timestamptz, int),
  mitiendaw.api_set_order_status(text, text, mitiendaw.order_status),
  mitiendaw.api_list_products(text), mitiendaw.api_update_product(text, uuid, jsonb)
from public, anon, authenticated;

grant execute on function
  mitiendaw_private.create_webhook(text, text[]), mitiendaw_private.test_webhook(uuid), mitiendaw_private.retry_webhook_delivery(uuid),
  mitiendaw_private.create_api_key(text, text[]),
  mitiendaw.create_webhook(text, text[]), mitiendaw.test_webhook(uuid), mitiendaw.retry_webhook_delivery(uuid),
  mitiendaw.create_api_key(text, text[])
to authenticated;

-- Las llama el servidor de la app con la clave pública: exigen CRON_SECRET o una clave de API.
grant execute on function
  mitiendaw_private.claim_webhook_deliveries(text, int), mitiendaw_private.finish_webhook_delivery(text, uuid, boolean, int, text),
  mitiendaw_private.api_list_orders(text, mitiendaw.order_status, timestamptz, int),
  mitiendaw_private.api_set_order_status(text, text, mitiendaw.order_status),
  mitiendaw_private.api_list_products(text), mitiendaw_private.api_update_product(text, uuid, jsonb),
  mitiendaw.claim_webhook_deliveries(text, int), mitiendaw.finish_webhook_delivery(text, uuid, boolean, int, text),
  mitiendaw.api_list_orders(text, mitiendaw.order_status, timestamptz, int),
  mitiendaw.api_set_order_status(text, text, mitiendaw.order_status),
  mitiendaw.api_list_products(text), mitiendaw.api_update_product(text, uuid, jsonb)
to anon, authenticated;

commit;

notify pgrst, 'reload schema';
