-- auth.users es compartido con otras apps del portafolio: una cuenta sin perfil de MiTiendaW
-- (registrada desde otra app) no puede crear tiendas. En producción se aplicó igual en el esquema mitiendaw.
drop policy if exists "tienda: crear la propia (queda pendiente)" on public.stores;
create policy "tienda: crear la propia (queda pendiente)" on public.stores
  for insert to authenticated
  with check (owner_id = (select auth.uid()) and status = 'pendiente' and featured = false
              and exists (select 1 from public.profiles p where p.id = (select auth.uid())));
