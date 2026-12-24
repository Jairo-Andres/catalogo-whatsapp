-- =============================================================================
-- MiTiendaW · Pagos con Wompi
--   * Cada vendedor conecta SU cuenta: el dinero nunca pasa por MiTiendaW.
--   * Las llaves llegan cifradas desde el servidor (AES-256-GCM, llave PAYMENTS_KEY). La base
--     no puede leerlas y solo las entrega al proceso con CRON_SECRET.
--   * Un pago marca el pedido solo si coinciden tienda, link, valor, moneda y ambiente.
-- =============================================================================
create table private.payment_accounts (
  store_id uuid primary key references public.stores(id) on delete cascade,
  public_key text not null check (public_key ~ '^pub_(test|prod)_[A-Za-z0-9]{8,80}$'),
  private_key_enc text not null check (length(private_key_enc) between 40 and 400),
  events_secret_enc text not null check (length(events_secret_enc) between 40 and 400),
  updated_at timestamptz not null default now()
);
alter table private.payment_accounts enable row level security;
revoke all on private.payment_accounts from public, anon, authenticated;

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  link_id text not null check (link_id ~ '^[A-Za-z0-9_-]{3,60}$'),
  amount numeric(12,0) not null check (amount > 0),
  live boolean not null,                         -- false = ambiente de pruebas de Wompi
  status text not null default 'pendiente' check (status in ('pendiente', 'aprobado', 'anulado')),
  -- Por qué el vendedor debe revisarlo a mano.
  review text check (review in ('valor', 'pedido', 'doble', 'anulado')),
  transaction_id text check (length(transaction_id) <= 80),
  expires_at timestamptz not null,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  unique (store_id, link_id)
);
create index payments_order_idx on public.payments (order_id, created_at desc);
alter table public.payments enable row level security;
revoke all on public.payments from anon, authenticated;
grant select on public.payments to authenticated;
create policy "pago: leer los de mi tienda o admin" on public.payments
  for select to authenticated using (private.owns_store(store_id));

-- ===== Cuenta del vendedor =====
create function private.my_payment_account()
returns jsonb language sql security definer stable set search_path = '' as $$
  select jsonb_build_object('public_key', a.public_key, 'live', a.public_key like 'pub_prod_%')
  from private.payment_accounts a where a.store_id = private.my_store();
$$;
create function private.save_payment_account(p_public_key text, p_private_key_enc text, p_events_secret_enc text)
returns void language sql security definer set search_path = '' as $$
  insert into private.payment_accounts (store_id, public_key, private_key_enc, events_secret_enc)
  values (private.my_store(), p_public_key, p_private_key_enc, p_events_secret_enc)
  on conflict (store_id) do update
  set public_key = excluded.public_key, private_key_enc = excluded.private_key_enc,
      events_secret_enc = excluded.events_secret_enc, updated_at = now();
$$;
create function private.delete_payment_account()
returns void language sql security definer set search_path = '' as $$
  delete from private.payment_accounts where store_id = private.my_store();
$$;
create function private.payment_account(p_secret text, p_store_id uuid)
returns table (public_key text, private_key_enc text, events_secret_enc text)
language plpgsql security definer stable set search_path = '' as $$
begin
  perform private.check_worker(p_secret);
  return query select a.public_key, a.private_key_enc, a.events_secret_enc
               from private.payment_accounts a where a.store_id = p_store_id;
end;
$$;

