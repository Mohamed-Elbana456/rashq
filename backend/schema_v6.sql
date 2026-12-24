-- ============================================================
--  Rashq v6 — سلة، تتبع الطلبات، إحصائيات المالك، تحقق الحساب، حدود الإساءة
--  شغّل الملف ده بعد v5.
-- ============================================================

alter table public.coupons  add column if not exists min_order numeric(12,2) not null default 0;
alter table public.coupons  add column if not exists per_user_limit int;
alter table public.orders   add column if not exists public_code text;
alter table public.orders   add column if not exists batch_id uuid;
create unique index if not exists orders_public_code_idx on public.orders(public_code) where public_code is not null;
create index if not exists orders_batch_idx on public.orders(batch_id);

alter table public.profiles add column if not exists email_verified boolean not null default false;
alter table public.profiles add column if not exists verify_code text;
alter table public.profiles add column if not exists verify_at timestamptz;

create table if not exists public.coupon_uses (
  id         uuid primary key default gen_random_uuid(),
  coupon_id  uuid not null references public.coupons(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  order_id   uuid,
  created_at timestamptz not null default now()
);
alter table public.coupon_uses enable row level security;
revoke all on public.coupon_uses from anon, authenticated;
create index if not exists coupon_uses_idx on public.coupon_uses(coupon_id, user_id);

create table if not exists public.rate_events (
  id         bigserial primary key,
  scope      text not null,
  key        text not null,
  created_at timestamptz not null default now()
);
alter table public.rate_events enable row level security;
revoke all on public.rate_events from anon, authenticated;
create index if not exists rate_events_idx on public.rate_events(scope, key, created_at desc);

-- ---------- حارس المعدل ----------
create or replace function public.rate_guard(p_scope text, p_key text, p_window interval, p_max int)
returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_count int;
begin
  delete from public.rate_events where created_at < now() - interval '2 days';
  select count(*) into v_count from public.rate_events
   where scope = p_scope and key = p_key and created_at > now() - p_window;
  if p_max > 0 and v_count >= p_max then raise exception 'RATE_LIMITED'; end if;
  insert into public.rate_events(scope, key) values (p_scope, p_key);
end;
$$;
revoke all on function public.rate_guard(text, text, interval, int) from anon, authenticated;

-- حارس إنشاء الحسابات (بيتنادى قبل التسجيل)
create or replace function public.signup_guard(p_email text, p_device text default null)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_mail text := md5(lower(btrim(coalesce(p_email,''))));
  v_dev  text := md5(coalesce(nullif(btrim(coalesce(p_device,'')),''),'na'));
begin
  perform public.rate_guard('signup_email',  v_mail, interval '1 hour', 3);
  perform public.rate_guard('signup_device', v_dev,  interval '1 hour', 6);
  perform public.rate_guard('signup_all',    'all',  interval '1 hour', 80);
  return jsonb_build_object('ok', true);
end;
$$;
grant execute on function public.signup_guard(text, text) to anon, authenticated;

-- ---------- كود تتبع الطلب ----------
create or replace function public.make_order_code()
returns text
language plpgsql
as $$
declare
  alphabet text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  v text := '';
  i int;
begin
  for i in 1..8 loop
    v := v || substr(alphabet, 1 + floor(random()*length(alphabet))::int, 1);
  end loop;
  return v;
end;
$$;

-- ---------- handle_new_user v6: كود تحقق للحساب ----------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_code text;
  v_ref text;
  v_referrer uuid;
  v_reward numeric(12,2);
  v_after_deposit boolean;
  v_verify text;
begin
  loop
    v_code := 'R' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,7));
    exit when not exists (select 1 from public.profiles p where p.referral_code = v_code);
  end loop;

  v_verify := lpad((floor(random()*900000) + 100000)::text, 6, '0');

  insert into public.profiles (id, email, full_name, role, referral_code, verify_code, email_verified)
  values (
    new.id, new.email,
    nullif(coalesce(new.raw_user_meta_data->>'full_name',''),''),
    'customer',
    v_code,
    v_verify,
    (new.email_confirmed_at is not null)
  )
  on conflict (id) do nothing;

  v_ref := upper(nullif(btrim(coalesce(new.raw_user_meta_data->>'ref','')),''));
  if v_ref is not null then
    select p.id into v_referrer from public.profiles p
      where upper(p.referral_code) = v_ref and p.id <> new.id limit 1;
    if v_referrer is not null then
      select coalesce(referral_reward,0), coalesce(referral_after_deposit,false)
        into v_reward, v_after_deposit from public.site_settings where id = 1;
      insert into public.referrals (referrer_id, referred_id, amount, status)
      values (v_referrer, new.id, coalesce(v_reward,0), case when v_after_deposit then 'pending' else 'credited' end)
      on conflict (referred_id) do nothing;
      update public.profiles set referred_by = v_referrer where id = new.id;
      if not coalesce(v_after_deposit,false) and coalesce(v_reward,0) > 0 then
        update public.profiles set balance = balance + v_reward, referral_credited = true where id = v_referrer;
        update public.profiles set balance = balance + v_reward where id = new.id;
        insert into public.notifications (user_id, title, body, kind)
        values (v_referrer, 'مكافأة إحالة 🎁', 'حد سجّل بكودك، اتضاف ' || v_reward || ' لرصيدك.', 'referral');
        insert into public.notifications (user_id, title, body, kind)
        values (new.id, 'مكافأة ترحيب 🎁', 'اتضاف ' || v_reward || ' لرصيدك بسبب كود الإحالة.', 'referral');
        insert into public.transactions (user_id, kind, amount, balance_after, note)
        select v_referrer, 'adjust', v_reward, balance, 'مكافأة إحالة' from public.profiles where id = v_referrer;
      end if;
    end if;
  end if;
  return new;
