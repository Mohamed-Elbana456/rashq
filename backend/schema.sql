-- ============================================================
--  Rashq  -  database schema (Supabase / Postgres)
--  Run once in the Supabase SQL editor. Safe to run again.
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- 1. owner allowlist (never exposed through the API) ----------
create table if not exists public.owner_allowlist (
  email      text primary key,
  note       text,
  created_at timestamptz not null default now()
);
alter table public.owner_allowlist enable row level security;
revoke all on public.owner_allowlist from anon, authenticated;

insert into public.owner_allowlist (email, note)
values ('real.sex.mode@gmail.com', 'owner')
on conflict (email) do nothing;

-- ---------- 2. profiles ----------
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  email      text,
  full_name  text,
  phone      text,
  balance    numeric(12,2) not null default 0 check (balance >= 0),
  role       text not null default 'customer' check (role in ('customer','owner')),
  is_blocked boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create or replace function public.is_owner()
returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'owner');
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    nullif(coalesce(new.raw_user_meta_data->>'full_name', ''), ''),
    case when exists (
      select 1 from public.owner_allowlist a
      where lower(a.email) = lower(coalesce(new.email, ''))
    ) then 'owner' else 'customer' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------- 3. site settings (one row) ----------
create table if not exists public.site_settings (
  id               int primary key default 1 check (id = 1),
  site_name        text not null default 'رشق',
  site_tagline     text not null default 'أقوى موقع رشق في الوطن العربي',
  currency         text not null default 'ج.م',
  whatsapp_games   text not null default '201142776117',
  whatsapp_support text default '',
  whatsapp_channel text not null default 'https://whatsapp.com/channel/0029VbEoOdFDjiOjb8nzDh1f',
  vodafone_number  text not null default '01028485155',
  instapay_number  text not null default '01028485155',
  deposit_note     text default '',
  min_deposit      numeric(12,2) not null default 50,
  ai_kb            text default '',
  notice           text default '',
  updated_at       timestamptz not null default now()
);
alter table public.site_settings enable row level security;

insert into public.site_settings (id) values (1) on conflict (id) do nothing;

