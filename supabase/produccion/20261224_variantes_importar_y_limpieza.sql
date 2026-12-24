-- GENERADO por scripts/sql-produccion.mjs. No lo edites: cambia las migraciones y vuelve a generarlo.
-- Pégalo completo en el editor SQL del proyecto de producción. Si algo falla, no cambia nada.
begin;

-- =============================================================================
-- MiTiendaW · Tallas y colores, importación, limpieza y pausa de webhooks
--   * Cada combinación (talla, color) lleva su stock y, si quiere, su precio final.
--     products.stock pasa a ser la suma, así listas, catálogos y avisos no cambian.
--   * Las variantes solo se escriben con funciones: ahí viven los topes y la suma.
--   * Importar usa external_id: el mismo archivo dos veces actualiza, no duplica.
--   * Se borran visitas de más de 90 días y pedidos cerrados de más de 12 meses.
--     Las ventas se conservan (sales.order_id queda en null).
--   * Un webhook con 5 envíos fallidos seguidos se pausa solo.
-- Compatible con la versión anterior de la app: aplica esto primero y despliega después.
-- =============================================================================

create table mitiendaw.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references mitiendaw.products(id) on delete cascade,
  size text not null default '' check (length(size) <= 40),
  color text not null default '' check (length(color) <= 40),
  price numeric(12,0) check (price is null or price >= 0),          -- null = el del producto
  stock integer check (stock is null or stock between 0 and 100000), -- null = sin control
  position int not null default 0,
  check (size <> '' or color <> ''),
  unique (product_id, size, color) deferrable initially deferred
);

alter table mitiendaw.product_variants enable row level security;
revoke all on mitiendaw.product_variants from public, anon, authenticated;
grant select on mitiendaw.product_variants to anon, authenticated;
create policy "variante: leer de tiendas visibles" on mitiendaw.product_variants
  for select to anon, authenticated
  using (mitiendaw_private.can_see_store(mitiendaw_private.product_store_id(product_id)));

alter table mitiendaw.order_items
  add column variant_id uuid references mitiendaw.product_variants(id) on delete set null;
create index order_items_variant_idx on mitiendaw.order_items (variant_id);

alter table mitiendaw.products
  add column external_id text check (length(external_id) between 1 and 120);
create unique index products_external_idx on mitiendaw.products (store_id, external_id)
  where external_id is not null;

alter table mitiendaw.webhook_endpoints
  add column failures int not null default 0,
  add column paused_at timestamptz;  -- con fecha = lo pausó el sistema

create index events_created_idx on mitiendaw.events (created_at);

-- ===== Variantes =====
create function mitiendaw_private.variant_label(p_size text, p_color text)
returns text language sql immutable set search_path = '' as $$
  select concat_ws(' / ', nullif(p_size, ''), nullif(p_color, ''));
$$;

