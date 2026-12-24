-- =============================================================================
-- MiTiendaW · Reportar una tienda y eliminar la propia cuenta
--   * Cualquiera puede reportar una tienda activa, sin dar sus datos. Límite: 10 al día por
--     tienda y 100 al día en todo el sitio, para que nadie llene la bandeja.
--   * El vendedor borra su cuenta con todo lo suyo. Exige haber escrito la contraseña hace menos
--     de 10 minutos: una sesión abierta o robada no alcanza.
--   * La limpieza diaria también borra reportes revisados y sugerencias de IA de más de 90 días.
-- Compatible con la app anterior: aplica este SQL ANTES de desplegar.
-- =============================================================================
create index reports_created_idx on public.reports (created_at);

create function private.report_store(p_store_id uuid, p_product_id uuid, p_reason text, p_details text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_details text := nullif(trim(p_details), '');
begin
  if p_reason is null or p_reason not in (
    'Producto prohibido o falsificado', 'Engaño o estafa', 'Contenido ofensivo o sexual',
    'Usa fotos o marcas de otra persona', 'Otro motivo') then
    raise exception 'Motivo no válido' using errcode = '22023';
  end if;
  if p_reason = 'Otro motivo' and v_details is null then
    raise exception 'Cuéntanos qué pasó' using errcode = '22023';
  end if;
  if not exists (select 1 from public.stores where id = p_store_id and status = 'activa') then
    raise exception 'La tienda no existe' using errcode = 'P0002';
  end if;
  perform pg_advisory_xact_lock(hashtext('mitiendaw:reports'));
  if (select count(*) from public.reports
      where store_id = p_store_id and created_at > now() - interval '24 hours') >= 10
     or (select count(*) from public.reports where created_at > now() - interval '24 hours') >= 100 then
    raise exception 'Ya recibimos varios reportes hoy' using errcode = '54000';
  end if;
  insert into public.reports (store_id, product_id, reason, details)
  values (p_store_id,
          (select id from public.products where id = p_product_id and store_id = p_store_id),
          p_reason, left(v_details, 500));
end;
$$;

-- Borra el perfil y, en cascada, la tienda con productos, pedidos, ventas, visitas, llaves y claves.
-- Las fotos las borra antes la app: Storage no deja hacerlo desde SQL.
create function private.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_role public.user_role;
  v_password_at timestamptz;
begin
  select role into v_role from public.profiles where id = v_uid for update;
  if not found then raise exception 'No autorizado' using errcode = '42501'; end if;
  if v_role = 'admin' then
    raise exception 'Una cuenta de administración no se elimina desde aquí' using errcode = '42501';
  end if;
  -- "amr" viene firmado en la sesión: dice cuándo se escribió la contraseña.
  select to_timestamp(max((e->>'timestamp')::bigint)) into v_password_at
  from jsonb_array_elements(coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb->'amr', '[]')) e
  where e->>'method' = 'password';
  if v_password_at is null or v_password_at < now() - interval '10 minutes' then
    raise exception 'Escribe otra vez tu contraseña' using errcode = '28000';
  end if;

  delete from public.profiles where id = v_uid;
  -- auth.users se comparte con otras apps del proyecto: una cuenta registrada en otra app conserva
  -- su acceso allá. Las primeras cuentas de MiTiendaW no tienen la marca "app".
  delete from auth.users where id = v_uid and coalesce(raw_user_meta_data->>'app', 'mitiendaw') = 'mitiendaw';
end;
$$;

create or replace function private.cleanup_old_data(p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_events int;
  v_orders int;
begin
  perform private.check_worker(p_secret);
  delete from public.events where id in (
    select id from public.events where created_at < now() - interval '90 days' order by created_at limit 5000);
  get diagnostics v_events = row_count;
  delete from public.orders where id in (
    select id from public.orders
    where status in ('entregado', 'cancelado') and updated_at < now() - interval '12 months' limit 500);
  get diagnostics v_orders = row_count;
  -- Son pocas filas (hay topes diarios): no hace falta ir por tandas.
  delete from public.reports where resolved and created_at < now() - interval '90 days';
  delete from private.ai_suggestions where created_at < now() - interval '90 days';
  return jsonb_build_object('visitas', v_events, 'pedidos', v_orders,
                            'pendiente', v_events = 5000 or v_orders = 500);
end;
$$;

-- ===== Entradas públicas (invoker) =====
create function public.report_store(p_store_id uuid, p_product_id uuid, p_reason text, p_details text)
returns void language sql security invoker set search_path = '' as $$
  select private.report_store(p_store_id, p_product_id, p_reason, p_details); $$;
create function public.delete_my_account()
returns void language sql security invoker set search_path = '' as $$ select private.delete_my_account(); $$;

revoke execute on function
  private.report_store(uuid, uuid, text, text), private.delete_my_account(),
  public.report_store(uuid, uuid, text, text), public.delete_my_account()
from public, anon, authenticated;
grant execute on function
  private.report_store(uuid, uuid, text, text), public.report_store(uuid, uuid, text, text)
to anon, authenticated;
grant execute on function private.delete_my_account(), public.delete_my_account() to authenticated;
