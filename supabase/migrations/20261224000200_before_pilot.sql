-- =============================================================================
-- MiTiendaW · Antes del piloto
--   * Domicilio con valor por zona, sumado al total del pedido.
--   * Aviso de pedido nuevo por correo al vendedor (bandeja de salida, igual que los webhooks).
--   * Cupones de porcentaje, categorías de producto y horario de atención.
--   * Visitas y pedidos por origen (Instagram, QR…).
--   * Alertas de fallos para quien administra el sitio, sin repetir la misma cada minuto.
-- Compatible con la app anterior: aplica este SQL ANTES de desplegar.
-- =============================================================================

-- ===== Zonas de domicilio: [{"name": "Chapinero", "price": 5000}] =====
create function private.valid_delivery_zones(z jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select case
    when z is null or jsonb_typeof(z) <> 'array' then false
    when jsonb_array_length(z) > 20 then false
    else (select count(*) = count(distinct lower(e->>'name'))
               and coalesce(bool_and(coalesce(
                 jsonb_typeof(e->'name') = 'string'
                 and length(e->>'name') between 2 and 40 and e->>'name' = btrim(e->>'name')
                 and case when jsonb_typeof(e->'price') = 'number'
                          then (e->>'price')::numeric between 0 and 999999 and (e->>'price')::numeric % 1 = 0
                          else false end, false)), true)
          from jsonb_array_elements(z) e)
  end;
$$;
revoke execute on function private.valid_delivery_zones(jsonb) from public, anon, authenticated;
grant execute on function private.valid_delivery_zones(jsonb) to authenticated;  -- la usa el check al guardar

alter table public.stores
  add column delivery_zones jsonb not null default '[]'
    constraint stores_delivery_zones_check check (private.valid_delivery_zones(delivery_zones)),
  add column notify_orders boolean not null default true;

alter table public.orders
  add column delivery_zone text check (length(delivery_zone) <= 40),
  add column delivery_fee numeric(12,0) not null default 0 check (delivery_fee >= 0);

-- ===== Horario: {"1": ["08:00", "18:00"], …}, 1 = lunes. Día sin clave = cerrado =====
-- Si la hora de cierre es menor que la de apertura, cierra al día siguiente.
create function private.valid_schedule(s jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select case
    when s is null then true
    when jsonb_typeof(s) <> 'object' then false
    else (select coalesce(bool_and(coalesce(
            d.key ~ '^[1-7]$'
            and case when jsonb_typeof(d.value) = 'array'
                     then jsonb_array_length(d.value) = 2
                          and d.value->>0 ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
                          and d.value->>1 ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
                          and d.value->>0 <> d.value->>1
                     else false end, false)), true)
          from jsonb_each(s) d)
  end;
$$;
revoke execute on function private.valid_schedule(jsonb) from public, anon, authenticated;
grant execute on function private.valid_schedule(jsonb) to authenticated;
alter table public.stores add constraint stores_schedule_check check (private.valid_schedule(schedule));

-- ===== Cupones de porcentaje =====
-- El público no lee la tabla: solo puede preguntar por un código que ya conoce.
create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  code text not null check (code ~ '^[A-Z0-9]{3,20}$'),
  percent int not null check (percent between 1 and 90),
  min_total numeric(12,0) not null default 0 check (min_total >= 0),
  expires_on date,                               -- último día válido, hora de Colombia
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (store_id, code)
);
alter table public.coupons enable row level security;
revoke all on public.coupons from anon, authenticated;
grant select, insert, update, delete on public.coupons to authenticated;
create policy "cupón: leer los de mi tienda o admin" on public.coupons
  for select to authenticated using (private.owns_store(store_id));
create policy "cupón: crear en mi tienda" on public.coupons
  for insert to authenticated with check (private.is_store_owner(store_id));
create policy "cupón: editar en mi tienda" on public.coupons
  for update to authenticated
  using (private.is_store_owner(store_id)) with check (private.is_store_owner(store_id));
create policy "cupón: borrar en mi tienda" on public.coupons
  for delete to authenticated using (private.is_store_owner(store_id));

alter table public.orders
  add column coupon_code text check (length(coupon_code) <= 20),
  add column discount numeric(14,0) not null default 0 check (discount >= 0);

-- Cupones que sirven hoy.
create function private.live_coupons(p_store_id uuid)
returns setof public.coupons language sql security definer stable set search_path = '' as $$
  select c.* from public.coupons c
  join public.stores s on s.id = c.store_id and s.status = 'activa'
  where c.store_id = p_store_id and c.active
    and (c.expires_on is null or c.expires_on >= (now() at time zone 'America/Bogota')::date);
$$;
create function private.check_coupon(p_store_id uuid, p_code text)
returns jsonb language sql security definer stable set search_path = '' as $$
  select jsonb_build_object('codigo', c.code, 'porcentaje', c.percent, 'minimo', c.min_total)
  from private.live_coupons(p_store_id) c where c.code = upper(btrim(p_code));
$$;
create function private.has_coupons(p_store_id uuid)
returns boolean language sql security definer stable set search_path = '' as $$
  select exists (select 1 from private.live_coupons(p_store_id));
$$;
create function public.check_coupon(p_store_id uuid, p_code text)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.check_coupon(p_store_id, p_code); $$;
-- Columna calculada: la tienda pública pregunta "has_coupons" junto con sus datos.
create function public.has_coupons(s public.stores)
returns boolean language sql stable security invoker set search_path = '' as $$
  select private.has_coupons(s.id); $$;

-- ===== Categorías de producto (la tabla existía sin uso) =====
create unique index product_categories_name_idx on public.product_categories (store_id, lower(name));
alter table public.product_categories add constraint product_categories_id_store_key unique (id, store_id);
-- La categoría debe ser de la misma tienda que el producto.
alter table public.products
  drop constraint if exists products_category_id_fkey,
  add constraint products_category_store_fkey foreign key (category_id, store_id)
    references public.product_categories (id, store_id) on delete set null (category_id);

-- Recibe [{"id": producto, "category": "Bebidas"}]. Crea la categoría si falta y borra las que
-- quedan sin productos, así no hay que administrarlas aparte.
create function private.set_product_categories(p_items jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_store uuid := private.my_store();
  x record;
  v_category uuid;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 60 then
    raise exception 'Indica entre 1 y 60 productos' using errcode = '22023';
  end if;
  perform 1 from public.stores where id = v_store for update;
  for x in select (e->>'id')::uuid as id, btrim(coalesce(e->>'category', '')) as name
           from jsonb_array_elements(p_items) e loop
    v_category := null;
    if x.name <> '' then
      if length(x.name) > 40 then
        raise exception 'La categoría tiene máximo 40 letras' using errcode = '22023';
      end if;
      insert into public.product_categories (store_id, name) values (v_store, x.name)
      on conflict (store_id, lower(name)) do nothing;
      select id into v_category from public.product_categories
      where store_id = v_store and lower(name) = lower(x.name);
    end if;
    update public.products set category_id = v_category
    where id = x.id and store_id = v_store and category_id is distinct from v_category;
  end loop;
  delete from public.product_categories c
  where c.store_id = v_store and not exists (select 1 from public.products p where p.category_id = c.id);
end;
$$;
create function public.set_product_categories(p_items jsonb)
returns void language sql security invoker set search_path = '' as $$
  select private.set_product_categories(p_items); $$;

-- ===== De dónde llegan las visitas y los pedidos (la RLS limita a la tienda propia) =====
create function public.stats_by_source(p_store_id uuid, p_days int default 30)
returns table (source text, visitors bigint, orders bigint)
language sql stable security invoker set search_path = '' as $$
  with since as (select now() - make_interval(days => least(greatest(p_days, 1), 90)) as at),
  v as (select e.source, count(distinct e.visitor_id) as n from public.events e, since
        where e.store_id = p_store_id and e.type = 'visita_tienda' and e.created_at >= since.at group by 1),
  o as (select r.source, count(*) as n from public.orders r, since
        where r.store_id = p_store_id and r.status <> 'cancelado' and r.created_at >= since.at group by 1)
  select coalesce(v.source, o.source), coalesce(v.n, 0), coalesce(o.n, 0)
  from v full join o on o.source = v.source
  order by 2 desc, 3 desc, 1;
$$;

revoke execute on function
  private.live_coupons(uuid), private.check_coupon(uuid, text), private.has_coupons(uuid),
  private.set_product_categories(jsonb),
  public.check_coupon(uuid, text), public.has_coupons(public.stores),
  public.set_product_categories(jsonb), public.stats_by_source(uuid, int)
from public, anon, authenticated;
grant execute on function private.check_coupon(uuid, text), private.has_coupons(uuid),
  public.check_coupon(uuid, text), public.has_coupons(public.stores) to anon, authenticated;
grant execute on function private.set_product_categories(jsonb), public.set_product_categories(jsonb),
  public.stats_by_source(uuid, int) to authenticated;

-- ===== Correos de pedido nuevo =====
create table private.order_emails (
  order_id uuid primary key references public.orders(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  attempts int not null default 0,
  claimed_at timestamptz,
  sent_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);
create index order_emails_store_idx on private.order_emails (store_id, created_at);
create index order_emails_queue_idx on private.order_emails (created_at) where sent_at is null;

-- ===== Alertas ya enviadas =====
create table private.alerts (
  key text primary key check (length(key) between 1 and 120),
  last_sent_at timestamptz not null default now()
);

alter table private.order_emails enable row level security;
alter table private.alerts enable row level security;
revoke all on private.order_emails, private.alerts from public, anon, authenticated;

-- ===== Pedidos: zona, cupón y aviso =====
-- precio_unitario ya trae el cupón aplicado: el total es la suma de productos más el domicilio.
create or replace function private.order_json(p_order_id uuid)
returns jsonb language sql security definer stable set search_path = '' as $$
  select jsonb_build_object(
    'referencia', o.reference, 'estado', o.status, 'entrega', o.delivery,
    'zona_entrega', o.delivery_zone, 'valor_domicilio', o.delivery_fee,
    'cupon', o.coupon_code, 'descuento', o.discount,
    'total', o.total, 'moneda', 'COP', 'origen', o.source,
    'creado_en', o.created_at, 'actualizado_en', o.updated_at,
    'productos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'producto_id', i.product_id, 'variante_id', i.variant_id, 'nombre', i.product_name,
        'cantidad', i.quantity, 'precio_unitario', i.unit_price) order by i.position)
      from public.order_items i where i.order_id = o.id), '[]'::jsonb))
  from public.orders o where o.id = p_order_id;
