-- GENERADO por scripts/sql-produccion.mjs. No lo edites: cambia las migraciones y vuelve a generarlo.
-- Pégalo completo en el editor SQL del proyecto de producción. Si algo falla, no cambia nada.
begin;

-- =============================================================================
-- MiTiendaW · Sugerir nombre, descripción y categoría a partir de la foto
--   * El servidor aparta el cupo ANTES de llamar a la IA: 20 al día por tienda y un tope de
--     dinero al mes para todo el sitio (AI_MONTHLY_BUDGET_USD).
--   * Se guarda qué se sugirió, cuánto costó y si el vendedor lo dejó igual: así se miden los
--     aciertos con uso real, no solo con las fotos de prueba.
-- Compatible con la app anterior: aplica este SQL ANTES de desplegar.
-- =============================================================================
create table mitiendaw_private.ai_suggestions (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references mitiendaw.stores(id) on delete cascade,
  model text not null check (length(model) between 1 and 60),
  status text not null default 'pendiente' check (status in ('pendiente', 'lista', 'sin_producto', 'fallida')),
  suggestion jsonb,
  -- Mientras está pendiente vale lo apartado; al terminar, lo que costó.
  cost_usd numeric(10,6) not null check (cost_usd >= 0),
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  -- ¿El vendedor publicó el producto con lo sugerido, sin cambiarlo? null = no lo guardó.
  kept_name boolean,
  kept_description boolean,
  kept_category boolean,
  created_at timestamptz not null default now()
);
create index ai_suggestions_store_idx on mitiendaw_private.ai_suggestions (store_id, created_at);
create index ai_suggestions_created_idx on mitiendaw_private.ai_suggestions (created_at);
alter table mitiendaw_private.ai_suggestions enable row level security;
revoke all on mitiendaw_private.ai_suggestions from public, anon, authenticated;

-- Exige sesión de vendedor Y el secreto del servidor: nadie gasta el cupo desde el navegador.
create function mitiendaw_private.start_ai_suggestion(p_secret text, p_model text, p_reserve numeric, p_budget numeric)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_store uuid := mitiendaw_private.my_store();
  v_id uuid;
begin
  perform mitiendaw_private.check_worker(p_secret);
  if p_reserve is null or p_reserve <= 0 or p_budget is null then
    raise exception 'Tope no válido' using errcode = '22023';
  end if;
  if exists (select 1 from mitiendaw.stores where id = v_store and status = 'suspendida') then
    raise exception 'Tu tienda está suspendida' using errcode = '42501';
  end if;
  -- Uno a la vez: dos clics juntos no pasan los dos por el último cupo.
  perform pg_advisory_xact_lock(hashtext('ai_suggestions'));
  delete from mitiendaw_private.ai_suggestions where created_at < now() - interval '90 days';
  if (select count(*) from mitiendaw_private.ai_suggestions
      where store_id = v_store and created_at > now() - interval '24 hours') >= 20 then
    raise exception 'Llegaste a las 20 sugerencias de hoy' using errcode = '54000';
  end if;
  if (select coalesce(sum(cost_usd), 0) from mitiendaw_private.ai_suggestions
      where created_at >= date_trunc('month', now() at time zone 'America/Bogota') at time zone 'America/Bogota')
     + p_reserve > p_budget then
    raise exception 'Las sugerencias llegaron al tope de este mes' using errcode = 'MT001';
  end if;
  insert into mitiendaw_private.ai_suggestions (store_id, model, cost_usd) values (v_store, p_model, p_reserve)
  returning id into v_id;
  return v_id;
end;
$$;

create function mitiendaw_private.finish_ai_suggestion(
  p_secret text, p_id uuid, p_status text, p_suggestion jsonb, p_input int, p_output int, p_cost numeric)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform mitiendaw_private.check_worker(p_secret);
  update mitiendaw_private.ai_suggestions
  set status = p_status, suggestion = p_suggestion, input_tokens = p_input, output_tokens = p_output, cost_usd = p_cost
  where id = p_id and status = 'pendiente';
end;
$$;