end;
$$;

-- ---------- كوبون: تحقق للعرض (v6) ----------
create or replace function public.validate_coupon(p_code text)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_c public.coupons%rowtype;
  v_used int := 0;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_c from public.coupons where upper(code) = upper(btrim(coalesce(p_code,'')));
  if not found then raise exception 'COUPON_NOT_FOUND'; end if;
  if not v_c.is_active then raise exception 'COUPON_INACTIVE'; end if;
  if v_c.expires_at is not null and v_c.expires_at < now() then raise exception 'COUPON_EXPIRED'; end if;
  if v_c.max_uses is not null and v_c.uses >= v_c.max_uses then raise exception 'COUPON_USED_UP'; end if;
  if v_c.per_user_limit is not null then
    select count(*) into v_used from public.coupon_uses where coupon_id = v_c.id and user_id = auth.uid();
    if v_used >= v_c.per_user_limit then raise exception 'COUPON_USED_UP'; end if;
  end if;
  return jsonb_build_object('code', v_c.code, 'percent', v_c.percent, 'min_order', v_c.min_order);
end;
$$;

-- ---------- السلة: طلب واحد فيه أكتر من خدمة ----------
create or replace function public.place_cart_order(
  p_items  jsonb,
  p_coupon text default null,
  p_note   text default null
)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_uid    uuid := auth.uid();
  v_prof   public.profiles%rowtype;
  v_item   jsonb;
  v_svc    public.services%rowtype;
  v_qty    int;
  v_link   text;
  v_line   numeric(12,2);
  v_base   numeric(12,2) := 0;
  v_disc   numeric(12,2) := 0;
  v_total  numeric(12,2);
  v_new    numeric(12,2);
  v_c      public.coupons%rowtype;
  v_code   text := null;
  v_batch  uuid := gen_random_uuid();
  v_ids    jsonb := '[]'::jsonb;
  v_id     uuid;
  v_plat   text;
  v_pub    text;
  v_dup    int;
  v_limit  int;
  v_used   int;
  v_count  int := 0;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'CART_EMPTY';
  end if;
  if jsonb_array_length(p_items) > 10 then raise exception 'CART_TOO_BIG'; end if;

  select * into v_prof from public.profiles where id = v_uid for update;
  if not found then raise exception 'NO_PROFILE'; end if;
  if v_prof.is_blocked then raise exception 'ACCOUNT_BLOCKED'; end if;
  if not coalesce(v_prof.email_verified,false) then raise exception 'EMAIL_NOT_VERIFIED'; end if;

  perform public.rate_guard('order_10m', v_uid::text, interval '10 minutes', 5);
  select coalesce(max_orders_per_day,0) into v_limit from public.site_settings where id = 1;
  if coalesce(v_limit,0) > 0 then
    perform public.rate_guard('order_24h', v_uid::text, interval '24 hours', v_limit);
  end if;

  -- تحقق من كل عنصر
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_count := v_count + 1;
    select * into v_svc from public.services
     where id = (v_item->>'service_id')::uuid and is_active = true;
    if not found then raise exception 'SERVICE_UNAVAILABLE'; end if;

    v_qty  := coalesce((v_item->>'quantity')::int, 0);
    v_link := btrim(coalesce(v_item->>'link',''));
    if v_qty < v_svc.min_qty or v_qty > v_svc.max_qty then raise exception 'INVALID_QUANTITY'; end if;
    if length(v_link) < 4 then raise exception 'INVALID_LINK'; end if;

    select count(*) into v_dup from public.orders
     where user_id = v_uid and service_id = v_svc.id
       and lower(btrim(link)) = lower(v_link)
       and status in ('pending','processing','completed');
    if v_dup > 0 then raise exception 'DUPLICATE_ORDER'; end if;

    v_line := round(v_svc.price_per_1000 * v_qty / 1000.0, 2);
    if v_line < 0.01 then raise exception 'INVALID_QUANTITY'; end if;
    v_base := v_base + v_line;
  end loop;

  if v_base <= 0 then raise exception 'CART_EMPTY'; end if;

  -- كوبون
  if p_coupon is not null and length(btrim(p_coupon)) > 0 then
    select * into v_c from public.coupons where upper(code) = upper(btrim(p_coupon)) for update;
    if not found then raise exception 'COUPON_NOT_FOUND'; end if;
    if not v_c.is_active then raise exception 'COUPON_INACTIVE'; end if;
    if v_c.expires_at is not null and v_c.expires_at < now() then raise exception 'COUPON_EXPIRED'; end if;
    if v_c.max_uses is not null and v_c.uses >= v_c.max_uses then raise exception 'COUPON_USED_UP'; end if;
    if coalesce(v_c.min_order,0) > 0 and v_base < v_c.min_order then raise exception 'COUPON_MIN_ORDER'; end if;
    if v_c.per_user_limit is not null then
      select count(*) into v_used from public.coupon_uses where coupon_id = v_c.id and user_id = v_uid;
      if v_used >= v_c.per_user_limit then raise exception 'COUPON_USED_UP'; end if;
    end if;
    v_disc := round(v_base * v_c.percent / 100.0, 2);
    v_code := v_c.code;
  end if;

  v_total := v_base - v_disc;
  if v_total < 0.01 then raise exception 'INVALID_QUANTITY'; end if;
  if v_prof.balance < v_total then raise exception 'INSUFFICIENT_BALANCE'; end if;

  update public.profiles set balance = balance - v_total where id = v_uid returning balance into v_new;

  for v_item in select * from jsonb_array_elements(p_items) loop
    select * into v_svc from public.services where id = (v_item->>'service_id')::uuid;
    v_qty  := (v_item->>'quantity')::int;
    v_link := btrim(coalesce(v_item->>'link',''));
    select name_ar into v_plat from public.platforms where id = v_svc.platform_id;

    loop
      v_pub := public.make_order_code();
      exit when not exists (select 1 from public.orders where public_code = v_pub);
    end loop;

    v_line := round(v_svc.price_per_1000 * v_qty / 1000.0, 2);
    -- الخصم بيتوزع نسبيًا على العناصر
    insert into public.orders (user_id, service_id, platform_name, service_name, link, quantity,
                               price_per_1000, total, discount, coupon_code, user_note,
                               public_code, batch_id)
    values (v_uid, v_svc.id, v_plat, v_svc.name_ar, v_link, v_qty,
            v_svc.price_per_1000,
            round(v_line * (v_total / v_base), 2),
            round(v_line * (v_disc / v_base), 2),
            v_code, nullif(btrim(coalesce(p_note,'')),''),
            v_pub, v_batch)
    returning id into v_id;

    v_ids := v_ids || to_jsonb(v_id);
  end loop;

  insert into public.transactions (user_id, kind, amount, balance_after, ref_id, note)
  values (v_uid, 'order', -v_total, v_new, v_batch, 'طلب جديد');

  if v_code is not null then
    update public.coupons set uses = uses + 1 where id = v_c.id;
    insert into public.coupon_uses (coupon_id, user_id, order_id) values (v_c.id, v_uid, v_batch);
  end if;

  insert into public.notifications (user_id, title, body, kind)
  values (v_uid, 'تم استلام طلبك ✅',
          'اتخصم ' || v_total || ' من رصيدك. تقدر تتابع الطلب بكود التتبع.', 'order');

  return jsonb_build_object('batch_id', v_batch, 'order_ids', v_ids,
                            'subtotal', v_base, 'discount', v_disc, 'total', v_total,
                            'balance', v_new, 'count', jsonb_array_length(p_items));