-- ===== Links de pago =====
create function private.register_payment_link(
  p_order_id uuid, p_link_id text, p_amount numeric, p_live boolean, p_expires_at timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_store uuid := private.my_store();
begin
  if not exists (select 1 from public.orders
                 where id = p_order_id and store_id = v_store and status = 'confirmado') then
    raise exception 'Solo se cobra un pedido confirmado' using errcode = '22023';
  end if;
  insert into public.payments (store_id, order_id, link_id, amount, live, expires_at)
  values (v_store, p_order_id, p_link_id, p_amount, p_live, p_expires_at);
end;
$$;

-- Aplica un aviso de Wompi cuya firma ya comprobó el servidor. Repetirlo no cambia nada.
-- Devuelve: aprobado | revisar | anulado | repetido | ignorado | desconocido
create function private.confirm_payment(
  p_secret text, p_store_id uuid, p_link_id text, p_transaction_id text,
  p_status text, p_amount_cents bigint, p_currency text, p_live boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_order_id uuid;
  v_order public.order_status;
  p public.payments%rowtype;
  v_review text;
begin
  perform private.check_worker(p_secret);
  if p_status not in ('APPROVED', 'VOIDED') then return 'ignorado'; end if;
  select order_id into v_order_id from public.payments where store_id = p_store_id and link_id = p_link_id;
  if not found then return 'desconocido'; end if;
  -- Primero el pedido: dos pagos del mismo pedido, o un pago y una cancelación, van uno tras otro.
  select status into v_order from public.orders where id = v_order_id for update;
  select * into p from public.payments where store_id = p_store_id and link_id = p_link_id for update;

  if p_status = 'VOIDED' then
    if p.status = 'anulado' then return 'repetido'; end if;
    if p.transaction_id is not null and p.transaction_id <> p_transaction_id then return 'ignorado'; end if;
    update public.payments
    set status = 'anulado', review = 'anulado', transaction_id = p_transaction_id where id = p.id;
    return 'anulado';
  end if;

  -- Un aviso de aprobado que llega tarde no revive un pago anulado.
  if p.status = 'anulado' or p.transaction_id = p_transaction_id then return 'repetido'; end if;
  if p.status = 'aprobado' then
    update public.payments set review = 'doble' where id = p.id;
    return 'revisar';
  end if;

  if p_currency is distinct from 'COP' or p_live is distinct from p.live
     or p_amount_cents is distinct from (p.amount * 100)::bigint then
    -- Queda pendiente: el valor que esperábamos no ha llegado.
    update public.payments set review = 'valor', transaction_id = p_transaction_id where id = p.id;
    return 'revisar';
  end if;

  v_review := case
    when exists (select 1 from public.payments x
                 where x.order_id = p.order_id and x.id <> p.id and x.status = 'aprobado') then 'doble'
    when v_order in ('nuevo', 'cancelado') then 'pedido' end;
  update public.payments
  set status = 'aprobado', review = v_review, transaction_id = p_transaction_id, paid_at = now() where id = p.id;
  if v_review is not null then return 'revisar'; end if;
  -- Si el vendedor ya lo marcó pagado, enviado o entregado, solo queda registrado el pago.
  if v_order = 'confirmado' then perform private.apply_order_status(p.order_id, 'pagado'); end if;
  return 'aprobado';
end;
$$;

-- ===== Entradas públicas (invoker) =====
create function public.my_payment_account() returns jsonb
language sql stable security invoker set search_path = '' as $$ select private.my_payment_account(); $$;
create function public.save_payment_account(p_public_key text, p_private_key_enc text, p_events_secret_enc text)
returns void language sql security invoker set search_path = '' as $$
  select private.save_payment_account(p_public_key, p_private_key_enc, p_events_secret_enc); $$;
create function public.delete_payment_account() returns void
language sql security invoker set search_path = '' as $$ select private.delete_payment_account(); $$;
create function public.payment_account(p_secret text, p_store_id uuid)
returns table (public_key text, private_key_enc text, events_secret_enc text)
language sql stable security invoker set search_path = '' as $$
  select * from private.payment_account(p_secret, p_store_id); $$;
create function public.register_payment_link(
  p_order_id uuid, p_link_id text, p_amount numeric, p_live boolean, p_expires_at timestamptz)
returns void language sql security invoker set search_path = '' as $$
  select private.register_payment_link(p_order_id, p_link_id, p_amount, p_live, p_expires_at); $$;
create function public.confirm_payment(
  p_secret text, p_store_id uuid, p_link_id text, p_transaction_id text,
  p_status text, p_amount_cents bigint, p_currency text, p_live boolean)
returns text language sql security invoker set search_path = '' as $$
  select private.confirm_payment(p_secret, p_store_id, p_link_id, p_transaction_id,
                                 p_status, p_amount_cents, p_currency, p_live); $$;

revoke execute on function
  private.my_payment_account(), private.save_payment_account(text, text, text), private.delete_payment_account(),
  private.payment_account(text, uuid), private.register_payment_link(uuid, text, numeric, boolean, timestamptz),
  private.confirm_payment(text, uuid, text, text, text, bigint, text, boolean),
  public.my_payment_account(), public.save_payment_account(text, text, text), public.delete_payment_account(),
  public.payment_account(text, uuid), public.register_payment_link(uuid, text, numeric, boolean, timestamptz),
  public.confirm_payment(text, uuid, text, text, text, bigint, text, boolean)
from public, anon, authenticated;
grant execute on function
  private.my_payment_account(), private.save_payment_account(text, text, text), private.delete_payment_account(),
  private.register_payment_link(uuid, text, numeric, boolean, timestamptz),
  public.my_payment_account(), public.save_payment_account(text, text, text), public.delete_payment_account(),
  public.register_payment_link(uuid, text, numeric, boolean, timestamptz)
to authenticated;
-- El servidor entra con la clave pública: estas dos exigen CRON_SECRET.
grant execute on function
  private.payment_account(text, uuid), private.confirm_payment(text, uuid, text, text, text, bigint, text, boolean),
  public.payment_account(text, uuid), public.confirm_payment(text, uuid, text, text, text, bigint, text, boolean)
to anon, authenticated;