-- ---------- 4. platforms ----------
create table if not exists public.platforms (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique,
  name_ar    text not null,
  name_en    text not null,
  icon       text not null,
  accent     text not null default '#c9a227',
  sort_order int not null default 0,
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.platforms enable row level security;

-- ---------- 5. services ----------
create table if not exists public.services (
  id             uuid primary key default gen_random_uuid(),
  platform_id    uuid not null references public.platforms(id) on delete cascade,
  name_ar        text not null,
  name_en        text not null,
  kind           text not null default 'custom',
  price_per_1000 numeric(12,2) not null check (price_per_1000 > 0),
  min_qty        int not null default 100 check (min_qty > 0),
  max_qty        int not null default 100000 check (max_qty > 0),
  step           int not null default 100 check (step > 0),
  description    text,
  is_active      boolean not null default true,
  sort_order     int not null default 0,
  created_at     timestamptz not null default now(),
  constraint qty_range check (max_qty >= min_qty)
);
alter table public.services enable row level security;

-- ---------- 6. orders ----------
create table if not exists public.orders (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  service_id    uuid references public.services(id) on delete set null,
  platform_name text,
  service_name  text,
  link          text not null,
  quantity      int not null check (quantity > 0),
  price_per_1000 numeric(12,2) not null,
  total         numeric(12,2) not null check (total >= 0),
  status        text not null default 'pending'
                check (status in ('pending','processing','completed','canceled')),
  user_note     text,
  admin_note    text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
alter table public.orders enable row level security;
create index if not exists orders_user_idx on public.orders(user_id, created_at desc);
create index if not exists orders_status_idx on public.orders(status, created_at desc);

-- ---------- 7. deposits ----------
create table if not exists public.deposits (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  amount        numeric(12,2) not null check (amount > 0),
  method        text not null check (method in ('vodafone','instapay','other')),
  sender_number text,
  reference     text,
  status        text not null default 'pending' check (status in ('pending','approved','rejected')),
  admin_note    text,
  reviewed_at   timestamptz,
  reviewed_by   uuid,
  created_at    timestamptz not null default now()
);
alter table public.deposits enable row level security;
create index if not exists deposits_user_idx on public.deposits(user_id, created_at desc);
create index if not exists deposits_status_idx on public.deposits(status, created_at desc);

-- ---------- 8. transactions (ledger) ----------
create table if not exists public.transactions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  kind          text not null check (kind in ('deposit','order','refund','adjust')),
  amount        numeric(12,2) not null,
  balance_after numeric(12,2) not null,
  ref_id        uuid,
  note          text,
  created_at    timestamptz not null default now()
);
alter table public.transactions enable row level security;
create index if not exists tx_user_idx on public.transactions(user_id, created_at desc);

-- ---------- 9. support chat ----------
create table if not exists public.support_messages (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  role       text not null check (role in ('user','assistant')),
  content    text not null,
  created_at timestamptz not null default now()
);
alter table public.support_messages enable row level security;

-- ============================================================
--  RPC functions
-- ============================================================

create or replace function public.place_order(
  p_service_id uuid,
  p_link       text,
  p_quantity   int,
  p_note       text default null
)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_uid   uuid := auth.uid();
  v_svc   public.services%rowtype;
  v_prof  public.profiles%rowtype;
  v_total numeric(12,2);
  v_new   numeric(12,2);
  v_order uuid;
  v_plat  text;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_link is null or length(btrim(p_link)) < 4 then raise exception 'INVALID_LINK'; end if;

  select * into v_svc from public.services
   where id = p_service_id and is_active = true;
  if not found then raise exception 'SERVICE_UNAVAILABLE'; end if;

  if p_quantity is null or p_quantity < v_svc.min_qty or p_quantity > v_svc.max_qty then
    raise exception 'INVALID_QUANTITY';
  end if;

  select * into v_prof from public.profiles where id = v_uid for update;
  if not found then raise exception 'NO_PROFILE'; end if;
  if v_prof.is_blocked then raise exception 'ACCOUNT_BLOCKED'; end if;

  v_total := round(v_svc.price_per_1000 * p_quantity / 1000.0, 2);
  if v_total < 0.01 then raise exception 'INVALID_QUANTITY'; end if;
  if v_prof.balance < v_total then raise exception 'INSUFFICIENT_BALANCE'; end if;

  select name_ar into v_plat from public.platforms where id = v_svc.platform_id;

  update public.profiles set balance = balance - v_total where id = v_uid returning balance into v_new;

  insert into public.orders (user_id, service_id, platform_name, service_name, link, quantity, price_per_1000, total, user_note)
  values (v_uid, v_svc.id, v_plat, v_svc.name_ar, btrim(p_link), p_quantity, v_svc.price_per_1000, v_total, nullif(btrim(coalesce(p_note,'')), ''))
  returning id into v_order;

  insert into public.transactions (user_id, kind, amount, balance_after, ref_id, note)
  values (v_uid, 'order', -v_total, v_new, v_order, 'طلب جديد');

  return jsonb_build_object('order_id', v_order, 'total', v_total, 'balance', v_new);
end;
$$;

create or replace function public.request_deposit(
  p_amount   numeric,
  p_method   text,
  p_sender   text default null,
  p_reference text default null
)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_uid  uuid := auth.uid();
  v_min  numeric(12,2);
  v_pen  int;
  v_id   uuid;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'INVALID_AMOUNT'; end if;
  if p_method not in ('vodafone','instapay','other') then raise exception 'INVALID_METHOD'; end if;

  select min_deposit into v_min from public.site_settings where id = 1;
  if p_amount < coalesce(v_min, 0) then raise exception 'AMOUNT_TOO_SMALL'; end if;

  select count(*) into v_pen from public.deposits where user_id = v_uid and status = 'pending';
  if v_pen >= 5 then raise exception 'TOO_MANY_PENDING'; end if;

  insert into public.deposits (user_id, amount, method, sender_number, reference)
  values (v_uid, round(p_amount, 2), p_method, nullif(btrim(coalesce(p_sender,'')), ''), nullif(btrim(coalesce(p_reference,'')), ''))
  returning id into v_id;

  return jsonb_build_object('deposit_id', v_id);
end;
$$;

create or replace function public.approve_deposit(p_deposit_id uuid, p_note text default null)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_dep  public.deposits%rowtype;
  v_new  numeric(12,2);
begin
  if not public.is_owner() then raise exception 'NOT_OWNER'; end if;

  select * into v_dep from public.deposits where id = p_deposit_id for update;
  if not found then raise exception 'DEPOSIT_NOT_FOUND'; end if;
  if v_dep.status <> 'pending' then raise exception 'ALREADY_REVIEWED'; end if;

  update public.deposits
     set status = 'approved', reviewed_at = now(), reviewed_by = auth.uid(),
         admin_note = nullif(btrim(coalesce(p_note,'')), '')
   where id = p_deposit_id;

  update public.profiles set balance = balance + v_dep.amount
   where id = v_dep.user_id returning balance into v_new;

  insert into public.transactions (user_id, kind, amount, balance_after, ref_id, note)
  values (v_dep.user_id, 'deposit', v_dep.amount, v_new, v_dep.id, 'إيداع مقبول');

  return jsonb_build_object('deposit_id', p_deposit_id, 'balance', v_new);
end;
$$;

create or replace function public.reject_deposit(p_deposit_id uuid, p_note text default null)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_dep public.deposits%rowtype;
begin
  if not public.is_owner() then raise exception 'NOT_OWNER'; end if;
  select * into v_dep from public.deposits where id = p_deposit_id for update;
  if not found then raise exception 'DEPOSIT_NOT_FOUND'; end if;
  if v_dep.status <> 'pending' then raise exception 'ALREADY_REVIEWED'; end if;

  update public.deposits
     set status = 'rejected', reviewed_at = now(), reviewed_by = auth.uid(),
         admin_note = nullif(btrim(coalesce(p_note,'')), '')
   where id = p_deposit_id;

  return jsonb_build_object('deposit_id', p_deposit_id);
end;
$$;

create or replace function public.set_order_status(p_order_id uuid, p_status text, p_note text default null)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_ord public.orders%rowtype;
  v_new numeric(12,2);
begin
  if not public.is_owner() then raise exception 'NOT_OWNER'; end if;
  if p_status not in ('pending','processing','completed','canceled') then raise exception 'INVALID_STATUS'; end if;

  select * into v_ord from public.orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if v_ord.status = p_status then
    return jsonb_build_object('order_id', p_order_id, 'status', p_status, 'refunded', false);
  end if;
  if v_ord.status = 'canceled' then raise exception 'ALREADY_CANCELED'; end if;

  update public.orders
     set status = p_status, updated_at = now(),
         admin_note = coalesce(nullif(btrim(coalesce(p_note,'')), ''), admin_note)
   where id = p_order_id;

  if p_status = 'canceled' then
    update public.profiles set balance = balance + v_ord.total
     where id = v_ord.user_id returning balance into v_new;
    insert into public.transactions (user_id, kind, amount, balance_after, ref_id, note)
    values (v_ord.user_id, 'refund', v_ord.total, v_new, v_ord.id, 'استرجاع طلب ملغي');
    return jsonb_build_object('order_id', p_order_id, 'status', p_status, 'refunded', true, 'balance', v_new);
  end if;

  return jsonb_build_object('order_id', p_order_id, 'status', p_status, 'refunded', false);
end;
$$;

create or replace function public.admin_adjust_balance(p_user_id uuid, p_amount numeric, p_note text default null)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_new numeric(12,2);
begin
  if not public.is_owner() then raise exception 'NOT_OWNER'; end if;
  if p_amount is null or p_amount = 0 then raise exception 'INVALID_AMOUNT'; end if;

  update public.profiles set balance = balance + p_amount
   where id = p_user_id returning balance into v_new;
  if v_new is null then raise exception 'USER_NOT_FOUND'; end if;

  insert into public.transactions (user_id, kind, amount, balance_after, ref_id, note)
  values (p_user_id, 'adjust', p_amount, v_new, null, coalesce(nullif(btrim(coalesce(p_note,'')), ''), 'تعديل يدوي من المالك'));

  return jsonb_build_object('user_id', p_user_id, 'balance', v_new);
end;
$$;

create or replace function public.admin_update_customer(
  p_user_id uuid,
  p_is_blocked boolean default null,
  p_full_name text default null,
  p_phone text default null
)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if not public.is_owner() then raise exception 'NOT_OWNER'; end if;
  update public.profiles
     set is_blocked = coalesce(p_is_blocked, is_blocked),
         full_name  = coalesce(nullif(btrim(coalesce(p_full_name,'')), ''), full_name),
         phone      = coalesce(nullif(btrim(coalesce(p_phone,'')), ''), phone)
   where id = p_user_id;
  return jsonb_build_object('user_id', p_user_id);
end;
$$;

create or replace function public.update_my_profile(p_full_name text, p_phone text)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  update public.profiles
     set full_name = nullif(btrim(coalesce(p_full_name,'')), ''),
         phone     = nullif(btrim(coalesce(p_phone,'')), '')
   where id = auth.uid();
  return jsonb_build_object('ok', true);
end;
$$;

-- ============================================================
--  Row level security
-- ============================================================

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_owner());