end;
$$;
grant execute on function public.place_cart_order(jsonb, text, text) to authenticated;

-- ---------- تتبع طلب بكود من غير تسجيل ----------
create or replace function public.track_order(p_code text)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_row jsonb;
begin
  if coalesce(btrim(p_code),'') = '' then raise exception 'INVALID_CODE'; end if;
  perform public.rate_guard('track', md5(lower(btrim(p_code))), interval '1 hour', 60);

  select jsonb_build_object(
    'code', o.public_code,
    'platform', o.platform_name,
    'service', o.service_name,
    'quantity', o.quantity,
    'status', o.status,
    'total', o.total,
    'created_at', o.created_at,
    'updated_at', o.updated_at
  ) into v_row
  from public.orders o
  where upper(o.public_code) = upper(btrim(p_code))
  limit 1;

  if v_row is null then raise exception 'ORDER_NOT_FOUND'; end if;
  return v_row;
end;
$$;
grant execute on function public.track_order(text) to anon, authenticated;

-- ---------- إحصائيات المالك ----------
create or replace function public.admin_stats()
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v jsonb;
begin
  if not public.is_owner() then raise exception 'NOT_OWNER'; end if;
  select jsonb_build_object(
    'orders_today', (select coalesce(sum(total),0) from public.orders
                      where created_at >= date_trunc('day', now()) and status not in ('canceled','rejected')),
    'orders_month', (select coalesce(sum(total),0) from public.orders
                      where created_at >= date_trunc('month', now()) and status not in ('canceled','rejected')),
    'deposits_today', (select coalesce(sum(amount),0) from public.deposits
                        where status='approved' and reviewed_at >= date_trunc('day', now())),
    'deposits_month', (select coalesce(sum(amount),0) from public.deposits
                        where status='approved' and reviewed_at >= date_trunc('month', now())),
    'orders_count_today', (select count(*) from public.orders where created_at >= date_trunc('day', now())),
    'top_service', (select jsonb_build_object('name', service_name, 'value', sum(total), 'qty', sum(quantity))
                      from public.orders
                     where created_at >= date_trunc('month', now()) and status not in ('canceled','rejected')
                     group by service_name order by sum(total) desc limit 1),
    'pending_deposits', (select count(*) from public.deposits where status='pending'),
    'pending_deposits_amount', (select coalesce(sum(amount),0) from public.deposits where status='pending'),
    'active_orders', (select count(*) from public.orders where status in ('pending','processing')),
    'customers', (select count(*) from public.profiles),
    'unverified', (select count(*) from public.profiles where not coalesce(email_verified,false)),
    'balance_total', (select coalesce(sum(balance),0) from public.profiles)
  ) into v;
  return v;
