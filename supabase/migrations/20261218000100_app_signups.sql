-- El proyecto de Supabase de producción es compartido con otras apps del portafolio y
-- auth.users es uno solo. Solo los registros hechos desde MiTiendaW (metadata app =
-- "mitiendaw", que envía lib/actions/auth.ts) reciben perfil; la app rechaza cuentas sin perfil.
-- En producción la misma función vive en el esquema mitiendaw.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(new.raw_user_meta_data->>'app', '') = 'mitiendaw' then
    insert into public.profiles (id, full_name)
    values (new.id, left(new.raw_user_meta_data->>'full_name', 80));
  end if;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