drop policy if exists profiles_update_owner on public.profiles;
create policy profiles_update_owner on public.profiles
  for update to authenticated using (public.is_owner()) with check (public.is_owner());

drop policy if exists settings_select on public.site_settings;
create policy settings_select on public.site_settings for select to anon, authenticated using (true);

drop policy if exists settings_update on public.site_settings;
create policy settings_update on public.site_settings
  for update to authenticated using (public.is_owner()) with check (public.is_owner());

drop policy if exists platforms_select on public.platforms;
create policy platforms_select on public.platforms
  for select to anon, authenticated using (is_active or public.is_owner());

drop policy if exists platforms_write on public.platforms;
create policy platforms_write on public.platforms
  for all to authenticated using (public.is_owner()) with check (public.is_owner());

drop policy if exists services_select on public.services;
create policy services_select on public.services
  for select to anon, authenticated using (is_active or public.is_owner());

drop policy if exists services_write on public.services;
create policy services_write on public.services
  for all to authenticated using (public.is_owner()) with check (public.is_owner());

drop policy if exists orders_select on public.orders;
create policy orders_select on public.orders
  for select to authenticated using (user_id = auth.uid() or public.is_owner());

drop policy if exists orders_update_owner on public.orders;
create policy orders_update_owner on public.orders
  for update to authenticated using (public.is_owner()) with check (public.is_owner());