-- El stock del producto es la suma de sus variantes (null si alguna no lleva control).
create function mitiendaw_private.sync_variant_stock(p_product_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_n int;
  v_stock int;
begin
  select count(*), case when bool_or(stock is null) then null else sum(stock) end
  into v_n, v_stock
  from mitiendaw.product_variants where product_id = p_product_id;
  if v_n = 0 then return; end if;
  update mitiendaw.products
  set stock = v_stock,
      status = case
        when status = 'disponible' and v_stock = 0 then 'agotado'::mitiendaw.product_status
        when status = 'agotado' and stock = 0 and v_stock is distinct from 0
          then 'disponible'::mitiendaw.product_status
        else status end
  where id = p_product_id;
end;
$$;

-- Deja las variantes del producto iguales a la lista. Reconoce las que ya existen por id
-- o por talla y color, para no romper los pedidos que las usan. Sin la llave "stock"
-- (el archivo importado no la trae) se conserva el que tenía.
create function mitiendaw_private.write_variants(p_product_id uuid, p_variants jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  x record;
  v_id uuid;
  v_keep uuid[] := '{}';
  v_unique boolean;
begin
  select is_unique into v_unique from mitiendaw.products where id = p_product_id for update;
  if p_variants is null or jsonb_typeof(p_variants) <> 'array' or jsonb_array_length(p_variants) > 30 then
    raise exception 'Máximo 30 combinaciones por producto' using errcode = '22023';
  end if;
  if v_unique and jsonb_array_length(p_variants) > 0 then
    raise exception 'Un producto único no lleva tallas ni colores' using errcode = '22023';
  end if;
  if (select count(*) <> count(distinct (lower(btrim(coalesce(e->>'size', ''))),
                                         lower(btrim(coalesce(e->>'color', '')))))
      from jsonb_array_elements(p_variants) e) then
    raise exception 'Hay combinaciones de talla y color repetidas' using errcode = '22023';
  end if;

  for x in
    select (e.value->>'id')::uuid as id,
           btrim(coalesce(e.value->>'size', '')) as size,
           btrim(coalesce(e.value->>'color', '')) as color,
           (e.value->>'price')::numeric as price,
           (e.value->>'stock')::int as stock, e.value ? 'stock' as has_stock,
           e.ordinality::int - 1 as pos
    from jsonb_array_elements(p_variants) with ordinality e
    order by e.ordinality
  loop
    v_id := null;
    if x.id is not null then
      select v.id into v_id from mitiendaw.product_variants v
      where v.id = x.id and v.product_id = p_product_id and not (v.id = any (v_keep));
    end if;
    if v_id is null then
      select v.id into v_id from mitiendaw.product_variants v
      where v.product_id = p_product_id and lower(v.size) = lower(x.size)
        and lower(v.color) = lower(x.color) and not (v.id = any (v_keep))
      limit 1;
    end if;
    if v_id is null then
      insert into mitiendaw.product_variants (product_id, size, color, price, stock, position)
      values (p_product_id, x.size, x.color, x.price, x.stock, x.pos)
      returning id into v_id;
    else
      update mitiendaw.product_variants
      set size = x.size, color = x.color, price = x.price, position = x.pos,
          stock = case when x.has_stock then x.stock else stock end
      where id = v_id;
    end if;
    v_keep := v_keep || v_id;
  end loop;

  delete from mitiendaw.product_variants v
  where v.product_id = p_product_id and not (v.id = any (v_keep));
  perform mitiendaw_private.sync_variant_stock(p_product_id);
end;
$$;

create function mitiendaw_private.save_product_variants(p_product_id uuid, p_variants jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from mitiendaw.products p
                 where p.id = p_product_id and mitiendaw_private.is_store_owner(p.store_id)) then
    raise exception 'Producto no encontrado' using errcode = 'P0002';
  end if;
  perform mitiendaw_private.write_variants(p_product_id, p_variants);
end;
$$;

-- ===== Importar productos =====
-- Cada producto se guarda o falla por separado. "stock", "description" y "variants" solo se
-- tocan si vienen en el archivo. Devuelve [{external_id, id, created}] o {external_id, error}.
create function mitiendaw_private.import_products(p_items jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_store uuid := mitiendaw_private.my_store();
  v_out jsonb := '[]'::jsonb;
  x jsonb;
  p mitiendaw.products%rowtype;
  v_ref text;
  v_new boolean;
  v_stock int;
  v_id uuid;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 60 then
    raise exception 'Importa entre 1 y 60 productos' using errcode = '22023';
  end if;
  perform 1 from mitiendaw.stores where id = v_store for update;  -- el tope no se salta con dos pestañas

  for x in select value from jsonb_array_elements(p_items) loop
    v_ref := x->>'external_id';
    begin
      if v_ref is null then raise exception 'Falta el código del producto' using errcode = '22023'; end if;
      select * into p from mitiendaw.products where store_id = v_store and external_id = v_ref for update;
      v_new := not found;
      v_stock := (x->>'stock')::int;

      if v_new then
        if (select count(*) from mitiendaw.products where store_id = v_store) >= 60 then
          raise exception 'Llegaste al límite de 60 productos' using errcode = '22023';
        end if;
        insert into mitiendaw.products
          (store_id, external_id, name, description, price, sale_price, stock, status, sort_order)
        values (v_store, v_ref, x->>'name', x->>'description', (x->>'price')::numeric,
                (x->>'sale_price')::numeric, v_stock,
                case when v_stock = 0 then 'agotado'::mitiendaw.product_status
                     else 'disponible'::mitiendaw.product_status end,
                (select coalesce(max(sort_order) + 1, 0) from mitiendaw.products where store_id = v_store))
        returning id into v_id;
        if x ? 'variants' then perform mitiendaw_private.write_variants(v_id, x->'variants'); end if;
      else
        v_id := p.id;
        if p.is_unique and v_stock > 1 then
          raise exception 'Un producto único tiene stock 1 o vacío' using errcode = '22023';
        end if;
        if x ? 'variants' then perform mitiendaw_private.write_variants(v_id, x->'variants'); end if;
        update mitiendaw.products
        set name = x->>'name',
            description = case when x ? 'description' then x->>'description' else description end,
            price = (x->>'price')::numeric,
            sale_price = (x->>'sale_price')::numeric
        where id = v_id;
        if x ? 'stock' and not exists (select 1 from mitiendaw.product_variants where product_id = v_id) then
          update mitiendaw.products
          set stock = v_stock,
              status = case
                when status = 'disponible' and v_stock = 0 then 'agotado'::mitiendaw.product_status
                when status = 'agotado' and stock = 0 and v_stock is distinct from 0
                  then 'disponible'::mitiendaw.product_status
                else status end
          where id = v_id;
        end if;
      end if;
      v_out := v_out || jsonb_build_object('external_id', v_ref, 'id', v_id, 'created', v_new);
    exception when others then
      v_out := v_out || jsonb_build_object('external_id', v_ref, 'error',
        case sqlstate
          when '22023' then sqlerrm
          when '23514' then 'Un dato no cumple las reglas del producto (nombre, precio u oferta)'
          else 'No se pudo guardar (' || sqlstate || ')' end);
    end;
  end loop;
  return v_out;
end;
$$;

-- ===== Pedidos con variantes =====
create or replace function mitiendaw_private.order_json(p_order_id uuid)
returns jsonb language sql security definer stable set search_path = '' as $$
  select jsonb_build_object(
    'referencia', o.reference, 'estado', o.status, 'entrega', o.delivery,
    'total', o.total, 'moneda', 'COP', 'origen', o.source,
    'creado_en', o.created_at, 'actualizado_en', o.updated_at,
    'productos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'producto_id', i.product_id, 'variante_id', i.variant_id, 'nombre', i.product_name,
        'cantidad', i.quantity, 'precio_unitario', i.unit_price) order by i.position)
      from mitiendaw.order_items i where i.order_id = o.id), '[]'::jsonb))
  from mitiendaw.orders o where o.id = p_order_id;