end;
$$;
grant execute on function public.admin_stats() to authenticated;

-- ---------- تحقق الحساب من لوحة المالك ----------
create or replace function public.admin_verify_email(p_user_id uuid, p_verified boolean default true)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if not public.is_owner() then raise exception 'NOT_OWNER'; end if;
  update public.profiles
     set email_verified = coalesce(p_verified, true),
         verify_at = case when coalesce(p_verified,true) then now() else null end
   where id = p_user_id;
  if not found then raise exception 'USER_NOT_FOUND'; end if;
  insert into public.notifications (user_id, title, body, kind)
  values (p_user_id, case when coalesce(p_verified,true) then 'تم تأكيد حسابك ✅' else 'اتشال تأكيد حسابك' end,
          case when coalesce(p_verified,true) then 'تقدر تطلب وتودع عادي من دلوقتي.' else 'كلّم خدمة العملاء.' end,
          'account');
  return jsonb_build_object('ok', true);
end;
$$;
grant execute on function public.admin_verify_email(uuid, boolean) to authenticated;

-- ---------- طلب الإيداع v6: حدود إساءة ----------
create or replace function public.request_deposit(
  p_amount    numeric,
  p_method    text,
  p_sender    text default null,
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
  v_ver  boolean;
  v_blocked boolean;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'INVALID_AMOUNT'; end if;
  if p_method not in ('vodafone','instapay','other') then raise exception 'INVALID_METHOD'; end if;

  select email_verified, is_blocked into v_ver, v_blocked from public.profiles where id = v_uid;
  if coalesce(v_blocked,false) then raise exception 'ACCOUNT_BLOCKED'; end if;
  if not coalesce(v_ver,false) then raise exception 'EMAIL_NOT_VERIFIED'; end if;

  select min_deposit into v_min from public.site_settings where id = 1;
  if p_amount < coalesce(v_min, 0) then raise exception 'AMOUNT_TOO_SMALL'; end if;

  select count(*) into v_pen from public.deposits where user_id = v_uid and status = 'pending';
  if v_pen >= 5 then raise exception 'TOO_MANY_PENDING'; end if;

  perform public.rate_guard('deposit_hour', v_uid::text, interval '1 hour', 4);
  perform public.rate_guard('deposit_day',  v_uid::text, interval '24 hours', 10);

  insert into public.deposits (user_id, amount, method, sender_number, reference)
  values (v_uid, round(p_amount, 2), p_method,
          nullif(btrim(coalesce(p_sender,'')), ''), nullif(btrim(coalesce(p_reference,'')), ''))
  returning id into v_id;

  return jsonb_build_object('deposit_id', v_id);
end;
$$;
grant execute on function public.request_deposit(numeric, text, text, text) to authenticated;

-- ---------- Realtime على الإيداعات (تنبيه المالك) ----------
do $$
begin
  alter publication supabase_realtime add table public.deposits;
exception when duplicate_object then null;
         when undefined_object then null;
end $$;