drop policy if exists deposits_select on public.deposits;
create policy deposits_select on public.deposits
  for select to authenticated using (user_id = auth.uid() or public.is_owner());

drop policy if exists tx_select on public.transactions;
create policy tx_select on public.transactions
  for select to authenticated using (user_id = auth.uid() or public.is_owner());

drop policy if exists support_select on public.support_messages;
create policy support_select on public.support_messages
  for select to authenticated using (user_id = auth.uid() or public.is_owner());

drop policy if exists support_insert on public.support_messages;
create policy support_insert on public.support_messages
  for insert to authenticated with check (user_id = auth.uid());

-- ============================================================
--  Grants
-- ============================================================
grant usage on schema public to anon, authenticated;
grant select on public.site_settings, public.platforms, public.services to anon, authenticated;
grant select on public.profiles, public.orders, public.deposits, public.transactions, public.support_messages to authenticated;
grant insert, update, delete on public.platforms, public.services to authenticated;
grant update on public.orders, public.profiles to authenticated;
grant insert on public.support_messages to authenticated;
grant update on public.site_settings to authenticated;
grant execute on function public.is_owner() to authenticated, anon;
grant execute on function public.place_order(uuid, text, int, text) to authenticated;
grant execute on function public.request_deposit(numeric, text, text, text) to authenticated;
grant execute on function public.approve_deposit(uuid, text) to authenticated;
grant execute on function public.reject_deposit(uuid, text) to authenticated;
grant execute on function public.set_order_status(uuid, text, text) to authenticated;
grant execute on function public.admin_adjust_balance(uuid, numeric, text) to authenticated;
grant execute on function public.admin_update_customer(uuid, boolean, text, text) to authenticated;
grant execute on function public.update_my_profile(text, text) to authenticated;