$$;

create or replace function mitiendaw_private.create_order(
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
  -- Se descarta la línea si la variante no es del producto, o si falta y el producto las tiene.
  insert into mitiendaw.order_items (order_id, product_id, variant_id, product_name, quantity, unit_price, position)
  select v_order, p.id, v.id,
         p.name || case when v.id is null then ''
                        else ' (' || mitiendaw_private.variant_label(v.size, v.color) || ')' end,
         x.quantity, coalesce(v.price, p.sale_price, p.price), x.ord
  from (
    select (e.value->>'product_id')::uuid as product_id,
           (e.value->>'variant_id')::uuid as variant_id,
           (e.value->>'quantity')::int as quantity, e.ordinality::int - 1 as ord
    from jsonb_array_elements(p_items) with ordinality e
  ) x
  join mitiendaw.products p on p.id = x.product_id and p.store_id = p_store_id
  left join mitiendaw.product_variants v on v.id = x.variant_id and v.product_id = p.id
  where case when x.variant_id is null
             then not exists (select 1 from mitiendaw.product_variants y where y.product_id = p.id)
             else v.id is not null end;
  get diagnostics v_n = row_count;

  if v_n <> jsonb_array_length(p_items)
     or (select count(distinct (product_id, variant_id)) from mitiendaw.order_items where order_id = v_order) <> v_n then
    raise exception 'Hay productos no válidos en el pedido' using errcode = '22023';
  end if;

  select sum(quantity * unit_price) into v_total from mitiendaw.order_items where order_id = v_order;
  update mitiendaw.orders set total = v_total where id = v_order;
  perform mitiendaw_private.enqueue_event(p_store_id, 'pedido.creado', mitiendaw_private.order_json(v_order));
  return true;
end;
$$;

create or replace function mitiendaw_private.apply_order_status(p_order_id uuid, p_status mitiendaw.order_status)
returns void language plpgsql security definer set search_path = '' as $$
declare
  o mitiendaw.orders%rowtype;
  i record;
  p mitiendaw.products%rowtype;
  v mitiendaw.product_variants%rowtype;
  v_has_variants boolean;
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
    -- La variante se bloquea siempre después de su producto.
    for i in select * from mitiendaw.order_items where order_id = o.id order by product_id, variant_id loop
      if i.product_id is not null then
        select * into p from mitiendaw.products where id = i.product_id for update;
        v_has_variants := exists (select 1 from mitiendaw.product_variants where product_id = p.id);
        if p.status <> 'disponible' then
          raise exception '"%" ya no está disponible', p.name using errcode = '22023';
        end if;
        if p.is_unique and i.quantity <> 1 then
          raise exception '"%" es único: solo se vende de a 1', p.name using errcode = '22023';
        end if;

        if i.variant_id is not null then
          select * into v from mitiendaw.product_variants where id = i.variant_id for update;
          if v.stock is not null and i.quantity > v.stock then
            raise exception 'No hay stock suficiente de "%": quedan %', i.product_name, v.stock using errcode = '22023';
          end if;
          if v.stock is not null then
            update mitiendaw.product_variants set stock = v.stock - i.quantity where id = v.id;
            update mitiendaw.order_items set stock_taken = true where id = i.id;
            perform mitiendaw_private.sync_variant_stock(p.id);
          end if;
        elsif v_has_variants then
          -- El vendedor cambió las tallas o colores después del pedido.
          raise exception '"%" ya no existe con esa talla o color', i.product_name using errcode = '22023';
        else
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
      end if;
      insert into mitiendaw.sales (store_id, product_id, product_name, quantity, unit_price, order_id)
      values (o.store_id, i.product_id, i.product_name, i.quantity, i.unit_price, o.id);
    end loop;
  elsif p_status = 'cancelado' and o.status <> 'nuevo' then
    for i in select * from mitiendaw.order_items
             where order_id = o.id and stock_taken and product_id is not null
             order by product_id, variant_id loop
      perform 1 from mitiendaw.products where id = i.product_id for update;
      if i.variant_id is not null then
        update mitiendaw.product_variants set stock = stock + i.quantity where id = i.variant_id;
        perform mitiendaw_private.sync_variant_stock(i.product_id);
      elsif not exists (select 1 from mitiendaw.product_variants where product_id = i.product_id) then
        update mitiendaw.products
        set stock = coalesce(stock, 0) + i.quantity,
            status = case when status = 'agotado' or (is_unique and status = 'vendido')
                          then 'disponible'::mitiendaw.product_status else status end
        where id = i.product_id;
      end if;
    end loop;
    update mitiendaw.order_items set stock_taken = false where order_id = o.id;
    delete from mitiendaw.sales where order_id = o.id and store_id = o.store_id;
  end if;

  update mitiendaw.orders set status = p_status where id = o.id;
  perform mitiendaw_private.enqueue_event(o.store_id, 'pedido.' || p_status, mitiendaw_private.order_json(o.id));
end;
$$;

-- ===== Marcar vendido, ahora con variante =====
drop function mitiendaw.mark_product_sold(uuid, int);

create function mitiendaw_private.mark_product_sold(p_product_id uuid, p_quantity int, p_variant_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  p mitiendaw.products%rowtype;
  v mitiendaw.product_variants%rowtype;
begin
  if p_quantity is null or p_quantity < 1 or p_quantity > 10000 then
    raise exception 'La cantidad debe estar entre 1 y 10000' using errcode = '22023';
  end if;
  select * into p from mitiendaw.products where id = p_product_id for update;
  if not found then raise exception 'Producto no encontrado' using errcode = 'P0002'; end if;
  if not mitiendaw_private.is_store_owner(p.store_id) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if p.status = 'vendido' then
    raise exception 'El producto ya está vendido' using errcode = '22023';
  end if;
  if p.is_unique and p_quantity <> 1 then
    raise exception 'Un producto único se vende de a 1' using errcode = '22023';
  end if;

  if exists (select 1 from mitiendaw.product_variants where product_id = p.id) then
    select * into v from mitiendaw.product_variants where id = p_variant_id and product_id = p.id for update;
    if not found then
      raise exception 'Elige la talla o el color vendido' using errcode = '22023';
    end if;
    if v.stock is not null and p_quantity > v.stock then
      raise exception 'La cantidad supera el stock disponible' using errcode = '22023';
    end if;
    insert into mitiendaw.sales (store_id, product_id, product_name, quantity, unit_price)
    values (p.store_id, p.id, p.name || ' (' || mitiendaw_private.variant_label(v.size, v.color) || ')',
            p_quantity, coalesce(v.price, p.sale_price, p.price));
    update mitiendaw.product_variants set stock = stock - p_quantity where id = v.id;
    perform mitiendaw_private.sync_variant_stock(p.id);
    return;
  end if;

  if p.stock is not null and p_quantity > p.stock then
    raise exception 'La cantidad supera el stock disponible' using errcode = '22023';
  end if;
  insert into mitiendaw.sales (store_id, product_id, product_name, quantity, unit_price)
  values (p.store_id, p.id, p.name, p_quantity, coalesce(p.sale_price, p.price));
  if p.is_unique then
    update mitiendaw.products set status = 'vendido', stock = 0 where id = p.id;
  elsif p.stock is not null then
    update mitiendaw.products
    set stock = p.stock - p_quantity,
        status = case when p.stock = p_quantity then 'agotado'::mitiendaw.product_status else status end
    where id = p.id;
  end if;
end;
$$;

-- ===== API: variantes en productos =====
create or replace function mitiendaw_private.product_json(p mitiendaw.products)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'codigo_externo', p.external_id, 'nombre', p.name,
    'descripcion', p.description, 'precio', p.price, 'precio_oferta', p.sale_price, 'stock', p.stock,
    'unico', p.is_unique, 'estado', p.status, 'actualizado_en', p.updated_at,
    'variantes', coalesce((
      select jsonb_agg(jsonb_build_object('id', v.id, 'talla', nullif(v.size, ''), 'color', nullif(v.color, ''),
        'precio', coalesce(v.price, p.sale_price, p.price), 'stock', v.stock) order by v.position)
      from mitiendaw.product_variants v where v.product_id = p.id), '[]'::jsonb));
$$;

create or replace function mitiendaw_private.api_update_product(p_key text, p_product_id uuid, p_patch jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_store uuid := mitiendaw_private.api_store(p_key, 'productos:escribir');
  v_variants jsonb := coalesce(p_patch->'variantes', '[]'::jsonb);
  p mitiendaw.products;
begin
  perform 1 from mitiendaw.products where id = p_product_id and store_id = v_store for update;
  if not found then raise exception 'Producto no encontrado' using errcode = 'P0002'; end if;
  if p_patch ? 'stock' and exists (select 1 from mitiendaw.product_variants where product_id = p_product_id) then
    raise exception 'Este producto tiene tallas o colores: envía el stock en "variantes"' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(v_variants) e
             where not exists (select 1 from mitiendaw.product_variants v
                               where v.id = (e->>'id')::uuid and v.product_id = p_product_id)) then
    raise exception 'Variante no encontrada' using errcode = 'P0002';
  end if;

  update mitiendaw.products x
  set price = case when p_patch ? 'precio' then (p_patch->>'precio')::numeric else x.price end,
      sale_price = case when p_patch ? 'precio_oferta' then (p_patch->>'precio_oferta')::numeric else x.sale_price end,
      stock = case when p_patch ? 'stock' then (p_patch->>'stock')::int else x.stock end,
      status = case when p_patch ? 'estado' then (p_patch->>'estado')::mitiendaw.product_status else x.status end
  where x.id = p_product_id;
  update mitiendaw.product_variants v
  set stock = case when e.value ? 'stock' then (e.value->>'stock')::int else v.stock end,
      price = case when e.value ? 'precio' then (e.value->>'precio')::numeric else v.price end
  from jsonb_array_elements(v_variants) e
  where v.id = (e.value->>'id')::uuid and v.product_id = p_product_id;
  if jsonb_array_length(v_variants) > 0 then perform mitiendaw_private.sync_variant_stock(p_product_id); end if;

  select * into p from mitiendaw.products where id = p_product_id;
  return mitiendaw_private.product_json(p);
end;
$$;

-- ===== Webhooks: pausa automática =====
create or replace function mitiendaw_private.finish_webhook_delivery(
  p_secret text, p_id uuid, p_ok boolean, p_response_status int, p_error text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v mitiendaw.webhook_deliveries%rowtype;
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
  where d.id = p_id and d.status = 'enviando'
  returning d.* into v;
  if not found then return; end if;

  if v.status = 'entregado' then
    update mitiendaw.webhook_endpoints set failures = 0 where id = v.endpoint_id and failures > 0;
  elsif v.status = 'fallido' and v.event_type <> 'prueba' then
    -- 5 envíos perdidos seguidos (cada uno ya se intentó 6 veces): se pausa.
    update mitiendaw.webhook_endpoints w
    set failures = w.failures + 1,
        paused_at = case when w.active and w.failures + 1 >= 5 then now() else w.paused_at end,
        active = w.active and w.failures + 1 < 5
    where w.id = v.endpoint_id;
  end if;
end;
$$;

-- Reactivar empieza la cuenta de cero.
create function mitiendaw_private.reset_webhook_failures()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.active and not old.active then
    new.failures := 0;
    new.paused_at := null;
  end if;
  return new;
end;
$$;
create trigger webhook_endpoints_reset before update of active on mitiendaw.webhook_endpoints
for each row execute function mitiendaw_private.reset_webhook_failures();

-- ===== Limpieza diaria =====
-- Por tandas, para no pasar el tiempo máximo de la API. La app repite mientras quede trabajo.
create function mitiendaw_private.cleanup_old_data(p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_events int;
  v_orders int;
begin
  perform mitiendaw_private.check_worker(p_secret);
  delete from mitiendaw.events where id in (
    select id from mitiendaw.events where created_at < now() - interval '90 days' order by created_at limit 5000);
  get diagnostics v_events = row_count;
  delete from mitiendaw.orders where id in (
    select id from mitiendaw.orders
    where status in ('entregado', 'cancelado') and updated_at < now() - interval '12 months' limit 500);
  get diagnostics v_orders = row_count;
  return jsonb_build_object('visitas', v_events, 'pedidos', v_orders,
                            'pendiente', v_events = 5000 or v_orders = 500);
end;
$$;

-- ===== Entradas públicas (invoker) =====
create function mitiendaw.mark_product_sold(p_product_id uuid, p_quantity int default 1, p_variant_id uuid default null)
returns void language sql security invoker set search_path = '' as $$
  select mitiendaw_private.mark_product_sold(p_product_id, p_quantity, p_variant_id); $$;
create function mitiendaw.save_product_variants(p_product_id uuid, p_variants jsonb)
returns void language sql security invoker set search_path = '' as $$
  select mitiendaw_private.save_product_variants(p_product_id, p_variants); $$;
create function mitiendaw.import_products(p_items jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select mitiendaw_private.import_products(p_items); $$;
create function mitiendaw.cleanup_old_data(p_secret text)
returns jsonb language sql security invoker set search_path = '' as $$
  select mitiendaw_private.cleanup_old_data(p_secret); $$;

revoke execute on function
  mitiendaw_private.variant_label(text, text), mitiendaw_private.sync_variant_stock(uuid), mitiendaw_private.write_variants(uuid, jsonb),
  mitiendaw_private.save_product_variants(uuid, jsonb), mitiendaw_private.import_products(jsonb),
  mitiendaw_private.mark_product_sold(uuid, int, uuid), mitiendaw_private.reset_webhook_failures(), mitiendaw_private.cleanup_old_data(text),
  mitiendaw.mark_product_sold(uuid, int, uuid), mitiendaw.save_product_variants(uuid, jsonb),
  mitiendaw.import_products(jsonb), mitiendaw.cleanup_old_data(text)
from public, anon, authenticated;

grant execute on function
  mitiendaw_private.mark_product_sold(uuid, int, uuid), mitiendaw_private.save_product_variants(uuid, jsonb),
  mitiendaw_private.import_products(jsonb),
  mitiendaw.mark_product_sold(uuid, int, uuid), mitiendaw.save_product_variants(uuid, jsonb),
  mitiendaw.import_products(jsonb)
to authenticated;

-- La llama el servidor de la app con la clave pública: exige CRON_SECRET.
grant execute on function mitiendaw_private.cleanup_old_data(text), mitiendaw.cleanup_old_data(text) to anon, authenticated;

commit;

notify pgrst, 'reload schema';
