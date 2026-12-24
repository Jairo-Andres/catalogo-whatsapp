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

create type public.order_status as enum
  ('nuevo', 'confirmado', 'pagado', 'enviado', 'entregado', 'cancelado');

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  reference text not null check (reference ~ '^[2-9A-HJ-NP-Z]{6}$'),
  status public.order_status not null default 'nuevo',
  delivery text check (delivery in ('domicilio', 'recoger')),
  total numeric(14,0) not null check (total >= 0),
  source text not null default 'directo',
  visitor_id text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, reference)
);
create index orders_store_date_idx on public.orders (store_id, created_at desc);
create index orders_visitor_idx on public.orders (visitor_id, created_at);
create trigger orders_updated_at before update on public.orders
for each row execute function public.set_updated_at();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  quantity integer not null check (quantity between 1 and 99),
  unit_price numeric(12,0) not null check (unit_price >= 0),
  position int not null default 0,
  stock_taken boolean not null default false  -- ¿al confirmar se descontó stock?
);
create index order_items_order_idx on public.order_items (order_id, position);
create index order_items_product_idx on public.order_items (product_id);

alter table public.sales add column order_id uuid references public.orders(id) on delete set null;
create index sales_order_idx on public.sales (order_id);

alter table public.orders enable row level security;
alter table public.order_items enable row level security;
revoke all on public.orders, public.order_items from anon, authenticated;
grant select on public.orders, public.order_items to authenticated;

create policy "pedido: leer los de mi tienda o admin" on public.orders
  for select to authenticated using (private.owns_store(store_id));
create policy "línea de pedido: leer las de mi tienda o admin" on public.order_items
  for select to authenticated
  using (exists (select 1 from public.orders o
                 where o.id = order_items.order_id and private.owns_store(o.store_id)));

-- ¿El usuario actual es el dueño? (sin la excepción de admin de owns_store)
create function private.is_store_owner(p_store_id uuid)
returns boolean language sql security definer stable set search_path = '' as $$
  select exists (select 1 from public.stores s
                 where s.id = p_store_id and s.owner_id = (select auth.uid()));
$$;

-- Forma pública de un pedido (API y webhooks). Sin visitor_id.
create function private.order_json(p_order_id uuid)
returns jsonb language sql security definer stable set search_path = '' as $$
  select jsonb_build_object(
    'referencia', o.reference, 'estado', o.status, 'entrega', o.delivery,
    'total', o.total, 'moneda', 'COP', 'origen', o.source,
    'creado_en', o.created_at, 'actualizado_en', o.updated_at,
    'productos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'producto_id', i.product_id, 'nombre', i.product_name,
        'cantidad', i.quantity, 'precio_unitario', i.unit_price) order by i.position)
      from public.order_items i where i.order_id = o.id), '[]'::jsonb))
  from public.orders o where o.id = p_order_id;
$$;