-- Compara lo sugerido con lo que quedó en el producto. Solo cuenta la primera vez que se guarda.
create function mitiendaw_private.rate_ai_suggestion(p_id uuid, p_product_id uuid)
returns void language sql security definer set search_path = '' as $$
  update mitiendaw_private.ai_suggestions a
  set kept_name = p.name = a.suggestion->>'nombre',
      kept_description = coalesce(p.description, '') = coalesce(a.suggestion->>'descripcion', ''),
      kept_category = lower(coalesce(c.name, '')) = lower(coalesce(a.suggestion->>'categoria', ''))
  from mitiendaw.products p
  left join mitiendaw.product_categories c on c.id = p.category_id
  where a.id = p_id and a.status = 'lista' and a.kept_name is null and a.store_id = mitiendaw_private.my_store()
    and p.id = p_product_id and p.store_id = a.store_id;
$$;

-- Uso de 30 días para el panel de administración: totales, sin textos ni tiendas.
create function mitiendaw_private.admin_ai_usage()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not mitiendaw_private.is_admin() then raise exception 'No autorizado' using errcode = '42501'; end if;
  return (
    select jsonb_build_object(
      'pedidas', count(*), 'fallidas', count(*) filter (where status = 'fallida'),
      'costo_usd', coalesce(sum(cost_usd), 0), 'guardadas', count(kept_name),
      'nombre_igual', count(*) filter (where kept_name),
      'descripcion_igual', count(*) filter (where kept_description),
      'categoria_igual', count(*) filter (where kept_category))
    from mitiendaw_private.ai_suggestions where created_at > now() - interval '30 days');
end;
$$;

-- ===== Entradas públicas (invoker) =====
create function mitiendaw.start_ai_suggestion(p_secret text, p_model text, p_reserve numeric, p_budget numeric)
returns uuid language sql security invoker set search_path = '' as $$
  select mitiendaw_private.start_ai_suggestion(p_secret, p_model, p_reserve, p_budget); $$;
create function mitiendaw.finish_ai_suggestion(
  p_secret text, p_id uuid, p_status text, p_suggestion jsonb, p_input int, p_output int, p_cost numeric)
returns void language sql security invoker set search_path = '' as $$
  select mitiendaw_private.finish_ai_suggestion(p_secret, p_id, p_status, p_suggestion, p_input, p_output, p_cost); $$;
create function mitiendaw.rate_ai_suggestion(p_id uuid, p_product_id uuid)
returns void language sql security invoker set search_path = '' as $$
  select mitiendaw_private.rate_ai_suggestion(p_id, p_product_id); $$;
create function mitiendaw.admin_ai_usage()
returns jsonb language sql stable security invoker set search_path = '' as $$ select mitiendaw_private.admin_ai_usage(); $$;

revoke execute on function
  mitiendaw_private.start_ai_suggestion(text, text, numeric, numeric),
  mitiendaw_private.finish_ai_suggestion(text, uuid, text, jsonb, int, int, numeric),
  mitiendaw_private.rate_ai_suggestion(uuid, uuid), mitiendaw_private.admin_ai_usage(),
  mitiendaw.start_ai_suggestion(text, text, numeric, numeric),
  mitiendaw.finish_ai_suggestion(text, uuid, text, jsonb, int, int, numeric),
  mitiendaw.rate_ai_suggestion(uuid, uuid), mitiendaw.admin_ai_usage()
from public, anon, authenticated;
grant execute on function
  mitiendaw_private.start_ai_suggestion(text, text, numeric, numeric),
  mitiendaw_private.finish_ai_suggestion(text, uuid, text, jsonb, int, int, numeric),
  mitiendaw_private.rate_ai_suggestion(uuid, uuid), mitiendaw_private.admin_ai_usage(),
  mitiendaw.start_ai_suggestion(text, text, numeric, numeric),
  mitiendaw.finish_ai_suggestion(text, uuid, text, jsonb, int, int, numeric),
  mitiendaw.rate_ai_suggestion(uuid, uuid), mitiendaw.admin_ai_usage()
to authenticated;

commit;

notify pgrst, 'reload schema';