$$;

drop function public.create_order(uuid, text, jsonb, text, text, text);
drop function private.create_order(uuid, text, jsonb, text, text, text);

create function private.create_order(
  p_store_id uuid, p_reference text, p_items jsonb,
  p_delivery text, p_visitor_id text, p_source text, p_zone text, p_coupon text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_order uuid;
  v_n int;
  v_list numeric;
  v_total numeric;
  v_coupon jsonb;
  v_zones jsonb;
  v_notify boolean;
  v_fee numeric := 0;
begin
  select delivery_zones, notify_orders into v_zones, v_notify
  from public.stores where id = p_store_id and status = 'activa';
  if not found then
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

  -- El valor sale de la tienda, no del navegador. Sin zona: el vendedor lo acuerda por WhatsApp.
  if p_zone is not null then
    select (z->>'price')::numeric into v_fee from jsonb_array_elements(v_zones) z where z->>'name' = p_zone;
    if not found or p_delivery is distinct from 'domicilio' then
      raise exception 'Esa zona de entrega ya no está disponible' using errcode = '22023';
    end if;
  end if;

  if p_coupon is not null then
    v_coupon := private.check_coupon(p_store_id, p_coupon);
    if v_coupon is null then
      raise exception 'Ese cupón ya no es válido' using errcode = '22023';
    end if;
  end if;

  -- Repetir el envío (doble clic, reintento) no duplica el pedido.
  if exists (select 1 from public.orders where store_id = p_store_id and reference = p_reference) then
    return false;
  end if;

  -- Topes contra abuso. Si se alcanzan, el pedido igual llega por WhatsApp.
  if (select count(*) from public.orders
      where visitor_id = p_visitor_id and created_at > now() - interval '10 minutes') >= 10
     or (select count(*) from public.orders
         where store_id = p_store_id and created_at > now() - interval '10 minutes') >= 60 then
    raise exception 'Demasiados pedidos seguidos' using errcode = '54000';
  end if;

  insert into public.orders (store_id, reference, delivery, delivery_zone, delivery_fee, total, source, visitor_id)
  values (p_store_id, p_reference, p_delivery, p_zone, v_fee, 0,
          case when p_source in ('whatsapp', 'instagram', 'facebook', 'qr') then p_source else 'directo' end,
          p_visitor_id)
  on conflict (store_id, reference) do nothing
  returning id into v_order;
  if v_order is null then return false; end if;

  -- Nombre y precio salen de la base: los del navegador no son confiables.
  -- Se descarta la línea si la variante no es del producto, o si falta y el producto las tiene.
  insert into public.order_items (order_id, product_id, variant_id, product_name, quantity, unit_price, position)
  select v_order, p.id, v.id,
         p.name || case when v.id is null then ''
                        else ' (' || private.variant_label(v.size, v.color) || ')' end,
         x.quantity, coalesce(v.price, p.sale_price, p.price), x.ord
  from (
    select (e.value->>'product_id')::uuid as product_id,
           (e.value->>'variant_id')::uuid as variant_id,
           (e.value->>'quantity')::int as quantity, e.ordinality::int - 1 as ord
    from jsonb_array_elements(p_items) with ordinality e
  ) x
  join public.products p on p.id = x.product_id and p.store_id = p_store_id
  left join public.product_variants v on v.id = x.variant_id and v.product_id = p.id
  where case when x.variant_id is null
             then not exists (select 1 from public.product_variants y where y.product_id = p.id)
             else v.id is not null end;
  get diagnostics v_n = row_count;

  if v_n <> jsonb_array_length(p_items)
     or (select count(distinct (product_id, variant_id)) from public.order_items where order_id = v_order) <> v_n then
    raise exception 'Hay productos no válidos en el pedido' using errcode = '22023';
  end if;

  select sum(quantity * unit_price) into v_list from public.order_items where order_id = v_order;
  v_total := v_list;
  if v_coupon is not null then
    if v_list < (v_coupon->>'minimo')::numeric then
      raise exception 'El pedido no llega al mínimo del cupón' using errcode = '22023';
    end if;
    -- El descuento va en cada precio (mismo redondeo que lib/coupons.ts): así las ventas cuadran.
    update public.order_items
    set unit_price = round(unit_price * (100 - (v_coupon->>'porcentaje')::int) / 100)
    where order_id = v_order;
    select sum(quantity * unit_price) into v_total from public.order_items where order_id = v_order;
  end if;
  update public.orders
  set total = v_total + v_fee, discount = v_list - v_total, coupon_code = v_coupon->>'codigo'
  where id = v_order;
  perform private.enqueue_event(p_store_id, 'pedido.creado', private.order_json(v_order));
  -- Tope diario: los pedidos son anónimos y no deben servir para llenar un buzón.
  if v_notify and (select count(*) from private.order_emails e
                   where e.store_id = p_store_id and e.created_at > now() - interval '24 hours') < 30 then
    insert into private.order_emails (order_id, store_id) values (v_order, p_store_id);
  end if;
  return true;
end;
$$;

create function public.create_order(
  p_store_id uuid, p_reference text, p_items jsonb, p_visitor_id text,
  p_delivery text default null, p_source text default 'directo', p_zone text default null,
  p_coupon text default null)
returns boolean language sql security invoker set search_path = '' as $$
  select private.create_order(p_store_id, p_reference, p_items, p_delivery, p_visitor_id, p_source, p_zone, p_coupon);
$$;

-- ===== Proceso de envío de correos =====
-- Solo pedidos de las últimas 24 horas: si el correo se activa después, no llegan avisos viejos.
create function private.claim_order_emails(p_secret text, p_limit int)
returns table (id uuid, email text, store_name text, order_data jsonb)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_worker(p_secret);
  delete from private.order_emails e where e.created_at < now() - interval '30 days';
  return query
    with due as (
      select e.order_id from private.order_emails e
      where e.sent_at is null and e.attempts < 5 and e.created_at > now() - interval '24 hours'
        and (e.claimed_at is null or e.claimed_at < now() - interval '2 minutes')
      order by e.created_at
      limit least(greatest(p_limit, 1), 50)
      for update of e skip locked
    ), taken as (
      update private.order_emails e
      set claimed_at = now(), attempts = e.attempts + 1
      from due where e.order_id = due.order_id
      returning e.order_id, e.store_id
    )
    select t.order_id, u.email::text, s.name, private.order_json(t.order_id)
    from taken t
    join public.stores s on s.id = t.store_id and s.notify_orders
    join auth.users u on u.id = s.owner_id and u.email is not null;
end;
$$;

create function private.finish_order_email(p_secret text, p_id uuid, p_error text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_worker(p_secret);
  update private.order_emails
  set sent_at = case when p_error is null then now() end, last_error = left(p_error, 200)
  where order_id = p_id and sent_at is null;
end;
$$;

-- ¿Se envía esta alerta? Una por tipo cada 6 horas y máximo 20 al día en total.
create function private.register_alert(p_secret text, p_key text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_worker(p_secret);
  delete from private.alerts where last_sent_at < now() - interval '30 days';
  if (select count(*) from private.alerts where last_sent_at > now() - interval '24 hours') >= 20 then
    return false;
  end if;
  insert into private.alerts as a (key) values (left(p_key, 120))
  on conflict (key) do update set last_sent_at = now()
  where a.last_sent_at < now() - interval '6 hours';
  return found;
end;
$$;

create function public.claim_order_emails(p_secret text, p_limit int default 20)
returns table (id uuid, email text, store_name text, order_data jsonb)
language sql security invoker set search_path = '' as $$
  select * from private.claim_order_emails(p_secret, p_limit); $$;
create function public.finish_order_email(p_secret text, p_id uuid, p_error text default null)
returns void language sql security invoker set search_path = '' as $$
  select private.finish_order_email(p_secret, p_id, p_error); $$;
create function public.register_alert(p_secret text, p_key text)
returns boolean language sql security invoker set search_path = '' as $$
  select private.register_alert(p_secret, p_key); $$;

revoke execute on function
  private.create_order(uuid, text, jsonb, text, text, text, text, text),
  private.claim_order_emails(text, int), private.finish_order_email(text, uuid, text), private.register_alert(text, text),
  public.create_order(uuid, text, jsonb, text, text, text, text, text),
  public.claim_order_emails(text, int), public.finish_order_email(text, uuid, text), public.register_alert(text, text)
from public, anon, authenticated;

-- El servidor de la app entra con la clave pública: los tres últimos exigen CRON_SECRET.
grant execute on function
  private.create_order(uuid, text, jsonb, text, text, text, text, text),
  private.claim_order_emails(text, int), private.finish_order_email(text, uuid, text), private.register_alert(text, text),
  public.create_order(uuid, text, jsonb, text, text, text, text, text),
  public.claim_order_emails(text, int), public.finish_order_email(text, uuid, text), public.register_alert(text, text)
to anon, authenticated;