-- La migración de webhooks reemplaza el cuerpo; aquí no hace nada.
create function private.enqueue_event(p_store_id uuid, p_type text, p_data jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  return;
end;
$$;

-- ===== Crear pedido (anónimo) =====
create function private.create_order(
  p_store_id uuid, p_reference text, p_items jsonb,
  p_delivery text, p_visitor_id text, p_source text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_order uuid;
  v_n int;
  v_total numeric;
begin
  if not exists (select 1 from public.stores where id = p_store_id and status = 'activa') then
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

  insert into public.orders (store_id, reference, delivery, total, source, visitor_id)
  values (p_store_id, p_reference, p_delivery, 0,
          case when p_source in ('whatsapp', 'instagram', 'facebook', 'qr') then p_source else 'directo' end,
          p_visitor_id)
  on conflict (store_id, reference) do nothing
  returning id into v_order;
  if v_order is null then return false; end if;

  -- Nombre y precio salen de la base: los del navegador no son confiables.
  insert into public.order_items (order_id, product_id, product_name, quantity, unit_price, position)
  select v_order, p.id, p.name, x.quantity, coalesce(p.sale_price, p.price), x.ord
  from (
    select (e.value->>'product_id')::uuid as product_id,
           (e.value->>'quantity')::int as quantity, e.ordinality::int - 1 as ord
    from jsonb_array_elements(p_items) with ordinality e
  ) x
  join public.products p on p.id = x.product_id and p.store_id = p_store_id;
  get diagnostics v_n = row_count;

  if v_n <> jsonb_array_length(p_items)
     or (select count(distinct product_id) from public.order_items where order_id = v_order) <> v_n then
    raise exception 'Hay productos no válidos en el pedido' using errcode = '22023';
  end if;

  select sum(quantity * unit_price) into v_total from public.order_items where order_id = v_order;
  update public.orders set total = v_total where id = v_order;
  perform private.enqueue_event(p_store_id, 'pedido.creado', private.order_json(v_order));
  return true;
end;
$$;

-- ===== Cambiar estado (panel y API comparten esta lógica) =====
create function private.apply_order_status(p_order_id uuid, p_status public.order_status)
returns void language plpgsql security definer set search_path = '' as $$
declare
  o public.orders%rowtype;
  i record;
  p public.products%rowtype;
begin
  select * into o from public.orders where id = p_order_id for update;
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
    for i in select * from public.order_items where order_id = o.id order by product_id loop
      if i.product_id is not null then
        select * into p from public.products where id = i.product_id for update;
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
          update public.products set status = 'vendido', stock = 0 where id = p.id;
          update public.order_items set stock_taken = true where id = i.id;
        elsif p.stock is not null then
          update public.products
          set stock = p.stock - i.quantity,
              status = case when p.stock = i.quantity then 'agotado'::public.product_status else p.status end
          where id = p.id;
          update public.order_items set stock_taken = true where id = i.id;
        end if;
      end if;
      insert into public.sales (store_id, product_id, product_name, quantity, unit_price, order_id)
      values (o.store_id, i.product_id, i.product_name, i.quantity, i.unit_price, o.id);
    end loop;
  elsif p_status = 'cancelado' and o.status <> 'nuevo' then
    for i in select * from public.order_items
             where order_id = o.id and stock_taken and product_id is not null order by product_id loop
      update public.products
      set stock = coalesce(stock, 0) + i.quantity,
          status = case when status = 'agotado' or (is_unique and status = 'vendido')
                        then 'disponible'::public.product_status else status end
      where id = i.product_id;
    end loop;
    update public.order_items set stock_taken = false where order_id = o.id;
    delete from public.sales where order_id = o.id and store_id = o.store_id;
  end if;

  update public.orders set status = p_status where id = o.id;
  perform private.enqueue_event(o.store_id, 'pedido.' || p_status, private.order_json(o.id));
end;
$$;

create function private.set_order_status(p_order_id uuid, p_status public.order_status)
returns void language plpgsql security definer set search_path = '' as $$
begin
  -- Misma respuesta si no existe o es de otra tienda.
  if not exists (select 1 from public.orders o
                 where o.id = p_order_id and private.is_store_owner(o.store_id)) then
    raise exception 'Pedido no encontrado' using errcode = 'P0002';
  end if;
  perform private.apply_order_status(p_order_id, p_status);
end;
$$;

-- ===== Entradas públicas =====
create function public.create_order(
  p_store_id uuid, p_reference text, p_items jsonb, p_visitor_id text,
  p_delivery text default null, p_source text default 'directo')
returns boolean language sql security invoker set search_path = '' as $$
  select private.create_order(p_store_id, p_reference, p_items, p_delivery, p_visitor_id, p_source);
$$;
create function public.set_order_status(p_order_id uuid, p_status public.order_status)
returns void language sql security invoker set search_path = '' as $$
  select private.set_order_status(p_order_id, p_status);
$$;

revoke execute on function
  private.is_store_owner(uuid), private.order_json(uuid), private.enqueue_event(uuid, text, jsonb),
  private.create_order(uuid, text, jsonb, text, text, text),
  private.apply_order_status(uuid, public.order_status),
  private.set_order_status(uuid, public.order_status),
  public.create_order(uuid, text, jsonb, text, text, text),
  public.set_order_status(uuid, public.order_status)
from public, anon, authenticated;
grant execute on function private.create_order(uuid, text, jsonb, text, text, text),
  public.create_order(uuid, text, jsonb, text, text, text) to anon, authenticated;
grant execute on function private.is_store_owner(uuid),
  private.set_order_status(uuid, public.order_status),
  public.set_order_status(uuid, public.order_status) to authenticated;
