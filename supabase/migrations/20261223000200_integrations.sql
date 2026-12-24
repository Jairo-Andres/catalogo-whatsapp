-- =============================================================================
-- MiTiendaW · Webhooks salientes y API por tienda
--   * Bandeja de salida: el evento se guarda en la MISMA transacción que el cambio,
--     así no se pierde aunque el envío falle. La app los envía y reintenta.
--   * La app no usa service_role: el proceso de envío se identifica con un secreto
--     (CRON_SECRET) y aquí solo se guarda su SHA-256.
--   * El secreto de firma vive en private: ni su dueño lo vuelve a leer por la API.
-- =============================================================================

create type public.webhook_delivery_status as enum ('pendiente', 'enviando', 'entregado', 'fallido');

create table public.webhook_endpoints (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  url text not null check (url ~ '^https://[^\s]+$' and length(url) <= 500),
  events text[] not null check (
    cardinality(events) between 1 and 8 and
    events <@ array['pedido.creado', 'pedido.confirmado', 'pedido.pagado', 'pedido.enviado',
                    'pedido.entregado', 'pedido.cancelado', 'producto.agotado', 'stock.bajo']::text[]),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index webhook_endpoints_store_idx on public.webhook_endpoints (store_id);

create table private.webhook_secrets (
  endpoint_id uuid primary key references public.webhook_endpoints(id) on delete cascade,
  secret text not null
);

create table public.webhook_deliveries (
  id uuid primary key default gen_random_uuid(),
  endpoint_id uuid not null references public.webhook_endpoints(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  event_type text not null,
  payload jsonb not null,
  status public.webhook_delivery_status not null default 'pendiente',
  attempts int not null default 0,
  next_attempt_at timestamptz not null default now(),
  claimed_at timestamptz,
  response_status int,
  last_error text,
  created_at timestamptz not null default now(),
  delivered_at timestamptz
);
create index webhook_deliveries_endpoint_idx on public.webhook_deliveries (endpoint_id);
create index webhook_deliveries_store_idx on public.webhook_deliveries (store_id, created_at desc);
create index webhook_deliveries_queue_idx on public.webhook_deliveries (next_attempt_at)
  where status in ('pendiente', 'enviando');

create table public.api_keys (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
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
create index api_keys_store_idx on public.api_keys (store_id);

-- Una sola fila: hash del CRON_SECRET de la app.
create table private.worker_config (
  id boolean primary key default true check (id),
  secret_hash text not null
);

-- ===== Privilegios y RLS (solo el dueño; el admin no ve integraciones ajenas) =====
alter table public.webhook_endpoints enable row level security;
alter table public.webhook_deliveries enable row level security;
alter table public.api_keys enable row level security;
alter table private.webhook_secrets enable row level security;
alter table private.worker_config enable row level security;
revoke all on public.webhook_endpoints, public.webhook_deliveries, public.api_keys,
  private.webhook_secrets, private.worker_config from public, anon, authenticated;
grant select, delete on public.webhook_endpoints to authenticated;
grant update (active) on public.webhook_endpoints to authenticated;
grant select on public.webhook_deliveries to authenticated;
grant select (id, store_id, name, prefix, scopes, created_at, last_used_at) on public.api_keys to authenticated;
grant delete on public.api_keys to authenticated;

create policy "webhook: leer los míos" on public.webhook_endpoints
  for select to authenticated using (private.is_store_owner(store_id));
create policy "webhook: pausar los míos" on public.webhook_endpoints
  for update to authenticated
  using (private.is_store_owner(store_id)) with check (private.is_store_owner(store_id));
create policy "webhook: borrar los míos" on public.webhook_endpoints
  for delete to authenticated using (private.is_store_owner(store_id));
create policy "envío: leer los míos" on public.webhook_deliveries
  for select to authenticated using (private.is_store_owner(store_id));
create policy "clave: leer las mías" on public.api_keys
  for select to authenticated using (private.is_store_owner(store_id));
create policy "clave: borrar las mías" on public.api_keys
  for delete to authenticated using (private.is_store_owner(store_id));

-- ===== Encolar eventos =====
create function private.event_payload(p_store_id uuid, p_type text, p_data jsonb)
returns jsonb language sql security definer stable set search_path = '' as $$
  select jsonb_build_object(
    'id', gen_random_uuid(), 'tipo', p_type, 'creado_en', now(),
    'tienda', jsonb_build_object('id', s.id, 'slug', s.slug, 'nombre', s.name),
    'datos', p_data)
  from public.stores s where s.id = p_store_id;
$$;

create or replace function private.enqueue_event(p_store_id uuid, p_type text, p_data jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_payload jsonb := private.event_payload(p_store_id, p_type, p_data);
begin
  insert into public.webhook_deliveries (endpoint_id, store_id, event_type, payload)
  select w.id, w.store_id, p_type, v_payload
  from public.webhook_endpoints w
  where w.store_id = p_store_id and w.active and p_type = any (w.events);
end;
$$;

create function private.product_events()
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
  perform private.enqueue_event(new.store_id, v_type, jsonb_build_object(
    'producto_id', new.id, 'nombre', new.name, 'stock', new.stock, 'estado', new.status));
  return null;
end;
$$;
create trigger products_events_trg after update of stock, status on public.products
for each row execute function private.product_events();

-- ===== Gestión desde el panel =====
create function private.my_store()
returns uuid language plpgsql security definer stable set search_path = '' as $$
declare
  v uuid;
begin
  select id into v from public.stores where owner_id = (select auth.uid());
  if v is null then raise exception 'No autorizado' using errcode = '42501'; end if;
  return v;
end;
$$;

create function private.create_webhook(p_url text, p_events text[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_store uuid := private.my_store();
  v_id uuid;
  v_secret text := 'whsec_' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  perform 1 from public.stores where id = v_store for update;  -- el tope no se salta con dos pestañas
  if (select count(*) from public.webhook_endpoints where store_id = v_store) >= 3 then
    raise exception 'Máximo 3 webhooks por tienda' using errcode = '22023';
  end if;
  insert into public.webhook_endpoints (store_id, url, events) values (v_store, p_url, p_events)
  returning id into v_id;
  insert into private.webhook_secrets (endpoint_id, secret) values (v_id, v_secret);
  return jsonb_build_object('id', v_id, 'secret', v_secret);
end;
$$;

create function private.test_webhook(p_endpoint_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_store uuid := private.my_store();
begin
  if not exists (select 1 from public.webhook_endpoints where id = p_endpoint_id and store_id = v_store) then
    raise exception 'Webhook no encontrado' using errcode = 'P0002';
  end if;
  if (select count(*) from public.webhook_deliveries
      where endpoint_id = p_endpoint_id and event_type = 'prueba'
        and created_at > now() - interval '10 minutes') >= 5 then
    raise exception 'Espera unos minutos antes de enviar otra prueba' using errcode = '54000';
  end if;
  insert into public.webhook_deliveries (endpoint_id, store_id, event_type, payload)
  values (p_endpoint_id, v_store, 'prueba',
          private.event_payload(v_store, 'prueba', jsonb_build_object('mensaje', 'Tu webhook funciona')));
end;
$$;

create function private.retry_webhook_delivery(p_delivery_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.webhook_deliveries
  set status = 'pendiente', attempts = 0, next_attempt_at = now(), last_error = null
  where id = p_delivery_id and store_id = private.my_store() and status = 'fallido'
    and (claimed_at is null or claimed_at < now() - interval '30 seconds');
  if not found then
    raise exception 'Solo se reenvían envíos fallidos (espera 30 segundos entre intentos)' using errcode = '22023';
  end if;
end;
$$;

create function private.create_api_key(p_name text, p_scopes text[])
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_store uuid := private.my_store();
  v_key text := 'mtw_' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  perform 1 from public.stores where id = v_store for update;
  if (select count(*) from public.api_keys where store_id = v_store) >= 3 then
    raise exception 'Máximo 3 claves por tienda' using errcode = '22023';
  end if;
  insert into public.api_keys (store_id, name, prefix, key_hash, scopes)
  values (v_store, p_name, left(v_key, 10), encode(sha256(convert_to(v_key, 'UTF8')), 'hex'), p_scopes);
  return v_key;
end;
$$;

-- ===== Proceso de envío =====
create function private.check_worker(p_secret text)
returns void language plpgsql security definer stable set search_path = '' as $$
begin
  if p_secret is null or length(p_secret) < 32 or not exists (
    select 1 from private.worker_config
    where secret_hash = encode(sha256(convert_to(p_secret, 'UTF8')), 'hex')) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
end;
$$;

create function private.claim_webhook_deliveries(p_secret text, p_limit int)
returns table (id uuid, url text, secret text, event_type text, payload jsonb)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_worker(p_secret);
  delete from public.webhook_deliveries d where d.created_at < now() - interval '30 days';
  return query
    with due as (
      select d.id from public.webhook_deliveries d
      join public.webhook_endpoints w on w.id = d.endpoint_id
      where (w.active or d.event_type = 'prueba')
        and ((d.status = 'pendiente' and d.next_attempt_at <= now())
          or (d.status = 'enviando' and d.claimed_at < now() - interval '5 minutes'))
      order by d.next_attempt_at
      limit least(greatest(p_limit, 1), 50)
      for update of d skip locked
    ), taken as (
      update public.webhook_deliveries d
      set status = 'enviando', claimed_at = now(), attempts = d.attempts + 1
      from due where d.id = due.id
      returning d.id, d.endpoint_id, d.event_type, d.payload
    )
    select t.id, w.url, s.secret, t.event_type, t.payload
    from taken t
    join public.webhook_endpoints w on w.id = t.endpoint_id
    join private.webhook_secrets s on s.endpoint_id = t.endpoint_id;
end;
$$;

create function private.finish_webhook_delivery(
  p_secret text, p_id uuid, p_ok boolean, p_response_status int, p_error text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_worker(p_secret);
  update public.webhook_deliveries d
  set response_status = p_response_status,
      last_error = case when p_ok then null else left(p_error, 200) end,
      delivered_at = case when p_ok then now() end,
      status = case when p_ok then 'entregado'::public.webhook_delivery_status
                    when d.attempts >= 6 then 'fallido'::public.webhook_delivery_status
                    else 'pendiente'::public.webhook_delivery_status end,
      -- Esperas: 1 min, 5 min, 30 min, 2 h y 12 h.
      next_attempt_at = now() + (array['1 minute', '5 minutes', '30 minutes', '2 hours', '12 hours'])
                                 [least(d.attempts, 5)]::interval
  where d.id = p_id and d.status = 'enviando';
end;
$$;

-- ===== API por tienda =====
-- Valida clave, permiso y límite (120 por minuto). Los códigos MT4xx los traduce la app a HTTP.
create function private.api_store(p_key text, p_scope text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  k public.api_keys%rowtype;
begin
  select * into k from public.api_keys
  where key_hash = encode(sha256(convert_to(coalesce(p_key, ''), 'UTF8')), 'hex') for update;
  if not found then raise exception 'Clave no válida' using errcode = 'MT401'; end if;
  if not p_scope = any (k.scopes) then
    raise exception 'La clave no tiene el permiso %', p_scope using errcode = 'MT403';
  end if;
  if exists (select 1 from public.stores where id = k.store_id and status = 'suspendida') then
    raise exception 'La tienda está suspendida' using errcode = 'MT403';
  end if;
  if k.window_start < now() - interval '1 minute' then
    k.window_start := now();
    k.window_count := 0;
  end if;
  if k.window_count >= 120 then
    raise exception 'Límite de 120 peticiones por minuto' using errcode = 'MT429';
  end if;
  update public.api_keys
  set window_start = k.window_start, window_count = k.window_count + 1, last_used_at = now()
  where id = k.id;
  return k.store_id;
end;
$$;

create function private.api_list_orders(p_key text, p_status public.order_status, p_before timestamptz, p_limit int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_store uuid := private.api_store(p_key, 'pedidos:leer');
begin
  return coalesce((
    select jsonb_agg(private.order_json(o.id) order by o.created_at desc)
    from (select id, created_at from public.orders
          where store_id = v_store and (p_status is null or status = p_status)
            and (p_before is null or created_at < p_before)
          order by created_at desc limit least(greatest(p_limit, 1), 100)) o), '[]'::jsonb);
end;
$$;

create function private.api_set_order_status(p_key text, p_reference text, p_status public.order_status)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_store uuid := private.api_store(p_key, 'pedidos:escribir');
  v_order uuid;
begin
  select id into v_order from public.orders where store_id = v_store and reference = upper(p_reference);
  if v_order is null then raise exception 'Pedido no encontrado' using errcode = 'P0002'; end if;
  perform private.apply_order_status(v_order, p_status);
  return private.order_json(v_order);
end;
$$;

create function private.product_json(p public.products)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'nombre', p.name, 'descripcion', p.description,
    'precio', p.price, 'precio_oferta', p.sale_price, 'stock', p.stock, 'unico', p.is_unique,
    'estado', p.status, 'actualizado_en', p.updated_at);
$$;

create function private.api_list_products(p_key text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_store uuid := private.api_store(p_key, 'productos:leer');
begin
  return coalesce((select jsonb_agg(private.product_json(p) order by p.sort_order, p.created_at desc)
                   from public.products p where p.store_id = v_store), '[]'::jsonb);
end;
$$;

-- p_patch: solo cambia las llaves presentes (precio, precio_oferta, stock, estado).
create function private.api_update_product(p_key text, p_product_id uuid, p_patch jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_store uuid := private.api_store(p_key, 'productos:escribir');
  p public.products;
begin
  update public.products x
  set price = case when p_patch ? 'precio' then (p_patch->>'precio')::numeric else x.price end,
      sale_price = case when p_patch ? 'precio_oferta' then (p_patch->>'precio_oferta')::numeric else x.sale_price end,
      stock = case when p_patch ? 'stock' then (p_patch->>'stock')::int else x.stock end,
      status = case when p_patch ? 'estado' then (p_patch->>'estado')::public.product_status else x.status end
  where x.id = p_product_id and x.store_id = v_store
  returning x.* into p;
  if p.id is null then raise exception 'Producto no encontrado' using errcode = 'P0002'; end if;
  return private.product_json(p);
end;
$$;

-- ===== Entradas públicas (invoker) =====
create function public.create_webhook(p_url text, p_events text[])
returns jsonb language sql security invoker set search_path = '' as $$
  select private.create_webhook(p_url, p_events); $$;
create function public.test_webhook(p_endpoint_id uuid)
returns void language sql security invoker set search_path = '' as $$
  select private.test_webhook(p_endpoint_id); $$;
create function public.retry_webhook_delivery(p_delivery_id uuid)
returns void language sql security invoker set search_path = '' as $$
  select private.retry_webhook_delivery(p_delivery_id); $$;
create function public.create_api_key(p_name text, p_scopes text[])
returns text language sql security invoker set search_path = '' as $$
  select private.create_api_key(p_name, p_scopes); $$;
create function public.claim_webhook_deliveries(p_secret text, p_limit int default 20)
returns table (id uuid, url text, secret text, event_type text, payload jsonb)
language sql security invoker set search_path = '' as $$
  select * from private.claim_webhook_deliveries(p_secret, p_limit); $$;
create function public.finish_webhook_delivery(
  p_secret text, p_id uuid, p_ok boolean, p_response_status int default null, p_error text default null)
returns void language sql security invoker set search_path = '' as $$
  select private.finish_webhook_delivery(p_secret, p_id, p_ok, p_response_status, p_error); $$;
create function public.api_list_orders(
  p_key text, p_status public.order_status default null, p_before timestamptz default null, p_limit int default 50)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.api_list_orders(p_key, p_status, p_before, p_limit); $$;
create function public.api_set_order_status(p_key text, p_reference text, p_status public.order_status)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.api_set_order_status(p_key, p_reference, p_status); $$;
create function public.api_list_products(p_key text)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.api_list_products(p_key); $$;
create function public.api_update_product(p_key text, p_product_id uuid, p_patch jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.api_update_product(p_key, p_product_id, p_patch); $$;

revoke execute on function
  private.event_payload(uuid, text, jsonb), private.enqueue_event(uuid, text, jsonb), private.product_events(),
  private.my_store(), private.check_worker(text), private.api_store(text, text), private.product_json(public.products),
  private.create_webhook(text, text[]), private.test_webhook(uuid), private.retry_webhook_delivery(uuid),
  private.create_api_key(text, text[]), private.claim_webhook_deliveries(text, int),
  private.finish_webhook_delivery(text, uuid, boolean, int, text),
  private.api_list_orders(text, public.order_status, timestamptz, int),
  private.api_set_order_status(text, text, public.order_status),
  private.api_list_products(text), private.api_update_product(text, uuid, jsonb),
  public.create_webhook(text, text[]), public.test_webhook(uuid), public.retry_webhook_delivery(uuid),
  public.create_api_key(text, text[]), public.claim_webhook_deliveries(text, int),
  public.finish_webhook_delivery(text, uuid, boolean, int, text),
  public.api_list_orders(text, public.order_status, timestamptz, int),
  public.api_set_order_status(text, text, public.order_status),
  public.api_list_products(text), public.api_update_product(text, uuid, jsonb)
from public, anon, authenticated;

grant execute on function
  private.create_webhook(text, text[]), private.test_webhook(uuid), private.retry_webhook_delivery(uuid),
  private.create_api_key(text, text[]),
  public.create_webhook(text, text[]), public.test_webhook(uuid), public.retry_webhook_delivery(uuid),
  public.create_api_key(text, text[])
to authenticated;

-- Las llama el servidor de la app con la clave pública: exigen CRON_SECRET o una clave de API.
grant execute on function
  private.claim_webhook_deliveries(text, int), private.finish_webhook_delivery(text, uuid, boolean, int, text),
  private.api_list_orders(text, public.order_status, timestamptz, int),
  private.api_set_order_status(text, text, public.order_status),
  private.api_list_products(text), private.api_update_product(text, uuid, jsonb),
  public.claim_webhook_deliveries(text, int), public.finish_webhook_delivery(text, uuid, boolean, int, text),
  public.api_list_orders(text, public.order_status, timestamptz, int),
  public.api_set_order_status(text, text, public.order_status),
  public.api_list_products(text), public.api_update_product(text, uuid, jsonb)
to anon, authenticated;
